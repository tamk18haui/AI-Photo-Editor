"""Lumina V4. Local verified FP32 graphs; no conversion/download in inference."""
from collections import OrderedDict
from functools import lru_cache
from pathlib import Path
from threading import RLock, local
import gc
import hashlib
import importlib.metadata
import json
import logging
import os
import platform
import re
import sys
import time

from core.config import WEIGHTS

LOG = logging.getLogger('uvicorn.error')
ROOT = WEIGHTS / 'hybrid_v4'
SCHEMA = 4
LOCK = RLock()
_LOCAL = local()
_ACTIVE = None
_SESSIONS = OrderedDict()
_DISABLED = set()
_CONFIGURED = False

SOURCES = {
    'esr_x2': ['realesrgan/RealESRGAN_x2plus.pth'],
    'birefnet_full': ['birefnet/'+n for n in ('model.safetensors','config.json','birefnet.py','BiRefNet_config.py')],
    'face_parsing': ['face_parsing/resnet34.onnx'],
    'mobilesam_encoder': ['mobilesam/mobile_sam.pt'],
    'gfpgan_fixed': ['face/GFPGANv1.4.pth'],
    'lama': ['lama/big-lama.pt'],
    'retinaface': ['../gfpgan/weights/detection_Resnet50_Final.pth'],
    'parsenet': ['../gfpgan/weights/parsing_parsenet.pth'],
}


def env_int(name, default, low, high):
    try: return max(low,min(high,int(os.getenv(name,str(default)))))
    except ValueError: return default


def threads(): return env_int('AI_V4_THREADS',4,1,os.cpu_count() or 1)


def mode():
    v=os.getenv('AI_V4_RUNTIME','auto').lower().strip()
    return v if v in ('auto','cpu','gpu','off') else 'off'


def fixed_noise(): return os.getenv('AI_V4_GFPGAN_FIXED_NOISE','0')=='1'


def configure():
    global _CONFIGURED
    if _CONFIGURED: return
    import torch
    torch.set_num_threads(threads())
    try: torch.set_num_interop_threads(1)
    except RuntimeError: pass
    if hasattr(torch.backends,'fp32_precision'):
        torch.backends.fp32_precision='ieee'
        torch.backends.cuda.matmul.fp32_precision='ieee'
        torch.backends.cudnn.fp32_precision='ieee'
    else:
        torch.set_float32_matmul_precision('highest')
        torch.backends.cuda.matmul.allow_tf32=False
        torch.backends.cudnn.allow_tf32=False
    import cv2
    cv2.setNumThreads(min(threads(),2))
    _CONFIGURED=True


def native_device():
    import torch
    requested=os.getenv('AI_V4_NATIVE_DEVICE','auto').lower()
    if requested=='cpu': return 'cpu'
    return 'cuda' if torch.cuda.is_available() else 'cpu'


def native_cuda_priority():
    return mode()=='auto' and native_device()=='cuda'


@lru_cache(maxsize=1)
def core():
    import openvino as ov
    return ov.Core()


@lru_cache(maxsize=1)
def versions():
    result={}
    for n in ('openvino','torch','torchvision','onnxruntime','transformers','timm','gfpgan','facexlib','basicsr','realesrgan','mobile-sam','numpy','safetensors','einops','kornia','mediapipe','opencv-python-headless','pillow'):
        try: result[n]=importlib.metadata.version(n)
        except importlib.metadata.PackageNotFoundError: result[n]=None
    return result


