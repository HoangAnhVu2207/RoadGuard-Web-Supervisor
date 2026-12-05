# Bàn giao Web RoadGuard Supervisor

Mở [Web Sup trên Docker](http://127.0.0.1:4177/) hoặc [Web Sup kết nối Ubuntu](http://localhost:4178/). Dùng tài khoản Supervisor của môi trường đang mở. Màn đầu là **Lịch giám sát**. Từ **Cần duyệt**, mở trực tiếp bản trình tim tuyến hoặc hạng mục Normal. Nút chuông mở thông báo và tra phạm vi của hồ sơ trước khi điều hướng.

## Môi trường và vai trò

| Địa chỉ | Mục đích |
| --- | --- |
| [4177 · Web Sup Docker](http://127.0.0.1:4177/) và [8744 · Studio Docker](https://localhost:8744/) | Kiểm đầy đủ với dữ liệu thử. Studio dùng PM, Operator, Crew và Reporter để tạo hồ sơ trước khi Supervisor thao tác. |
| [4178 · Web Sup Ubuntu](http://localhost:4178/) | Đăng nhập, gia hạn, đăng xuất và đọc API theo phạm vi tài khoản WebSession. |
| [8743 · Web Sup Ubuntu demo](https://localhost:8743/) và [8745 · Studio Ubuntu](https://localhost:8745/) | Lặp lại một luồng liên vai trò trên dự án demo được giao. HTTPS cục bộ cần chứng chỉ tin cậy và Origin được storage chấp nhận. Luồng đã chạy trên dự án có mã WEB-DEMO-MX9OVSU7. |

[Ma trận API Supervisor](API-SUP.md) ghi API và quyền theo màn. Cấu hình preview là một lớp kiểm bổ sung, BE vẫn quyết định quyền theo WebSession và phạm vi tài nguyên. Mỗi vai trò dùng một phiên. Thư mục profile Chrome của các môi trường tách riêng để tái sử dụng cookie phiên đúng nơi.

## Cách kiểm luồng chính

1. Trên Web Sup, mở **Thông tin dự án → Tạo dự án**. Chọn PM, nhập ngày và tải PDF bàn giao. Khi tệp có trạng thái VERIFIED, lưu dự án rồi mở lại PDF.
2. Trên Studio, chuyển PM, chọn chính dự án đó, nộp GeoJSON và trình tuyến. Trở lại Web Sup, mở hồ sơ từ **Cần duyệt**, xem tuyến và xác nhận theo ngày hiệu lực. PM công bố đoạn, đưa Operator vào dự án và giao nhiệm vụ đúng phạm vi.
3. Trên Studio, chuyển Operator và mở nhiệm vụ đã giao. Nộp một MP4 DJI có SRT nhúng. Web Sup theo dõi từ **Nhiệm vụ khảo sát → Lượt nộp → Xem video & phân tích AI**. Dùng **Lỗi trước** và **Lỗi sau** để đối chiếu ảnh, khung khoanh, thời điểm và vị trí thiết bị bay.
4. Trên Studio, PM quyết định trên phát hiện rồi giao Crew đo đạc. Crew nộp ảnh và số đo. PM xem xét kết quả và trình phương án Normal. Trên Web Sup, mở hạng mục từ **Cần duyệt** và duyệt phương án.
5. PM phân công Crew sửa. Crew nộp ảnh trước và sau, PM xem xét. Trên Web Sup, mở lại hạng mục **Chờ xác nhận hoàn tất**, kiểm ảnh và xác nhận. Tải lại chi tiết để kiểm trạng thái Confirmed và lịch sử.
6. Với phản ánh, dùng Reporter nộp ảnh thử trong Studio. Trên Web Sup, chọn Case, xem từng nguồn, mở ảnh và đối chiếu ứng viên tuyến được BE trả. PM quyết định việc liên kết khiếm khuyết theo phạm vi của PM.

Khi thử bằng dữ liệu Kênh Đông, PDF, GeoJSON và ảnh dùng bộ assets của RoadGuard-FE-FT95. Clip chạy luồng thật là 1123-doan-02-01.mp4 và có 44 cue GPS. Bộ DJI 0162 có bốn phần kèm SRT đã dịch theo mốc của từng phần. Chọn clip có track phù hợp đoạn được giao trước khi nộp. [Thư mục fixture thử](E:/RoadGuardTestsTemp/studio-sup-fixtures) · [Kiểm chứng cắt DJI 0162](E:/RoadGuardTestsTemp/studio-sup-fixtures/DJI_0162-four-parts/verification.json)

Ca `AD_HOC` trên Docker dùng một clip 59,8 giây cho đoạn 2. Dataset `928211d1-3453-411d-ab9f-94ac2c8e63c2` trả ảnh AI và GPS. Clip có âm thanh trong ca thiếu SRT trả ảnh AI, còn bản xem báo thiếu cấu hình âm thanh. Màn phân tích vẫn mở ảnh của đúng lần xử lý và cho biết bản xem gặp lỗi. [Bay đột xuất và AI](E:/RoadGuardTestsTemp/sup-t13-final-live) · [Trạng thái preview](E:/RoadGuardTestsTemp/sup-t13-final-live/preview.json)

## Chạy tự động

Mở hai preview của Docker, cài Chrome và Node.js 24. Từ thư mục WebHoangHai, trỏ RG_LOCAL_ACCOUNTS đến JSON tài khoản thử của Docker, RG_LOCAL_PDF đến PDF, RG_LOCAL_ROUTE đến GeoJSON và RG_LOCAL_VIDEO đến MP4. Đặt RG_SUP_DOCKER_CA khi đường dẫn CA khác mặc định. Giữ tệp tài khoản, profile Chrome và kết quả chạy ở thư mục riêng trên máy.

~~~powershell
npm ci
npm run build
node --test tools/supervisor-server.test.mjs
npm run test:fast
$env:RG_SUP_ENV = 'docker'
npx playwright test -c playwright.supervisor.config.ts supervisor.spec.ts login-visual.spec.ts ux-audit.spec.ts
.\tools\run-docker-flow.ps1
.\tools\run-docker-flow.ps1 -Demo
~~~

Ca mặc định chạy headless. Chế độ Demo mở Chrome và làm chậm mỗi thao tác 350 ms. Mỗi lần chạy mới tạo dự án thử. Để tiếp tục, truyền ResumeProject và ResumeTask hoặc ResumeDataset. Khi đã có hồ sơ sửa chữa, truyền thêm ResumeRepairPackage và ResumeRepairItem cùng ResumeDataset. Runner kiểm ID giữa các chặng và ghi bằng chứng GET Confirmed. [Kết quả Chrome mở cửa sổ](E:/RoadGuardTestsTemp/sup-t18-final-headed/ebabd459-75d1-4b79-a19b-201dae7aa14c)

Profile Ubuntu đọc dùng RG_SUP_ENV=ubuntu và RG_TEST_ACCOUNTS trỏ đến Markdown tài khoản riêng. Luồng Ubuntu demo dùng runner bên dưới và mở hai preview HTTPS trước khi chạy. Trên dự án đã nghiệm thu, truyền bộ ID để đọc lại đúng lượt đã có.

~~~powershell
$env:RG_SUP_ENV = 'ubuntu'
npx playwright test -c playwright.supervisor.config.ts ubuntu-read.spec.ts
.\tools\run-ubuntu-flow.ps1 -Accounts $env:RG_TEST_ACCOUNTS -ResumeProject d336c50f-0826-4b42-8f1a-01b4f68e9786 -ResumeDataset ed74a404-9865-4b97-b5c3-13b6c3c53a8e -ResumeRepairPackage 0e02bf5a-f421-40e1-8506-462a198b674d -ResumeRepairItem f70e8af3-0e30-4569-a9d5-c1a5005c6145
~~~

## Hồ sơ đã xác minh

| Môi trường | Dự án | Lượt AI và hạng mục |
| --- | --- | --- |
| Docker | b3a871ad-97f6-4d32-921e-aaa5a5ccaceb | Dataset a049bd62-025c-4343-a679-938a9e7f89ba. Job 2ee76802-7181-454f-a621-a7acae8fe935. Hạng mục 90444660-95ed-4c1c-bacc-a8acf3e8730c Confirmed, có ảnh `BEFORE` và `AFTER`. |
| Ubuntu demo | d336c50f-0826-4b42-8f1a-01b4f68e9786 | Dataset ed74a404-9865-4b97-b5c3-13b6c3c53a8e. Job 98f6d5d3-67b5-44e3-b9d2-164c6bc12faa. Hạng mục f70e8af3-0e30-4569-a9d5-c1a5005c6145 Confirmed. |

Hai môi trường đều đọc GPS ở mốc ảnh thực và preview 1080p khi preview sẵn sàng. GPS SRT thể hiện vị trí thiết bị bay. Case dùng GPS của từng ảnh. Vị trí khiếm khuyết do quy trình thẩm định xác nhận. [Docker · AI/GPS và Normal](E:/RoadGuardTestsTemp/sup-t18-before-and-after/04fc0970-207f-47b9-9c2b-4e47bc57d64b) · [Ubuntu · kết quả demo](E:/RoadGuardTestsTemp/sup-ubuntu-demo-20261205)

Studio chuẩn bị minh chứng của Crew trong `web/repair.js`. Lần nộp `REPAIR_CLAIM` mới gửi cả tham chiếu ảnh `BEFORE` đã xác minh khi đánh giá lẫn ảnh `AFTER`. Một số hồ sơ cũ, gồm hạng mục demo Ubuntu ở bảng trên, chỉ có ảnh `AFTER` trong lần nộp hiện hành. Web báo thiếu ảnh trước ở chính hồ sơ đó. [Studio đang dùng](D:/RoadGuard-AI-LocalTest/roadguard-studio-portable)

Các ca bao phủ thao tác theo vai trò, hồ sơ cần có và mức kiểm chứng ghi tại [checklist T01–T18](../TASKS.md) và [Product Design Audit](../UI_UX_AUDIT.md).

## Quay lại phiên bản FE

Trong GitHub Desktop, thêm repo D:\WebHoangHai, lưu thay đổi đang làm rồi chọn nhánh từ **Current branch**. Chọn rollback/ui-v1 ở mốc ui-v1, main ở mốc ui-v2 hoặc codex/sup-workflow ở mốc sup-workflow-20261205. Chạy lại npm run build và mở preview từ cùng thư mục sau khi đổi nhánh. [README](../README.md)
