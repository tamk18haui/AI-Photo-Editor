"""Real photo pipeline smoke; structural checks, not a visual-quality guarantee."""
import argparse, json, time, traceback
from pathlib import Path
from PIL import Image
import numpy as np
from core import hybrid_runtime as rt
from processors.dispatch import execute


def main():
    p=argparse.ArgumentParser(); p.add_argument('--photo',type=Path,required=True); p.add_argument('--x',type=float,default=.5); p.add_argument('--y',type=float,default=.5); p.add_argument('--max-side',type=int,default=512); p.add_argument('--legacy-x4',action='store_true'); a=p.parse_args()
    if not (0<=a.x<=1 and 0<=a.y<=1 and 144<=a.max_side<=1024): p.error('Invalid point/size')
    with Image.open(a.photo) as im: photo=im.convert('RGB')
    photo.thumbnail((a.max_side,a.max_side))
    dest=rt.ROOT/'smoke'/time.strftime('%Y%m%d-%H%M%S'); dest.mkdir(parents=True,exist_ok=True); photo.save(dest/'input.png')
    summary={}; selection=None
    def test(name,operation,im,args,mask=None,scale=1,mode=None):
        start=time.perf_counter()
        try:
            result=execute(operation,im,args,mask)
            if result.size!=(im.width*scale,im.height*scale) or (mode and result.mode!=mode): raise ValueError('Output dimensions or mode incorrect')
            if operation=='smart-selection':
                pixels=np.asarray(result)
                if not np.any(pixels>0) or not np.any(pixels==0): raise ValueError('Empty/full selection; try another point')
            if operation=='upscale' and im.mode=='RGBA' and not np.all(np.asarray(result.getchannel('A'))==180): raise ValueError('Alpha channel was not preserved')
            if operation in ('makeup','face-restore') and result.convert('RGB').tobytes()==im.convert('RGB').tobytes(): raise ValueError('No visible pixel change; inspect face detection and model logs')
            result.save(dest/(name+'.png'))
            summary[name]={'status':'PASS_STRUCTURE','ms':round((time.perf_counter()-start)*1000,2),'size':list(result.size),'mode':result.mode}
            return result
        except Exception as e:
            traceback.print_exc(); summary[name]={'status':'FAIL','error':str(e)}; return None
        finally:
            print(name,summary[name],flush=True); (dest/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    # RGBA smoke checks output geometry and alpha handling.
    rgba=photo.convert('RGBA'); alpha=Image.new('L',photo.size,180); rgba.putalpha(alpha)
    test('01_x2','upscale',rgba,{'scale':2,'model':'quality'},scale=2,mode='RGBA')
    test('02_background','remove-background',photo,{'outputMode':'TRANSPARENT'},mode='RGBA')
    test('03_face_restore','face-restore',photo,{'fidelity':.7})
    test('04_makeup','makeup',photo,{'faceIndex':0,'effects':[{'effect':'LIPSTICK','intensity':.5,'feather':.5,'color':'#BC3151'}],'outputMode':'FINAL'})
    selection=test('05_selection','smart-selection',photo,{'points':[{'x':a.x,'y':a.y,'label':1}],'outputMode':'MASK_ONLY'},mode='L')
    if selection is not None: test('06_remove_object','remove-object',photo,{'method':'LAMA'},selection)
    else: summary['06_remove_object']={'status':'BLOCKED','error':'selection failed'}
    if a.legacy_x4:
        small=photo.copy(); small.thumbnail((128,128)); test('07_legacy_x4','upscale',small,{'scale':4,'model':'quality'},scale=4)
    (dest/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8'); print('REPORT:',dest/'summary.json')
    return 0 if all(x['status']=='PASS_STRUCTURE' for x in summary.values()) else 2

if __name__=='__main__': raise SystemExit(main())
