import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import { ArrowLeft, UserRound, KeyRound, Link2, LogOut, Save, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import SiteHeader from '../layouts/SiteHeader';
import { apiClient } from '../services/apiClient';
import { adminApi } from '../services/adminApi';
import { authSession } from '../services/authSession';
import GoogleAuthButton from '../components/GoogleAuthButton';
import PasswordStrengthHint from '../components/PasswordStrengthHint';
import { isStrongPassword } from '../utils/passwordPolicy';
type Profile = { id:number; email:string; displayName:string|null; avatarUrl:string|null };
type Tab = 'profile'|'password'|'google';
const tabs = [{id:'profile' as const,icon:UserRound,label:'Thông tin cá nhân'},{id:'password' as const,icon:KeyRound,label:'Mật khẩu & bảo mật'},{id:'google' as const,icon:Link2,label:'Liên kết Google'}];
export default function AccountPage() {
  const navigate=useNavigate();
  const [tab,setTab]=useState<Tab>('profile');
  const [isAdmin,setIsAdmin]=useState(false);
  const [profile,setProfile]=useState<Profile|null>(null);
  const [name,setName]=useState('');
  const [current,setCurrent]=useState(''); const [password,setPassword]=useState(''); const [confirm,setConfirm]=useState('');
  const [show,setShow]=useState(false); const [busy,setBusy]=useState(false); const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState(''); const [success,setSuccess]=useState(false); const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!authSession.isLoggedIn()){navigate('/login',{replace:true});return;}
    let active=true;
    setIsAdmin(false);
    void adminApi.me().then(me=>{if(active)setIsAdmin(me.role==='ADMIN');}).catch(()=>{if(active)setIsAdmin(false);});
    apiClient.get<Profile>('/users/me').then(({data})=>{if(active){setProfile(data);setName(data.displayName??'');setMessage('');}}).catch((e:unknown)=>{if(!active)return;if(axios.isAxiosError(e)&&e.response?.status===401){authSession.clear();navigate('/login',{replace:true});}else setMessage('Không tải được thông tin tài khoản. Vui lòng kiểm tra Backend.');}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[navigate,retry]);
  const notify=(text:string,ok=false)=>{setMessage(text);setSuccess(ok);};
  const clear=()=>{setCurrent('');setPassword('');setConfirm('');setShow(false);};
  const select=(next:Tab)=>{setTab(next);notify('');clear();};
  const logout=async()=>{setBusy(true);try{const refreshToken=authSession.getRefreshToken();if(refreshToken)await apiClient.post('/auth/logout',{refreshToken});}catch{/* clear local session regardless */}finally{authSession.clear();navigate('/login',{replace:true});}};
  const save=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();notify('');if(!name.trim()||name.trim().length>100){notify('Tên hiển thị phải có từ 1 đến 100 ký tự.');return;}setBusy(true);try{const {data}=await apiClient.patch<Profile>('/users/me',{displayName:name.trim()});setProfile(data);setName(data.displayName??'');notify('Đã cập nhật thông tin tài khoản.',true);}catch(e:unknown){notify(axios.isAxiosError(e)&&e.response?.status===401?'Phiên đăng nhập hết hạn.':'Không thể lưu thông tin tài khoản.');}finally{setBusy(false);}};
  const change=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();notify('');if(!current||!isStrongPassword(password)||password.length>200||password===current||password!==confirm){notify('Kiểm tra mật khẩu hiện tại, độ mạnh và xác nhận mật khẩu.');return;}setBusy(true);try{await apiClient.put('/users/me/password',{currentPassword:current,newPassword:password});authSession.clear();clear();navigate('/login',{replace:true,state:{passwordChanged:true}});}catch(e:unknown){const data=axios.isAxiosError(e)?e.response?.data as {code?:string;message?:string}|undefined:undefined;const status=axios.isAxiosError(e)?e.response?.status:undefined;notify(data?.code==='AUTH_INVALID_CREDENTIALS'?'Mật khẩu hiện tại không chính xác.':data?.code==='GOOGLE_PASSWORD_NOT_SET'||data?.message==='Password login not configured for this account'?'Tài khoản Google chưa thiết lập mật khẩu riêng.':data?.code==='PASSWORD_SAME_AS_CURRENT'?'Mật khẩu mới không được trùng mật khẩu cũ.':data?.code==='PASSWORD_TOO_WEAK'?'Mật khẩu mới chưa đủ mạnh.':status===401?'Phiên đăng nhập hết hạn.':'Không thể đổi mật khẩu. Vui lòng kiểm tra thông tin và kết nối Backend.');}finally{setBusy(false);}};
  return <div className="site-page lumina-account-page"><SiteHeader/><main className="lumina-account-main">
    <Link to="/projects" className="account-back"><ArrowLeft size={17}/> Dự án của tôi</Link>
    <div className="account-heading"><span>KHÔNG GIAN CÁ NHÂN</span><h1>Tài khoản của tôi</h1><p>Quản lý thông tin cá nhân, mật khẩu và phương thức đăng nhập.</p></div>
    <div className="account-layout"><aside className="account-sidebar"><div className="account-identity"><div className="account-avatar">{profile?.avatarUrl?<img src={profile.avatarUrl} alt="Ảnh đại diện"/>:<UserRound size={40}/>}</div><h2>{profile?.displayName||'Người dùng Lumina'}</h2><p>{profile?.email||(loading?'Đang tải...':'Chưa tải được email')}</p></div><nav aria-label="Cài đặt tài khoản">{tabs.map(({id,icon:Icon,label})=><button type="button" key={id} disabled={busy} onClick={()=>select(id)} aria-current={tab===id?'page':undefined} className={tab===id?'active':''}><Icon size={20}/>{label}</button>)}</nav>{isAdmin&&<Link to="/admin" className="account-secondary"><ShieldCheck size={18}/> Quản trị hệ thống</Link>}<button className="account-logout" disabled={busy} onClick={()=>void logout()}><LogOut size={19}/> Đăng xuất</button></aside>
    <section className="account-panel"><div className="account-panel-head"><ShieldCheck size={26}/><div><h2>{tabs.find(t=>t.id===tab)?.label}</h2><p>{tab==='profile'?'Cập nhật tên hiển thị của bạn.':tab==='password'?'Bảo vệ tài khoản bằng mật khẩu mạnh.':'Sử dụng Google để đăng nhập thuận tiện hơn.'}</p></div></div>
    {loading?<p role="status">Đang tải thông tin tài khoản...</p>:!profile?<div><p>Chưa thể tải hồ sơ.</p><button className="account-submit" onClick={()=>{setLoading(true);setRetry(v=>v+1);}}>Thử lại</button></div>:<>
    {tab==='profile'&&<form className="account-form" onSubmit={e=>void save(e)}><label>Email<input type="email" value={profile.email} readOnly/><small>Email đăng nhập không thể thay đổi tại đây.</small></label><label>Tên hiển thị<input value={name} maxLength={100} required onChange={e=>setName(e.target.value)}/></label><div className="account-form-actions"><button type="button" className="account-secondary" disabled={busy} onClick={()=>{setName(profile.displayName??'');notify('');}}>Hoàn tác</button><button type="submit" className="account-submit" disabled={busy || name.trim() === (profile.displayName ?? '')}><Save size={17}/>{busy?'Đang lưu...':'Lưu thông tin'}</button></div></form>}
    {tab==='password'&&<form className="account-form" onSubmit={e=>void change(e)}><label>Mật khẩu hiện tại<input type={show?'text':'password'} autoComplete="current-password" value={current} required onChange={e=>setCurrent(e.target.value)}/></label><label>Mật khẩu mới<input type={show?'text':'password'} autoComplete="new-password" minLength={8} maxLength={200} value={password} required onChange={e=>setPassword(e.target.value)}/></label><PasswordStrengthHint password={password} confirm={confirm}/><label>Xác nhận mật khẩu mới<input type={show?'text':'password'} autoComplete="new-password" value={confirm} required onChange={e=>setConfirm(e.target.value)}/></label><button type="button" className="account-secondary account-eye" onClick={()=>setShow(v=>!v)}>{show?<EyeOff size={16}/>:<Eye size={16}/>} {show?'Ẩn mật khẩu':'Hiện mật khẩu'}</button><small>Đổi mật khẩu thành công sẽ yêu cầu bạn đăng nhập lại.</small><div className="account-form-actions"><Link to="/forgot-password">Quên mật khẩu?</Link><button className="account-submit" type="submit" disabled={busy||!current||!isStrongPassword(password)||password!==confirm||password===current}>{busy?'Đang xử lý...':'Đổi mật khẩu'}</button></div></form>}
    {tab==='google'&&<div className="account-google"><p>Chọn tài khoản Google có email <strong>{profile.email}</strong> để liên kết với Lumina.</p><GoogleAuthButton mode="link" onDone={()=>notify('Liên kết Google thành công.',true)} onError={text=>notify(text)}/></div>}
    </>}{message&&<p className={'account-message '+(success?'success':'error')} role={success?'status':'alert'}>{message}</p>}</section></div>
  </main></div>;
}
