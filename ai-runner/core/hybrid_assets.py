"""Validate materialized original weights and obtain pinned auxiliary checkpoints."""
import argparse, hashlib, json, os, shutil, urllib.request
from pathlib import Path
from core.config import ROOT, WEIGHTS
from core.errors import RunnerError
from core.hybrid_runtime import digest

MOBILE_REV='01ea8d0f5590082f0c1ceb0a3e2272593f20154b'
MOBILE_SIZE=40728226
MOBILE_BLOB='7ef2d090979fd9853adf17b7a99c8b94a1c5a6a7'
ORIGINAL={
 'realesrgan/RealESRGAN_x2plus.pth':(67061725,'49fafd45f8fd7aa8d31ab2a22d14d91b536c34494a5cfe31eb5d89c2fa266abb'),
 'realesrgan/RealESRGAN_x4plus.pth':(67040989,'4fa0d38905f75ac06eb49a7951b426670021be3018265fd191d2125df9d682f1'),
 'birefnet/model.safetensors':(444473596,'9ab37426bf4de0567af6b5d21b16151357149139362e6e8992021b8ce356a154'),
 'face/GFPGANv1.4.pth':(348632874,'e2cd4703ab14f4d01fd1383a8a8b266f9a5833dacee8e6a79d3bf21a1b6be5ad'),
 'face_parsing/resnet34.onnx':(93632554,'5b805bba7b5660ab7070b5a381dcf75e5b3e04199f1e9387232a77a00095102e'),
 'lama/big-lama.pt':(205669692,'344c77bbcb158f17dd143070d1e789f38a66c04202311ae3a258ef66667a9ea9'),
 'mediapipe/face_landmarker.task':(3758596,'64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff'),
 'sam/sam_vit_b_01ec64.pth':(375042383,'ec2df62732614e57411cdcf32a23ffdf28910380d03139ee0f4fcbe91eb8c912'),
}
AUX={
 'detection_Resnet50_Final.pth':(109497761,'https://github.com/xinntao/facexlib/releases/download/v0.1.0/detection_Resnet50_Final.pth'),
 'parsing_parsenet.pth':(85331193,'https://github.com/xinntao/facexlib/releases/download/v0.2.2/parsing_parsenet.pth'),
}

def valid(p,size): return p.is_file() and p.stat().st_size==size

def mobile_valid(p):
    if not valid(p,MOBILE_SIZE): return False
    h=hashlib.sha1(f'blob {MOBILE_SIZE}\0'.encode()); h.update(p.read_bytes()); return h.hexdigest()==MOBILE_BLOB

def require_auxiliary():
    # GFPGANer uses cwd-relative gfpgan/weights. Never accidentally fetch in a request.
    if Path.cwd().resolve()!=ROOT: raise RunnerError('MODEL_CONFIG_MISSING','Start AI Runner from ai-runner directory',503)
    if not all(valid(ROOT/'gfpgan/weights'/n,size) for n,(size,_) in AUX.items()):
        raise RunnerError('MODEL_CONFIG_MISSING','Run V4 Download-Models before face restoration',503)

def obtain(dest,url,check,source=None):
    if check(dest): return
    if dest.exists(): raise RuntimeError('Invalid existing checkpoint; move aside first: '+str(dest))
    dest.parent.mkdir(parents=True,exist_ok=True); tmp=dest.with_suffix(dest.suffix+'.part')
    try:
        if source and check(source): shutil.copy2(source,tmp)
        else:
            print('Download:',url,flush=True)
            with urllib.request.urlopen(url,timeout=120) as src,tmp.open('wb') as dst: shutil.copyfileobj(src,dst)
        if not check(tmp): raise RuntimeError('Checkpoint verification failed: '+str(dest))
        tmp.replace(dest)
    finally: tmp.unlink(missing_ok=True)

def main():
    p=argparse.ArgumentParser(); p.add_argument('--backup',type=Path); p.add_argument('--legacy-x4-fast',action='store_true'); a=p.parse_args()
    for rel,(size,sha) in ORIGINAL.items():
        f=WEIGHTS/rel
        if not valid(f,size) or digest(f)!=sha: raise RuntimeError('Missing or corrupt LFS weight: '+str(f)+'; run git lfs pull')
        print('Verified:',rel,flush=True)
    old=a.backup.resolve()/'ai-runner' if a.backup else None
    obtain(WEIGHTS/'mobilesam/mobile_sam.pt',f'https://raw.githubusercontent.com/ChaoningZhang/MobileSAM/{MOBILE_REV}/weights/mobile_sam.pt',mobile_valid,old/'weights/mobilesam/mobile_sam.pt' if old else None)
    for name,(size,url) in AUX.items():
        obtain(ROOT/'gfpgan/weights'/name,url,lambda p,s=size:valid(p,s),old/'gfpgan/weights'/name if old else None)
    if a.legacy_x4_fast:
        rel='realesrgan/realesr-general-x4v3.pth'
        obtain(WEIGHTS/rel,'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth',lambda p:valid(p,4885111),old/'weights'/rel if old else None)
    info={'auxiliary':{n:{'size':s,'sha256_local':digest(ROOT/'gfpgan/weights'/n),'url':u} for n,(s,u) in AUX.items()},'notice':'Auxiliary files checked by size from official releases; local SHA256 recorded, upstream SHA not independently available.'}
    path=WEIGHTS/'hybrid_v4'; path.mkdir(parents=True,exist_ok=True); (path/'assets.json').write_text(json.dumps(info,indent=2),encoding='utf-8'); print(json.dumps(info,indent=2))

if __name__=='__main__': main()
