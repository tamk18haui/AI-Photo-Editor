"""RITM Smart Brush in a separate, authenticated loopback CPU worker.

Image AI Runner and RITM have independent Python environments. This module
lives in the existing ai-runner process and preserves N4's public API.
"""
from __future__ import annotations

import io
import json
import math
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageDraw

from core import config
from core.errors import RunnerError

MAX_CLICKS = 48
MAX_SIDE = 800
MAX_RESPONSE = 2 * 1024 * 1024


def want_ritm(args: dict) -> bool:
    engine = args.get("selectionEngine", os.getenv("AI_SELECTION_ENGINE", "AUTO"))
    if not isinstance(engine, str) or engine.upper() not in {"AUTO", "SAM", "RITM"}:
        raise RunnerError("INVALID_PARAMS", "selectionEngine must be AUTO, SAM or RITM", 422)
    engine = engine.upper()
    if engine == "SAM":
        return False
    if engine == "RITM":
        return True
    # Keep SAM behavior intact for legacy click/box/lasso and mixed box+brush.
    if args.get("box") is not None or args.get("boxes") is not None or args.get("lassoPolygon") is not None:
        return False
    return args.get("positiveBrushStrokes") is not None or args.get("negativeBrushStrokes") is not None


def _xy(point, field):
    if isinstance(point, dict):
        x, y = point.get("x"), point.get("y")
    elif isinstance(point, (list, tuple)) and len(point) >= 2:
        x, y = point[:2]
    else:
        raise RunnerError("INVALID_PARAMS", f"{field}: point must contain x,y", 422)
    if type(x) not in (float, int) or type(y) not in (float, int):
        raise RunnerError("INVALID_PARAMS", f"{field}: coordinates must be numeric", 422)
    if not math.isfinite(x) or not math.isfinite(y) or not (0 <= x <= 1 and 0 <= y <= 1):
        raise RunnerError("INVALID_PARAMS", f"{field}: coordinates must be normalized 0..1", 422)
    return float(x), float(y)


def _strokes(args, name):
    value = args.get(name)
    if value is None:
        return []
    if not isinstance(value, list) or not value:
        raise RunnerError("INVALID_PARAMS", f"{name} must be a nonempty array", 422)
    if len(value) > 100:
        raise RunnerError("INVALID_PARAMS", f"{name}: too many strokes", 422)
    out = []
    for i, item in enumerate(value):
        pts = item.get("points") if isinstance(item, dict) else item
        if not isinstance(pts, list) or not pts or len(pts) > 2048:
            raise RunnerError("INVALID_PARAMS", f"{name}[{i}] must contain 1..2048 points", 422)
        coords = [_xy(p, f"{name}[{i}]") for p in pts]
        radius = item.get("radiusPx", args.get("correctionRadiusPx", 3)) if isinstance(item, dict) else args.get("correctionRadiusPx", 3)
        if type(radius) not in (int, float) or not math.isfinite(radius) or not 1 <= radius <= 100:
            raise RunnerError("INVALID_PARAMS", f"{name}[{i}].radiusPx must be 1..100", 422)
        out.append((coords, int(round(radius))))
    return out


