"""Prepare verified FP32 graphs directly from clean V4 weights. One process per graph."""
import argparse, gc, json, os, statistics, subprocess, sys, tempfile, time, traceback, shutil
from pathlib import Path
from core import hybrid_runtime as rt
from core.config import WEIGHTS

KEYS=list(rt.SOURCES)

def arrays(o):
    import numpy as np, torch
    if isinstance(o,torch.Tensor): return (o.detach().cpu().numpy().copy(),)
    if isinstance(o,np.ndarray): return (o.copy(),)
    if isinstance(o,(tuple,list)): return tuple(v for item in o for v in arrays(item))
    raise TypeError(type(o))

def measure(fn,sample,n):
    t=time.perf_counter(); out=fn(*sample); first=(time.perf_counter()-t)*1000
    times=[]
    for _ in range(n):
        t=time.perf_counter(); fn(*sample); times.append((time.perf_counter()-t)*1000)
    return out,{'first_ms':first,'median_ms':statistics.median(times),'times_ms':times}

def compare(key,ref,out):
    import numpy as np
    if len(ref)!=len(out): return {'pass':False,'reason':'output count'}
    result=[]
    for r,c in zip(ref,out):
        if r.shape!=c.shape or c.dtype!=np.float32 or not np.isfinite(r).all() or not np.isfinite(c).all(): return {'pass':False,'reason':'shape/dtype/nonfinite'}
        r=r.astype(np.float64); c=c.astype(np.float64); d=np.abs(r-c)
        rel=float(np.sqrt(np.mean(d*d))/max(np.sqrt(np.mean(r*r)),1e-6))
        m={'mean_abs':float(d.mean()),'max_abs':float(d.max()),'relative_rmse':rel}
        m['pass']=rel<=.003 and m['max_abs']<=.08
        if key=='face_parsing':
            m['label_agreement']=float(np.mean(r.argmax(1)==c.argmax(1))); m['pass']=rel<=.005 and m['label_agreement']>=.995
        elif key=='birefnet_full':
            alpha=np.abs(1/(1+np.exp(-np.clip(r,-40,40)))-1/(1+np.exp(-np.clip(c,-40,40))))
            m.update(alpha_mean_abs=float(alpha.mean()),alpha_max_abs=float(alpha.max())); m['pass']=rel<=.01 and m['alpha_mean_abs']<=.002 and m['alpha_max_abs']<=.03
        elif key in ('esr_x2','gfpgan_fixed','lama'): m['pass']=m['mean_abs']<=.002 and m['max_abs']<=.03
        result.append(m)
    return {'pass':all(x['pass'] for x in result),'outputs':result}

def build(key,photo,a):
    import torch, numpy as np, cv2
    from PIL import Image
    from torch import nn
    photos=[photo,photo.transpose(Image.Transpose.FLIP_LEFT_RIGHT)]
    def rgb(im,h,w): return np.ascontiguousarray(np.asarray(im.resize((w,h),Image.Resampling.BILINEAR),dtype=np.float32).transpose(2,0,1)[None]/255)
    net=None; ort_path=None
    if key=='esr_x2':
        from models.realesrgan.loader import model_for
        net=model_for(2,0,'quality').model.eval(); samples=[(rgb(im,a.esr_size,a.esr_size),) for im in photos]
    elif key=='birefnet_full':
        from models.birefnet.loader import load
        from processors.remove_background import _normalize_for_birefnet
        m,_=load()
        class Wrap(nn.Module):
            def __init__(self): super().__init__(); self.net=m
            def forward(self,x):
                y=self.net(x)
                if isinstance(y,(list,tuple)): y=y[-1]
                return y.logits if hasattr(y,'logits') else y
        net=Wrap().eval(); samples=[(_normalize_for_birefnet(im.resize((1024,1024),Image.Resampling.BILINEAR))[None],) for im in photos]
    elif key=='mobilesam_encoder':
        from processors.selection import _sam_predictor
        p=_sam_predictor(); m=p.model; net=m.image_encoder.eval(); samples=[]
        for im in photos:
            t=torch.as_tensor(p.transform.apply_image(np.asarray(im))).permute(2,0,1).contiguous()[None]
            samples.append((m.preprocess(t).detach().cpu().numpy().astype(np.float32),))
    elif key=='face_parsing':
        from models.face_parsing.loader import MEAN,STD
        from processors.landmarks import detect_face_boxes
        boxes=detect_face_boxes(photo)
        if not boxes: raise ValueError('Use a clear portrait for face parsing')
        crop=photo.crop(boxes[0]); samples=[]
        for im in (crop,crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT)):
            v=(np.asarray(im.resize((512,512),Image.Resampling.BILINEAR),dtype=np.float32)/255-MEAN)/STD
            samples.append((np.ascontiguousarray(v.transpose(2,0,1)[None]),))
        ort_path=WEIGHTS/'face_parsing/resnet34.onnx'
    elif key=='lama':
        from processors.lama import _model
        net=_model().eval(); h,w=a.lama_height,a.lama_width; samples=[]
        for i,im in enumerate(photos):
            mask=np.zeros((1,1,h,w),np.float32); mask[:,:,h//3:h//2,w//(3+i):w//2]=1
            samples.append((rgb(im,h,w),mask))
    elif key in ('gfpgan_fixed','retinaface','parsenet'):
        from processors.face import _restorer
        engine=_restorer(); helper=engine.face_helper
        if key=='gfpgan_fixed':
            m=engine.gfpgan
            helper.clean_all(); helper.read_image(cv2.cvtColor(np.asarray(photo),cv2.COLOR_RGB2BGR)); helper.get_face_landmarks_5(only_center_face=True,eye_dist_threshold=5); helper.align_warp_face()
            if not helper.cropped_faces: raise ValueError('No aligned face; use clear portrait')
            crop=Image.fromarray(cv2.cvtColor(helper.cropped_faces[0],cv2.COLOR_BGR2RGB))
            class Wrap(nn.Module):
                def __init__(self): super().__init__(); self.net=m
                def forward(self,x): return self.net(x,return_rgb=False,randomize_noise=False)[0]
            net=Wrap().eval(); samples=[(rgb(im,512,512)*2-1,) for im in (crop,crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT))]
        else:
            m=getattr(helper,'face_det' if key=='retinaface' else 'face_parse'); samples=[]
            def capture(module,args):
                if capture.pending: samples.append((args[0].detach().cpu().numpy().copy(),)); capture.pending=False
            hook=m.register_forward_pre_hook(capture)
            try:
                for im in photos:
                    capture.pending=True
                    with torch.inference_mode(): engine.enhance(cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2BGR),has_aligned=False,only_center_face=True,paste_back=True)
            finally: hook.remove()
            if len(samples)!=2 or samples[0][0].shape!=samples[1][0].shape: raise ValueError('Auxiliary capture missing or shape mismatch')
            net=m.eval()
    else: raise ValueError(key)
    if ort_path:
        session=rt.ort_session(ort_path); inp=session.get_inputs()[0].name; output=session.get_outputs()[0].name
        def ref(*v): return tuple(session.run([output],{inp:v[0]}))
    else:
        output=None
        def ref(*v):
            with torch.inference_mode(): return arrays(net(*(torch.from_numpy(x) for x in v)))
    return net,samples,ref,ort_path,output

