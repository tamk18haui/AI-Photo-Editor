# Model weights — Lumina V4

## Checkpoint bổ sung

| File tương đối từ repo | Bytes | Nguồn |
|---|---:|---|
| `ai-runner/weights/mobilesam/mobile_sam.pt` | 40,728,226 | [MobileSAM, commit 01ea8d0](https://github.com/ChaoningZhang/MobileSAM/tree/01ea8d0f5590082f0c1ceb0a3e2272593f20154b) |
| `ai-runner/gfpgan/weights/detection_Resnet50_Final.pth` | 109,497,761 | [FaceXlib v0.1.0](https://github.com/xinntao/facexlib/releases/tag/v0.1.0) |
| `ai-runner/gfpgan/weights/parsing_parsenet.pth` | 85,331,193 | [FaceXlib v0.2.2](https://github.com/xinntao/facexlib/releases/tag/v0.2.2) |

MobileSAM là Apache-2.0 theo repository upstream; FaceXlib công bố MIT cho thư viện và liệt kê nguồn/giấy phép gốc theo từng chức năng. Không suy ra giấy phép phân phối lại mọi checkpoint chỉ từ giấy phép mã nguồn. Trước khi mirror weights, người quản lý repo cần kiểm tra điều khoản checkpoint/dataset và lưu kèm giấy phép/attribution phù hợp. Nếu chưa chắc, giữ cơ chế tải từ upstream (Setup/Download-Models) thay vì commit file. Kiểm tra hạn mức lưu trữ/băng thông Git LFS của chủ repo.

Tổng 235,557,180 bytes. `.gitattributes` đã đưa `*.pt` và `*.pth` vào LFS. Các file nằm trong thư mục ignore, do đó chỉ force-add đúng các đường dẫn được duyệt, không force-add cả thư mục weights.

## Kiểm tra/stage trên máy đã cài model

Từ thư mục gốc, chạy kiểm tra chỉ đọc:

```powershell
.\ai-runner\.venv\Scripts\python.exe scripts\Stage-Model-Weights.py
```

Chương trình xác minh kích thước cả ba, Git blob SHA1 đã biết của MobileSAM, in SHA256 từng file, kiểm tra filter LFS. Với RetinaFace/ParseNet, SHA256 đối chiếu với bản cục bộ đã dùng trên máy V4 của nhóm, không phải hash chính thức upstream. Nếu không khớp, dừng và điều tra nguồn file, không sửa hash chỉ để vượt kiểm tra.

Khi đã xác nhận quyền phân phối lại, chạy:

```powershell
.\ai-runner\.venv\Scripts\python.exe scripts\Stage-Model-Weights.py --stage
```

Script chỉ stage ba file trên, kiểm tra pointer trong index; không commit/push. Sau đó kiểm tra `git lfs status`, `git diff --cached --stat`, rồi commit/push theo quy trình nhóm. Nếu quyền phân phối chưa rõ, không stage checkpoint tương ứng; `git lfs pull` + `Download-Models.ps1` vẫn hỗ trợ cài từ upstream.

Không commit `weights/hybrid_v4`, graph XML/BIN, cache, benchmark, ảnh smoke, môi trường Python. Các file này là dữ liệu phụ thuộc máy.
