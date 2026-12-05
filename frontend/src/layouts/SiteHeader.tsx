import { ArrowRight, LayoutGrid } from 'lucide-react';
import AccountMenu from '../components/AccountMenu';
import { Link, NavLink } from 'react-router-dom';
import Brand from '../components/Brand';

export default function SiteHeader() {
  return <header className="site-header"><Brand/><nav className="header-nav" aria-label="Điều hướng"><NavLink to="/" end>Khám phá</NavLink><NavLink to="/projects"><LayoutGrid size={15}/> Dự án của tôi</NavLink></nav><div className="header-actions"><Link to="/projects" className="button primary">Vào Studio <ArrowRight size={16}/></Link><AccountMenu/></div></header>;
}
