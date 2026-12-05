# Thiết kế Web Supervisor

Lịch tuần là điểm vào. Supervisor quét lịch, thấy hồ sơ cần duyệt và mở ngay đúng công việc. Mỗi màn ưu tiên một hành động nghiệp vụ hoặc thông tin cần quyết định, sau đó mới đến ngữ cảnh và mã tra cứu.

## Giao diện chung

- Dùng nền ngà sáng `#FAF7F2`, bề mặt trắng `#FFFFFF`, viền `#E7DFD5`, chữ chính `#292524`. Cam ấm `#EA580C` dành cho điểm nhấn. Nút có chữ trắng dùng nền `#C2410C` và hover `#9A3412`. Mục đang chọn dùng `#FFF7ED`, viền `#FED7AA` và chữ `#9A3412`. Kiểm độ tương phản AA trên phần tử hiển thị cuối.
- Dùng Inter có glyph tiếng Việt hoặc font hệ thống. Kích thước tham chiếu desktop 28 px cho đầu trang, 20 px cho tiêu đề khu vực, 14–16 px cho thông tin, 12–13 px cho ngữ cảnh phụ. Dùng chữ số tabular cho lịch và lý trình. Khoảng cách dựa trên bội số 4 px, thẻ ít tầng bóng.
- Cột điều hướng gồm **Giám sát & Hiện trường**, **Kỹ thuật & Hạ tầng tuyến**, **Quản trị dự án** và **Nguồn lực & Hệ thống**. Một nhóm mở trong sidebar thường. Nút thu gọn ở chân sidebar, vùng chạm 44 px. Sidebar desktop có chiều cao theo viewport, mỗi lần mở một nhóm. Màn hẹp mở menu từ header và đóng bằng Escape hoặc khi chọn mục.
- Header chứa bộ chọn dự án, chuông thông báo, tên người dùng và nút đăng xuất. Đổi dự án giữ module và bỏ mã hồ sơ thuộc dự án cũ. Lịch khôi phục tuần và chế độ xem khi quay lại trong cùng phiên. Thông báo đọc scope rồi mở đúng tài nguyên.
- Đăng nhập dùng ảnh drone thật bên trái và biểu mẫu bên phải ở desktop. Mobile đặt biểu mẫu trước. Dùng tên sản phẩm, nhãn trường, nút đăng nhập, trạng thái và hướng dẫn xử lý lỗi. Giữ phần nhận diện môi trường ở tài liệu test và màn mock.
- Thẻ có thứ tự **tên và trạng thái → ngữ cảnh giúp quyết định → mã tra cứu**. Hiện mã ngắn `#1764`, tooltip có thể truy cập bằng bàn phím và nút sao chép đầy đủ. Dùng dấu chỉ trạng thái kèm chữ như **Đạt chuẩn**, **Chờ PM duyệt**, **Chờ Supervisor duyệt**, **Thiếu dữ liệu định vị**. Nhãn lỗi và trạng thái dựa trên từng DTO và ngữ cảnh nghiệp vụ.

## Bố cục theo công việc

