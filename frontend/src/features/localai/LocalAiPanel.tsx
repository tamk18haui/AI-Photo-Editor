/* LUMINA_UI_V6 */
import { useEffect, useRef, useState } from 'react';
import { localAiApi } from '../../services/localAiApi';
import type { LocalAiJob,LocalAiOperation,UpscaleMode } from '../../services/localAiApi';
import BeforeAfterCompare from './BeforeAfterCompare';
import './local-ai-panel.css';
const LABELS: Record<LocalAiOperation,string> = {upscale2:'Nâng cấp ảnh 2×',upscale4:'Nâng cấp ảnh 4×',removeBg:'Xóa nền trong suốt',denoise:'Khử nhiễu',enhance:'Tăng chất lượng ảnh',faceRestore:'Phục hồi khuôn mặt'};
export default function LocalAiPanel({operation,projectId,assetId,sourceUrl,disabled,onApply}:{
  operation:LocalAiOperation;projectId:number;assetId:number|null;sourceUrl:string|null;disabled:boolean;onApply:(job:LocalAiJob)=>Promise<void>
}) {
  const [job,setJob]=useState<LocalAiJob|null>(null);
  const [submitting,setSubmitting]=useState(false);
  const [applying,setApplying]=useState(false);
  const [error,setError]=useState('');
  const [startedAt,setStartedAt]=useState<number|null>(null);
  const [elapsed,setElapsed]=useState(0);
  const [upscaleMode,setUpscaleMode]=useState<UpscaleMode>('fast');
  const [compareSource,setCompareSource]=useState<string|null>(null);
  const [compareOpen,setCompareOpen]=useState(false);
  const shownCompareJob=useRef<number|null>(null);
  const jobId=job?.jobId;
  const jobStatus=job?.status;
  useEffect(()=>{
    if(!jobId || !jobStatus || !['QUEUED','RUNNING'].includes(jobStatus))return;
    let cancelled=false; let busy=false;
    const timer=window.setInterval(async()=>{
      if(busy || cancelled)return;busy=true;
      try {const latest=await localAiApi.job(jobId);if(!cancelled)setJob(latest);}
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
       || (operation!=='upscale2' && operation!=='upscale4')
       || shownCompareJob.current===job.jobId)return;
    shownCompareJob.current=job.jobId;
    setCompareOpen(true);
  },[job,compareSource,operation]);
  const run=async()=>{
    if(!assetId || disabled || submitting || applying)return;
    setSubmitting(true);setError('');setJob(null);setElapsed(0);setStartedAt(Date.now());
    setCompareOpen(false);setCompareSource(sourceUrl);
    try {const accepted=await localAiApi.start(operation,projectId,assetId,upscaleMode);setJob(await localAiApi.job(accepted.jobId));}
    catch(e){console.error('Local AI submit',e);setError('Chưa thể bắt đầu xử lý ảnh. Vui lòng thử lại.');}
    finally{setSubmitting(false)}
  };
  const apply=async()=>{
    if(!job || job.status!=='COMPLETED' || !job.resultAssetId)return;
    setApplying(true);setError('');
    try{await onApply(job);setCompareOpen(false)}
    catch(e){console.error('Local AI apply',e);setError(e instanceof Error?e.message:'Áp dụng AI thất bại. Chưa thay ảnh hiện tại.');}
    finally{setApplying(false)}
  };
  const working=!!job&&['QUEUED','RUNNING'].includes(job.status);
  const knownPercent=job&&typeof job.progress==='number'&&Number.isFinite(job.progress)&&job.progress>0?Math.max(0,Math.min(100,job.progress)):null;
  return <section className="n1-local-ai">
    <strong>{LABELS[operation]}</strong>
    <p>Xem trước kết quả rồi áp dụng vào lớp ảnh đang chọn.</p>
    {operation==='upscale4'&&<label>Chế độ nâng cấp ảnh
      <select value={upscaleMode} onChange={event=>setUpscaleMode(event.target.value as UpscaleMode)}
        disabled={submitting||applying||!!job&&['QUEUED','RUNNING'].includes(job.status)}>
        <option value="fast">Nhanh</option>
        <option value="quality">Chất lượng cao</option>
      </select>
      <small>{upscaleMode==='fast'
        ? 'Ưu tiên tốc độ xử lý.'
        : 'Ưu tiên chi tiết; có thể mất nhiều thời gian hơn.'}</small>
    </label>}
    <button type="button" disabled={!assetId||disabled||submitting||applying||working} onClick={()=>void run()}>{submitting?'Đang chuẩn bị…':working?'Đang xử lý ảnh…':LABELS[operation]}</button>
    {!assetId&&<p className="n1-local-warning">Hãy chọn ảnh để bắt đầu.</p>}
    {job&&<div className="n1-local-status" aria-live="polite">
      <b>{job.status==='QUEUED'?'Đang xếp hàng':job.status==='RUNNING'?'Đang xử lý':job.status==='COMPLETED'?'Hoàn tất':job.status==='FAILED'?'Thất bại':job.status}</b>
      <small>{working?'Đang xử lý ảnh của bạn…':job.status==='COMPLETED'?'Kết quả đã sẵn sàng.':job.status==='FAILED'?'Vui lòng thử lại.':''} {knownPercent!==null?`· ${knownPercent}%`:''}</small>
      {working ? <progress max={100} value={knownPercent===null?undefined:knownPercent} aria-label="Tiến độ xử lý ảnh"/>
        : <progress max={100} value={job.status==='COMPLETED'?100:0}/>}
      {working&&<small>Thời gian xử lý {Math.floor(elapsed/60)} phút {elapsed%60} giây. {knownPercent===null?'Thời gian phụ thuộc kích thước ảnh.':''}</small>}
      {job.status==='FAILED'&&<p className="n1-local-warning">Không thể xử lý ảnh. <span title={job.errorCode||job.error||''}>Vui lòng thử lại.</span></p>}
      {job.status==='FAILED'&&job.errorCode==='MODEL_WEIGHTS_MISSING'&&
        <p className="n1-local-warning">Thiếu model nhanh. Tải realesr-general-x4v3.pth theo hướng dẫn trong ZIP hoặc chọn chế độ Chất lượng cao.</p>}
      {job.status==='COMPLETED'&&job.resultAssetId&&<>
        {job.resultUrl&&<img className="n1-local-preview" src={job.resultUrl} alt="Xem trước kết quả Local AI"/>}
        {(operation==='upscale2'||operation==='upscale4')&&compareSource&&job.resultUrl&&
          <button type="button" className="n1-local-compare-button" onClick={()=>setCompareOpen(true)}>
            Kéo thanh so sánh Trước / Sau
          </button>}
        <button type="button" onClick={()=>void apply()} disabled={applying||disabled}>{applying?'Đang áp dụng…':'Áp dụng kết quả'}</button>
      </>}
    </div>}
    {error&&<p className="n1-local-warning" role="alert">{error}</p>}
    {compareOpen&&compareSource&&job?.status==='COMPLETED'&&job.resultUrl&&
      <BeforeAfterCompare beforeUrl={compareSource} afterUrl={job.resultUrl}
        isApplying={applying} onClose={()=>setCompareOpen(false)} onApply={()=>void apply()}/>}
  </section>;
}