@lru_cache(maxsize=1)
def hardware():
    d={'machine':platform.machine(),'cpu':os.getenv('PROCESSOR_IDENTIFIER') or platform.processor(),
       'os':platform.platform(),'logical_cpus':os.cpu_count(),'threads':threads(),'devices':{},'versions':versions()}
    try:
        import psutil
        d['ram_total']=psutil.virtual_memory().total
    except ImportError: pass
    try:
        for dev in core().available_devices:
            if dev.split('.')[0] not in ('CPU','GPU'): continue
            info={}
            for name in ('FULL_DEVICE_NAME','DEVICE_UUID','DEVICE_ARCHITECTURE','DRIVER_VERSION'):
                try: info[name]=str(core().get_property(dev,name))
                except Exception: pass
            try: info['plugin_versions']={k:{'build':str(getattr(v,'build_number','')),'description':str(getattr(v,'description',''))} for k,v in core().get_versions(dev).items()}
            except Exception: pass
            d['devices'][dev]=info
    except Exception: pass
    # Windows driver build is not exposed by every OV plugin. Query once, offline/local.
    if os.name=='nt':
        try:
            import subprocess
            r=subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-Command',
                'Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion | ConvertTo-Json -Compress'],
                capture_output=True,text=True,timeout=10,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
            if r.returncode==0: d['display_drivers']=json.loads(r.stdout)
        except Exception: pass
    return d


def hardware_id():
    return hashlib.sha256(json.dumps(hardware(),sort_keys=True).encode()).hexdigest()


@lru_cache(maxsize=128)
def _hash(path,size,mtime_ns):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''): h.update(b)
    return h.hexdigest()


def digest(path):
    p=Path(path); st=p.stat()
    return _hash(str(p.resolve()),st.st_size,st.st_mtime_ns)


def sources(key): return {p:digest(WEIGHTS/p) for p in SOURCES[key]}


def shape_key(key,shapes):
    if key not in SOURCES: raise ValueError('Unknown V4 graph')
    return key+'__'+'_'.join('x'.join(str(int(x)) for x in s) for s in shapes)


def folder(key,shapes): return ROOT/'graphs'/shape_key(key,shapes)/hardware_id()


def check_graph(graph):
    import openvino as ov
    # Reject reduced-precision constant and floating tensor types, including quantized graphs.
    for op in graph.get_ops():
        if op.get_type_name() in ('FakeQuantize','FakeConvert'):
            raise ValueError('Quantized graph is not permitted')
        for out in op.outputs():
            t=out.get_element_type()
            if t in (ov.Type.f16,ov.Type.bf16) or (op.get_type_name()=='Constant' and str(t) in ("<Type: 'int8_t'>","<Type: 'uint8_t'>","<Type: 'int4_t'>","<Type: 'uint4_t'>")):
                raise ValueError('Reduced precision graph tensor: '+str(t))
    for port in graph.inputs:
        if port.get_element_type()!=ov.Type.f32: raise ValueError('Expected FP32 input')
    for port in graph.outputs:
        if port.get_element_type()!=ov.Type.f32: raise ValueError('Expected FP32 output')


def compile_graph(path,device,cache=True):
    import openvino as ov
    graph=core().read_model(str(path)); check_graph(graph)
    cfg={'PERFORMANCE_HINT':'LATENCY','EXECUTION_MODE_HINT':'ACCURACY',
         'INFERENCE_PRECISION_HINT':ov.Type.f32,'NUM_STREAMS':'1'}
    if device.split('.')[0]=='CPU': cfg['INFERENCE_NUM_THREADS']=threads()
    if cache:
        cache_dir=ROOT/'compiled'/hardware_id()/device
        cache_dir.mkdir(parents=True,exist_ok=True); cfg['CACHE_DIR']=str(cache_dir)
    try: compiled=core().compile_model(graph,device,cfg)
    except Exception:
        if 'CACHE_DIR' not in cfg: raise
        LOG.warning('V4 cache unavailable; retry compile without disk cache')
        cfg.pop('CACHE_DIR'); compiled=core().compile_model(graph,device,cfg)
    if str(compiled.get_property('INFERENCE_PRECISION_HINT')) not in ("<Type: 'float32'>",'f32','float32'):
        raise ValueError('Runtime did not report FP32 precision hint')
    return compiled


