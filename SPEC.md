# Đặc tả RoadGuard Web Supervisor

Rà soát ngày 05/12/2026 theo mốc `sup-workflow-20261205` trong repo WebHoangHai. Supervisor mở **Lịch giám sát** để thấy việc trong tuần và hồ sơ **Cần duyệt**, rồi đi thẳng vào nhiệm vụ, bản trình hoặc hạng mục để xử lý. Thao tác nghiệp vụ phụ thuộc vào vai trò, phạm vi dự án, trạng thái và phiên bản hồ sơ do BE cung cấp. [Thiết kế](DESIGN.md) · [Ma trận API](docs/API-SUP.md) · [Nguồn và quyết định](CLARIFY.md)

## Luồng nghiệp vụ

1. **Dự án và tuyến.** Supervisor chọn PM chính, nhập thông tin bàn giao và bảo hành, tải PDF. Sau khi tệp `VERIFIED`, FE gửi lệnh tạo và đọc lại dự án. PM chuẩn bị và trình tim tuyến. Supervisor xem đúng bản trình `SUBMITTED`, nhập lý do, xác nhận khi đủ điều kiện hoặc trả về PM. Xác nhận cần ngày hiệu lực. PM chia và công bố bộ đoạn theo điều kiện của BE.
2. **Khảo sát và AI.** PM lập lịch trong kỳ bảo hành, chọn phạm vi tuyến hoặc bộ đoạn của nhiệm vụ, giao Operator. Operator nộp video DJI vào nhiệm vụ đã nhận. BE xác minh tệp và tạo dataset, theo dõi công việc AI. Supervisor xem video, phát hiện, ảnh và vị trí drone được ghi nhận. PM thẩm định nguồn, lưu `KEEP_NEW`, `LINK_EXISTING` hoặc `REJECT` theo nghiệp vụ. Thiếu GPS được hiển thị theo dữ liệu thực tế để người có trách nhiệm đối chiếu đoạn và minh chứng.
3. **Đo đạc và sửa chữa Normal.** PM giao đo đạc sau khi xác định khiếm khuyết. Crew nộp số đo và ảnh. PM duyệt đo đạc, lập phương án. Supervisor duyệt phương án khi hạng mục ở `AwaitingApproval`. PM giao Crew sửa. Crew nộp ảnh trước và sau, PM xem xét lần nộp. Khi hạng mục sang `Reviewed`, Supervisor đối chiếu minh chứng và xác nhận hoàn tất. FE đọc lại trạng thái `Confirmed` và lịch sử. Hai quyết định của Supervisor dùng lý do và version của hạng mục. Các lệnh yêu cầu chỉnh và xử lý Fast Track đi theo capability của từng chặng. [Quyền và trạng thái](docs/API-SUP.md#quyền-và-tham-chiếu)
4. **Phản ánh.** Reporter gửi phản ánh kèm ảnh. Supervisor mở Case, xem từng phản ánh và ảnh, đối chiếu ứng viên tuyến do BE trả theo nguồn, đọc lịch sử định tuyến. Profile Docker mở phân loại và định tuyến theo quyền và trạng thái. PM xử lý nguồn trùng và quyết định liên kết khiếm khuyết. [API phản ánh](docs/API-SUP.md#api-theo-màn)

Khi kiểm liên vai trò, dùng phiên Supervisor trên Web Sup và phiên PM, Operator, Crew hoặc Reporter trên Studio tương ứng. Automation có thể chuyển phiên để chuẩn bị hồ sơ cần duyệt. Mỗi lệnh gửi với đúng tài khoản thực hiện.

## Màn hình và điều kiện hoàn thành

Bảng dùng route hash của `ui-v2`. `:projectId` là dự án đang mở. Các liên kết cũ như `#/calendar`, `#/:projectId/routes`, `#/:projectId/survey/:taskId` và `#/:projectId/datasets/:datasetId/runs/:workId` đi vào cùng nội dung qua alias. Ma trận ghi endpoint, vai trò, điều kiện và nguồn contract theo từng màn. [Ma trận API](docs/API-SUP.md#api-theo-màn)

| # | Màn và route | Hành vi cần nghiệm thu | Phạm vi triển khai |
| --- | --- | --- | --- |
| 1 | Lịch giám sát `#/:projectId` | Lịch tuần thứ Hai–Chủ nhật và dạng danh sách theo giờ Việt Nam. Có đổi dự án, đổi tuần, **Hôm nay**. Bấm sự kiện mở ngay chi tiết. Quay về giữ tuần và chế độ xem theo dự án trong cùng phiên đang mở. Chỉ hiển thị các lượt định kỳ đã lưu từ BE. | Cần duyệt lấy bản trình tim tuyến đang chờ và hai trạng thái cần quyết định của hồ sơ Normal. Mở danh sách hạng mục khi có thêm hồ sơ. |
| 2 | Nhiệm vụ khảo sát `#/:projectId/surveys`, `#/:projectId/surveys/:taskId` | Xem loại khảo sát, lịch và hạn, Operator, phạm vi và các lượt nộp. Thẻ lượt nộp dẫn thẳng tới **Xem video & phân tích AI** của chính nhiệm vụ đó. | Đọc nhiệm vụ, phạm vi và dataset theo quyền dự án. PM xếp lịch và giao nhiệm vụ. Operator nộp qua phiên riêng. |
| 3 | Lượt phân tích `#/:projectId/dataset/:datasetId` | Xem lượt nộp, phạm vi bay, chất lượng và trạng thái công việc AI. Phân biệt chưa có lượt xử lý, đang xử lý, lỗi và đã xử lý với danh sách phát hiện rỗng. | Mỗi `workId` mở `jobId` và `currentAttemptId` BE đang trả. Profile Docker cho chạy lại job ở `RetryableFailure` theo version và tạo lại preview ở trạng thái `FAILED` bằng lệnh riêng. |
| 4 | Video và phát hiện AI `#/:projectId/dataset/:datasetId/:workId` | Phát preview 1080p khi BE cấp, xem ảnh gốc, loại lỗi, thời điểm, độ tin cậy và bbox theo nguồn. **Lỗi trước** và **Lỗi sau** chuyển chính xác qua biên trang. Giữ khung player và điểm cuộn khi đổi phát hiện. | Đọc danh sách theo `jobId`, chi tiết theo `detectionId` và telemetry theo `workId`. PM thực hiện các quyết định trên nguồn AI. |
| 5 | Phản ánh `#/:projectId/cases`, `#/:projectId/cases/:caseId` | Mỗi phản ánh giữ riêng mô tả, giờ tiếp nhận, ảnh gốc/bổ sung, GPS ảnh và thời điểm chụp khi có. Đối chiếu ứng viên tuyến, khoảng cách và lịch sử quyết định do BE cấp. | Đọc Case theo dự án hoặc hàng đợi chưa gán của công ty. Phân loại và định tuyến trên Docker với tham chiếu và phiên bản hiện hành. |
| 6 | Tuyến và đoạn `#/:projectId/geometry` | Xem bản trình, điều kiện xác nhận và bộ đoạn công bố. MapLibre vẽ tim tuyến và viền đoạn, giữ mặt đường nhìn rõ. Chọn đoạn đồng bộ bản đồ và lý trình. Khi thiếu WGS84, hiển thị lý trình, danh sách và lý do. | Đọc bản trình và bộ đoạn từ BE. Xác nhận hoặc trả bản trình trong Docker theo version của draft. |
| 7 | Phạm vi tuyến `#/:projectId/coverage` | Xem nghĩa vụ theo đoạn, nguồn bàn giao hoặc bảo hành, phiên bản vị trí, PDF và lịch sử xác nhận. | Đọc và xem PDF theo scope. Profile Docker cho gắn PDF bàn giao và xác nhận phạm vi theo đúng nghĩa vụ, hình học, version và nguồn PDF đã xác minh. |
| 8 | Hồ sơ sửa chữa `#/:projectId/repairs`, `#/:projectId/repairs/:packageId/:itemId` | Mở đúng hạng mục. Xem ảnh đo đạc, ảnh trước/sau và lịch sử trước khi quyết định. Ở màn hẹp, mở route chi tiết riêng. | Normal có hai quyết định và lệnh yêu cầu chỉnh theo trạng thái trên Docker. Fast Track hiển thị điều kiện, căn cứ và tiến độ. Nghĩa vụ an toàn tạm thời đọc theo dự án chịu trách nhiệm. |
| 9 | Thông tin dự án `#/:projectId/project`, tạo mới `#/projects/new` | Xem PM chính, kỳ bảo hành và PDF. Khi tạo, xác minh PDF rồi đọc lại dự án sau lưu. | Docker mở tạo và cập nhật dự án, địa bàn, PM chính và kỳ bảo hành. Các thao tác dùng hồ sơ và version theo ma trận. |
| 10 | Vòng đời `#/:projectId/lifecycle` | Bốn nhóm gồm thi công, bàn giao/vận hành, bảo hành và tiếp nhận phản ánh. Mỗi nhóm nêu trạng thái và căn cứ riêng. | Docker mở các lệnh xác nhận, đóng, chuyển/nhận nghĩa vụ, mở lại phạm vi xử lý và điều chỉnh hạn theo capability, tham chiếu và version. |
| 11 | Báo cáo `#/:projectId/reports` | Lọc thời gian, đọc tổng hợp, chi tiết và timeline. Khi xuất, theo dõi `exportId`, xem manifest và mở tệp khi sẵn sàng. | Docker mở xuất PDF cho hạng mục Normal đã xác nhận cùng công cụ danh mục khiếm khuyết và lưu giữ theo phạm vi. |
| 12 | Nhân sự `#/:projectId/personnel` | Tách danh bạ công ty và thành viên dự án. Tìm người, lọc vai trò, mở chi tiết và giữ focus khi đóng. | Docker mở quản trị tài khoản, lời mời và sửa hồ sơ cá nhân. Đổi PM chính nằm trong hồ sơ dự án. |
| 13 | Thiết bị bay `#/:projectId/drones` | Tra cứu, lọc và xem thiết bị thuộc công ty. Hiện **Không có thiết bị** khi kết quả rỗng. | Đọc, đăng ký và cập nhật trên Docker. Cập nhật dùng version của thiết bị. |

Đăng nhập bằng tài khoản Supervisor của hệ thống. Desktop đặt ảnh drone bên trái và biểu mẫu bên phải. Trên mobile ưu tiên biểu mẫu. Shell dùng cam ấm `#EA580C` / `#C2410C` trên nền `#FAF7F2`, bề mặt trắng viền `#E7DFD5`, bốn nhóm điều hướng thu gọn được và chuông thông báo ở header. Đổi dự án giữ mục hiện hành và đưa người dùng về danh sách đúng dự án khi đang xem chi tiết. Thông báo tra scope rồi mở tài nguyên được phép. [Thiết kế và trạng thái](DESIGN.md)

Mã FE dùng React, Vite, TypeScript, trang hoặc component `.tsx` đi cùng `.scss`, MapLibre cho bản đồ và GSAP theo phạm vi component. Dùng nhãn tiếng Việt, mã tra cứu bốn ký tự và chức năng sao chép mã đầy đủ. Hồ sơ cá nhân, đồng hồ nghiệp vụ, lời mời, danh mục và lưu giữ đi qua màn sở hữu theo các quyền riêng trong ma trận. [Quy tắc code](AGENTS.md) · [Ma trận API](docs/API-SUP.md)

## Media, GPS và bản đồ

- **Clip DJI và SRT.** Operator nộp video. BE trích và lưu SRT nhúng từ bản gốc trước khi tạo preview, rồi chuyển nguồn telemetry phù hợp cho AI. Thiếu SRT vẫn tiếp nhận clip và phân tích theo luồng BE, trạng thái định vị hiển thị theo kết quả thực tế. Với bài thử, chuẩn bị các phần DJI dài tối đa 60 giây, giữ cue GPS và dịch về timeline từng clip. Kiểm đầu, giữa, cuối và biên các phần, nộp từng clip có track phù hợp phạm vi được giao. [Điều kiện kiểm khảo sát](PLAN.md#nghiệm-thu)
- **Phát video và xem bbox.** Mở preview MP4 qua `contentPath` của BE khi `READY`, dùng WebSession, `preload="metadata"` và HTTP Range. Chỉ dùng HLS khi BE cấp manifest. Chọn phát hiện dựa trên đúng project, video, `workId`, `jobId` và `attemptId`. Vẽ SVG khớp vùng ảnh và frame ở `timestampMs`, kể cả video có viền đen. Khi preview lỗi, cho xem ảnh minh chứng nếu ảnh có sẵn. Chỉ vẽ bbox khi đối chiếu được đúng nguồn.
- **Định vị phát hiện.** Ghép `timestampMs` với cue GPS của đúng video và attempt theo khoảng `[startMs, endMs)`. Hiển thị rõ **Vị trí thiết bị bay** khi BE xác nhận nguồn SRT đo được. GPS drone, GPS ảnh phản ánh và vị trí khiếm khuyết đã xác minh là ba dữ liệu có nguồn riêng. Mỗi loại có trạng thái khi thiếu hoặc chưa xác minh.
- **Bản đồ tuyến.** Đọc WGS84 của đúng dự án, `routeVersionId` và `segmentSetId`. Vẽ viền theo hình học công bố hoặc dải minh họa tính từ tim tuyến và bề rộng có căn cứ. Dữ liệu CRS kỹ thuật giữ nguồn và hệ tọa độ. Ảnh dọc tuyến có thể mở theo điểm và thời gian khi vị trí phù hợp. Trải nghiệm ảnh phủ mặt đường hoặc xem góc rộng cần ảnh nắn địa lý có phạm vi và CRS xác nhận.

## Phiên và lỗi

WebSession dùng cookie HttpOnly và `X-CSRF-TOKEN` của phiên trình duyệt. Lệnh ghi gửi `If-Match` và `Idempotency-Key` theo contract, đọc lại hồ sơ từ BE sau khi lưu. Khi mất phản hồi, dùng lại key với cùng payload nếu contract cho phép. Nếu version đã đổi, tải dữ liệu mới để người dùng xem lại quyết định. `401` đưa về khôi phục phiên hoặc đăng nhập, `403` hiển thị thông báo quyền và lối về dự án hợp lệ. Upload dùng nguyên URL S3 đã ký, kiểm ETag và chỉ dùng `fileId` đã `VERIFIED` để tạo dự án.

Từng màn có trạng thái tải, rỗng, lỗi và thiếu dữ liệu theo đúng ngữ cảnh. Lỗi ảnh, PDF hoặc preview cần có đường tiếp tục xem phần hồ sơ còn dùng được. Giao diện dùng tiếng Việt và hiển thị mã tương quan khi cần hỗ trợ.

## Nghiệm thu và bằng chứng

| Môi trường | Phạm vi và kết quả tại mốc `sup-workflow-20261205` |
| --- | --- |
| Mock | Bố cục, tương tác, lỗi và nhánh cần trạng thái xác định. |
| Docker local `127.0.0.1:4177` | BE dựng từ `c7f5c721`. Đã xác minh PDF, tim tuyến WGS84, clip Operator nộp mới, AI/GPS và Normal đến `Confirmed` kèm ảnh trước/sau. Case thật có hai phản ánh và ảnh theo từng nguồn. |
| Preview Ubuntu `localhost:4178` và `https://localhost:8743` | Profile 4178 dùng WebSession và API đọc. Profile demo đã chạy trên một dự án từ PDF, tim tuyến, clip và AI/GPS đến hai quyết định Normal. SHA BE/AI Ubuntu đang chạy chưa xác minh qua host. |

Audit kiểm 13 màn ở 1440 × 900 và 390 × 844. Checklist ghi kết quả theo từng thao tác và phần cần fixture bổ sung. Chạy Playwright headless để kiểm nhanh. Khi trình diễn, chạy Chrome có cửa sổ với `RG_SHOW_DEMO=1` và độ trễ 350 ms trong cấu hình Supervisor. [Biên bản audit](UI_UX_AUDIT.md) · [Checklist](TASKS.md)

## Hai mốc để quay lại bằng GitHub Desktop

| Phiên bản FE | Nhánh | Mốc cố định |
| --- | --- | --- |
| Giao diện trước đợt cải tiến | `rollback/ui-v1` | `ui-v1` · `6dae17e` |
| Giao diện sau đợt cải tiến | `main` | `ui-v2` · `fed5896` |

Mở repo WebHoangHai trong GitHub Desktop. Lưu phần đang chỉnh, dùng **Current branch** để chọn nhánh rồi build và mở preview từ thư mục repo. Dùng tag để xác định đúng snapshot khi `main` có thêm commit. Phục hồi theo Git áp dụng cho bản dựng frontend. [Cách chọn và chạy](README.md)