| Màn | Điểm nhìn đầu tiên | Hành vi cần giữ |
| --- | --- | --- |
| Lịch | Dãy ngày dễ quét, hôm nay nổi rõ, Cần duyệt có số lượng và đích đi | Desktop lưới tuần và cột việc. Mobile hiển thị dải bảy ngày ở chế độ tuần, đánh dấu hôm nay và ngày có hoạt động. Lịch danh sách chỉ hiện các nhóm ngày có hoạt động. Nút tới Cần duyệt nằm ngay đầu màn. Chọn mục mở route của nhiệm vụ hoặc hồ sơ, đặt focus vào đầu nội dung. |
| Nhiệm vụ | Tên, trạng thái, hạn và người bay | Thẻ lượt nộp có thời gian, phạm vi, tình trạng và nút Xem video & phân tích AI. |
| Lượt phân tích | Trạng thái tiếp nhận, phạm vi và chất lượng nguồn | Danh sách lượt có trạng thái và lý do nếu BE cấp. Đọc chất lượng nguồn theo phạm vi lượt nộp, đọc GPS theo lượt và mốc hình. |
| Xem video và AI | Player lớn và phát hiện đang chọn | Kiểu YouTube với danh sách phát hiện cạnh video, đặt dưới trên mobile. Nút **Lỗi trước** và **Lỗi sau** ở thanh điều khiển. Giữ player 16:9 và vị trí cuộn khi đổi phát hiện, kể cả qua hai trang kết quả. Vẽ SVG trong vùng ảnh của video tại đúng mốc hình. Hiển thị ảnh minh chứng gốc ở khung riêng và mở ảnh lớn bằng bàn phím. |
| Phản ánh | Ảnh phóng to được, giờ và vị trí chụp | Cột ứng viên gần với khoảng cách và lý do theo BE. Mobile xem ảnh trước, sau đó chọn ứng viên hoặc mở bản đồ. |
| Tuyến và đoạn | Bản đồ xem rõ mặt đường và đoạn được chọn | Viền theo hình học BE, fill trong suốt. Danh sách lý trình đồng bộ bản đồ, có thao tác bàn phím và chọn đoạn từ hai phía. |
| Phạm vi tuyến | Hạng mục theo dõi theo đoạn | Lý trình, loại khiếm khuyết, căn cứ bàn giao và bảo hành rõ. Tách dữ liệu hợp lệ, thiếu và chờ xác nhận. |
| Hồ sơ sửa chữa | Trạng thái, việc tiếp theo và ảnh trước/sau | Desktop danh sách và chi tiết. Mobile route chi tiết riêng. Kiểm nguồn đo đạc và lịch sử ngay cạnh quyết định, modal ảnh dùng zoom và trở về đúng focus. |
| Thông tin dự án | Tên đầy đủ, PM chính, bảo hành và hồ sơ PDF | Tên dài tự xuống dòng. Bố cục nhóm thông tin dự án, người phụ trách, PDF. Tạo dự án dùng form riêng. |
| Vòng đời | Thi công, bàn giao/vận hành, bảo hành và tiếp nhận | Bốn nhóm đọc tuần tự, mỗi nhóm lấy trạng thái riêng. Hành động gắn vào hồ sơ đủ điều kiện, ghi lịch sử. |
| Báo cáo | Bốn chỉ số từ cùng bộ lọc | Bảng, dòng thời gian, thao tác xuất theo phạm vi đang dùng. Hiển thị tiến độ tệp xuất. |
| Nhân sự | Phạm vi danh bạ, chỉ số, tìm kiếm và lọc vai trò | Danh bạ công ty và thành viên dự án có bộ lọc vai trò và tìm theo tên. Drawer mở thông tin người được chọn và trả focus khi đóng. |
| Thiết bị bay | Trạng thái thiết bị và tìm nhanh theo số hiệu | Tabs dễ chạm, bảng chuyển thành thẻ ở mobile. Tách trạng thái kinh doanh, thời gian cập nhật và thao tác đăng ký/sửa. |

## Trạng thái và chuyển động

Skeleton giữ kích thước nội dung. Khi rỗng, nêu điều kiện lọc hoặc bước tiếp theo có thật. Lỗi có hành động thử lại hoặc đăng nhập lại đúng nguyên nhân. Lỗi ảnh, PDF hoặc nền bản đồ giữ các thao tác khác trong màn. Desktop và mobile đều cho Tab tới điều khiển, Enter kích hoạt, Escape đóng lớp phủ và trả focus.

GSAP cho chuyển ngữ cảnh như mở drawer và nhấn mạnh phát hiện vừa chọn, khoảng 140–200 ms. Dùng CSS cho hover/focus. Ưu tiên transform và opacity, dùng `useGSAP` theo scope, dọn listener/tween khi rời màn. Dùng `prefers-reduced-motion` và giữ focus, điểm cuộn, hành động chính ổn định khi tắt hiệu ứng.

## Quy tắc giữ ngữ cảnh khi xử lý

- Hiển thị hành động tại tài nguyên chịu tác động. Đưa tên, trạng thái và bước tiếp theo lên đầu khi mở chi tiết từ lịch hoặc thông báo. Ở màn hẹp, mở hồ sơ trong route riêng và giữ thao tác chính gần đầu nội dung.
- Với Case, nhân sự, sửa chữa và báo cáo, dùng nút hoặc liên kết có đích nhận biết được bằng bàn phím. Hộp ảnh dùng ảnh thật của nguồn, phóng to, thoát bằng Escape và trả focus. Trả lời lỗi cạnh phần vừa thao tác.
- Dùng viền tuyến trong suốt theo geometry MapLibre. Khi lớp nền bản đồ gặp lỗi, giữ phần hình học và điều hướng lý trình. Gắn điểm ảnh phát hiện vào GPS thiết bị bay theo nguồn khi có. Bản đồ ảnh phủ mặt đường cần dữ liệu ảnh đã nắn và phạm vi địa lý xác định.
- Khi sửa thiết kế, lưu ảnh Product Design ở cả 1440 × 900 và 390 × 844, xem trực tiếp trạng thái có hồ sơ và trạng thái rỗng. Chạy test hành vi cùng các ca keyboard, media, tải lỗi và responsive liên quan. [Bằng chứng nghiệm thu](UI_UX_AUDIT.md)
