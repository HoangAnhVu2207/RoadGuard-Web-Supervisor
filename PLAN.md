# Kế hoạch triển khai RoadGuard Web Supervisor

[Đặc tả](SPEC.md) · [Thiết kế](DESIGN.md) · [Checklist](TASKS.md) · [Ma trận API](docs/API-SUP.md)

| Giai đoạn | Công việc theo thứ tự | Điều kiện chuyển bước |
| --- | --- | --- |
| 0 · Rà hiện trạng | Đối chiếu role, controller, DTO, FE cũ, nhánh tham chiếu, Swagger Docker và tài sản D/E. | Mâu thuẫn Sup/PM và giới hạn dữ liệu có bằng chứng, kết quả ghi trong CLARIFY và API-SUP. |
| 1 · Đặc tả | Khóa 13 màn và hạ tầng chung, route, thiết kế, quyền, cấu trúc thư mục và điểm cần xác minh. | AGENTS, DESIGN, SPEC và ma trận nhất quán. |
| 2 · Chia task | Gắn từng task với tệp dự kiến, API và bài test. Chốt thứ tự prototype, review, Docker, Ubuntu. | Mỗi flow có chủ thể, đầu vào, trạng thái và bằng chứng đọc lại. |
| 3 · Xem và duyệt UI | Tạo app riêng từ các phần đã hoạt động của Web Sup. Dựng shell, lịch, nhiệm vụ và lần lượt đủ 13 màn trên mock. Chạy Playwright và rà UI 1440/390. | Có bản xem trước có thể thao tác, mở đúng route, dùng tiếng Việt và đầy đủ trạng thái để người dùng duyệt. |
| 4 · API thật và E2E | Nối WebAuth, lịch và nhiệm vụ trước. Sau đó nối dự án/PDF, tuyến và đoạn, khảo sát/video/AI, Case, Normal, vòng đời/phạm vi, báo cáo, nhân sự và drone. Chạy theo thứ tự trên Docker, rồi đối chiếu Ubuntu bằng dữ liệu thử đã có và kịch bản được phép. | Đọc được dữ liệu thật, mỗi mutation đã kiểm quyền và GET lại, các tình huống lỗi có bằng chứng trình duyệt. |
| 5 · Bàn giao | Ghi phiên bản, route, phạm vi, đường dẫn bằng chứng, công việc còn chờ. Cập nhật knowledge space FE. | Có thể chạy lại bài nhanh và trình diễn. Báo kết quả dưới từng môi trường. |

## Nền tảng dự kiến

Dùng React, TypeScript, Vite và SCSS, ưu tiên tái sử dụng cấu hình và lockfile của Web Sup đã chạy. Giữ Lucide, MapLibre GL JS, GSAP và `@gsap/react`. Cân nhắc Radix cho điều khiển phức tạp và TanStack Table với bảng có phân trang, lọc và danh sách lớn. Bắt đầu với `Intl` cho giờ Việt Nam và định dạng số, thêm date-fns nếu lịch cần tính toán múi giờ có kiểm chứng. Tách tải theo route, để MapLibre và player ngoài luồng đăng nhập/lịch, đo bundle thực trước khi chia chunk thêm.

Chuyển các logic đang có gồm WebSession, bản đồ, video, ảnh riêng tư, báo cáo, và fixture có giá trị. Giữ smoke cũ làm mốc. Tham khảo nhánh FE Drone về đọc preview/Range và geometry. Dùng hệ thiết kế của dự án mới cho trình bày và thao tác.

## Nghiệm thu

