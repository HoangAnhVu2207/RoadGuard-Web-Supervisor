# Quy tắc phát triển RoadGuard Web Supervisor

Trước mỗi thay đổi, đọc [SPEC.md](SPEC.md), [DESIGN.md](DESIGN.md), [ma trận API](docs/API-SUP.md) và task tương ứng trong [TASKS.md](TASKS.md). Xem quyết định còn mở và bằng chứng tại [CLARIFY.md](CLARIFY.md).

## Ranh giới dự án

- Code ứng dụng, test và tài liệu FE nằm trong repo WebHoangHai. Dùng BE ghim trong ma trận làm nguồn contract. Dùng Studio và các bộ tài sản trên E cho fixture.
- Mỗi người dùng thao tác bằng chính phiên của vai trò. Supervisor dùng WebSession. PM, Operator, Crew và Reporter chuẩn bị dữ liệu qua Studio hoặc automation phù hợp với kênh được BE hỗ trợ.
- Tái sử dụng logic đã kiểm của Web Sup cũ khi di chuyển sang thư mục mới. Đối chiếu luồng đang dùng trước khi thay và kiểm đường dẫn đến cả trang lẫn hồ sơ trực tiếp.
- Đặt ảnh/video/SRT thực, tài khoản demo, state Playwright, log và tệp xuất ở thư mục test cấu hình riêng. Commit fixture giả hoặc fixture nhỏ được phép chia sẻ.

## Tổ chức code

```text
src/
  live/                  router, WebSession, proxy client, màn nghiệp vụ và API của từng màn
  components/            shell, điều khiển và hộp thoại dùng chung
  geometry/              bản đồ và tương tác tuyến ở giao diện mẫu
  media/                 trình xem video, mốc khung và khung khoanh
  calendar/              lịch của giao diện mẫu
  reviews/               hồ sơ của giao diện mẫu
  shell.scss             kiểu dùng chung cho shell
tests/                   test Playwright theo profile và nghiệp vụ
tools/                   preview, profile, runner và kiểm proxy
```

- Component có `.tsx` và stylesheet `.scss` hoặc `.module.scss` liền kề. Đặt `.types.ts`, `.api.ts`, `.mock.ts` tại feature khi có dữ liệu hoặc hành vi tương ứng. Dùng shared cho phần có nhiều nơi sử dụng.
- View nhận dữ liệu đã chuẩn hóa qua adapter. Phân trang, nhãn tiếng Việt, format ngày/giờ, GPS và đồng bộ video được kiểm trong module sở hữu. Giữ identity đầy đủ cho request và URL. Hiển thị bốn ký tự đầu của UUID/mã băm trong badge, có chức năng sao chép giá trị đầy đủ.
- Đọc design-taste-frontend và GSAP React/Performance đã dùng ở Web Sup hiện có trước khi chỉnh UI. Dùng `useGSAP` với scope khi cần motion. Load MapLibre, player và màn phụ theo route. [Bộ skill Web Sup](<D:/Project FE/RoadGuard-Supervisor-Web/.agents/skills>) · [GSAP skills](https://github.com/greensock/gsap-skills/tree/aed9cfd3277740755f6bfc1155c7aa645403b760)

## Dữ liệu thật và kiểm thử

- Bật thao tác theo contract, vai trò, trạng thái và version của đúng tài nguyên. Mỗi mutation kiểm phản hồi và GET đọc lại. Giữ cookie thuộc trình duyệt, token trong phạm vi phiên, cùng một key và payload khi replay lần gửi bị mất phản hồi. Sau xung đột phải tải phiên bản mới và xác nhận lại quyết định.
- Trình xem dùng URL nội dung do BE cấp qua WebSession. Giữ nguyên URL S3 ký sẵn. Dùng manifest và metadata của nguồn để ghép GPS, frame, bbox, geometry và file.
- Kiểm ở 1440 px và 390 px. Mỗi luồng có bài headless nhanh và chế độ trình diễn mở trình duyệt. Báo riêng mock, Docker và Ubuntu, có mã hồ sơ và kết quả khi phù hợp. Tham chiếu [điều kiện nghiệm thu](PLAN.md#nghiệm-thu).
- Trước commit, cập nhật knowledge space FE cho thay đổi thực tế trong SPEC, DESIGN hoặc API-SUP. Ghi lịch sử vào `CHANGELOG.md` khi có lần thay đổi cần ghi. Giữ quy trình và spec ở dạng hiện hành.
