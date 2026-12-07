import { LayoutGrid, Sparkles } from 'lucide-react';
import AccountMenu from '../components/AccountMenu';
import { NavLink } from 'react-router-dom';
import Brand from '../components/Brand';
export default function SiteHeader() {
  return <header className="site-header lumina-header-v5"><Brand/><nav className="header-nav" aria-label="Điều hướng"><NavLink to="/" end><Sparkles size={16}/> Khám phá</NavLink><NavLink to="/projects"><LayoutGrid size={16}/> Dự án của tôi</NavLink></nav><div className="header-actions"><AccountMenu/></div></header>;
}
