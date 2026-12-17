# Hướng Dẫn Đóng Gói & Đưa V-Tool Lên Microsoft Store

Dự án `V-Tool-Desktop` được thiết kế theo mô hình **Multi-App Packaging** (1 codebase Electron, tách riêng thành nhiều ứng dụng độc lập theo từng nhóm công cụ để tối ưu SEO Store và dễ qua kiểm duyệt).

---

## 1. Kiến trúc & Cơ chế theo dõi lượt dùng (V-Tool-Admin)

- **Gói đầu tiên (nhóm Văn phòng & PDF tinh gọn):** `apps/office-pdf.json` → **V-Tool PDF & Office** gồm 7 công cụ:
  1. Xử lý PDF (PDF ↔ Word/Excel, ghép, tách, xoay, watermark, trích ảnh)
  2. Tách nền & Tạo chữ ký PNG
  3. Kiểm tra chữ ký số PDF
  4. OCR Trích xuất chữ (Tiếng Việt / Tiếng Anh)
  5. Scan tài liệu PDF (Camera)
  6. Tạo CV / Hóa đơn PDF
  7. Tạo mã QR đa năng (VietQR, Wi-Fi, vCard, chèn logo, quét QR từ ảnh)
- **Sạch chính sách Microsoft Store:**
  - Giao diện chạy qua route riêng `/store/office-pdf` của `V-Tool-Site`.
  - Tự động ẩn hoàn toàn: Tải video MXH, PayOS VIP, Google AdSense, Navbar/Footer web, giới hạn lượt/đăng nhập bắt buộc.
  - Khóa điều hướng chặt trong phạm vi `/store/office-pdf` (mọi link ngoài mở bằng trình duyệt mặc định).
- **Bắt buộc Online & Đồng bộ 100% với `V-Tool-Admin`:**
  - Nếu mất kết nối Internet, app tự hiển thị màn hình yêu cầu kết nối mạng + nút **Thử kết nối lại**.
  - Mỗi lượt dùng công cụ trên app đều gửi `POST /api/tools/track-use` với `action: "msstore:<action>"` → chảy thẳng vào bảng `usage_logs` và thống kê thiết bị Windows của `V-Tool-Admin`.
  - `PresenceTracker` vẫn hoạt động → `V-Tool-Admin` nhìn thấy số người đang mở App trực tuyến theo thời gian thực.

---

## 2. Các bước chuẩn bị trước khi nộp lên Microsoft Store

### Bước 1: Deploy bản cập nhật `V-Tool-Site` lên `https://vtool.io.vn`
Trước khi nộp app cho Microsoft duyệt, bạn cần deploy thư mục `V-Tool-Site` lên production (`https://vtool.io.vn`) để route `https://vtool.io.vn/store/office-pdf` hoạt động online.

Kiểm tra nhanh bằng cách mở trình duyệt vào:
`https://vtool.io.vn/store/office-pdf`

*(Nếu muốn test local trên máy trước khi deploy, chạy `npm run dev` trong `V-Tool-Site`, sau đó chạy `npm run dev:office-pdf:local` trong `V-Tool-Desktop`.)*

