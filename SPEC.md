# Đặc tả RoadGuard Web Supervisor

Bản dự thảo 05/12/2026. Web Supervisor độc lập tại repo WebHoangHai. Mở **Lịch giám sát** với các hồ sơ **Cần duyệt**. Bản giao diện dùng mock tiếng Việt trước để duyệt thiết kế. Sau đó dùng adapter WebSession và xác minh BE qua các vai trò thật. [Nguồn và điểm đã làm rõ](CLARIFY.md) · [Thiết kế](DESIGN.md) · [Ma trận API](docs/API-SUP.md)

## Luồng nghiệp vụ

1. Supervisor tạo dự án cùng PM chính và hồ sơ PDF hợp lệ. PM chuẩn bị và trình tim tuyến. Supervisor kiểm bản trình, xác nhận hoặc trả lý do. PM công bố bộ đoạn sau khi đủ điều kiện.
2. PM lập lịch, giao Operator và chọn phạm vi. Operator nộp clip của nhiệm vụ. BE xác minh tệp, tiếp nhận dataset và cung cấp trạng thái xử lý. Supervisor theo dõi lượt nộp và kết quả AI. PM thẩm định nguồn và quyết định liên kết hoặc ghi nhận khiếm khuyết.
3. PM giao đo đạc. Crew nộp ảnh và số đo. PM duyệt đo đạc, lập hồ sơ Normal. Supervisor duyệt ban đầu hoặc yêu cầu chỉnh theo trạng thái. PM giao Crew sửa. Crew nộp minh chứng. PM xem hồ sơ Crew. Supervisor xác nhận hoàn tất hoặc yêu cầu chỉnh qua lệnh tương ứng.
4. Reporter gửi phản ánh kèm ảnh. Supervisor phân loại và định tuyến Case khi quyền và trạng thái cho phép. PM xử lý liên kết, tách hoặc kết luận Case. Supervisor theo dõi kết quả và minh chứng theo phạm vi được cấp.

## Màn hình và điều kiện hoàn thành

Tên route dưới đây là đích thiết kế. Khi di chuyển ứng dụng, các đường dẫn cũ như `#/calendar`, `#/{projectId}/geometry` và liên kết hồ sơ đã dùng phải đến đúng nội dung qua alias hoặc ánh xạ trực tiếp.

| # | Màn và đích | Yêu cầu |
| --- | --- | --- |
| 1 | Lịch giám sát `/schedule` và `/:projectId/schedule` | Lịch tuần và danh sách theo giờ Việt Nam `Asia/Ho_Chi_Minh`. Lọc dự án, chuyển tuần và Hôm nay. Cần duyệt có liên kết đúng bản trình, hạng mục hoặc công việc. Giữ ngày và bộ lọc khi quay lại. Khảo sát định kỳ chỉ hiển thị lượt đã lưu bởi BE trong kỳ bảo hành. |
| 2 | Nhiệm vụ khảo sát `/:projectId/surveys` và `/:projectId/surveys/:taskId` | Xem kế hoạch, đoạn, Operator, hạn, phạm vi và lượt nộp. Hiển thị chờ nộp, bổ sung, lỗi hoặc đã tiếp nhận căn cứ vào từng dữ liệu. Thẻ có ảnh hoặc icon và đường dẫn **Xem video & phân tích AI**. |
| 3 | Lượt phân tích `/:projectId/datasets/:datasetId` | Xem chất lượng và phạm vi dataset, lịch sử job/lượt, trạng thái xử lý, tình trạng GPS và lỗi nếu có. Chọn đúng job và attempt khi điều hướng. Hiển thị **Chưa có phát hiện** sau khi đã xử lý và danh sách rỗng. Tác vụ vận hành như thử lại preview/job đi qua capability riêng, xác minh thêm trước khi bật. |
| 4 | Xem video và phát hiện AI `/:projectId/datasets/:datasetId/runs/:runId` | Player 1080p khi BE có preview tương ứng. Phân trang detections, đọc fact của phát hiện được chọn, hiển thị loại, độ tin cậy, timestamp, bbox và trạng thái thẩm định do BE trả. **Lỗi trước** và **Lỗi sau** đổi đúng mục ở biên trang, giữ kích thước player và điểm cuộn. Clip/attempt, thời gian và hệ quy chiếu của bbox phải khớp. |
| 5 | Phản ánh sự cố `/:projectId/cases` và `/:projectId/cases/:caseId` | Hiển thị Case, từng phản ánh, ảnh, thời điểm, GPS ảnh nếu có và ứng viên tuyến. Hỗ trợ hàng đợi chưa gán ở ngữ cảnh toàn công ty. Supervisor triage/định tuyến theo trạng thái và quyền. PM phụ trách quyết định trùng nguồn. |
| 6 | Tuyến và đoạn `/:projectId/routes` | Xem bản trình và checklist readiness, xác nhận hoặc trả bản trình. Bản đồ MapLibre hiển thị tim tuyến, viền và đoạn được chọn cùng lý trình. Truy cập trực tiếp từ cảnh báo phải lấy đúng draft/phiên bản. Nếu thiếu geometry, giữ thông tin và danh sách từng đoạn. |
| 7 | Phạm vi tuyến `/:projectId/coverage` | Hiển thị **Hạng mục theo dõi theo đoạn**, nguồn bàn giao, kỳ bảo hành, phiên bản và dữ liệu còn thiếu. Gắn hồ sơ hoặc xác nhận phạm vi khi lệnh có điều kiện và scope hợp lệ. |
| 8 | Hồ sơ sửa chữa `/:projectId/repairs` và `/:projectId/repairs/:packageId/:itemId` | Master-detail cho Normal và chế độ theo dõi Fast Track. Xem điều kiện, hồ sơ đo đạc, ảnh trước/sau, lịch sử. Làm rõ lượt duyệt ban đầu và lượt xác nhận hoàn tất. Mọi quyết định dùng version của đúng hạng mục/nguồn và được GET đọc lại. |
| 9 | Thông tin dự án `/:projectId/project` và tạo mới `/projects/new` | Xem PM, thông tin dự án, kỳ bảo hành và PDF theo scope. Tạo/cập nhật dự án, thay PM chính, khai báo bảo hành và gắn hồ sơ theo lệnh được BE cho phép. Đọc lại dữ liệu sau lưu. |
| 10 | Vòng đời dự án `/:projectId/lifecycle` | Bốn nhóm có dữ liệu riêng gồm thi công, bàn giao/vận hành, bảo hành và tiếp nhận phản ánh. Hiển thị căn cứ và lịch sử. Lệnh xác nhận, đóng và chuyển nghĩa vụ dùng đúng capability, tham chiếu và version. |
| 11 | Báo cáo dự án `/:projectId/reports` | Tổng hợp, phân rã theo đoạn và loại lỗi, lọc thời gian và xem timeline. Tệp do BE xuất theo scope. Dùng exportId để theo dõi, lấy manifest và tệp khi sẵn sàng. |
| 12 | Quản lý nhân sự `/:projectId/personnel` | Tìm và lọc vai trò. Tách danh bạ công ty và thành viên dự án, hiển thị số từ số liệu đủ phạm vi. Xem hồ sơ trong drawer, quản trị theo quyền. Đổi PM chính đọc version và người nhận từ luồng dự án. |
| 13 | Thiết bị bay `/:projectId/drones` | Tra cứu, lọc trạng thái, xem, đăng ký/cập nhật drone theo quyền công ty. Hiển thị **Không có thiết bị** khi kết quả thật rỗng. Giữ rõ phạm vi của tài nguyên dùng chung giữa các dự án. |

