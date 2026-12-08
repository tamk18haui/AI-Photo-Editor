"""Big-LaMa TorchScript adapter for CPU inpainting without saicinpainting."""

from functools import lru_cache
from threading import Lock

import numpy as np
from PIL import Image

from core.config import WEIGHTS
from core.errors import RunnerError
from core.model_loader import required_path
from processors.mask import require_source_mask

_INFERENCE_LOCK = Lock()


@lru_cache(maxsize=1)
def _model():
    """Load a local TorchScript model once per Python process, on CPU."""
    checkpoint = required_path(
        WEIGHTS / "lama" / "big-lama.pt",
        "lama",
    )
    try:
        import torch
        return torch.jit.load(
            str(checkpoint),
            map_location="cpu",
        ).eval()
    except RunnerError:
        raise
    except Exception as exc:
        raise RunnerError(
            "MODEL_LOAD_FAILED",
            "Cannot load the Big-LaMa TorchScript checkpoint",
            503,
        ) from exc


# LUMINA_LAMA_ADAPTIVE_ROI_V2
import logging
import os
from time import perf_counter

_LOG = logging.getLogger("uvicorn.error")
_ROI_SIDES = (512, 768, 1024)
_ROI_MARGIN = 128


def _choose_roi(selection):
    """Select smallest conservative square containing the entire expanded mask."""
    h, w = selection.shape
    rows = np.flatnonzero(np.any(selection, axis=1))
    cols = np.flatnonzero(np.any(selection, axis=0))
    if not rows.size or not cols.size:
        return None
    left, right = int(cols[0]), int(cols[-1]) + 1
    top, bottom = int(rows[0]), int(rows[-1]) + 1
    for side in _ROI_SIDES:
        if side > min(h, w) or side * side >= 0.75 * h * w:
            continue
        # Require context wherever the source image has it. At true image edges
        # no extra pixels can be obtained; never invent or resize pixels.
        lo_x, hi_x = max(0, left - _ROI_MARGIN), min(w, right + _ROI_MARGIN)
        lo_y, hi_y = max(0, top - _ROI_MARGIN), min(h, bottom + _ROI_MARGIN)
        if hi_x - lo_x > side or hi_y - lo_y > side:
            continue
        x = max(0, min(w-side, (lo_x + hi_x-side)//2))
        y = max(0, min(h-side, (lo_y + hi_y-side)//2))
        if x <= lo_x and y <= lo_y and x+side >= hi_x and y+side >= hi_y:
            return x, y, x+side, y+side
    return None


def _infer(image, selection):
    """One full-window inference, FP32, using existing validated hybrid runtime."""
    import torch
    from core.hybrid_runtime import LOCK, try_arrays
    height, width = selection.shape
    ph, pw = (-height) % 8, (-width) % 8
    rgb = np.asarray(image.convert("RGB"), dtype=np.float32) / 255.0
    rgb = np.pad(rgb, ((0, ph), (0, pw), (0, 0)), mode="edge")
    selection = np.pad(selection, ((0, ph), (0, pw)), mode="constant")
    image_tensor = torch.from_numpy(np.ascontiguousarray(rgb.transpose(2, 0, 1)[None]))
    mask_tensor = torch.from_numpy(np.ascontiguousarray(selection[None, None]))
    # The V4 job lock also serializes the other normal inference jobs. Always
    # take it BEFORE our local lock. Thread count is process-global in PyTorch.
    with LOCK, _INFERENCE_LOCK:
        try:
            with torch.inference_mode():
                started = perf_counter()
                result = try_arrays("lama", image_tensor.numpy(), mask_tensor.numpy())
                if result is not None:
                    output = torch.from_numpy(result[0])
                    backend = "OpenVINO FP32"
                else:
                    previous = torch.get_num_threads()
                    try:
                        requested = int(os.getenv("AI_V4_LAMA_THREADS", "8"))
                    except ValueError:
                        requested = 8
                    target = max(1, min(requested, os.cpu_count() or 1))
                    try:
                        if target != previous:
                            torch.set_num_threads(target)
                        backend = f"PyTorch CPU FP32 threads={torch.get_num_threads()}"
                        output = _model()(image_tensor, mask_tensor)
                    finally:
                        if torch.get_num_threads() != previous:
                            torch.set_num_threads(previous)
                _LOG.info("V4 lama inference %s tensor=%sx%s elapsed=%.3fs",
                          backend, width+pw, height+ph, perf_counter()-started)
        except RunnerError:
            raise
        except Exception as exc:
            raise RunnerError("AI_INFERENCE_FAILED", "LaMa inference failed", 503) from exc
    if (not isinstance(output, torch.Tensor) or output.ndim != 4
            or output.shape[0] != 1 or output.shape[1] != 3
            or output.shape[2] < height or output.shape[3] < width):
        raise RunnerError("MODEL_OUTPUT_INVALID", "LaMa returned an unsupported output shape", 503)
    pixels = output[0, :, :height, :width].permute(1, 2, 0).detach().cpu().numpy()
    if not np.isfinite(pixels).all():
        raise RunnerError("MODEL_OUTPUT_INVALID", "LaMa output contains non-finite values", 503)
    return Image.fromarray(np.clip(pixels * 255.0, 0, 255).astype(np.uint8), "RGB")


def run(image: Image.Image, mask: Image.Image) -> Image.Image:
    """Adaptive context crop, no resampling, and exact unmasked pixel retention."""
    selection = (np.asarray(require_source_mask(mask, image.size), dtype=np.uint8) >= 128).astype(np.float32)
    if not np.any(selection):
        raise RunnerError("EMPTY_MASK", "Mask contains no selected pixels", 422)
    roi_enabled = os.getenv("AI_V4_LAMA_ROI", "1") == "1"
    box = _choose_roi(selection) if roi_enabled else None
    if box is None:
        box = (0, 0, image.width, image.height)
        _LOG.info("V4 lama FULL image=%sx%s roi_enabled=%s", image.width, image.height, roi_enabled)
    else:
        _LOG.info("V4 lama Adaptive ROI %sx%s from %sx%s box=%s margin=%s",
                  box[2]-box[0], box[3]-box[1], image.width, image.height, box, _ROI_MARGIN)
    x0, y0, x1, y1 = box
    region = np.ascontiguousarray(selection[y0:y1, x0:x1])
    # Padding/dilation is already done once by processors.inpainting.
    cropped = _infer(image.crop(box), region)
    base = image.convert("RGB")
    base.paste(cropped, (x0, y0), Image.fromarray((region * 255).astype(np.uint8), "L"))
    if image.mode == "RGBA":
        base.putalpha(image.getchannel("A"))
    return base

# N4_HYBRID_FULL_V3_PATCHED