### Bước 2: Đăng ký tài khoản Microsoft Partner Center & Lấy Product Identity
1. Truy cập [Microsoft Partner Center](https://partner.microsoft.com/dashboard) và đăng ký tài khoản **Microsoft Store Developer**.
2. Vào **Apps and games → New product → MSIX or PWA app**.
3. Đặt tên ứng dụng (Reserve app name), ví dụ: `V-Tool PDF & Office`.
4. Vào mục **Product management → Product Identity**, copy 3 giá trị:
   - `Package/Identity/Name` → dán vào `store.identityName` trong `apps/office-pdf.json`
   - `Package/Identity/Publisher` (dạng `CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX`) → dán vào `store.publisher` trong `apps/office-pdf.json`
   - `Package/Properties/PublisherDisplayName` → dán vào `store.publisherDisplayName` trong `apps/office-pdf.json`

### Bước 3: Đóng gói file `.appx` (MSIX/AppX) nộp Store
Mở PowerShell tại `d:\Projects\V-Tool\V-Tool-Desktop` và chạy:

```powershell
npm run build:office-pdf:store
```

File xuất ra nằm tại:
`d:\Projects\V-Tool\V-Tool-Desktop\dist\office-pdf\V-Tool PDF Office 1.0.0.appx`

> **Lưu ý:** Bạn **KHÔNG cần mua chứng chỉ ký số (Code Signing Certificate)** để nộp lên Microsoft Store. Khi bạn upload file `.appx` lên Partner Center và vượt qua kiểm duyệt, Microsoft Store sẽ tự động ký gói bằng chứng chỉ của Microsoft.
>
> *(Nếu muốn xuất thêm file cài đặt `.exe` để chia sẻ trực tiếp ngoài Store, chạy `npm run build:office-pdf:exe`.)*

---

## 3. Hướng dẫn điền biểu mẫu nộp duyệt (Submission) để dễ qua ngay lần đầu

1. **Pricing and availability:**
   - Chọn **Free** (Miễn phí).
   - Markets: Chọn **All markets** (hoặc Việt Nam + các thị trường bạn muốn).
2. **Properties:**
   - Category: **Productivity** (hoặc **Utilities & tools**).
   - Privacy policy URL: `https://vtool.io.vn/chinh-sach-bao-mat` (**Bắt buộc phải điền** vì app có sử dụng kết nối Internet và Camera cho chức năng Scan PDF).
3. **Age ratings (IARC):**
   - Khai báo không có nội dung bạo lực, cờ bạc, nội dung người lớn → sẽ tự động nhận mức **3+ / Everyone**.
4. **Packages:**
   - Upload file `.appx` vừa build ở Bước 3.
5. **Store listings (nên điền cả Tiếng Việt và Tiếng Anh):**
   - **Tên:** `V-Tool PDF & Office`
   - **Mô tả ngắn (EN):** `All-in-one desktop toolkit for PDF processing, transparent signature creation, PDF digital signature verification, Vietnamese/English OCR, document scanning, CV/invoice PDF export, and versatile QR code generation.`
   - **Ảnh chụp màn hình (Screenshots):** Chụp 3–5 ảnh ứng dụng đang mở các công cụ (kích thước khuyến nghị `1920x1080` hoặc `1366x768`).
6. **Submission options → Notes for certification (Rất quan trọng để Reviewer duyệt nhanh):**
   Copy đoạn mẫu sau dán vào mục *Notes for certification*:
   ```text
   This application is a dedicated Windows Desktop suite for PDF & Office utilities (PDF processing, transparent signature creator, PDF digital signature verification, OCR text extraction, camera document scanner, and CV/invoice PDF builder).
   - No login or paid subscription is required to test all features.
   - An active Internet connection is required to launch the app and synchronize tool resources.
   - All user documents and images are processed locally on the user's device and are never uploaded to external servers.
   - Camera permission is only requested when the user actively opens the Document Scanner tool.
   ```

---

## 4. Cách tách thêm App thứ 2, thứ 3 trên Microsoft Store

Dự án đã tạo sẵn 2 file mẫu trong thư mục `apps/`:
- `apps/image-qr.json` (**V-Tool Image & QR** — 5 công cụ Ảnh & Mã QR)
- `apps/dev-lookup.json` (**V-Tool Dev & Utilities** — 3 công cụ Dev & Tra cứu)

Khi muốn nộp thêm ứng dụng mới:
1. Tạo sản phẩm mới trên Microsoft Partner Center và lấy `identityName`, `publisher`, `publisherDisplayName`.
2. Điền 3 thông số đó vào `apps/image-qr.json` (hoặc tạo file `apps/<ten-pack>.json` mới).
3. Chạy lệnh build tương ứng:
   ```powershell
   npm run build:image-qr:store
   npm run build:dev-lookup:store
   ```
4. Upload file `.appx` trong thư mục `dist/<packId>/` lên Partner Center!
