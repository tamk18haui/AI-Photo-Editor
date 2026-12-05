import { ArrowRight, Crop, ImagePlus, Layers3, Palette, Sparkles, WandSparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import SiteHeader from '../layouts/SiteHeader';
const hero = '/lumina-auth-slide-1.png';
import './home-studio.css';

const tools = [
  { icon: Crop, title: 'Căn lại khung hình', text: 'Cắt, xoay và chọn tỷ lệ phù hợp cho từng bức ảnh.', tag: 'CƠ BẢN' },
  { icon: Palette, title: 'Tìm sắc màu của bạn', text: 'Tinh chỉnh ánh sáng, màu sắc và khám phá bộ lọc.', tag: 'MÀU SẮC' },
  { icon: Layers3, title: 'Thêm nét riêng', text: 'Kết hợp ảnh, chữ, hình khối và sticker theo từng lớp.', tag: 'THIẾT KẾ' },
  { icon: WandSparkles, title: 'Để AI giúp một tay', text: 'Xóa nền, nâng độ phân giải hoặc chỉnh ảnh bằng câu lệnh.', tag: 'TRỢ LÝ AI' },
];
export default function HomePage() {
  return <div className="site-page studio-home"><SiteHeader/>
    <main className="studio-home-main">
      <section className="studio-hero">
        <div className="studio-hero-copy">
          <span className="studio-eyebrow"><span/> KHÔNG GIAN SÁNG TẠO CỦA BẠN</span>
          <h1>Một bức ảnh.<br/><em>Vô vàn khả năng.</em></h1>
          <p>Từ một chỉnh sửa nhỏ đến một ý tưởng mới. Biến ảnh của bạn thành điều đặc biệt với Lumina Studio.</p>
          <div className="studio-hero-actions"><Link to="/projects" className="studio-primary"><ImagePlus size={18}/> Bắt đầu với ảnh của bạn <ArrowRight size={18}/></Link><Link to="/projects" className="studio-secondary">Mở dự án đã lưu</Link></div>
          <div className="studio-formats">JPG, PNG, WebP <span>·</span> Tự động lưu dự án <span>·</span> Xuất PNG</div>
        </div>
        <div className="studio-hero-visual">
          <div className="studio-photo-card"><div className="studio-photo-bar"><span/><span/><span/><small>Không gian để thử điều mới</small></div><img src={hero} alt="Cảm hứng sáng tạo cùng Lumina Studio"/><div className="studio-photo-footer"><Sparkles size={17}/><span>Ảnh của bạn. Phong cách của bạn.</span><span className="studio-photo-badge">LUMINA</span></div></div>
          <div className="studio-floating"><WandSparkles size={18}/><span>Một chút AI.<br/><strong>Thêm nhiều cảm hứng.</strong></span></div>
        </div>
      </section>
      <section className="studio-discover"><div className="studio-section-heading"><div><span className="studio-eyebrow">TỪ Ý TƯỞNG ĐẾN THÀNH PHẨM</span><h2>Bạn muốn bắt đầu từ đâu?</h2></div><Link to="/projects">Vào thư viện <ArrowRight size={16}/></Link></div>
        <div className="studio-feature-grid">{tools.map(({icon:Icon,title,text,tag},i)=><Link to="/projects" className="studio-feature" key={tag}><div className="studio-feature-top"><span className={'studio-feature-icon tone-'+i}><Icon size={23}/></span><ArrowRight size={18}/></div><small>{tag}</small><h3>{title}</h3><p>{text}</p></Link>)}</div>
      </section>
      <section className="studio-home-bottom"><div><h2>Ý tưởng có thể đổi. Công việc luôn được giữ lại.</h2><p>Tự động lưu khi chỉnh sửa. Tạo mốc lưu để quay lại những phiên bản bạn thích.</p></div><Link to="/projects" className="studio-secondary">Dự án của tôi <ArrowRight size={17}/></Link></section>
      <footer className="studio-home-footer"><strong>LUMINA STUDIO</strong><span>Một không gian dành cho những ý tưởng của bạn.</span></footer>
    </main>
  </div>;
}
