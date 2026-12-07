import numpy as np
from core import hybrid_runtime as rt
from core.hybrid_roi import crop_box
from tools.hybrid_prepare import compare


def result(ms,verified=True):
    return {'verified':verified,'metrics':[{'pass':True},{'pass':True}], 'precision':'f32','median_ms':ms}


def test_selector_prefers_cpu_when_close():
    m={'native_cpu_ms':1500,'devices':{'CPU':result(373),'GPU':result(332)}}
    assert rt.select_candidates(m)==['CPU','GPU']


def test_selector_excludes_failed_and_slow():
    m={'native_cpu_ms':115,'devices':{'CPU':result(136),'GPU':result(54,False)}}
    assert rt.select_candidates(m)==[]


def test_selector_gpu_verified():
    m={'native_cpu_ms':693,'devices':{'CPU':result(455),'GPU':result(208)}}
    assert rt.select_candidates(m)==['GPU','CPU']


def test_selector_no_mixed_precision():
    v=result(1); v['precision']='f16'
    assert not rt.select_candidates({'native_cpu_ms':100,'devices':{'GPU':v}})


def test_selector_rejects_missing_metrics():
    v=result(1); v['metrics']=[]
    assert not rt.select_candidates({'native_cpu_ms':100,'devices':{'GPU':v}})


def test_graph_disabled(monkeypatch):
    monkeypatch.setenv('AI_V4_RUNTIME','off')
    assert rt.try_arrays('esr_x2',np.zeros((1,3,144,144),np.float32)) is None


def test_unverified_shape_native_fallback(monkeypatch,tmp_path):
    monkeypatch.setenv('AI_V4_RUNTIME','auto'); monkeypatch.setattr(rt,'native_cuda_priority',lambda:False)
    monkeypatch.setattr(rt,'_manifest',lambda *a:(None,tmp_path))
    assert rt.try_arrays('lama',np.zeros((1,3,8,8),np.float32)) is None


def test_roi_no_resize_and_bounds():
    m=np.zeros((800,1000),np.float32); m[30:70,50:90]=1
    a,b,c,d=crop_box(m)
    assert (c-a,d-b)==(512,512) and a==b==0 and m[b:d,a:c].sum()==m.sum()
    m[:600,:600]=1; assert crop_box(m) is None


def test_compare_face_labels():
    a=np.ones((1,19,4,4),np.float32); a[:,2]=3
    assert compare('face_parsing',(a,),(a.copy(),))['pass']
    b=a.copy(); b[:,3]=4
    assert not compare('face_parsing',(a,),(b,))['pass']


def test_compare_rejects_nonfinite_and_wrong_shape():
    a=np.zeros((1,3,4,4),np.float32); b=a.copy(); b[0,0,0,0]=np.nan
    assert not compare('esr_x2',(a,),(b,))['pass']
    assert not compare('esr_x2',(a,),(a[:,:,:2],))['pass']


def test_manifest_hash_mismatch(monkeypatch,tmp_path):
    import json
    monkeypatch.setattr(rt,'folder',lambda *a:tmp_path)
    monkeypatch.setattr(rt,'hardware_id',lambda:'test')
    monkeypatch.setattr(rt,'sources',lambda key:{'w':'h'})
    (tmp_path/'model.xml').write_text('graph'); (tmp_path/'model.bin').write_bytes(b'weights')
    m={'schema':rt.SCHEMA,'key':'esr_x2','shapes':[[1,3,8,8]],'hardware_id':'test','sources':{'w':'h'},'precision':'FP32','files':{'model.xml':rt.digest(tmp_path/'model.xml'),'model.bin':rt.digest(tmp_path/'model.bin')}}
    (tmp_path/'manifest.json').write_text(json.dumps(m))
    assert rt._manifest('esr_x2',[[1,3,8,8]])[0] is not None
    (tmp_path/'model.bin').write_bytes(b'corrupted')
    assert rt._manifest('esr_x2',[[1,3,8,8]])[0] is None


def test_failed_gpu_falls_back_to_verified_cpu(monkeypatch,tmp_path):
    monkeypatch.setenv('AI_V4_RUNTIME','auto'); monkeypatch.setattr(rt,'native_cuda_priority',lambda:False)
    monkeypatch.setattr(rt,'hardware',lambda:{'devices':{'CPU':{},'GPU':{}}}); monkeypatch.setattr(rt,'memory_available',lambda:16*1024**3)
    rt._SESSIONS.clear(); rt._DISABLED.clear()
    m={'native_cpu_ms':100,'devices':{'CPU':result(50),'GPU':result(10)},'files':{'model.xml':'a','model.bin':'b'},'output_shapes':[[1,3,8,8]]}
    monkeypatch.setattr(rt,'_manifest',lambda *a:(m,tmp_path))
    called=[]
    def compile_mock(path,dev):
        called.append(dev)
        if dev=='GPU': raise RuntimeError('simulated GPU failure')
        return dev
    monkeypatch.setattr(rt,'compile_graph',compile_mock); monkeypatch.setattr(rt,'invoke',lambda s,a:(a[0].copy(),))
    a=np.zeros((1,3,8,8),np.float32)
    try:
        assert np.array_equal(rt.try_arrays('esr_x2',a)[0],a)
        assert np.array_equal(rt.try_arrays('esr_x2',a)[0],a)
        assert called==['GPU','CPU']
    finally: rt._SESSIONS.clear(); rt._DISABLED.clear()
