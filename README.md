# Lumina Studio — AI Photo Editor

Ứng dụng chỉnh sửa ảnh web của nhóm, kết hợp công cụ chỉnh ảnh truyền thống, AI xử lý ảnh trên máy (N4) và trợ lý Gemini (N5).

> Hướng dẫn này dành cho nhánh `main`, bản Hybrid FP32 V4 và Makeup Live V3. Ưu tiên Windows 10/11 64-bit, PowerShell 5.1. Không cần thư mục BACKUP của máy khác. Setup không xóa database hiện có.

## 1. Bắt đầu nhanh

Cần cài [Git](https://git-scm.com/downloads), [Git LFS](https://git-lfs.com/), [Python 3.11 64-bit](https://www.python.org/downloads/), JDK 21, Node.js 22 LTS (22.16 trở lên khuyến nghị), npm và MySQL 8. Maven Wrapper đã có sẵn. RAM 16 GB và khoảng 20–30 GB ổ đĩa trống là mức khuyến nghị, không phải bảo đảm chạy mọi ảnh. Có thể thử CPU-only; GPU không bắt buộc.

Kiểm tra trước khi clone:

```powershell
git --version
git lfs version
py -3.11 --version
java -version
node -v
npm.cmd -v
```

```powershell
git lfs install
git clone https://github.com/tamk18haui/AI-Photo-Editor.git
cd AI-Photo-Editor
git lfs pull
Copy-Item backend/.env.example backend/.env
Copy-Item ai-runner/.env.example ai-runner/.env
```

Nếu đã có `.env`, giữ nguyên file của bạn, không chạy lại hai lệnh `Copy-Item`. Nếu repo cần xác thực, đăng nhập GitHub bằng tài khoản được cấp quyền. Không dùng Download ZIP thay cho Git LFS.

## 2. Cấu hình database và tài khoản dịch vụ

Khởi động MySQL Server. Tạo database bằng MySQL Workbench hoặc MySQL CLI:

```sql
CREATE DATABASE IF NOT EXISTS ai_photo_editor
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Backend không chạy Flyway; Hibernate chỉ kiểm tra schema (`ddl-auto: validate`). **Database mới, trống:** chọn schema `ai_photo_editor` trong MySQL Workbench rồi chạy `database/INIT_SCHEMA.sql` một lần. **Database đã có dữ liệu:** sao lưu trước, không chạy lại INIT_SCHEMA, chỉ bổ sung những bảng/cột/index còn thiếu sau khi đối chiếu schema. Các SQL cũ nằm ở `database/legacy_schema_sql/` để tham khảo; không chạy hàng loạt. Không xóa database để xử lý lỗi.

Mở `backend/.env` bằng trình soạn thảo, sửa các trường sau (thay nội dung mẫu bằng giá trị thật của bạn):

```dotenv
SERVER_PORT=8080
DB_URL=jdbc:mysql://localhost:3306/ai_photo_editor?useUnicode=true&characterEncoding=utf8&connectionTimeZone=UTC
DB_USERNAME=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
JWT_SIGNING_SECRET=YOUR_RANDOM_SECRET
AI_RUNNER_URL=http://127.0.0.1:8010
AI_RUNNER_TOKEN=YOUR_RUNNER_SECRET
CLOUDINARY_CLOUD_NAME=YOUR_CLOUD_NAME
CLOUDINARY_API_KEY=YOUR_API_KEY
CLOUDINARY_API_SECRET=YOUR_API_SECRET
GEMINI_API_KEY=
```

Giữ các dòng khác từ `.env.example`. Cloudinary cần tài khoản/cấu hình hợp lệ để upload và tải ảnh; Gemini API key cần cho tính năng Gemini, không phải cho suy luận N4. Google login mặc định tắt. Các thành viên dùng thông tin dịch vụ được phép sử dụng, không commit key thật.

Trong `ai-runner/.env`, đặt `AI_RUNNER_TOKEN` **giống hệt backend**, `AI_RUNNER_PORT=8010`, giữ `AI_WEIGHTS_DIR=` để sử dụng thư mục weights mặc định. Giữ `AI_V4_RUNTIME=auto` và `AI_V4_NATIVE_DEVICE=auto`. Tạo hai chuỗi bí mật khác nhau bằng cách chạy đoạn sau hai lần (mỗi lần dùng một giá trị):

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes); [Convert]::ToBase64String($bytes) } finally { $rng.Dispose() }
```

Không gửi giá trị bí mật trong ảnh chụp màn hình, log công khai hoặc pull request.

## 3. Cài môi trường và model

Tại thư mục gốc repo, chạy:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\Setup.ps1
```

Script tải LFS, tạo `.venv` Python 3.11 riêng, cài PyTorch CPU mặc định và thư viện AI, kiểm tra dependency, xác minh/tải checkpoint còn thiếu, chạy test, `npm ci`, build frontend và compile backend. Không cần Maven toàn cục hay BACKUP. Cần Internet cho lần cài đầu. Không chạy `pip` vào Python hệ thống.

Nếu đã dùng CUDA và muốn cài PyTorch CUDA, chọn index tương thích với driver từ [trang PyTorch](https://pytorch.org/get-started/locally/) rồi truyền `-TorchIndex` đúng URL. Không tự chọn index CUDA khi chưa kiểm tra driver. Đường GPU OpenVINO trên Intel không yêu cầu CUDA. AMD/NVIDIA với OpenVINO GPU không được mặc định coi là tương thích.

Nếu lỗi tải mã nguồn MobileSAM, tải [ZIP đúng commit](https://github.com/ChaoningZhang/MobileSAM/archive/01ea8d0f5590082f0c1ceb0a3e2272593f20154b.zip) rồi chạy lại, ví dụ:

```powershell
.\scripts\Setup.ps1 -MobileSAMZip 'D:\Downloads\MobileSAM-01ea8d0f5590082f0c1ceb0a3e2272593f20154b.zip'
```

Tham số này chỉ thay nguồn cài mã MobileSAM, không phải cài hoàn toàn offline. Các package khác vẫn cần mạng nếu chưa có cache.

## 4. Khởi động website

MySQL phải đang chạy; `.env` phải được cấu hình đúng. Có thể khởi động với runtime native trước khi tối ưu OpenVINO:

```powershell
.\scripts\Start-All.ps1 -Runtime off
```

Mở [http://localhost:5173](http://localhost:5173). Ba cửa sổ terminal sẽ xuất hiện. Chờ backend, AI Runner và Vite thực sự báo sẵn sàng.

| Dịch vụ | Địa chỉ |
|---|---|
| Frontend React + Vite | http://localhost:5173 |
| Backend Spring Boot | http://localhost:8080 |
| AI Runner FastAPI (loopback, private) | http://127.0.0.1:8010 |
| MySQL | localhost:3306 |

Kiểm tra runner: `Invoke-RestMethod http://127.0.0.1:8010/health`. Backend có actuator health; nếu được phép truy cập, thử `Invoke-RestMethod http://localhost:8080/actuator/health`. Lỗi 401/403 ở endpoint được bảo vệ không đồng nghĩa process chưa chạy.

Chạy riêng từng dịch vụ (mỗi cửa sổ PowerShell ở thư mục gốc ban đầu):

```powershell
cd ai-runner
.\.venv\Scripts\python.exe run.py
```

```powershell
cd backend
$env:SERVER_PORT='8080'
.\mvnw.cmd spring-boot:run
```

```powershell
cd frontend
$env:VITE_BACKEND_PROXY_TARGET="http://127.0.0.1:8080"
npm.cmd run dev -- --port 5173 --strictPort
```

Dừng dịch vụ bằng Ctrl+C ở từng cửa sổ. Không cần start hai lần cùng một port.

## 5. Tối ưu AI theo máy đang dùng

Dùng ảnh có khuôn mặt rõ, đủ sáng, thuộc quyền sử dụng của bạn. Thay đường dẫn mẫu bằng đường dẫn thật. Không cần train lại model.

```powershell
.\scripts\Detect-Hardware.ps1
.\scripts\Prepare-Runtime.ps1 -Photo 'D:\Photos\test.jpg' -Threads 4 -Repeat 5
```

`Prepare-Runtime.ps1` chuyển/kiểm thử các graph FP32, so sánh CPU/GPU khả dụng và ghi kết quả vào `ai-runner/weights/hybrid_v4/reports/`. Thực hiện trên từng máy; cần thời gian và dung lượng đĩa. Nếu một graph thất bại, đọc báo cáo; runtime có thể fallback native. Không bắt buộc mọi graph phải chạy GPU. Graph theo shape và fingerprint phần cứng, không nên chép manifest từ máy khác rồi ép chạy.

Dừng ba dịch vụ cũ, rồi chạy:

```powershell
.\scripts\Start-All.ps1 -Runtime auto -Threads 4
```

- `auto`: dùng thiết bị/graph đã kiểm chứng; CUDA native có ưu tiên khi phù hợp.
- `cpu`: ưu tiên đường OpenVINO CPU khả dụng, vẫn có thể fallback native.
- `gpu`: thử đường OpenVINO GPU phù hợp, vẫn có thể fallback native.
- `off`: tắt OpenVINO hybrid, dùng model native (không đồng nghĩa tắt CUDA nếu native được cấu hình CUDA).

Để buộc native CPU khi chẩn đoán, đặt `$env:AI_V4_NATIVE_DEVICE='cpu'` trước khi Start-All. Mặc định giữ GFPGAN fixed noise và LaMa ROI tắt (`-FixedNoise`, `-LamaROI` chỉ dùng thử nghiệm có kiểm tra chất lượng). Không bật FP16/INT8 để ép tăng tốc. FP32 áp dụng cho runtime đã kiểm soát; MediaPipe là thư viện native riêng.

## 6. Các chức năng và kiến trúc

```text
React + TypeScript (frontend)
          | /api
Spring Boot + Java 21 (backend) ---- MySQL (schema SQL thủ công)
          |                          Cloudinary (ảnh)
          | private HTTP + token     Gemini API (N5)
Python 3.11 + FastAPI (ai-runner)
          | PyTorch / OpenVINO / ONNX Runtime / MediaPipe / OpenCV
          +-- Local checkpoints
```

N4: upscale 2x, phục hồi mặt, tách nền, chọn/xóa vật thể và Makeup. Makeup Live V3 cung cấp 16 hiệu ứng, preset, tự nhận diện mặt và cập nhật preview; bấm Áp dụng để tạo ảnh cuối. Tốc độ preview phụ thuộc máy và mạng. Chức năng AI dùng ảnh đã được cấp quyền trong dự án; N5 Gemini vẫn là luồng riêng. Các chức năng cũ như x4 vẫn có thể xuất hiện; mode x4 fast cần checkpoint tùy chọn.

| Model | Nhiệm vụ | Nguồn file |
|---|---|---|
| RealESRGAN x2plus | Nâng độ phân giải 2x | Git LFS |
| RealESRGAN x4plus | Chức năng x4 cũ | Git LFS |
| BiRefNet Full | Tách nền | Git LFS |
| GFPGAN v1.4 | Phục hồi khuôn mặt | Git LFS |
| BiSeNet ResNet34 | Phân vùng khuôn mặt | Git LFS |
| MediaPipe Face Landmarker | Landmarks | Git LFS |
| Big-LaMa | Inpainting vùng xóa | Git LFS |
| SAM ViT-B | Model cũ / rollback | Git LFS |
| MobileSAM | Tạo mask theo điểm/hộp | LFS nếu đã đồng bộ; nếu thiếu Setup tải |
| RetinaFace ResNet50 | Phát hiện mặt cho GFPGAN | LFS nếu đã đồng bộ; nếu thiếu Setup tải |
| ParseNet | Phân vùng phục hồi mặt | LFS nếu đã đồng bộ; nếu thiếu Setup tải |

Checkpoint gốc khoảng 1,6 GB; ba checkpoint bổ sung khoảng 235,5 MB. Các graph OpenVINO không phải model tải sẵn trên GitHub. Xem [nguồn model và cách đồng bộ](docs/MODEL-WEIGHTS-V4.md).

## 7. Kiểm thử và xử lý lỗi

```powershell
.\scripts\Test-All.ps1 -Frontend -Backend
.\scripts\Test-Photo.ps1 -Photo 'D:\Photos\test.jpg' -X 0.5 -Y 0.5 -Runtime auto
```

`Test-All` chạy suite test và build theo tùy chọn. `Test-Photo` xử lý ảnh thử, ảnh output và `summary.json` nằm trong `ai-runner/smoke/`. Điểm X/Y là tọa độ chuẩn hóa 0–1, chọn điểm trong vật thể. PASS_STRUCTURE kiểm tra cấu trúc, không chứng minh chất lượng thẩm mỹ hay tốc độ của ảnh thật. Kiểm tra ảnh output và thử trực tiếp website.

| Lỗi | Cách xử lý |
|---|---|
| `git lfs` không có / file model khoảng 130 byte | Cài Git LFS; `git lfs install`; `git lfs pull`; kiểm tra quota và quyền truy cập |
| `RPC failed`, `early EOF` khi tải MobileSAM | Dùng ZIP đúng commit và `Setup.ps1 -MobileSAMZip ...` |
| `MODEL_CONFIG_MISSING` / `MODEL_LOAD_FAILED` | Chạy `Download-Models.ps1`; kiểm tra tên, size, log; không đổi tên pointer thành weight |
| Port backend và Vite proxy không khớp | Mặc định backend 8080; dùng Start-All hoặc đặt VITE_BACKEND_PROXY_TARGET đúng port backend |
| Port đã được dùng | Dừng process cũ của dự án; xem `Get-NetTCPConnection -State Listen` |
| MySQL access denied / schema validation lỗi | Kiểm tra DB_URL, username/password, quyền database; không reset DB tùy tiện |
| Runner 401 | Hai AI_RUNNER_TOKEN phải giống nhau; kiểm tra biến môi trường ghi đè |
| Ảnh upload thất bại | Kiểm tra Cloudinary credentials, mạng, kích thước và log backend |
| GPU không hiện hoặc graph fail | Kiểm tra driver, Detect-Hardware, thử native `-Runtime off` |
| Upscale ảnh lớn rất lâu | Model xử lý nhiều tile, RAM và GPU chia sẻ ảnh hưởng thời gian; thử ảnh nhỏ trước |
| Makeup preview không cập nhật | Khởi động lại cả ba dịch vụ sau update, xem Network/log backend và runner; kiểm tra khuôn mặt rõ |
| Thiếu x4 fast | Nếu cần, `Download-Models.ps1 -LegacyX4Fast`; đây không phải checkpoint x4plus |
| Vite cảnh báo chunk >500 kB | Cảnh báo tối ưu bundle; nếu build exit 0 không phải lỗi compile |

Nếu một checkpoint tải hỏng, chỉ di chuyển file được báo lỗi ra ngoài repo rồi chạy lại download. Không xóa toàn bộ weights hoặc thư mục dự án. `pip check` không bảo đảm tất cả native library/model chạy tốt; test ảnh thật vẫn cần thiết.

## 8. Cập nhật cho thành viên đã clone

Dừng các dịch vụ trước. Sao lưu cấu hình riêng nếu cần, commit/stash công việc của mình trước khi pull; không dùng reset hard hoặc force push tùy tiện.

```powershell
git status
git switch main
git pull --ff-only origin main
git lfs pull
.\scripts\Setup.ps1
.\scripts\Start-All.ps1
```

Nếu thay đổi code/model/driver làm graph cũ không còn tương thích, chuẩn bị runtime lại. Không commit `.env`, `.venv`, `node_modules`, `dist`, `target`, graph/cache/ảnh test; chỉ đưa checkpoint đã được phê duyệt vào Git LFS.

## 9. Tài liệu kỹ thuật có sẵn

- [N3 backend](README_N3.md), [N5 Gemini](README_N5.md).
- [Cấu hình AI local](docs/ai-local/ENV_CONFIGURATION.md), [tích hợp](docs/ai-local/INTEGRATION.md), [operations](docs/ai-local/OPERATIONS.md).
- [Nguồn model V4](docs/MODEL-WEIGHTS-V4.md).

**Phạm vi nghiệm thu:** source V4 đã có trên main; quy trình Windows trên máy khác, chất lượng Makeup Live V3, thời gian upscale ảnh lớn và từng cấu hình GPU vẫn cần kiểm thử thực tế. Các bước ở README không khẳng định mọi máy đã được test.

## Báo cáo quản trị (N3)

Đăng nhập tài khoản ADMIN → Quản trị hệ thống → Báo cáo. Chọn khoảng ngày (tối đa 366 ngày, UTC), loại báo cáo, rồi bấm Xem báo cáo. Dữ liệu truy vấn trực tiếp từ MySQL, chỉ tính bản ghi còn tồn tại. Trạng thái job là trạng thái hiện tại của các job tạo trong kỳ; dữ liệu snapshot là trạng thái tại thời điểm lập báo cáo. Báo cáo không chứa doanh thu vì chưa tích hợp thanh toán. API `GET /api/admin/reports?from=YYYY-MM-DD&to=YYYY-MM-DD` chỉ cho ADMIN đang hoạt động.

- In / Lưu PDF: chọn Save as PDF hoặc Microsoft Print to PDF trong hộp thoại trình duyệt, khổ A4. Tắt Headers and footers nếu muốn bản in không có URL.
- Excel (.xlsx): tải trực tiếp tệp nhiều sheet, số liệu thật theo bộ lọc đã áp dụng.
- Không cần thêm bảng, cột hoặc thư viện bên ngoài.