def find_candidate(a,key,shapes):
    if not a.reuse_backup or key=='face_parsing': return None
    base=a.reuse_backup/'ai-runner'/'weights'
    names={'esr_x2':('x2','x2'),'birefnet_full':('full','full'),'gfpgan_fixed':('restore','gfpgan_fixed'),'mobilesam_encoder':('selection','mobilesam_encoder'),'lama':('lama','lama_512x512'),'retinaface':('retinaface','retinaface'),'parsenet':('parsenet','parsenet')}
    if key not in names: return None
    # Never reuse old graph unless checkpoint files match. Re-run numerical checks regardless.
    try:
        if any(rt.digest(base/p)!=sha for p,sha in rt.sources(key).items()): return None
    except OSError: return None
    options=[]
    for group in ('ov_v4_experiment','ov_v4_fp32'):
        for report in (base/group).rglob('report.json'):
            try:
                data=json.loads(report.read_text(encoding='utf-8'))
                if data.get('model')!=names[key][0] or not any(d.get('verified_on_two_samples') for d in data.get('devices',{}).values()): continue
                s=data.get('shapes',[ [data.get('shape')] ])[0]
                if s!=shapes or not (report.parent/'model.xml').is_file(): continue
                options.append(report.parent/'model.xml')
            except Exception: continue
    return max(options,key=lambda p:p.stat().st_mtime) if options else None

