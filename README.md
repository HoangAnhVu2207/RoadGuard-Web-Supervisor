# WebHoangHai

Web RoadGuard Supervisor gồm hai phiên bản lưu trong Git.

| Phiên bản | Nhánh | Tag |
| --- | --- | --- |
| Trước khi cải tiến giao diện | rollback/ui-v1 | ui-v1 |
| Sau khi cải tiến giao diện | main | ui-v2 |

## Chọn phiên bản bằng GitHub Desktop

1. Mở kho WebHoangHai và lưu phần đang chỉnh bằng commit hoặc stash.
2. Chọn **Current branch**, rồi chọn **rollback/ui-v1** để mở bản cũ hoặc **main** để trở lại bản mới.
3. Build lại sau khi đổi nhánh để preview dùng đúng mã vừa chọn.

## Chạy giao diện mẫu

Dùng Node.js 24 với npm. Chạy các lệnh trong thư mục repo.

    npm ci
    npm run build
    npm run preview -- --host 127.0.0.1 --port 4180 --strictPort

Mở [giao diện mẫu tại cổng 4180](http://127.0.0.1:4180/).

## Chạy với RoadGuard Docker

Mở stack RoadGuard Docker. Đặt biến môi trường RG_SUP_DOCKER_CA trỏ đến chứng chỉ CA của môi trường local nếu đường dẫn trên máy khác với cấu hình trong tools/supervisor-server.mjs. Dừng tiến trình preview cũ ở 4177 nếu cổng đang được sử dụng.

    npm run build
    node tools/supervisor-server.mjs docker

Mở [Web Supervisor tại cổng 4177](http://127.0.0.1:4177/) và đăng nhập bằng tài khoản Supervisor của Docker.

## Tài liệu của bản hiện tại

- [Đặc tả](SPEC.md)
- [Thiết kế](DESIGN.md)
- [Ma trận API Supervisor](docs/API-SUP.md)
- [Kết quả audit UI/UX](UI_UX_AUDIT.md)
- [Nhật ký thay đổi](CHANGELOG.md)