| Luồng | Dữ liệu và điều kiện xong |
| --- | --- |
| Phiên và điều hướng | Đăng nhập Supervisor, đổi dự án giữ module, lịch và thông báo mở đúng hồ sơ, tải lại khôi phục ngữ cảnh, hết phiên có đường đăng nhập lại. PM không dùng được lệnh chỉ dành Sup và ngược lại. |
| PDF, tuyến và đoạn | Supervisor tải PDF qua multipart và đọc được ETag, chờ VERIFIED rồi tạo dự án. PM trình GeoJSON, Sup xác nhận hoặc trả, PM chia và công bố đoạn. MapLibre hiện đúng phiên bản, lý trình và hình viền. Kiểm cả sai CRS và thiếu dữ liệu. |
| Khảo sát và GPS | Baseline, Ad hoc và nhiệm vụ giao một đoạn có fixture riêng. Cắt tối đa 60 giây, dịch cue về timeline mỗi clip và giữ GPS nhúng. Kiểm timestamp đầu, giữa, cuối và biên cue. Operator upload từng clip. Sup đọc job thật, range, ảnh, bbox và GPS drone đúng attempt. Kiểm video lỗi preview, hết dữ liệu, thiếu GPS và ca đủ nguồn. |
| AI đến Normal | PM chọn/ghép đúng nguồn và giao đo đạc, Crew nộp bằng chứng, PM duyệt và gửi hồ sơ, Sup duyệt ban đầu. PM giao sửa, Crew nộp ảnh trước/sau, PM xem và Sup xác nhận. Tải lại lịch sử, nội dung ảnh và trạng thái cuối. Thử stale version, gửi lại lệnh đã chấp nhận và dữ liệu ngoài scope. |
| Reporter đến theo dõi | Reporter nộp ảnh và GPS fixture hợp lệ, Sup mở đúng ảnh/candidates và triage/định tuyến, PM đối chiếu và xử lý, Sup thấy kết quả qua endpoint được phép. Kiểm GPS thiếu, ảnh thiếu, Case chưa gán và phản ánh riêng tư. |
| Quản trị và báo cáo | Các lệnh dự án, phạm vi, vòng đời, người dùng, drone và export có role, trạng thái, lỗi và bằng chứng cụ thể. Thử xuất thành công và trạng thái hàng đợi/lỗi. |

Mỗi task chạy kiểm tra có liên quan, so với SPEC và DESIGN rồi cập nhật checklist. Các luồng UI có Playwright chạy nhanh dạng headless và chế độ headed, có độ trễ đề xuất 350 ms để quan sát. Video trình diễn hoặc trace theo cấu hình, ảnh chụp không chứa mật khẩu, cookie và URL ký.

Kiểm typecheck, build, console, overflow, focus, keyboard, trạng thái tải/rỗng/lỗi tại 1440 px và 390 px. Cố định player khi chọn phát hiện, kiểm không dịch vị trí cuộn hơn sai khác do trình duyệt gây ra. Chụp màn, làm hai lượt review, chấm phân cấp thị giác, dễ dùng, responsive và trạng thái tối thiểu 9/10. Độ đủ chức năng chỉ đạt 10/10 khi mỗi thao tác nghiệp vụ trong phạm vi có bài qua. Sửa và đo lại các màn chưa đạt, tối đa bốn vòng báo cáo theo đề xuất thiết kế. Ghi số đo thực và phần không tái hiện được.

## Chạy trên các môi trường

- **Mock:** UI đầy đủ với adapter giả và fixtures cho các nhánh chính. Dữ liệu hoàn toàn cục bộ.
- **Docker:** API, SQL, MinIO và worker AI phải sẵn sàng khi chạy toàn luồng. Swagger hiện dùng 38443, Studio multi-role ở 8744. Ưu tiên một dự án thử riêng, tệp tối đa 60 giây. Khôi phục qua project/dataset ID khi upload đã hoàn tất.
- **Ubuntu:** Dùng FE local qua cùng cấu hình WebSession và proxy đã kiểm. So sánh đọc lại fixture DEMO, health và các request cần xác minh. Khi scope test cho phép tạo mới, dùng project DEMO riêng và theo dõi endpoint/S3 CORS ở đúng Origin. Kết quả local và Ubuntu cần ghi rõ SHA/phiên bản đã xác nhận, thời điểm, phạm vi và số bài.
