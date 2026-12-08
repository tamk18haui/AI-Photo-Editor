"""Load validated Real-ESRGAN checkpoints; distinct instances for tile size."""
from functools import lru_cache
from core.model_loader import required
from core.device import select_device
from core.errors import RunnerError
from core.basicsr_compat import ensure_basicsr_compat


# LUMINA_FULL_TILE256_V1

def _full_tile_bounds(start, end, length, window=276, halo=10):
    """Shift a context window inside the source; preserve x2 pixel-unshuffle phase."""
    if length < window or length % 2 or start % 2:
        raise ValueError("Full-tile geometry requires even padded dimensions")
    left = min(max(start - halo, 0), length - window)
    if left % 2 or not (left <= start < end <= left + window):
        raise ValueError("Invalid full-tile geometry")
    return left, left + window


def _attach_full_tile256(engine):
    """Use real source context instead of synthetic padding for boundary tiles."""
    from types import MethodType
    original = engine.tile_process

    def full_tile_process(self):
        import torch
        import logging
        from core.hybrid_runtime import eligible
        b, c, h, w = self.img.shape
        if (self.scale != 2 or self.tile_size != 256 or self.tile_pad != 10
                or min(h, w) < 276 or h % 2 or w % 2
                or self.img.dtype != torch.float32
                or not eligible("esr_x2", [[1, 3, 276, 276]])):
            return original()
        self.output = self.img.new_zeros((b, c, h * 2, w * 2))
        nx, ny = (w + 255) // 256, (h + 255) // 256
        logging.getLogger("uvicorn.error").info(
            "V4 esr_x2 full-window tiling: %d tiles, 276x276 input", nx * ny)
        for iy in range(ny):
            y0, y1 = iy * 256, min((iy + 1) * 256, h)
            sy, ey = _full_tile_bounds(y0, y1, h)
            for ix in range(nx):
                x0, x1 = ix * 256, min((ix + 1) * 256, w)
                sx, ex = _full_tile_bounds(x0, x1, w)
                tile = self.img[:, :, sy:ey, sx:ex].contiguous()
                with torch.inference_mode():
                    out = self.model(tile)
                if tuple(out.shape) != (b, c, 552, 552):
                    raise RuntimeError("Unexpected x2 tile output shape")
                self.output[:, :, y0*2:y1*2, x0*2:x1*2] = out[:, :,
                    (y0-sy)*2:(y1-sy)*2, (x0-sx)*2:(x1-sx)*2]
                print(f"        Tile {iy * nx + ix + 1}/{nx * ny}", flush=True)

    engine.tile_process = MethodType(full_tile_process, engine)


@lru_cache(maxsize=1)
def model_for(scale: int, tile: int = 0, mode: str = "quality"):
    """Load the requested *real* x2/x4 AI model, cached by mode and tile size.

    The compact x4 checkpoint has a different network architecture to x4plus.
    Do not load it through RRDBNet or silently substitute ordinary interpolation.
    """
    if mode not in ("fast", "quality") or (scale != 4 and mode != "quality"):
        raise RunnerError("INVALID_PARAMS", "Invalid upscale model for scale", 422)
    path = required("realesrgan_x4_fast" if mode == "fast" else f"realesrgan_x{scale}")
    try:
        ensure_basicsr_compat()
        from realesrgan import RealESRGANer
        if mode == "fast":
            from realesrgan.archs.srvgg_arch import SRVGGNetCompact
            net = SRVGGNetCompact(num_in_ch=3, num_out_ch=3, num_feat=64,
                                  num_conv=32, upscale=4, act_type="prelu")
        else:
            from basicsr.archs.rrdbnet_arch import RRDBNet
            net = RRDBNet(num_in_ch=3, num_out_ch=3, num_feat=64,
                          num_block=23, num_grow_ch=32, scale=scale)
        device = select_device()
        engine = RealESRGANer(scale=scale, model_path=str(path), model=net,
                            tile=tile, tile_pad=10, pre_pad=0,
                            half=False, device=device)
        if scale == 2 and mode == "quality":
            from core.hybrid_runtime import wrap_network
            engine.model = wrap_network(engine.model, "esr_x2")
            if tile == 256:
                _attach_full_tile256(engine)
        return engine
    except Exception as exc:
        raise RunnerError("MODEL_LOAD_FAILED", "Real-ESRGAN dependencies or weights incompatible", 503) from exc