def _sample_polyline(coords, width, height, count=6):
    """Convert one freehand stroke to sparse RITM clicks (not all painted pixels)."""
    arr = np.array([(x * (width - 1), y * (height - 1)) for x, y in coords], dtype=np.float64)
    if len(arr) == 1:
        return [coords[0]]
    distances = np.concatenate([[0], np.cumsum(np.sqrt(np.sum(np.diff(arr, axis=0) ** 2, axis=1)))])
    if distances[-1] <= 0:
        return [coords[0]]
    sample_count = min(count, max(1, int(distances[-1] / 20) + 1))
    if sample_count == 1:
        return [coords[len(coords)//2]]
    ticks = np.linspace(0, distances[-1], sample_count)
    xx = np.interp(ticks, distances, [p[0] for p in coords])
    yy = np.interp(ticks, distances, [p[1] for p in coords])
    return list(dict.fromkeys((round(float(x), 6), round(float(y), 6)) for x, y in zip(xx, yy)))


def _hints(args: dict, width: int, height: int):
    if any(args.get(k) is not None for k in ("box", "boxes", "lassoPolygon")):
        raise RunnerError("INVALID_PARAMS", "RITM Smart Brush supports points/brush, not box/lasso; use SAM for those", 422)
    groups = []
    raw = args.get("points")
    if raw is not None:
        if not isinstance(raw, list) or not 1 <= len(raw) <= 64:
            raise RunnerError("INVALID_PARAMS", "points must contain 1..64 entries", 422)
        for p in raw:
            if not isinstance(p, dict) or type(p.get("label", 1)) is not int or p.get("label", 1) not in (0, 1):
                raise RunnerError("INVALID_PARAMS", "point label must be 0 or 1", 422)
            x,y = _xy(p, "points")
            groups.append([[x,y,p.get("label",1)]])
    for name, label in (("positiveBrushStrokes", 1), ("negativeBrushStrokes", 0)):
        for stroke,_ in _strokes(args, name):
            points = _sample_polyline(stroke, width, height)
            groups.append([[x,y,label] for x,y in points])
    n = sum(len(group) for group in groups)
    if n == 0:
        raise RunnerError("INVALID_PARAMS", "RITM requires positive or negative brush/point prompts", 422)
    if n > MAX_CLICKS:
        # Explicit limit rather than silently dropping negative/protective hints.
        raise RunnerError("INVALID_PARAMS", f"RITM accepts at most {MAX_CLICKS} sampled hints; shorten brush strokes", 422)
    return groups


def generate_mask(image: Image.Image, args: dict) -> Image.Image:
    groups = _hints(args, image.width, image.height)
    if not config.RUNNER_TOKEN:
        raise RunnerError("RITM_NOT_CONFIGURED", "Set AI_RUNNER_TOKEN in ai-runner/.env", 503)
    try:
        port = int(os.getenv("AI_RITM_PORT", "8011"))
        if not (1024 <= port <= 65535):
            raise ValueError("invalid port")
    except ValueError as ex:
        raise RunnerError("RITM_NOT_CONFIGURED", "Invalid AI_RITM_PORT", 503) from ex
    thumb = image.convert("RGB")
    if max(thumb.size) > MAX_SIDE:
        scale = MAX_SIDE / max(thumb.size)
        thumb = thumb.resize((max(1, round(image.width*scale)), max(1, round(image.height*scale))), Image.Resampling.LANCZOS)
    buff = io.BytesIO()
    thumb.save(buff, format="PNG")
    body = buff.getvalue()
    req = Request(
        f"http://127.0.0.1:{port}/predict", data=body, method="POST",
        headers={"Content-Type":"image/png", "X-RITM-Token":config.RUNNER_TOKEN,
                 "X-RITM-Hints":json.dumps(groups,separators=(",", ":"))},
    )
    try:
        with urlopen(req, timeout=240) as response:
            if response.status != 200 or response.headers.get_content_type() != "image/png":
                raise RunnerError("RITM_BAD_RESPONSE", "RITM worker returned an invalid response", 503)
            data = response.read(MAX_RESPONSE + 1)
        if len(data) > MAX_RESPONSE:
            raise RunnerError("RITM_BAD_RESPONSE", "RITM mask is unexpectedly large", 503)
        with Image.open(io.BytesIO(data)) as res:
            res.load()
            if res.size != thumb.size:
                raise RunnerError("RITM_BAD_RESPONSE", "RITM mask dimensions do not match resized source", 503)
            probability = res.convert("L").resize(image.size, Image.Resampling.BILINEAR)
        threshold = args.get("maskThreshold", 0.5)
        if type(threshold) not in (float, int) or not math.isfinite(threshold) or not (0.1 <= threshold <= 0.95):
            raise RunnerError("INVALID_PARAMS", "maskThreshold must be 0.1..0.95", 422)
        mask = probability.point(lambda value: 255 if value >= round(threshold*255) else 0)
        return mask
    except RunnerError:
        raise
    except HTTPError as exc:
        # Do not expose worker response, potentially containing internal details.
        raise RunnerError("RITM_WORKER_FAILED", f"RITM worker HTTP {exc.code}", 503) from exc
    except (URLError, TimeoutError, OSError) as exc:
        raise RunnerError("RITM_WORKER_UNAVAILABLE", "Start RITM CPU worker on 127.0.0.1:8011", 503) from exc


def apply_corrections(mask: Image.Image, args: dict) -> Image.Image:
    """Apply V2's deterministic fill/protect strokes *after* N4 refine/grow.

    Smart-negative hard-protects painted pixels, matching the standalone V2.
    """
    image = mask.convert("L").copy()
    draw = ImageDraw.Draw(image)
    for name,value in (("negativeBrushStrokes",0),("fillBrushStrokes",255),("protectBrushStrokes",0)):
        for coords,radius in _strokes(args,name):
            pix = [(round(x*(image.width-1)), round(y*(image.height-1))) for x,y in coords]
            if len(pix) > 1:
                draw.line(pix,fill=value,width=2*radius+1,joint="curve")
            for x,y in pix:
                draw.ellipse((x-radius,y-radius,x+radius,y+radius),fill=value)
    return image
