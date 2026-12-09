/* LUMINA_V64_CLEAN_WORKSPACE */
/* LUMINA_UI_V6 */
import { useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Clock3, LoaderCircle, ScanLine } from 'lucide-react';
import { localAiApi } from '../../services/localAiApi';
import type { LocalAiJob,LocalAiOperation } from '../../services/localAiApi';
import type { CanvasComparison } from './CanvasCompare';
import { useImageDimensions } from './CanvasCompare';
import './local-ai-panel.css';
const LABELS: Record<LocalAiOperation,string> = {upscale2:'Làm nét ảnh AI',removeBg:'Xóa nền trong suốt',denoise:'Khử nhiễu',enhance:'Căn chỉnh tự động',faceRestore:'Phục hồi khuôn mặt'};
export default function LocalAiPanel({operation,projectId,assetId,sourceUrl,disabled,onApply,onComparison}:{
  operation:LocalAiOperation;projectId:number;assetId:number|null;sourceUrl:string|null;disabled:boolean;onApply:(job:LocalAiJob)=>Promise<void>;onComparison?:(value:CanvasComparison|null)=>void
}) {
  const [job,setJob]=useState<LocalAiJob|null>(null);
  const [submitting,setSubmitting]=useState(false);
  const [applying,setApplying]=useState(false);
  const [error,setError]=useState('');
  const [startedAt,setStartedAt]=useState<number|null>(null);
  const [elapsed,setElapsed]=useState(0);
  const [compareSource,setCompareSource]=useState<string|null>(null);
  const [compareOpen,setCompareOpen]=useState(false);
  const [failedPreview, setFailedPreview] = useState('');
  const shownCompareJob=useRef<number|null>(null);
  const dimensions=useImageDimensions(sourceUrl);
  const resultDimensions=useImageDimensions(job?.resultUrl ?? null, setFailedPreview);
  const jobId=job?.jobId;
  const jobStatus=job?.status;
  useEffect(()=>{
    if(!jobId || !jobStatus || !['QUEUED','RUNNING'].includes(jobStatus))return;
    let cancelled=false; let busy=false;
    const timer=window.setInterval(async()=>{
      if(busy || cancelled)return;busy=true;
      try {const latest=await localAiApi.job(jobId);if(!cancelled){setJob(latest);setError('');}}
      catch {if(!cancelled)setError('Chưa cập nhật được tiến trình. Vui lòng kiểm tra kết nối.');}
      finally {busy=false;}
    },1800);
    return ()=>{cancelled=true;window.clearInterval(timer)};
  },[jobId,jobStatus]);
  useEffect(()=>{
    if(!startedAt || !jobStatus || !['QUEUED','RUNNING'].includes(jobStatus))return;
    const tick=()=>setElapsed(Math.floor((Date.now()-startedAt)/1000));tick();
    const timer=window.setInterval(tick,1000);return ()=>window.clearInterval(timer);
  },[startedAt,jobStatus]);
  useEffect(()=>{
    if(!job || job.status!=='COMPLETED' || !job.resultUrl || !compareSource
       || shownCompareJob.current===job.jobId)return;
    shownCompareJob.current=job.jobId;
    setCompareOpen(true);
  },[job,compareSource,operation]);
  useEffect(()=>{onComparison?.(compareOpen&&compareSource&&job?.status==='COMPLETED'&&job.resultUrl&&assetId&&job.projectId===projectId?{assetId,beforeUrl:compareSource,afterUrl:job.resultUrl,operation}:null);return()=>onComparison?.(null);},[compareOpen,compareSource,job,assetId,projectId,operation,onComparison]);
  const run=async()=>{
    if(!assetId || disabled || submitting || applying)return;
    shownCompareJob.current = null;
    setSubmitting(true);setError('');setFailedPreview('');setJob(null);setElapsed(0);setStartedAt(Date.now());
    setCompareOpen(false);setCompareSource(sourceUrl);
    try {const accepted=await localAiApi.start(operation,projectId,assetId);setJob(await localAiApi.job(accepted.jobId));}
    catch(e){console.error('Local AI submit',e);setError('Chưa thể bắt đầu xử lý ảnh. Vui lòng thử lại.');}
    finally{setSubmitting(false)}
  };
  const apply=async()=>{
    if(!job || job.status!=='COMPLETED' || !job.resultAssetId)return;
    setApplying(true);setError('');
    try{if(job.projectId!==projectId)throw Error('Kết quả không thuộc dự án.');await onApply(job);setCompareOpen(false);setJob(null);setCompareSource(null)}
    catch(e){console.error('Local AI apply',e);setError(e instanceof Error?e.message:'Áp dụng AI thất bại. Chưa thay ảnh hiện tại.');}
    finally{setApplying(false)}
  };
  const working=!!job&&['QUEUED','RUNNING'].includes(job.status);
  const complete = job?.status === 'COMPLETED';
  const failed = job?.status === 'FAILED' || job?.status === 'CANCELLED';
  const previewFailed = !!job?.resultUrl && failedPreview === job.resultUrl;
  const loadingPreview = complete && !!job?.resultUrl && !previewFailed && !resultDimensions;
  const state = applying ? 'applying' : loadingPreview ? 'preview' : complete ? 'complete' : failed ? 'failed' : working || submitting ? 'busy' : 'idle';
  const knownPercent=job?.status==='RUNNING'&&typeof job.progress==='number'&&Number.isFinite(job.progress)&&job.progress>0?Math.max(0,Math.min(100,job.progress)):null;
  return <section className="n1-local-ai v9-ai-panel" aria-label={LABELS[operation]} data-state={state}>
    {operation==='upscale2'&&dimensions&&<div className="v7-resolution-pair"><div><small>Ảnh gốc</small><b>{dimensions.w} × {dimensions.h} px</b></div><span aria-hidden="true">→</span><div><small>{resultDimensions ? 'Kết quả · 2×' : 'Dự kiến · 2×'}</small><b>{resultDimensions?.w ?? dimensions.w * 2} × {resultDimensions?.h ?? dimensions.h * 2} px</b></div></div>}
    {!working&&<button type="button" className="v7-ai-run" aria-busy={submitting} disabled={!assetId||disabled||submitting||applying} onClick={()=>void run()}>{submitting?'Đang chuẩn bị…':complete?'Xử lý lại':LABELS[operation]}</button>}
    {!assetId&&<p className="n1-local-warning">Hãy chọn ảnh để bắt đầu.</p>}
    {job&&<div className="n1-local-status">
      <div className="v9-ai-status-label" role="status">
        {applying || loadingPreview || working ? <LoaderCircle className="v9-ai-spinner" size={17} /> : complete ? <CircleCheck size={17} /> : <CircleAlert size={17} />}
        <b>{applying ? 'Đang áp dụng vào lớp' : loadingPreview ? 'Đang tải bản xem trước' : job.status === 'QUEUED' ? 'Đang xếp hàng' : working ? 'Đang xử lý ảnh' : complete ? 'Kết quả sẵn sàng' : job.status === 'CANCELLED' ? 'Tác vụ đã hủy' : 'Xử lý thất bại'}</b>
        {knownPercent !== null && <small>{knownPercent}%</small>}
      </div>
      {working && <progress max={100} value={knownPercent===null?undefined:knownPercent} aria-label="Tiến độ xử lý ảnh"/>}
      {working&&<small className="v9-ai-elapsed"><Clock3 size={13} /> {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</small>}
      {previewFailed && <small className="n1-local-warning">Không tải được bản xem trước. Hãy thử xử lý lại.</small>}
      {job.status==='FAILED'&&<p className="n1-local-warning">Không thể xử lý ảnh. <span title={job.errorCode||job.error||''}>Vui lòng thử lại.</span></p>}
      {job.status==='FAILED'&&job.errorCode==='MODEL_WEIGHTS_MISSING'&&
        <p className="n1-local-warning">Thiếu model AI cần thiết. Kiểm tra model và hướng dẫn cài đặt của dự án.</p>}
      {job.status==='COMPLETED'&&job.resultAssetId&&<>
        {compareSource&&job.resultUrl&&
          <button type="button" className="n1-local-compare-button" aria-pressed={compareOpen} onClick={()=>setCompareOpen(v=>!v)}>
            <ScanLine size={14} /> {compareOpen?'Đóng so sánh':'So sánh trước / sau'}
          </button>}
        <div className="v7-action-row"><button type="button" className="v7-secondary" disabled={applying} onClick={()=>{setCompareOpen(false);setJob(null);setCompareSource(null)}}>Hủy</button><button type="button" onClick={()=>void apply()} disabled={applying||disabled}>{applying?'Đang áp dụng…':'Áp dụng'}</button></div>
      </>}
    </div>}
    {error&&<p className="n1-local-warning" role="alert">{error}</p>}
  </section>;
}
// LUMINA_V53_X2_ONLY
