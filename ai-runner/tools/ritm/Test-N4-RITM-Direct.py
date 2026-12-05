"""Direct N4 processor smoke (not a simulated mask; requires running worker).

Use: ai-runner/.venv/Scripts/python.exe ai-runner/tools/ritm/Test-N4-RITM-Direct.py
It reads E:/RITM-Reference/outputs/ritm_input.png by default, no database required.
"""
from pathlib import Path
from PIL import Image
import argparse, sys, os, time

ap = argparse.ArgumentParser()
ap.add_argument('--image', default=r'E:\RITM-Reference\outputs\ritm_input.png')
ap.add_argument('--out', default=r'E:\RITM-Reference\outputs\n4_ritm_integration_mask.png')
args = ap.parse_args()
root = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from processors.selection import run
path=Path(args.image)
if not path.is_file(): raise SystemExit(f'Input image does not exist: {path}')
image=Image.open(path).convert('RGB')
# Sample prompts tailored to the 387x516 lotus test photograph, adjust for other photos.
params={'positiveBrushStrokes':[
    [{'x':.20,'y':.60},{'x':.23,'y':.61}],
    [{'x':.52,'y':.74},{'x':.56,'y':.76}],
], 'outputMode':'MASK_ONLY', 'maskThreshold':0.5, 'grow':0}
start=time.perf_counter()
mask=run(image,params)
if mask.size != image.size: raise RuntimeError(f'Incorrect output geometry: {mask.size} != {image.size}')
if mask.getbbox() is None: raise RuntimeError('RITM returned empty mask')
out=Path(args.out); out.parent.mkdir(parents=True,exist_ok=True)
mask.save(out)
print(f'RITM_N4_SMOKE_PASS size={mask.size} time={time.perf_counter()-start:.2f}s file={out}')
