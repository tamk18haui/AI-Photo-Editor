import { CircleUserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { authSession } from '../services/authSession';
export default function AccountMenu() {
  const loggedIn = authSession.isLoggedIn();
  return <Link to={loggedIn?'/account':'/login'} className="circle-link lumina-account-trigger" aria-label={loggedIn?'Thông tin tài khoản':'Đăng nhập'} title={loggedIn?'Thông tin tài khoản':'Đăng nhập'}><CircleUserRound size={22}/></Link>;
}
