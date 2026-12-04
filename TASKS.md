# Checklist triển khai Web Supervisor

Đối chiếu từng mục với [SPEC](SPEC.md), [DESIGN](DESIGN.md) và [ma trận API](docs/API-SUP.md). Sau mỗi task, ghi kết quả thực chạy và sửa lỗi trong phạm vi trước khi chuyển bước.

## A · Rà soát và đặc tả

- [x] Ghim revision BE, phân biệt Swagger Docker với tệp OpenAPI trên deploy, chốt quyền theo controller và service. Bằng chứng ở [CLARIFY](CLARIFY.md).
- [x] Kiểm UI tham chiếu ở 1440 và 390 px. Đối chiếu nhánh FE Drone về media, geometry và danh bạ. Chọn cách tổ chức lịch, chi tiết hồ sơ và lớp bản đồ.
- [x] Rà D/E và lập cặp fixture video, SRT, GeoJSON, PDF, ảnh. Giữ tệp lớn ngoài dự án.
- [x] Viết quy tắc, thiết kế, đặc tả, kế hoạch và ma trận cho 13 màn.

## B · App và giao diện mock

- [ ] B01 · Dựng React/Vite/SCSS riêng, cấu hình TypeScript nghiêm ngặt, alias, route lazy và Playwright. Kiểm typecheck và build.
- [ ] B02 · Tạo router, shell, header, chọn dự án, avatar, chuông, sidebar 4 nhóm, drawer mobile và điều hướng bàn phím. Kiểm dự án đổi đúng module và chi tiết cũ mở qua alias.
- [ ] B03 · Dựng màn đăng nhập ảnh trái/form phải, mobile form trước, với loading, lỗi và focus. Kiểm Tab, Enter, thông báo lỗi và chiều rộng ở hai viewport.
- [ ] B04 · Dựng Lịch tuần/agenda và Cần duyệt. Kiểm click đúng đích, chuyển tuần, Back và nút vào hàng đợi trên mobile.
- [ ] B05 · Dựng Nhiệm vụ, lượt nộp, lượt phân tích, video overlay và hai nút chuyển lỗi. Kiểm seek, trạng thái AI, bbox ràng trong vùng hình và cuộn ổn định.
- [ ] B06 · Dựng Case với gallery ảnh, provenance GPS, ứng viên tuyến, timeline và đường dẫn đúng trạng thái. Kiểm ảnh zoom, thiếu GPS và ứng viên rỗng.
- [ ] B07 · Dựng Tuyến và đoạn cùng MapLibre và màn Phạm vi. Kiểm đồng bộ chọn đoạn, lý trình, nền lỗi và line/polygon có đủ dữ liệu.
- [ ] B08 · Dựng Hồ sơ sửa chữa, đo đạc, ảnh trước/sau và hai lượt Sup. Kiểm trạng thái chờ, tài nguyên thiếu và ảnh.
- [ ] B09 · Dựng Thông tin dự án, tạo dự án và PDF, Vòng đời bốn nhóm. Kiểm tên dài, PDF lỗi, ngày bảo hành và lệnh theo trạng thái.
- [ ] B10 · Dựng Báo cáo, Quản lý nhân sự và Thiết bị bay. Kiểm lọc, rỗng, phân trang, drawer và luồng export.
- [ ] B11 · Mở preview đủ 13 màn, chạy suite mock và rà rubric tại 1440/390. Chụp ảnh các màn, hiệu chỉnh và bàn giao bản để duyệt.

## C · Nối contract và kiểm quyền

- [ ] C01 · Nối `lib/http` và WebAuth. Kiểm bootstrap CSRF, login/renew/logout, lấy CSRF mới khi đổi phiên, xử lý 401/403 và role ngoài phạm vi.
- [ ] C02 · Nối danh sách dự án, lịch, kế hoạch, occurrences và nhiệm vụ. Kiểm trang tiếp theo, giờ VN, deeplink, giữ ngày, phân biệt rỗng với lỗi.
- [ ] C03 · Nối upload PDF, tạo/sửa dự án, PM chính và bảo hành. Xác minh OPTIONS, PUT, ETag, complete, VERIFIED rồi GET lại. Thử missing header, quyền và version cũ.
- [ ] C04 · Nối bản trình tuyến, readiness, xác nhận/trả và geometry-package. PM tạo bằng Studio. Sup ra quyết định từ Web. Kiểm alias, sai phiên bản và đọc lại.
- [ ] C05 · Kiểm fixture bằng FFmpeg/ffprobe. Cắt mỗi clip tối đa 60 giây, dịch và đánh số cue, nhúng lại SRT và kiểm video track riêng. Chuẩn bị Baseline, Ad hoc và clip giao đúng đoạn qua phiên PM/Operator.
- [ ] C06 · Nối dataset/coverage, jobs, detections phân trang, candidate detail, preview, thumbnail và telemetry. Đo Range 206, kiểm riêng timestamp đầu/cuối và ảnh không có GPS. Ghi job/attempt và thời gian xử lý.
- [ ] C07 · Nối danh sách Case, ảnh theo Report và định tuyến của Sup. Giữ thao tác PM trong phiên riêng, kiểm GPS của từng ảnh và trạng thái Case sau đọc lại.
- [ ] C08 · Nối Normal, quyền theo trạng thái, ảnh nguồn và lịch sử. E2E PM/Crew/Sup từ chọn nguồn đến xác nhận cuối. Kiểm Fast Track theo quyền, lỗi lệnh không đủ điều kiện và hai phiên duyệt cùng version.
- [ ] C09 · Nối phạm vi và vòng đời, tiếp nhận và đồng hồ. Kiểm từng lệnh động, phạm vi thời gian, dữ liệu thiếu và quyền hiện hành.
- [ ] C10 · Nối báo cáo/exports, nhân sự, drone, danh mục, tài khoản và mục quản trị tương ứng. Kiểm filter, role, phân trang, mốc trạng thái và tải đúng file.
- [ ] C11 · Đối chiếu mục còn lại trong Swagger và ma trận. Làm smoke cho sáu route đánh dấu xác minh phạm vi. Gắn từng lệnh được tích hợp với bài test, ghi mã lỗi và dữ liệu đọc lại cho mục bị chặn.

## D · Hồi quy và bàn giao

- [ ] D01 · Chạy Playwright từ bộ dữ liệu Docker mới và từ hồ sơ có sẵn. Kiểm Baseline, Ad hoc, segment, Reporter, Normal và phản hồi khi worker/preview không sẵn sàng.
- [ ] D02 · Chạy đối chiếu Ubuntu theo scope DEMO với WebSession thật. Ghi origin và lỗi CORS nếu có, phiên bản đã xác nhận, ID theo từng bước và ảnh. Kiểm đủ các điểm đang sử dụng ở FE cũ.
- [ ] D03 · Chạy chế độ nhanh và trình diễn mở browser. Rà 13 màn và các trạng thái theo scorecard. So sánh console, hành vi người dùng, bundle và media với mốc ban đầu.
- [ ] D04 · Cập nhật SPEC/DESIGN/API-SUP theo kết quả. Bàn giao cách mở Web Supervisor và Studio, tài sản cần đặt ở đâu, cách chạy test, kết quả và điểm còn thiếu. Ghi lịch sử riêng ở CHANGELOG khi chuẩn bị commit.