def invoke(compiled,arrays):
    import numpy as np
    result=compiled([np.ascontiguousarray(a) for a in arrays])
    return tuple(np.array(result[p],copy=True) for p in compiled.outputs)


def clear_sessions():
    _SESSIONS.clear(); gc.collect()


def memory_available():
    try:
        import psutil
        return psutil.virtual_memory().available
    except ImportError: return None


def select_candidates(meta,selected='auto'):
    candidates=[]
    for dev,v in meta.get('devices',{}).items():
        if not v.get('verified') or not all(m.get('pass') for m in v.get('metrics',[])) or len(v.get('metrics',[]))<2: continue
        if v.get('precision')!='f32' or not isinstance(v.get('median_ms'),(float,int)): continue
        if selected!='auto' and dev.split('.')[0]!=selected.upper(): continue
        candidates.append((v['median_ms'],dev))
    candidates.sort()
    if selected=='auto':
        # Native wins if advantage <5%; prefer CPU over GPU when within 15% of fastest.
        baseline=meta.get('native_cpu_ms',0)
        candidates=[x for x in candidates if x[0]<baseline*.95]
        if candidates:
            first=candidates[0][0]
            cpu=next((x for x in candidates if x[1]=='CPU' and x[0]<=1.15*first),None)
            if cpu: candidates.remove(cpu); candidates.insert(0,cpu)
    return [x[1] for x in candidates]


def _manifest(key,shapes):
    base=folder(key,shapes); file=base/'manifest.json'
    if not file.is_file(): return None,base
    meta=json.loads(file.read_text(encoding='utf-8'))
    if (meta.get('schema')!=SCHEMA or meta.get('key')!=key or meta.get('shapes')!=[list(s) for s in shapes]
        or meta.get('hardware_id')!=hardware_id() or meta.get('sources')!=sources(key) or meta.get('precision')!='FP32'):
        return None,base
    if set(meta.get('files',{}))!={'model.xml','model.bin'}: return None,base
    for name,sha in meta['files'].items():
        if digest(base/name)!=sha: return None,base
    return meta,base


def eligible(key,shapes):
    if mode()=='off' or native_cuda_priority(): return False
    try:
        meta,_=_manifest(key,shapes)
        return bool(meta and select_candidates(meta,mode()))
    except Exception: return False


def try_arrays(key,*arrays):
    import numpy as np
    selected=mode()
    if selected=='off' or any(a.dtype!=np.float32 for a in arrays) or native_cuda_priority(): return None
    shapes=[list(a.shape) for a in arrays]
    with LOCK:
        try: meta,base=_manifest(key,shapes)
        except Exception as e:
            LOG.warning('V4 invalid manifest %s; native fallback: %s',key,e); return None
        if meta is None: return None
        for dev in select_candidates(meta,selected):
            sig=(str(base),meta['files']['model.xml'],meta['files']['model.bin'],dev)
            if sig in _DISABLED: continue
            try:
                if dev not in hardware()['devices']: continue
                compiled=_SESSIONS.pop(sig,None)
                if compiled is None:
                    available=memory_available()
                    if available is not None and available<env_int('AI_V4_MIN_FREE_MB',1024,256,8192)*1024**2:
                        clear_sessions(); available=memory_available()
                        if available is not None and available<env_int('AI_V4_MIN_FREE_MB',1024,256,8192)*1024**2: continue
                    while len(_SESSIONS)>=env_int('AI_V4_MAX_SESSIONS',2,1,4):
                        _SESSIONS.popitem(last=False); gc.collect()
                    compiled=compile_graph(base/'model.xml',dev)
                result=invoke(compiled,arrays)
                expected=meta['output_shapes']
                if len(result)!=len(expected) or any(a.dtype!=np.float32 or list(a.shape)!=s or not np.isfinite(a).all() for a,s in zip(result,expected)):
                    raise ValueError('Invalid FP32 graph result')
                _SESSIONS[sig]=compiled
                LOG.info('V4 %s OpenVINO %s FP32',key,dev)
                return result
            except Exception as e:
                _SESSIONS.pop(sig,None); _DISABLED.add(sig); gc.collect()
                LOG.warning('V4 %s %s failed; try other verified device/native: %s',key,dev,e)
        return None


