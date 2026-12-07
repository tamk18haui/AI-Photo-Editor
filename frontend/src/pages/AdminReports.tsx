import { useEffect, useState } from 'react';
import axios from 'axios';
import { BarChart3, CalendarDays, Download, Printer, RefreshCw } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { makeWorkbook } from './report-xlsx';
import type { Cell, Sheet } from './report-xlsx';
import './admin-reports.css';

type Daily = {day:string;signups:number;projects:number;assets:number;assetBytes:number;jobs:number;completed:number;failed:number;cancelled:number;pending:number;requests:number;activeUsers:number;saves:number;audit:number};
type AiType = {provider:string;type:string;jobs:number;completed:number;failed:number;cancelled:number;pending:number;avgSeconds:number|null};
type Snapshot = {users:number;active:number;blocked:number;admins:number;free:number;premiumActive:number;premiumExpired:number;projects:number;assets:number;assetBytes:number};
type Report = {from:string;to:string;zone:string;generatedAt:string;snapshot:Snapshot;totals:Daily;daily:Daily[];aiTypes:AiType[];auditActions:{action:string;count:number}[]};
type Section = 'all'|'users'|'projects'|'ai'|'activity'|'audit';
const sections:Record<Section,string>={all:'Báo cáo tổng hợp',users:'Người dùng',projects:'Dự án & lưu trữ',ai:'Hoạt động AI',activity:'Hoạt động hệ thống',audit:'Nhật ký quản trị'};
type Column={key:Exclude<keyof Daily,'day'>;label:string;group:Exclude<Section,'all'>};
const columns:Column[]=[{key:'signups',label:'Đăng ký',group:'users'},{key:'projects',label:'Dự án mới',group:'projects'},{key:'assets',label:'Tệp mới',group:'projects'},{key:'assetBytes',label:'Dung lượng (byte)',group:'projects'},{key:'jobs',label:'AI tổng',group:'ai'},{key:'completed',label:'AI thành công',group:'ai'},{key:'failed',label:'AI lỗi',group:'ai'},{key:'cancelled',label:'AI hủy',group:'ai'},{key:'pending',label:'AI đang chờ/chạy',group:'ai'},{key:'requests',label:'Yêu cầu API',group:'activity'},{key:'activeUsers',label:'Người dùng API',group:'activity'},{key:'saves',label:'Lượt lưu',group:'activity'},{key:'audit',label:'Lượt quản trị',group:'audit'}];
const nf=(n:number)=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(n);
const fmtBytes=(n:number)=>n>=1073741824?`${nf(n/1073741824)} GiB`:n>=1048576?`${nf(n/1048576)} MiB`:n>=1024?`${nf(n/1024)} KiB`:`${nf(n)} B`;
const date=(s:string)=>s.split('-').reverse().join('/');
const iso=(days=0)=>{const d=new Date();d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
const types:Record<string,string>={ACCOUNT_ROLE:'Phân quyền',ACCOUNT_STATUS:'Khóa/mở khóa',SUBSCRIPTION_PLAN:'Đổi gói dịch vụ'};
const relevant=(section:Section,group:Exclude<Section,'all'>)=>section==='all'||section===group;
function download(data:Uint8Array<ArrayBuffer>,name:string){const url=URL.createObjectURL(new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);}
const note='Số liệu theo UTC, tính trên bản ghi hiện còn trong MySQL. Dự án/ảnh/lịch sử đã xóa không được tính. Trạng thái AI là trạng thái hiện tại của các job tạo trong kỳ. API chỉ đếm yêu cầu đã xác thực, không phải lượt xem trang. Gói dịch vụ không phải doanh thu.';
function metrics(r:Report,s:Section):{label:string;value:string|number;group:Exclude<Section,'all'>;raw?:number}[]{const t=r.totals, c=r.snapshot, terminal=t.completed+t.failed;return [
  {label:'Tổng tài khoản hiện tại',value:c.users,group:'users'},{label:'Tài khoản đang mở',value:c.active,group:'users'},{label:'Tài khoản bị khóa',value:c.blocked,group:'users'},{label:'Quản trị viên',value:c.admins,group:'users'},{label:'Gói Free hiện tại',value:c.free,group:'users'},{label:'Premium còn hạn',value:c.premiumActive,group:'users'},{label:'Premium hết hạn / thiếu hạn',value:c.premiumExpired,group:'users'},{label:'Đăng ký trong kỳ',value:t.signups,group:'users'},
  {label:'Dự án hiện có',value:c.projects,group:'projects'},{label:'Tệp hiện có',value:c.assets,group:'projects'},{label:'Dung lượng hiện có',value:fmtBytes(c.assetBytes),raw:c.assetBytes,group:'projects'},{label:'Dự án tạo trong kỳ',value:t.projects,group:'projects'},{label:'Tệp tạo trong kỳ',value:t.assets,group:'projects'},{label:'Dung lượng tệp tạo trong kỳ',value:fmtBytes(t.assetBytes),raw:t.assetBytes,group:'projects'},
  {label:'AI tạo trong kỳ',value:t.jobs,group:'ai'},{label:'AI hoàn thành',value:t.completed,group:'ai'},{label:'AI thất bại',value:t.failed,group:'ai'},{label:'AI đã hủy',value:t.cancelled,group:'ai'},{label:'AI đang chờ/chạy',value:t.pending,group:'ai'},{label:'Tỷ lệ thành công (hoàn thành + lỗi)',value:terminal?`${nf(100*t.completed/terminal)}%`:'Chưa có dữ liệu',group:'ai'},
  {label:'API trong kỳ',value:t.requests,group:'activity'},{label:'Người dùng API khác nhau',value:t.activeUsers,group:'activity'},{label:'Lượt lưu Editor trong kỳ',value:t.saves,group:'activity'},
  {label:'Thao tác quản trị trong kỳ',value:t.audit,group:'audit'}
].filter(m=>relevant(s,m.group as Exclude<Section,'all'>)) as {label:string;value:string|number;group:Exclude<Section,'all'>;raw?:number}[];}
function makeReportSheets(r:Report,s:Section):Sheet[]{
  const groups=columns.filter(c=>relevant(s,c.group));
  const summary:Cell[][]=[['Chỉ tiêu','Giá trị'],['Loại báo cáo',sections[s]],['Từ ngày (UTC)',r.from],['Đến ngày (UTC)',r.to],['Tạo lúc',r.generatedAt],...metrics(r,s).map(m=>[m.label+(m.raw!==undefined?' (byte)':''),m.raw??m.value]),['Ghi chú',note]];
  const sheets:Sheet[]=[{name:'Tổng hợp',rows:summary}];
  // Split daily data into thematic sheets to keep each export readable.
  for(const g of ['users','projects','ai','activity','audit'] as const){if(!relevant(s,g))continue;const cc=groups.filter(c=>c.group===g);sheets.push({name:`Ngày - ${sections[g]}`.slice(0,31),rows:[['Ngày UTC',...cc.map(c=>c.label)],...r.daily.map(d=>[d.day,...cc.map(c=>d[c.key])]),['Tổng kỳ',...cc.map(c=>r.totals[c.key])]]});}
  if(relevant(s,'ai'))sheets.push({name:'AI theo chức năng',rows:[['Provider','Chức năng','Tổng','Hoàn thành','Thất bại','Đã hủy','Chờ/chạy','TB xử lý (giây)'],...r.aiTypes.map(x=>[x.provider,x.type,x.jobs,x.completed,x.failed,x.cancelled,x.pending,x.avgSeconds]) ]});
  if(relevant(s,'audit'))sheets.push({name:'Loại thao tác quản trị',rows:[['Thao tác','Số lượt'],...r.auditActions.map(x=>[types[x.action]??x.action,x.count])]});
  return sheets;
}
function Trend({rows,field,label}:{rows:Daily[];field:Column['key'];label:string}){
  // Long periods are shown as consecutive groups of at most 31 buckets. Values are sums of additive counts.
  const step=Math.max(1,Math.ceil(rows.length/31));const bins=[] as {label:string;value:number;title:string}[];
  for(let i=0;i<rows.length;i+=step){const part=rows.slice(i,i+step);bins.push({label:part[0].day.slice(5),value:part.reduce((sum,d)=>sum+d[field],0),title:`${date(part[0].day)} – ${date(part[part.length-1].day)}`});}
  const max=Math.max(1,...bins.map(b=>b.value));
  return <section className="ar-chart"><h3>{label}</h3><p>{step===1?'Theo ngày UTC':`Mỗi cột gộp tối đa ${step} ngày liên tiếp (UTC)`}</p><svg viewBox="0 0 600 170" role="img" aria-label={label}>
    {[0,1,2,3,4].map(i=><g key={i}><line x1="65" x2="590" y1={135-i*28} y2={135-i*28} stroke="#dfe2eb"/><text x="60" y={138-i*28} textAnchor="end" fontSize="9" fill="#53566a">{nf(max*i/4)}</text></g>)}
    {bins.map((b,i)=>{const slot=525/Math.max(1,bins.length),x=65+i*slot,w=Math.max(2,slot*.72),h=112*b.value/max;return <g key={i}><title>{b.title}: {nf(b.value)}</title><rect x={x+(slot-w)/2} y={135-h} width={w} height={h} rx="2" fill="#6653c4"/>{(bins.length<=8||i%Math.ceil(bins.length/8)===0||i===bins.length-1)&&<text x={x+slot/2} y="151" fontSize="8" textAnchor="middle" fill="#53566a">{b.label}</text>}</g>;})}</svg></section>;
}
function DataTable({headers,rows}:{headers:string[];rows:Cell[][]}){return <div className="ar-table-wrap"><table className="ar-table"><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length?rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{typeof c==='number'?nf(c):c??'—'}</td>)}</tr>):<tr><td colSpan={headers.length}>Không có dữ liệu trong khoảng đã chọn.</td></tr>}</tbody></table></div>;}
export default function AdminReports({revision}:{revision:number}){
  const [from,setFrom]=useState(()=>iso(-6)),[to,setTo]=useState(()=>iso()),[section,setSection]=useState<Section>('all');
  const [requested,setRequested]=useState(()=>({from:iso(-6),to:iso(),seq:0}));const [data,setData]=useState<Report|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  useEffect(()=>{let active=true;setLoading(true);setData(null);setError('');const controller=new AbortController();
    apiClient.get<Report>('/admin/reports',{params:{from:requested.from,to:requested.to},signal:controller.signal}).then(({data:r})=>{if(active)setData(r);}).catch(e=>{if(active)setError(axios.isAxiosError(e)&&e.response?.status===403?'Không có quyền xem báo cáo.':'Không tải được báo cáo. Kiểm tra kết nối Backend và khoảng ngày.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;controller.abort();};
  },[requested,revision]);
  const valid=!!from&&!!to&&from>='1000-01-01'&&from<=to&&to<=iso()&&(Date.parse(to)-Date.parse(from))/86400000<=365;
  const dirty=from!==requested.from||to!==requested.to;
  const ready=!!data&&!loading&&!dirty;
  const preset=(n:number)=>{const f=iso(1-n),t=iso();setFrom(f);setTo(t);setRequested(v=>({from:f,to:t,seq:v.seq+1}));};
  const exportExcel=()=>{if(!data||!ready)return;try{download(makeWorkbook(makeReportSheets(data,section)),`lumina-report-${section}-${data.from}-${data.to}.xlsx`);}catch{setError('Không tạo được tệp Excel. Vui lòng thử lại.');}};
  const print=()=>{if(ready)window.print();};
  return <div className="ar-root">
    <section className="ar-controls ad-panel"><div className="ar-heading"><CalendarDays size={22}/><div><h2>Báo cáo theo khoảng thời gian</h2><p>Thống kê thực từ MySQL · tối đa 366 ngày · múi giờ UTC</p></div></div>
      <form className="ar-filter" onSubmit={e=>{e.preventDefault();if(valid)setRequested(v=>({from,to,seq:v.seq+1}));}}><label>Từ ngày<input type="date" required value={from} min="1000-01-01" max={iso()} onChange={e=>setFrom(e.target.value)}/></label><label>Đến ngày<input type="date" required value={to} max={iso()} min={from||undefined} onChange={e=>setTo(e.target.value)}/></label><label>Loại báo cáo<select value={section} onChange={e=>setSection(e.target.value as Section)}>{Object.entries(sections).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><button className="ar-primary" type="submit" disabled={!valid||loading}><RefreshCw size={16}/> Xem báo cáo</button></form>
      <div className="ar-actions"><div className="ar-presets">{[7,30,90,365].map(n=><button key={n} type="button" onClick={()=>preset(n)}>{n} ngày</button>)}</div><div className="ar-export"><button type="button" disabled={!ready} onClick={print}><Printer size={16}/> In / Lưu PDF</button><button type="button" disabled={!ready} onClick={exportExcel}><Download size={16}/> Excel (.xlsx)</button></div></div>
      <small>Để xuất PDF: chọn In / Lưu PDF → máy in “Save as PDF” hoặc “Microsoft Print to PDF” → khổ A4.</small>{!valid&&<p role="alert" className="ar-error">Khoảng ngày không hợp lệ (tối đa 366 ngày, không vượt quá ngày hiện tại UTC).</p>}{dirty&&valid&&<p className="ar-error">Bấm Xem báo cáo để cập nhật số liệu trước khi xuất.</p>}
    </section>
    {loading&&<p role="status">Đang tổng hợp dữ liệu…</p>}{error&&<p role="alert" className="ar-error">{error}</p>}
    {data&&<article className="ad-report-sheet"><header className="ar-report-header"><div><span>LUMINA STUDIO / ADMIN</span><h1>{sections[section]}</h1><p>Kỳ báo cáo: {date(data.from)} – {date(data.to)} (UTC)</p></div><div><BarChart3 size={28}/><small>Tạo lúc {new Date(data.generatedAt).toLocaleString('vi-VN',{timeZone:'UTC'})} UTC</small></div></header>
      <div className="ar-metrics">{metrics(data,section).map(m=><div className="ar-metric" key={m.label}><span>{m.label}</span><strong>{typeof m.value==='number'?nf(m.value):m.value}</strong></div>)}</div>
      <div className="ar-charts">{relevant(section,'users')&&<Trend rows={data.daily} field="signups" label="Đăng ký mới"/>}{relevant(section,'projects')&&<Trend rows={data.daily} field="projects" label="Dự án mới"/>}{relevant(section,'ai')&&<Trend rows={data.daily} field="jobs" label="Tác vụ AI được tạo"/>}{relevant(section,'activity')&&<Trend rows={data.daily} field="requests" label="Yêu cầu API"/>}{section==='audit'&&<Trend rows={data.daily} field="audit" label="Thao tác quản trị"/>}</div>
      {relevant(section,'ai')&&<section className="ar-section"><h2>AI theo chức năng</h2><p>Thời gian trung bình của job hoàn thành có thời điểm bắt đầu/kết thúc hợp lệ.</p><DataTable headers={['Nguồn','Chức năng','Tổng','Xong','Lỗi','Hủy','Chờ/chạy','TB (giây)']} rows={data.aiTypes.map(x=>[x.provider,x.type,x.jobs,x.completed,x.failed,x.cancelled,x.pending,x.avgSeconds])}/></section>}
      {relevant(section,'audit')&&<section className="ar-section"><h2>Thống kê thao tác quản trị</h2><DataTable headers={['Thao tác','Số lượt']} rows={data.auditActions.map(x=>[types[x.action]??x.action,x.count])}/></section>}
      {(['users','projects','ai','activity','audit'] as const).filter(g=>relevant(section,g)).map(g=>{const cc=columns.filter(c=>c.group===g);return <section className="ar-section" key={g}><h2>Chi tiết theo ngày · {sections[g]}</h2><DataTable headers={['Ngày UTC',...cc.map(c=>c.label)]} rows={[...data.daily.map(d=>[date(d.day),...cc.map(c=>d[c.key])]),['Tổng kỳ',...cc.map(c=>data.totals[c.key])]]}/>{g==='activity'&&<small>Tổng người dùng API là số người dùng khác nhau trong cả kỳ, không cộng dồn số người theo ngày.</small>}</section>;})}
      <footer className="ar-note">{note}</footer>
    </article>}
  </div>;
}