Đăng nhập, hồ sơ cá nhân, chuông thông báo và bộ chọn dự án dùng shell chung. Cần duyệt là danh sách tác vụ trên lịch và một màn đầy đủ cho tập công việc. Điều phối đồng hồ, tiếp nhận hồ sơ, quản trị danh mục, lời mời và lưu giữ hiện trong màn sở hữu hoặc mục quản trị phụ theo ma trận. Từng lệnh có route, vai trò, điều kiện, schema/DTO và ca kiểm tương ứng trước khi đánh dấu nối thật.

## Media, GPS và bản đồ

- Dùng nội dung preview BE, `preload="metadata"` và HTTP Range. Chạy MP4 trực tiếp với WebSession. Chỉ bật HLS khi server cấp manifest HLS. UI dùng thumbnail có scope, video tải khi người dùng mở. Source có thể giữ 1080p nếu preview BE đã sẵn sàng.
- Dùng `timestampMs` cùng hệ tọa độ bbox/frame đúng nguồn. Tính vùng hình thực sau khi letterbox/pillarbox và lấy mốc khung sau seek qua `requestVideoFrameCallback` hoặc cơ chế tương đương. Khi thiếu dữ liệu xác minh, cho mở frame nguồn và gắn bbox chỉ khi có thể đối chiếu. Ưu tiên frame ở ngay khung player, giữ chiều cao.
- SRT gốc đồng hành với clip. Tọa độ gán theo khoảng cue chứa thời điểm phát hiện của đúng attempt. Hiển thị riêng GPS drone, GPS ảnh chụp và GPS/vị trí xác nhận của khiếm khuyết. Giữ trạng thái thiếu/ước tính từ BE, dùng ảnh hoặc tọa độ có provenance.
- Kiểm tra WGS84, CRS kỹ thuật và phạm vi. Dùng `geometry-package` cho geometry xuất bản. Hiển thị polygon đoạn có nguồn rõ, hoặc dải viền bám tuyến với bề rộng có căn cứ và nhãn minh họa. Giữ basemap và mặt đường nhìn được qua overlay. Ảnh tại điểm GPS là popup/gallery. Raster phủ đường là phần mở rộng khi có ảnh nắn địa lý.

## Phiên và lỗi

WebSession dùng cookie HttpOnly theo browser và X-CSRF-TOKEN theo phiên. Xác định quyền và version theo API thật. Giữ nguyên opaque ID, cursor và ETag. Sau lỗi tạm thời, chỉ gửi lại lệnh với key/cùng payload theo contract. Khi mất quyền hoặc sai scope, dừng action và dẫn về trang hợp lệ. Khi dữ liệu hồ sơ đổi, tải lại và yêu cầu người dùng xem lại quyết định.

Loading, rỗng, lỗi, phân quyền, lỗi file, hết phiên, version cũ và dữ liệu thiếu đều có trạng thái thiết kế. Hiển thị nội dung tiếng Việt phù hợp người dùng. Mã tương quan dùng khi cần hỗ trợ. Kết quả mock, Docker và Ubuntu ghi riêng tại [kế hoạch nghiệm thu](PLAN.md#nghiệm-thu).