def tensor(key,original,*inputs):
    import torch
    # Don't transfer CUDA tensors to host in automatic CUDA mode.
    if mode()=='off' or native_cuda_priority() or any(t.dtype!=torch.float32 for t in inputs): return original(*inputs)
    result=try_arrays(key,*[t.detach().cpu().numpy() for t in inputs])
    if result is None: return original(*inputs)
    out=tuple(torch.from_numpy(a).to(device=inputs[0].device) for a in result)
    return out[0] if len(out)==1 else out


def wrap_network(network,key):
    # Keep native weights and module methods intact (facexlib calls its own helpers).
    if mode()=='off' or getattr(network,'_lumina_v4_wrapped',False): return network
    original=network.forward
    def forward(x,*args,**kwargs):
        if args or kwargs: return original(x,*args,**kwargs)
        result=tensor(key,original,x)
        if key=='retinaface' or key=='parsenet': return result
        return result
    network.forward=forward; network._lumina_v4_wrapped=True
    return network


def wrap_gfpgan(network):
    if mode()=='off' and not fixed_noise(): return network
    original=network.forward
    def forward(x,*args,**kwargs):
        if not fixed_noise() or args or kwargs.get('return_rgb',True) or kwargs.get('return_latents',False) or kwargs.get('weight',.5)!=.5:
            return original(x,*args,**kwargs)
        kwargs['randomize_noise']=False
        result=tensor('gfpgan_fixed',lambda z:original(z,**kwargs)[0],x)
        return result,[]
    network.forward=forward
    return network


def ort_session(path):
    import onnxruntime as ort
    options=ort.SessionOptions(); options.intra_op_num_threads=threads(); options.inter_op_num_threads=1
    options.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL
    return ort.InferenceSession(str(path),sess_options=options,providers=['CPUExecutionProvider'])


_FAMILIES={'selection':[('processors.selection','_sam_predictor')],
           'upscale':[('models.realesrgan.loader','model_for')],
           'background':[('models.birefnet.loader','load')],
           'restore':[('processors.face','_restorer')],
           'face':[('models.face_parsing.loader','load'),('processors.landmarks','_detector'),('processors.face_regions','_cached_face')],
           'lama':[('processors.lama','_model')]}


def family_for(op):
    return {'smart-selection':'selection','upscale':'upscale','remove-background':'background','replace-background':'background',
            'face-restore':'restore','makeup':'face','face-parsing':'face','remove-object':'lama','inpaint':'lama'}.get(op)


def _evict(family):
    for module,name in _FAMILIES.get(family,[]):
        fn=getattr(sys.modules.get(module),name,None); clear=getattr(fn,'cache_clear',None)
        if clear: clear()
    clear_sessions()
    try:
        import torch
        if torch.cuda.is_available(): torch.cuda.empty_cache()
    except Exception: pass


def job(family,fn,*args,**kwargs):
    global _ACTIVE
    with LOCK:
        if getattr(_LOCAL,'depth',0): return fn(*args,**kwargs)
        _LOCAL.depth=1
        try:
            configure()
            if family is not None and family!=_ACTIVE:
                _evict(_ACTIVE); _ACTIVE=family
            started=time.perf_counter()
            try: return fn(*args,**kwargs)
            finally: LOG.info('V4 job %s elapsed %.3fs',family,time.perf_counter()-started)
        finally: _LOCAL.depth=0


def serialized(family):
    from functools import wraps
    def decorate(fn):
        @wraps(fn)
        def wrapper(*args,**kwargs): return job(family,fn,*args,**kwargs)
        return wrapper
    return decorate
