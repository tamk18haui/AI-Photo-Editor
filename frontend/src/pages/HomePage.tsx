import { ArrowRight, Crop, ImagePlus, Layers3, Palette, Sparkles, WandSparkles, ScanFace, Eraser, Focus, Scissors, Check, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import SiteHeader from '../layouts/SiteHeader';
import './home-studio.css';
const hero = '/lumina-auth-slide-1.png';
const tools = [
  {icon:Focus,title:'Làm nét ảnh 2×',text:'Tăng độ phân giải và cải thiện chi tiết của ảnh.',tag:'AI · REAL-ESRGAN',kind:'sharp'},
  {icon:ScanFace,title:'Phục hồi khuôn mặt',text:'Cải thiện đường nét khuôn mặt trong ảnh mờ hoặc ảnh cũ.',tag:'AI · GFPGAN',kind:'face'},
  {icon:Palette,title:'Makeup trực tiếp',text:'Thử phong cách trang điểm và điều chỉnh hiệu ứng.',tag:'AI · MEDIAPIPE',kind:'makeup'},
  {icon:Scissors,title:'Xóa nền',text:'Tách chủ thể để dễ dàng kết hợp với phông nền khác.',tag:'AI · BIREFNET',kind:'cut'},
  {icon:Eraser,title:'Xóa vật thể',text:'Chọn vùng cần loại bỏ và để AI tái tạo phần ảnh đó.',tag:'AI · LAMA + SAM',kind:'erase'},
  {icon:Crop,title:'Chỉnh sửa sáng tạo',text:'Cắt, xoay, chỉnh màu, thêm chữ và quản lý các lớp ảnh.',tag:'CÔNG CỤ STUDIO',kind:'edit'},
];
export default function HomePage() {
  return <div className="site-page studio-home lumina-refresh"><SiteHeader/>
    <main className="studio-home-main">
      <section className="studio-hero">
        <div className="studio-hero-copy">
          <span className="studio-eyebrow"><Sparkles size={15}/> KHÔNG GIAN SÁNG TẠO CỦA BẠN</span>
          <h1>Một bức ảnh.<br/><em>Vô vàn khả năng.</em></h1>
          <p>Chỉnh sửa, phục hồi và sáng tạo với AI. Từ một khoảnh khắc bình thường đến bức ảnh mang dấu ấn riêng của bạn.</p>
          <div className="studio-hero-actions"><Link to="/projects?create=1" className="studio-primary"><ImagePlus size={20}/> Bắt đầu với ảnh của bạn <ArrowRight size={18}/></Link><Link to="/projects" className="studio-secondary">Dự án đã lưu <ArrowRight size={16}/></Link></div>
          <div className="studio-formats"><span><Check size={15}/> JPG, PNG, WebP</span><span><Check size={15}/> Lưu dự án tự động</span><span><Check size={15}/> Xuất PNG</span></div>
        </div>
        <div className="studio-hero-visual">
          <div className="studio-orbit" aria-hidden="true"/>
          <div className="studio-photo-card"><div className="studio-photo-bar"><span/><span/><span/><small>THE CREATIVE WORKSPACE</small></div><img src={hero} alt="Bộ ảnh chân dung và phong cảnh sáng tạo cùng Lumina"/><div className="studio-photo-footer"><Sparkles size={17}/><span>Ảnh của bạn. Phong cách của bạn.</span><span className="studio-photo-badge">LUMINA</span></div></div>
          <div className="studio-floating"><WandSparkles size={23}/><span>AI sáng tạo<br/><strong>Biến ý tưởng thành ảnh.</strong></span></div>
          <div className="studio-float-top"><Layers3 size={19}/> Không giới hạn ý tưởng</div>
        </div>
      </section>
      <section className="studio-discover"><div className="studio-section-heading"><div><span className="studio-eyebrow">BỘ CÔNG CỤ CỦA BẠN</span><h2>Thỏa sức biến hóa từng bức ảnh</h2><p>Chọn công cụ phù hợp và bắt đầu sáng tạo trong Studio.</p></div><Link to="/projects">Thư viện dự án <ArrowRight size={17}/></Link></div>
        <div className="studio-feature-grid">{tools.map(({icon:Icon,title,text,tag,kind})=><Link to="/projects?create=1" className={'studio-feature tone-'+kind} key={kind}><div className={'studio-tool-art art-'+kind} aria-hidden="true"><div className="studio-tool-photo"/><div className="studio-tool-decoration"><Icon size={30}/></div><small>MINH HỌA</small></div><div className="studio-feature-body"><div className="studio-feature-top"><span className="studio-feature-icon"><Icon size={20}/></span><small>{tag}</small><ArrowRight size={19}/></div><h3>{title}</h3><p>{text}</p><span className="studio-feature-link">Thử công cụ <ArrowRight size={14}/></span></div></Link>)}</div>
      </section>
      <section className="studio-steps"><div><span className="studio-eyebrow">QUY TRÌNH ĐƠN GIẢN</span><h2>Từ ảnh gốc đến thành phẩm</h2></div><div className="studio-step-grid">{[{icon:Upload,title:'01. Chọn ảnh',text:'Tải ảnh từ thiết bị.'},{icon:WandSparkles,title:'02. Sáng tạo',text:'Chỉnh sửa theo phong cách của bạn.'},{icon:Check,title:'03. Hoàn thành',text:'Lưu dự án và xuất ảnh.'}].map(({icon:Icon,title,text})=><div key={title}><Icon size={24}/><section><h3>{title}</h3><p>{text}</p></section></div>)}</div></section>
      <footer className="studio-home-footer"><strong>LUMINA STUDIO</strong><span>Một không gian dành cho những ý tưởng của bạn.</span><Link to="/projects">Dự án của tôi <ArrowRight size={14}/></Link></footer>
    </main>
  </div>;
}