def child(a):
    import openvino as ov, torch, numpy as np
    from PIL import Image
    rt.configure(); key=a.child
    with Image.open(a.photo) as im: photo=im.convert('RGB')
    photo.thumbnail((1024,1024))
    net,samples,ref,onnx,target=build(key,photo,a)
    shapes=[list(v.shape) for v in samples[0]]
    refs=[ref(*s) for s in samples]; _,native=measure(ref,samples[0],a.repeat)
    base=rt.folder(key,shapes); base.parent.mkdir(parents=True,exist_ok=True)
    stage=Path(tempfile.mkdtemp(prefix='prepare-',dir=base.parent))
    report={'schema':rt.SCHEMA,'key':key,'shapes':shapes,'hardware_id':rt.hardware_id(),'hardware':rt.hardware(),'sources':rt.sources(key),'precision':'FP32','native_cpu_ms':native['median_ms'],'native':native,'devices':{},'output_shapes':[list(v.shape) for v in refs[0]]}
    try:
        candidate=find_candidate(a,key,shapes)
        if candidate:
            print('Rechecking existing IR:',candidate,flush=True); graph=rt.core().read_model(str(candidate)); report['origin']=str(candidate)
        elif onnx:
            graph=ov.convert_model(str(onnx)); matches=[p for p in graph.outputs if target in p.get_names()]
            if len(matches)!=1: raise RuntimeError('Cannot map production ONNX output by name')
            graph=ov.Model([matches[0]],graph.get_parameters(),'bisenet_logits'); report['origin']='original ONNX'
        else:
            print('Direct FP32 conversion',key,flush=True)
            with torch.no_grad(): graph=ov.convert_model(net,example_input=tuple(torch.from_numpy(x) for x in samples[0]),share_weights=False)
            report['origin']='original checkpoint'
        if len(graph.inputs)!=len(shapes): raise ValueError('Input count')
        if key=='lama' and 'mask' in graph.inputs[0].get_any_name().lower(): raise ValueError('LaMa input ordering')
        graph.reshape({p:s for p,s in zip(graph.inputs,shapes)}); rt.check_graph(graph)
        ov.save_model(graph,str(stage/'model.xml'),compress_to_fp16=False)
        del graph,net,ref
        for family in rt._FAMILIES: rt._evict(family)
        gc.collect()
        report['files']={n:rt.digest(stage/n) for n in ('model.xml','model.bin')}
        for device in rt.hardware()['devices']:
            print('Testing',key,device,'FP32',flush=True); compiled=None
            try:
                t=time.perf_counter(); compiled=rt.compile_graph(stage/'model.xml',device,cache=False); compile_ms=(time.perf_counter()-t)*1000
                first,stats=measure(lambda *v:rt.invoke(compiled,v),samples[0],a.repeat)
                comparisons=[compare(key,refs[0],first),compare(key,refs[1],rt.invoke(compiled,samples[1]))]
                report['devices'][device]={**stats,'compile_ms':compile_ms,'precision':'f32','metrics':comparisons,'verified':all(x['pass'] for x in comparisons)}
            except Exception as e: report['devices'][device]={'error':str(e)}; traceback.print_exc()
            finally: compiled=None; gc.collect()
        report['preferred']=rt.select_candidates(report)
        if any(v.get('verified') for v in report['devices'].values()):
            (stage/'manifest.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
            old=base.with_name(base.name+'.previous')
            if old.exists(): shutil.rmtree(old)
            if base.exists(): base.rename(old)
            try: stage.rename(base)
            except BaseException:
                if old.exists(): old.rename(base)
                raise
            if old.exists(): shutil.rmtree(old)
        print(json.dumps(report,indent=2),flush=True)
        (a.report_dir/(key+'.json')).write_text(json.dumps(report,indent=2),encoding='utf-8')
        return 0 if any(v.get('verified') for v in report['devices'].values()) else 2
    finally:
        if stage.exists(): shutil.rmtree(stage)

def main():
    os.environ['AI_V4_RUNTIME']='off'
    os.environ['AI_V4_NATIVE_DEVICE']='cpu'
    os.environ['AI_V4_GFPGAN_FIXED_NOISE']='0'
    os.environ['HF_HUB_OFFLINE']='1'
    os.environ['TRANSFORMERS_OFFLINE']='1'
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--photo',type=Path,required=True); p.add_argument('--models',nargs='+',choices=KEYS,default=KEYS); p.add_argument('--threads',type=int,default=4); p.add_argument('--repeat',type=int,default=5); p.add_argument('--esr-size',type=int,default=276); p.add_argument('--lama-height',type=int,default=512); p.add_argument('--lama-width',type=int,default=512); p.add_argument('--reuse-backup',type=Path); p.add_argument('--child',choices=KEYS); p.add_argument('--report-dir',type=Path)
    a=p.parse_args(); a.photo=a.photo.resolve()
    if not a.photo.is_file() or not 1<=a.threads<= (os.cpu_count() or 1) or not 2<=a.repeat<=20 or a.esr_size%2 or not 32<=a.esr_size<=512 or any(x%8 or not 128<=x<=1024 for x in (a.lama_height,a.lama_width)): p.error('Invalid photo, threads, repeat or dimensions')
    os.environ['AI_V4_THREADS']=str(a.threads)
    if a.child: return child(a)
    a.report_dir=rt.ROOT/'reports'/time.strftime('%Y%m%d-%H%M%S'); a.report_dir.mkdir(parents=True,exist_ok=True)
    cmd=[sys.executable,'-m','tools.hybrid_prepare','--photo',str(a.photo),'--threads',str(a.threads),'--repeat',str(a.repeat),'--esr-size',str(a.esr_size),'--lama-height',str(a.lama_height),'--lama-width',str(a.lama_width),'--report-dir',str(a.report_dir)]
    if a.reuse_backup: cmd+=['--reuse-backup',str(a.reuse_backup.resolve())]
    summary={}
    for key in a.models:
        print('\n=== '+key+' ===',flush=True); code=subprocess.run(cmd+['--child',key]).returncode
        path=a.report_dir/(key+'.json'); summary[key]={'exit_code':code,**(json.loads(path.read_text(encoding='utf-8')) if path.is_file() else {'error':'see terminal output'})}
        (a.report_dir/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print('Summary:',a.report_dir/'summary.json',flush=True); return 0 if all(x['exit_code']==0 for x in summary.values()) else 2

if __name__=='__main__': sys.exit(main())
