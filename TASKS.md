# Checklist triển khai RoadGuard Web Supervisor

Thực hiện theo thứ tự T01–T18 và dùng đầu ra đúng task phụ thuộc. Phần **Nghiệm thu** nối từng task với mục P0–P2 của Product Design. Khi kiểm xong, gắn tên ca Playwright thực chạy, ảnh giao diện nếu áp dụng, ID tài nguyên và kết quả GET sau lệnh ghi. [Kế hoạch](PLAN.md) · [Điều kiện chung](PLAN.md#nghiệm-thu) · [Đặc tả](SPEC.md) · [Thiết kế](DESIGN.md) · [Ma trận API](docs/API-SUP.md) · [Product Design Audit](UI_UX_AUDIT.md)

Trong phần API, `P` là `/projects/{projectId}` và `I` là `P/repair-packages/{packageId}/items/{itemId}`. Đường dẫn gọi BE có tiền tố `/api/v1`. Ca chạy browser dùng `playwright.supervisor.config.ts` trừ suite mock. Số hiệu T dùng để nối bằng chứng, checklist và bàn giao.

## Kết quả nghiệm thu ngày 05/12/2026

| Task | Kết quả đối chiếu Product Design và chức năng | Bằng chứng |
| --- | --- | --- |
| T01 | Đã ghi mốc `fed5896` từ `ui-v2`, đối chiếu Chrome hai kích thước, lịch tham chiếu, Swagger và Docker BE `c7f5c721` với AI thật. Runtime Ubuntu phản hồi API, SHA của release Ubuntu còn cần biên nhận máy chủ. | [Ảnh mốc](E:/RoadGuardTestsTemp/sup-ux-20261205/before/results.json) · [Ma trận](docs/API-SUP.md) |
| T02 | Web Sup giữ giá trị ngày và PDF khi thử lại. Docker kiểm thiếu ETag, thứ tự PUT → complete → VERIFIED, ngăn tạo trùng, rồi đọc lại PDF có chữ ký định dạng `%PDF-`. | [Chặng dự án Docker](E:/RoadGuardTestsTemp/sup-t18-before-and-after/04fc0970-207f-47b9-9c2b-4e47bc57d64b/foundation) |
| T03 | PM trình WGS84, Supervisor trả về và duyệt đúng bản trình sau khi PM nộp lại. Đọc 13 đoạn đã công bố và nhiệm vụ Operator đúng phạm vi. | [Chặng tuyến Docker](E:/RoadGuardTestsTemp/sup-t18-before-and-after/04fc0970-207f-47b9-9c2b-4e47bc57d64b/foundation) |
| T04 | MP4 mới 43,967 giây đi qua BE và AI thật. Ca kiểm đối chiếu 44 cue, GPS tại mốc phát hiện, SHA ảnh và video, khung khoanh, preview 1920 × 1080 và Range 206. | [Chặng video Docker](E:/RoadGuardTestsTemp/sup-t18-before-and-after/04fc0970-207f-47b9-9c2b-4e47bc57d64b/flight) |
| T05 | PM chốt phát hiện, Crew nộp ảnh đo, PM trình Normal và Sup đọc lại hạng mục `ReadyToAssign` sau duyệt. | [Chặng sửa chữa Docker](E:/RoadGuardTestsTemp/sup-t18-before-and-after/04fc0970-207f-47b9-9c2b-4e47bc57d64b/repair) |
| T06 | PM giao Crew, Crew nộp hai tệp `BEFORE` và `AFTER`, PM xem xét. Sup mở được hai ảnh đúng ID và đọc lại `Confirmed` cùng lịch sử. Kiểm replay hai chặng. | [Docker sau sửa ảnh](E:/RoadGuardTestsTemp/sup-t18-before-and-after/04fc0970-207f-47b9-9c2b-4e47bc57d64b/repair) · [Replay](E:/RoadGuardTestsTemp/sup-t18-replay/1c9756d1-3179-4f70-9532-040e1d4610f8) |
| T07 | Nút từ lịch đến đúng hồ sơ. Back giữ tuần và bộ lọc ở 1440/390. Lịch sinh 11 lượt tuần và 3 lượt tháng trong kỳ, lịch vượt kỳ trả 422. GET thông báo của Sup trên Docker và Ubuntu trả 200 với danh sách rỗng. BE ghim đạt 2/2 ca WebSession với dữ liệu SQL, kiểm đủ tám key metadata ở danh sách và chi tiết, scope và đánh dấu đã đọc. Chrome kiểm điều hướng với dữ liệu kiểm soát. | [Lịch và thông báo](tests/agenda-inbox.spec.ts) · [Lịch tuần/tháng](E:/RoadGuardTestsTemp/studio-sup-fixtures/survey-warranty-browser/receipts.json) · [BE notification TRX](E:/RoadGuardTestsTemp/sup-t07/be-notification/notifications.trx) |
| T08 | Hai nút chuyển lỗi giữ video, khung ảnh, focus và vị trí đọc qua biên trang. Kiểm ảnh thiếu GPS, ảnh hỏng, thao tác bàn phím và giảm chuyển động. | [Ca UI/UX](tests/ux-audit.spec.ts) · [Ảnh và số đo Chrome](E:/RoadGuardTestsTemp/sup-ux-20261205/final-certified/results.json) |
| T09 | Ba profile trả đúng capability. Tám ca proxy kiểm method, origin, session và CSRF. Playwright Ubuntu đọc qua WebSession và phân biệt lỗi đăng nhập. | [Test proxy](tools/supervisor-server.test.mjs) · [Ubuntu đọc](E:/RoadGuardTestsTemp/sup-t18-final/ubuntu-read) |
| T10 | Một dự án demo Ubuntu qua PDF, tim tuyến, clip có GPS, Normal và GET `Confirmed`. Hai phần clip đọc được ETag bằng JavaScript. Replay 2/2. Preview Sup demo dùng HTTPS cổng 8743, Studio cổng 8745. Hồ sơ demo này có ảnh sau sửa trong lần nộp hiện hành. | [Biên nhận Ubuntu](E:/RoadGuardTestsTemp/sup-ubuntu-demo-20261205) |
| T11 | Case thật `f0650298` giữ đúng hai phản ánh, ảnh và GPS từng nguồn. Ứng viên của ảnh có GPS đọc 5,367 m, phía thiếu GPS đọc giá trị rỗng. Đã kiểm điều phối, liên kết và quyền. | [Biên nhận Case](E:/RoadGuardTestsTemp/sup-t11-t16/t11-linked.json) · [Ảnh 390 px](E:/RoadGuardTestsTemp/sup-ux-20261205/final-certified/extra-case-detail-390.png) |
| T12 | MapLibre vẽ 13 viền đoạn WGS84, chọn đồng bộ với danh sách. Kiểm thiếu hình học, bề rộng, nền bản đồ và sai phiên bản. Phạm vi tuyến ghi sau stale 409, GET xác nhận PDF 46.826 byte và checksum khớp. | [Bản đồ thật](E:/RoadGuardTestsTemp/sup-t12-t13-design-qa/results.json) · [Phạm vi và PDF](E:/RoadGuardTestsTemp/sup-t12-coverage/coverage-live.json) |
| T13 | Baseline, lịch định kỳ và `AD_HOC` theo đoạn 2 đã kiểm trên Docker. Clip `AD_HOC` nộp mới trả ảnh AI, khung khoanh và GPS. Clip thiếu SRT vẫn trả 40 phát hiện, GPS ở trạng thái thiếu. BE nhận lệnh tạo lại preview và trả GET, clip có âm thanh vẫn có mã `preview_audio_policy_unset`. Web mở được ảnh và hiện lý do bằng tiếng Việt. Retry job AI đã kiểm bằng dữ liệu Chrome kiểm soát. DJI 0162 chia bốn phần, giữ đủ 4.593 gói hình và cue GPS theo mốc từng clip. | [Nhiệm vụ và AI](E:/RoadGuardTestsTemp/sup-t13-final-live) · [Clip thiếu SRT](E:/RoadGuardTestsTemp/sup-t13-no-srt/read.json) · [Bốn phần DJI](E:/RoadGuardTestsTemp/studio-sup-fixtures/DJI_0162-four-parts/verification.json) · [Ca retry](tests/analysis-states.spec.ts) |
| T14 | Normal yêu cầu chỉnh trả `CorrectionRequired` và có lịch sử sau xung đột phiên bản. Fast Track qua 8 ca BE SQL, gồm bốn biến thể xác nhận kết thúc, và hai ca chứng minh nguồn. Giao diện có ca quyền và trạng thái kiểm soát. Còn một Fast Track xuyên WebSession trên dự án đủ hồ sơ bàn giao thật. | [BE Fast Track](E:/RoadGuardTestsTemp/sup-t14-fast-track-sql-c7f5c721-1796433761682/results) · [Ca giao diện](tests/fast-track-repair.spec.ts) |
| T15 | Docker đọc lại sửa thông tin, địa bàn, bảo hành, xác nhận hồ sơ PM có PDF và đổi PM chính sau stale 409. Ngày hiệu lực đổi PM theo UTC của BE, có ca kiểm lệch ngày vào 03:00 giờ Việt Nam. Hai cột hồ sơ rộng 160 px mỗi cột ở viewport 390 px sau sửa, đủ đọc địa bàn dài và ngày. BE ghim đạt 16/16 ca SQL về vòng đời. GET hồ sơ demo trả `operationalClosureEligibility: UNKNOWN` vì chưa xác minh nguồn thẩm quyền và danh mục nghĩa vụ. Ca WebSession đối với đóng, chuyển nghĩa vụ, mở phạm vi xử lý bổ sung và thao tác thời hạn còn cần hồ sơ đủ điều kiện. | [Docker vòng đời](E:/RoadGuardTestsTemp/sup-t15-project-v3) · [Đổi PM chính](E:/RoadGuardTestsTemp/sup-t15-manager-live/receipt.json) · [Hồ sơ mobile](E:/RoadGuardTestsTemp/sup-t15-manager-live/project-after-390.png) · [Vòng đời BE TRX](E:/RoadGuardTestsTemp/sup-t15-lifecycle-sql/lifecycle.trx) · [Ca Chrome](tests/project-lifecycle.spec.ts) |
| T16 | Đã kiểm hồ sơ, mời qua Mailpit, tạm ngưng, mở lại, reset tài khoản, đăng ký và cập nhật drone cùng trường hợp version cũ và trùng định danh. | [Biên nhận nhân sự và drone](E:/RoadGuardTestsTemp/sup-t11-t16) |
| T17 | Báo cáo đọc đúng nguồn và xuất PDF 30.900 byte. Danh mục, hold và quyết định lưu giữ có kết quả GET. Ca giảm quyền ghi 401/403/404. | [Báo cáo và lưu giữ](E:/RoadGuardTestsTemp/sup-t17/live.json) · [Ca giảm quyền](E:/RoadGuardTestsTemp/sup-t17/denials.json) |
| T18 | Rà 13 hàng ma trận và sáu API theo scope. Đổi mật khẩu bắt buộc qua WebSession thật. Kiểm scope và danh sách rỗng của nghĩa vụ an toàn. Playwright hồi quy đạt 71/72, ca ghi có điều kiện được chạy đạt ở lượt riêng T15. Luồng liên vai trò Docker đạt 3/3 headless và 3/3 Chrome mở cửa sổ. Đã kiểm 13 màn ở hai kích thước, ghi cả bằng chứng Product Design, FE và mốc rollback. Những ca còn thiếu fixture được ghi trên từng hàng. | [Scope API](docs/API-SUP.md) · [Hồi quy Docker](E:/RoadGuardTestsTemp/sup-t18-final/docker-layout-final.json) · [T18 xác thực](E:/RoadGuardTestsTemp/sup-t18-auth/live.json) · [Audit](UI_UX_AUDIT.md) · [Bàn giao](docs/FE-HANDOFF.md) |

Ô đánh dấu có kết quả đối chiếu theo mục nghiệm thu. Ô còn trống dẫn tới phần bằng chứng còn thiếu ở bảng trên.

## Chặng 1 · Docker từ tạo dự án đến hoàn tất sửa chữa

### T01 · Xác lập mốc chạy lại

Tệp liên quan gồm `README.md`, `package-lock.json`, `playwright.supervisor.config.ts`, `tools/open-local.ps1` và `tools/test-profile.mjs`. Đầu ra là mốc FE, BE, AI, cấu hình chạy và kết quả kiểm trước sửa.

- [ ] Ghi HEAD, tag và các tệp đang sửa ở WebHoangHai. Chuẩn bị nhánh `codex/sup-workflow` từ `ui-v2` khi bắt đầu triển khai. Đối chiếu health Docker, SHA nguồn build nếu xác định được, image/digest của BE và AI, Swagger tại 38443 và phiên Sup trên 4177. Nếu Docker khác release Ubuntu đã xác minh, chuẩn bị bản local theo SHA release để kiểm tương thích.
- [x] Xác nhận Studio 8744 đang dùng cùng Docker. Dùng đường dẫn file cấu hình tài khoản và chứng chỉ CA tại máy. Kiểm các đường dẫn PDF, GeoJSON, video và ảnh theo bộ Kênh Đông. Dùng fixture của cùng môi trường cho mỗi vai trò.
- [x] Chạy `npm run build`, suite mock và các bài đọc `supervisor.spec.ts`, `login-visual.spec.ts`, `ux-audit.spec.ts` theo lệnh trong PLAN. Đối chiếu 13 màn với ảnh audit và lịch tham chiếu ở 4176. Ghi số bài, lỗi có sẵn, bước tái hiện và các mục P0/P1/P2 còn mở vào audit trước khi sửa. Task đạt khi có mốc chạy lại và xác định được contract cần cho T02–T06.

**Nghiệm thu** (P0-01, P1-02, P2-01). Ghim kết quả build, báo cáo Playwright và ảnh các màn mở được ở hai kích thước theo đúng bản chạy. Ghi màn hoặc dữ liệu còn thiếu cùng bước tái hiện, gồm điểm vào lịch và tình trạng phiên trên từng preview. Dùng mốc này để so trước và sau.

### T02 · Supervisor tải PDF và tạo dự án

Tệp gồm `src/live/Project.tsx`, `src/live/Project.api.ts`, phần tạo dự án trong `tests/local-workflow.spec.ts`. API gồm `GET /users?role=PM&status=ACTIVE`, `POST /projects/handover-upload-intents`, `POST /uploads/{uploadId}/part-urls`, PUT S3, `POST /uploads/{uploadId}/complete`, `GET /uploads/{uploadId}`, `POST /projects`, `GET /projects/overviews?ids=…` và `GET P/handover-documents`.

- [x] Bổ sung assert thực trong Playwright cho thứ tự complete → GET `VERIFIED` → POST dự án. Dùng PDF demo Kênh Đông qua `RG_LOCAL_PDF`, đặt ngày bàn giao/bảo hành phù hợp với dữ liệu bay và điều kiện thời gian của BE tại lúc chạy. Thử ngày bảo hành trước ngày bàn giao và lỗi upload thiếu ETag.
- [x] Dùng logic upload hiện có. Lấy đúng cặp partNumber/ETag, đọc fileId sau `VERIFIED`, giữ ID phiên khi thử lại theo contract. Dùng mã dự án demo riêng cho mỗi lượt.
- [x] Tách điểm kiểm tạo dự án trong ca Playwright để chạy được đến khi đọc lại PDF và PM chính trước phần trình tuyến. GET mở PDF có header nội dung hợp lệ và byte đầu `%PDF-`. Bàn giao `projectId` cho T03.

**Nghiệm thu** (P1-03, P2-01, P2-03). Biểu mẫu cho thấy tiến độ upload và báo lỗi ngay tại trường liên quan, giữ dữ liệu đã nhập khi thử lại. Playwright xác minh một dự án sau nhấp đúp hoặc replay hợp lệ, với `fileId` và nội dung PDF đọc lại thuộc đúng dự án.

### T03 · Duyệt tim tuyến và giao nhiệm vụ bay đúng phạm vi

Tệp gồm `src/live/Geometry.tsx`, `geometry.api.ts` cùng thư mục và `tests/local-workflow.spec.ts`. API gồm `GET P/road-geometry-submission`, `GET P/road-geometry-drafts/{draftId}` và `/readiness`, `POST …/confirm` hoặc `/reject`, `GET P/geometry-package`, `GET P/survey-tasks`, `GET /survey-tasks/{taskId}` và `/work-package`.

- [x] Qua Studio PM, trình `1123.centerline-smoothed.geojson` từ bộ Kênh Đông. Thêm đầu vào `RG_LOCAL_ROUTE` cho kịch bản thật để thay hình học mẫu đang tạo trong test. Xác nhận WGS84 và hợp lệ của kỳ bảo hành trước khi trình.
- [x] Trên Web Sup, thử đường trả bản trình có lý do và PM trình lại. Duyệt đúng draft `SUBMITTED`, ngày hiệu lực và version. GET đọc lại draft. PM công bố đoạn và giao Operator, dùng khoảng thời gian khớp bộ video thử.
- [x] Kiểm dự án, `routeVersionId`, `segmentSetId` và phạm vi bay của nhiệm vụ qua GET. Chọn phạm vi chứa track của clip sẽ nộp. Kiểm đăng nhập Operator thấy đúng nhiệm vụ đã giao. Bàn giao `projectId`, `draftId`, `routeVersionId`, `segmentSetId`, `taskId` cho T04.

**Nghiệm thu** (P1-03, P2-01). Thẻ cho thấy phiên bản bản trình, readiness và hành động hợp lệ. Ca thiếu điều kiện hoặc version cũ giải thích bước tiếp theo. Ca trả về rồi trình lại xác nhận đúng draft mới và bộ đoạn đọc lại của chính dự án.

### T04 · Operator nộp clip mới và Sup kiểm AI/GPS

Tệp gồm `tests/local-flight.spec.ts`, `src/live/Task.tsx`, `Analysis.tsx` và `AnalysisPlayer.tsx` cùng thư mục. API gồm `GET /survey-tasks/{taskId}/datasets`, `GET /datasets/{id}` và `/coverage`, `GET P/ai-videos?datasetId=…`, `GET P/ai-jobs/{jobId}/detections`, `GET P/ai-candidates/{detectionId}`, `GET P/ai-videos/{workId}/telemetry` và `GET /files/{fileId}/preview`.

- [x] Dùng `RG_LOCAL_VIDEO` chọn clip 44 giây trên E, kiểm MP4 có `mov_text` và 44 cue GPS như SRT đi kèm. Kiểm dữ liệu thời gian ghi theo nhiệm vụ và form Studio. Báo tên biến/đường dẫn rõ khi fixture thiếu.
- [x] Operator nhận đúng task và nộp một MP4. Kiểm tệp lên `VERIFIED` và dataset gắn đúng nhiệm vụ. Chờ job mới đến `Ingested`, ghi `workId`, `jobId`, `currentAttemptId`, thời gian nộp và thời gian xử lý theo timestamp BE nếu có. Ghi mã lỗi khi có lỗi. Khi upload đã xong, tiếp tục bằng `datasetId` của lượt đó.
- [x] Mở từ nhiệm vụ → dataset → phân tích trên Web Sup. Đối chiếu `detectionId`, `timestampMs`, frame và bbox. So GPS do BE xác nhận với cue chứa mốc hình `[startMs, endMs)` và nhãn vị trí thiết bị bay. Kiểm các cue đầu, giữa, cuối và biên bằng dữ liệu telemetry. Thử `Range` trên preview `READY`, đối chiếu `206` và `Content-Range`. Bàn giao `datasetId` và một `detectionId` đủ điều kiện lập hồ sơ đo đạc theo BE. Nếu clip 44 giây thiếu phát hiện phù hợp, giữ kết quả GPS của clip đó và chạy thêm clip cùng tuyến có track phù hợp trong nhiệm vụ tương ứng.

**Nghiệm thu** (P0-02, P0-03, P2-01). Từ thẻ nhiệm vụ, nút **Xem video & phân tích AI** mở đúng clip mới. Lưu kết quả job cùng ảnh, khung khoanh và mốc SRT đối chiếu tại lượt vừa nộp. Đo kích thước luồng hình đang phát khi BE cấp preview 1080p. Kiểm nhãn tải, xử lý, lỗi và thiếu GPS theo trạng thái nguồn.

### T05 · Từ phát hiện AI đến Supervisor duyệt phương án Normal

Tệp gồm `tests/local-repair.spec.ts`, `src/live/Repairs.tsx` và `repairs.api.ts`. API Sup gồm `GET I`, `GET I/eligibility`, `GET I/history`, các nguồn minh chứng trong ma trận và `POST I/approve`.

- [x] PM xác định phát hiện thuộc dataset T04, xử lý bằng phiên PM rồi giao Crew đo. Crew nộp ảnh/số đo, PM duyệt và trình phương án Normal. Chọn hạng mục đúng `defectId` và đo đạc đã duyệt. Lấy ngày hết hạn theo task và mốc chạy hợp lệ, chọn lý trình theo đoạn được giao. Ghi nguồn khi dùng ảnh AI làm minh chứng thử.
- [x] Sửa locator Playwright tìm link hồ sơ qua URL của đúng `projectId` và `itemId`, giữ mã hiển thị bốn ký tự. Khẳng định GET của hạng mục cho `AwaitingApproval`, ảnh đo đạc mở được, form gửi lý do và version hiện hành.
- [x] Sup bấm **Duyệt phương án sửa chữa**, kiểm POST thành công, GET `ReadyToAssign` và lịch sử có quyết định mới. Thử sai quyền, stale version và đọc lại sau tải trang. Ghi điểm kết thúc của ca duyệt phương án. Bàn giao `defectId`, `measurementId`, `packageId`, `itemId` cho ca xác nhận hoàn tất ở T06.

**Nghiệm thu** (P1-03, P2-01, P2-03). Ảnh và số đo đã duyệt xem được trước hành động chính. Nút và lý do thuộc đúng hạng mục đang chờ. Ca sai quyền, ngoài dự án hoặc version cũ giữ đúng hồ sơ và đọc lại trạng thái để xử lý tiếp.

### T06 · Giao sửa, nộp ảnh và Sup xác nhận hoàn tất

Tệp gồm `tests/local-repair.spec.ts`, `src/live/Repairs.tsx`, `tools/run-docker-flow.ps1`. API Sup gồm `GET I`, `GET I/history`, đọc ảnh theo nguồn và `POST I/final-confirmation`.

- [x] PM giao hạng mục T05 cho Crew qua Studio. Crew nộp ảnh trước, hoàn tất thi công và nộp ảnh sau. PM kiểm tra lượt nộp. Kiểm GET của chính hạng mục sang `Reviewed` và ảnh trước/sau thuộc đúng phần việc.
- [x] Sup nhập lý do và xác nhận. Chạy assert GET `Confirmed` và đúng mục lịch sử sau tải lại hoặc phiên mới. Đối chiếu replay cùng key/payload theo contract và xung đột khi hai phiên dùng cùng version.
- [x] Nối lại runner dự án → tuyến → clip → Normal. Chạy nhanh trên dữ liệu mới và chế độ Chrome có cửa sổ `-Demo` khi trình diễn. Kiểm `-ResumeProject` và `-ResumeDataset` đọc lại đúng lượt đã nộp. Khi dự án có hạng mục đang làm hoặc đã `Confirmed`, đọc lại mốc đó để tiếp tục ca phù hợp. Ghi ID các bước và kết quả Playwright cho từng chặng, kể cả ca bị bỏ qua. Runner xác nhận chặng sửa chữa thực chạy bằng `itemId` và kết quả GET cuối.

**Nghiệm thu** (P0-01, P1-03, P2-01). Hai nhóm ảnh trước/sau có nhãn và mở đúng nguồn. Chứng minh ca xác nhận thực chạy bằng `itemId`, GET `Confirmed` và lịch sử. Ca chạy tiếp hoặc gửi lại giữ đúng hạng mục và số quyết định theo contract.

## Chặng 2 · Từ lịch đến hồ sơ cần làm

### T07 · Phiên, lịch, Cần duyệt và thông báo

Tệp gồm `src/live/session.ts`, `http.ts`, `Agenda.tsx`, `schedule.ts`, `Inbox.tsx`, `navigation.ts`, `Workspace.tsx` và `tests/supervisor.spec.ts`. API gồm `/auth/web/*`, `GET /projects`, `GET P/survey-plans`, `GET /survey-plans/{id}`, `GET P/survey-tasks`, `GET /notifications`, `GET /notifications/{id}`, `GET /notifications/{id}/scope` và các lệnh đánh dấu đã đọc theo ma trận.

- [ ] Chuẩn bị hồ sơ cho Cần duyệt ở ba trạng thái `SUBMITTED`, `AwaitingApproval` và `Reviewed` bằng các kịch bản T03/T05/T06. Kiểm mỗi thẻ mở đúng URL và hai nhiệm vụ cùng ngày vẫn có đích riêng. Đối chiếu `occurrences[].version` theo ID của từng lượt. Kiểm đủ tám key nullable của `metadata` theo bàn giao cho cả GET danh sách, chi tiết và thông báo legacy. Ghi sai khác theo bản BE và dùng `/scope` để mở đích.
- [x] Kiểm Back giữ tuần và bộ lọc, chuyển dự án bỏ ID thuộc dự án cũ, nút **Hôm nay**, giờ Việt Nam, và deep link từ thông báo theo scope. Kiểm cookie và CSRF qua đăng nhập, gia hạn, đăng xuất, hết phiên và sai role.
- [x] Chạy ca lịch và thông báo ở 1440 px và 390 px. Task đạt khi điểm vào là lịch, việc cần làm mở thẳng hồ sơ và mục đã xử lý đổi trạng thái sau tải lại.

**Nghiệm thu** (P0-01, P1-01, P1-02, P2-01, P2-03). Lịch tuần mở mặc định. Desktop có cột Cần duyệt, mobile thấy lối tắt ngay màn đầu và dạng danh sách chỉ nhóm ngày có việc. Cả ba loại thẻ mở thẳng hồ sơ và focus đúng tiêu đề. Back giữ tuần, chế độ và dự án. Kiểm desktop ảnh trái, form phải, mobile ưu tiên form và khôi phục deep link theo scope sau đăng nhập.

### T08 · Chi tiết sửa chữa và trình xem AI

Tệp gồm `src/live/Repairs.tsx`, `Repairs.scss`, `Analysis.tsx`, `AnalysisPlayer.tsx`, stylesheet liền kề, `src/components/EvidenceDialog` và `tests/ux-audit.spec.ts`. Dùng hợp đồng đọc của T04–T06.

- [x] Mở hồ sơ thật ở hai viewport. Đưa đoạn tuyến, trạng thái và đúng hành động lên đầu. Kiểm có thể mở ảnh đo đạc và trước/sau, đóng bằng Escape và quay focus về đúng ảnh.
- [x] Kiểm **Lỗi trước** và **Lỗi sau** qua hai trang dữ liệu, giới hạn hai đầu, seek đúng mốc và giữ nguyên vị trí cuộn. Thử khung video có letterbox, preview lỗi với ảnh gốc vẫn đọc được và telemetry thiếu GPS.
- [x] Chạy `ux-audit.spec.ts` và bài ảnh/điều hướng liên quan. Kiểm nút thao tác chính, trạng thái tải/rỗng/lỗi, console, tràn ngang, menu thu gọn và `prefers-reduced-motion`.

**Nghiệm thu** (P0-03, P1-03, P2-02, P2-03). Khi API trả chậm qua biên trang, video, focus và điểm cuộn ổn định. Khung khoanh và ảnh đổi cùng `detectionId`. Ở 390 px, nút chuyển lỗi đạt vùng chạm 44 px. Chế độ giảm chuyển động vẫn hoàn thành thao tác và hộp ảnh trả focus đúng.

## Chặng 3 · Preview kết nối Ubuntu

### T09 · Hồ sơ môi trường và allowlist của Web Sup

Tệp gồm `tools/supervisor-server.mjs`, `tools/test-profile.mjs`, `src/live/Workspace.tsx`, `Geometry.tsx`, `Repairs.tsx`, cấu hình Playwright và module cấu hình FE dùng chung. Các lệnh cần thiết cho luồng demo gồm tạo dự án và upload PDF, `confirm/reject` tim tuyến, `approve/final-confirmation` Normal, cùng thao tác phiên.

- [x] Định nghĩa cấu hình khả năng thao tác cho `docker` và `ubuntu` từ tiến trình preview. Phản hồi cấu hình cùng origin chỉ cần môi trường và thao tác có thể hiện. Dùng cấu hình tương ứng để kiểm method/path trong proxy và hiển thị CTA. Thay kiểm tra trực tiếp cổng trong các màn thuộc luồng demo.
- [x] Bổ sung profile chạy demo Ubuntu cho Playwright để Sup và Studio cùng trỏ đích đúng, dùng dữ liệu và phiên riêng. Kiểm đại diện từng route được mở, sai origin/method, thiếu phiên, CSRF sai và project ngoài scope. Lấy quyền và version từ BE như ở Docker.
- [x] Chạy lại suite Docker. Kiểm profile Ubuntu thường có đăng nhập và đọc, profile demo có các nút đúng trạng thái. Task đạt khi luồng cần chạy có allowlist tương ứng và ca ngoài phạm vi bị từ chối theo hợp đồng.

**Nghiệm thu** (P1-01, P2-01). Xác nhận capability qua phản hồi cấu hình và kết quả trên browser cho từng profile. Trang thường chỉ hiện thao tác được cấp và dùng nhãn nghiệp vụ. Thử `401`, `403` và lỗi kết nối để xác nhận đúng hướng khôi phục. Ghi lỗi kết nối kèm endpoint và bước tái hiện trước T10.

### T10 · Chạy lại luồng chính với BE Ubuntu

Dùng preview `localhost:4178`, Studio trỏ cùng đích, fixture Kênh Đông và các ca tạo dự án, bay, sửa chữa đã qua Docker. Chạy tuần tự một dự án demo.

- [ ] Đối chiếu origin, health, phiên bản BE/AI có bằng chứng và WebSession. Dùng tài khoản của đúng môi trường. Từ browser xin URL ký, PUT, JavaScript đọc ETag, complete và GET `VERIFIED` cho PDF/clip bằng origin thực của preview. Đối chiếu lại GET lượt lịch và thông báo của T07 trên Ubuntu.
- [x] Sup tạo dự án, PM trình tuyến, Sup duyệt tuyến, PM công bố đoạn và giao nhiệm vụ, Operator nộp clip mới. GET job, ảnh, bbox và GPS. Ghi thời gian xử lý.
- [x] Lặp lại T05–T06 với ID Ubuntu. Đọc lại `ReadyToAssign`, `Reviewed`, `Confirmed` và lịch sử. Ghi FE SHA, phiên bản BE/AI xác minh được, origin, ID, ảnh hoặc kết quả HTTP đã lọc thông tin phiên. Nếu có sai khác contract, ghi bước, mã lỗi, correlation ID rồi đối chiếu với Docker trước khi tiếp tục.

**Nghiệm thu** (P0-01, P0-02, P0-03, P2-01). Lưu ca Playwright thực chạy cho PDF, clip, ảnh/GPS và hai quyết định Normal. Ghi bằng chứng mở đúng hồ sơ theo ID Ubuntu ở các điểm kiểm giao diện, JavaScript đọc ETag và GET cuối `Confirmed`. Thiếu WebSession, CORS hoặc dữ liệu demo thì ghi bước đang chờ cùng phản hồi thực tế.

## Chặng 4 · Hoàn tất ma trận và bàn giao

### T11 · Case có ảnh và ứng viên tuyến

Tệp gồm `src/live/Cases.tsx`, `Cases.scss`, `ReportDetails.tsx`, `tests/live-interface.spec.ts` và kịch bản Studio Reporter. API gồm `GET /cases`, `GET /cases/{caseId}`, `/reports`, `/reports/{reportId}/evidence/{evidenceId}/content`, `/routing-candidates`, `/routing-decisions`, và `POST …/triage` hoặc `…/routing-decisions` theo guard.

- [x] Reporter tạo bộ phản ánh có ảnh GPS, phản ánh thiếu GPS, Case đã vào dự án và Case chưa gán. Kiểm mỗi ảnh, nội dung, giờ tiếp nhận và tọa độ nguồn đọc đúng ID. Ứng viên hiển thị khoảng cách/lý do từ BE.
- [x] Nối hành động Case thật theo quyền Supervisor xác nhận được. Kiểm GET lịch sử sau quyết định. Dùng phiên PM để xử lý nguồn trùng khi chuẩn bị dữ liệu; kiểm từng phản ánh và ảnh vẫn mở đúng nguồn sau liên kết.
- [x] Chạy ca đúng scope, ngoài scope, thiếu GPS, ảnh lỗi, rỗng và có dữ liệu ở 1440/390. Task đạt khi từ Case tìm được đúng ảnh và tuyến ứng viên trên dữ liệu thật.

**Nghiệm thu** (P1-03, P2-01, P2-03). Mobile ưu tiên ảnh, nội dung và giờ chụp khi có. Mở từng ảnh và đóng bằng bàn phím. Case nhiều phản ánh giữ đúng ảnh/GPS theo từng `reportId`. Ca thiếu GPS dùng thông tin còn có từ BE và giải thích vì sao ứng viên có hoặc thiếu khoảng cách.

### T12 · MapLibre, đoạn tuyến và hồ sơ phạm vi

Tệp gồm `src/live/Geometry.tsx`, `geometry.api.ts`, `RouteMap.tsx`, `segmentRing.ts`, `Coverage.tsx` và các ca bản đồ. API gồm `GET P/geometry-package`, geometry và segment set theo version, `GET/POST P/road-coverage` và `GET/POST P/handover-documents` theo quyền.

- [x] Dùng bộ đoạn của T03 để kiểm WGS84 BE trả có đúng project, `routeVersionId`, `segmentSetId`. Vẽ tim và viền đoạn theo polygon công bố hoặc bề rộng đã xác nhận. Giữ lớp fill trong suốt. Kiểm chọn qua bản đồ và danh sách cho cùng lý trình.
- [x] Thử version sai, `sampleOnly`, thiếu WGS84 hoặc thiếu bề rộng. Kiểm fallback danh sách/lý trình và thông báo dữ liệu đủ căn cứ. Đối chiếu lệnh tạo tuyến/phiên bản tuyến, gắn PDF và xác nhận phạm vi theo ma trận. Nối lệnh khi quyền và trạng thái cho phép, GET đọc lại nguồn và lịch sử.
- [x] Chạy ca bản đồ thật ở 1440/390 và nhánh nền bản đồ lỗi. Ghi route version, segment set và đoạn thử. Dùng điểm ảnh và thời gian ở những vị trí có dữ liệu được cấp.

**Nghiệm thu** (P1-03, P2-01, P2-03). Ảnh kiểm trên dữ liệu WGS84 thật cho thấy mặt đường qua viền đoạn và đúng đoạn đang chọn ở hai viewport. Khi tải nền bản đồ lỗi hoặc thiếu WGS84, vẫn chọn được đoạn theo danh sách và lý trình. Bấm danh sách hoặc bản đồ giữ đồng bộ cùng `segmentSetId`.

### T13 · Khảo sát bổ sung và trạng thái lượt phân tích

Tệp gồm `src/live/Task.tsx`, `Analysis.tsx`, `Coverage.tsx`, `tests/local-flight.spec.ts`. Dùng API T04, `GET /processing-jobs/{jobId}`, `POST /processing-jobs/{jobId}/retry` và `POST /files/{fileId}/preview/retry` khi đã xác minh quyền.

- [x] PM tạo ca `BASELINE`, `PERIODIC`, `AD_HOC` theo kỳ bảo hành. Kiểm lịch ngoài hạn bị từ chối, các lượt hàng tuần hoặc hàng tháng dừng ở ngày hết bảo hành và Web Sup đọc đúng lịch đã lưu. Tạo nhiệm vụ theo đoạn và kiểm clip có track đúng đoạn. Dùng từng clip tối đa 60 giây. Với DJI 0162 đầy đủ, kiểm bốn phần, mốc cue trước/sau điểm cắt, SRT nhúng và thời lượng luồng hình.
- [ ] Kiểm dataset chưa có job, job lỗi, job mới, phát hiện rỗng và khác attempt. Khi BE cung cấp lịch sử lần xử lý hoặc cho retry, nối lựa chọn đúng ID và tải lại trạng thái. Kiểm job/preview riêng để báo lỗi đúng chặng.
- [x] Chạy một ca video thiếu SRT để xác nhận tiếp nhận và phân tích theo contract. Kiểm không có GPS giả trên ảnh, thanh xem vẫn đọc frame khi preview lỗi. Ghi các capability retry có bằng chứng.

**Nghiệm thu** (P0-02, P0-03, P1-03, P2-01). Hiện trạng thái và bước tiếp theo cho từng lượt hoặc preview. Kiểm lần đang xử lý, lỗi, thành công rỗng và có kết quả, luôn mở đúng attempt được cấp. Ca thiếu SRT có ảnh AI và trạng thái GPS đúng nguồn. Ca cắt clip có đối chiếu GPS và mốc hình tại biên.

### T14 · Fast Track và yêu cầu chỉnh hồ sơ sửa chữa

Tệp gồm `src/live/Repairs.tsx`, `repairs.api.ts` và ca sửa chữa có nhánh Fast Track. API gồm `GET I`, `GET I/eligibility`, `GET I/history`, `POST I/corrections` và lệnh đúng mode xác nhận từ nguồn BE.

- [ ] Tạo Fast Track trong Docker bằng PM/Crew theo contract và hồ sơ bàn giao đủ điều kiện. Đối chiếu guard cho từng mode/state, đọc `eligible` và lý do thiếu điều kiện. Xác định sự kiện và phiên bản mà lệnh yêu cầu chỉnh nhận.
- [x] Hiện dữ liệu Fast Track, đích điều phối và CTA đúng vai trò. Gửi action đủ version và lý do, GET đọc lại bước xử lý và lịch sử. Kiểm action sớm, thiếu điều kiện hoặc version cũ trả đúng lỗi.
- [ ] Chạy ca Fast Track từ tạo đến chặng kết thúc được BE hỗ trợ và ca yêu cầu chỉnh. Chạy lại Normal T05–T06 để kiểm hai mode độc lập.

**Nghiệm thu** (P1-03, P2-01). Fast Track và Normal có trạng thái, lý do và hành động chính theo capability. Lưu một lượt Fast Track đủ điều kiện tới trạng thái cuối, một lượt yêu cầu chỉnh có lịch sử và một lượt bị chặn có căn cứ. Thiếu hồ sơ hợp lệ thì ghi chờ ca Fast Track hoàn tất.

### T15 · Thông tin dự án, vòng đời và nghĩa vụ

Tệp gồm `src/live/Project.tsx`, `Project.api.ts`, `Operations.tsx`, `Inbox.tsx` và các ca trong `tests/live-interface.spec.ts`. API gồm `GET /projects/overviews`, `GET/PUT P/primary-project-manager`, `PUT P`, `PUT P/locality`, `POST P/warranties`, `GET P/lifecycle`, `POST P/lifecycle/{command}`, `POST P/lifecycle/renewed-handling-scope`, `GET P/clocks` và action clock được cấp.

- [x] Dùng dự án demo có các trạng thái bàn giao và bảo hành. Nối sửa thông tin, kỳ bảo hành và nguồn PDF theo condition của từng action. Kiểm ngày sai, conflict version và GET đọc lại sau thay đổi.
- [ ] Đọc bốn nhóm vòng đời và đồng hồ từ endpoint tương ứng. Bám ma trận để hiện lệnh xác nhận/đóng/chuyển nghĩa vụ khi đủ căn cứ. Sau gửi, đọc trạng thái hoặc lịch sử tương ứng.
- [ ] Kiểm hồ sơ thiếu dữ liệu, thao tác sai vai trò, deadline và chuỗi ngày giờ Việt Nam. Task đạt khi mỗi action được mở có ca thành công và ca từ chối theo guard.

**Nghiệm thu** (P0-01, P1-03, P2-01). Màn hẹp chứa tên dài, kỳ bảo hành và đủ bốn nhóm vòng đời. Mỗi action hiển thị trạng thái và căn cứ trước khi gửi. Ca lưu với đúng vai trò và ca bị guard từ chối đều đọc lại trạng thái của chính dự án.

### T16 · Nhân sự, hồ sơ cá nhân và thiết bị bay

Tệp gồm `src/live/Personnel.tsx`, `DroneRegistry.tsx`, `Workspace.tsx` và `tests/live-interface.spec.ts`. API gồm `GET /users`, `GET P/members`, `GET P/member-contacts`, `POST /invitations`, `PATCH /users/{userId}`, `POST /users/{userId}/password-reset`, `GET/PUT /profile`, `GET/POST /drones` và `GET/PATCH /drones/{droneId}`.

- [x] Kiểm danh bạ công ty, thành viên dự án, lọc theo vai trò, phân trang và trạng thái thiết bị rỗng. Giữ điều hướng và focus ở bộ lọc/drawer khi đóng. Đối chiếu thay đổi PM chính với luồng T15.
- [x] Thử cập nhật hồ sơ cá nhân, quản trị tài khoản và lời mời bằng fixture phù hợp với guard. Test reset/mời bằng kênh demo của môi trường kiểm thử. Đọc lại trạng thái từ API. Ghi rõ thao tác nào cần dữ liệu khác để kiểm.
- [x] Dùng ca đăng ký/cập nhật drone hiện có. Kiểm version cũ, trùng định danh, lọc và GET đọc lại. Rà màn nhân sự và drone ở hai viewport.

**Nghiệm thu** (P0-02, P1-03, P2-01, P2-03). Mở đúng danh bạ công ty, thành viên dự án và thiết bị theo scope. Bộ lọc ở 390 px dễ dùng, có lối đặt lại khi rỗng, drawer đóng và trả focus. Tìm được người hoặc thiết bị vừa lưu qua GET cùng ID.

### T17 · Báo cáo, xuất tệp và quản trị phụ trợ

Tệp gồm `src/live/Operations.tsx`, `ReportDetails.tsx`, `Repairs.tsx` và `tests/live-interface.spec.ts`. API gồm `GET P/reports/summary`, `/items`, `/timeline`, `GET P/defect-statistics`, `GET/POST P/exports`, `GET P/exports/{exportId}`, `/manifest`, `/content` và các route danh mục/lưu giữ thuộc scope Sup trong Swagger.

- [x] Kiểm chỉ số, bảng và timeline dùng cùng bộ lọc. Mở nguồn của hạng mục Normal đã xác nhận. Gửi yêu cầu xuất báo cáo, theo dõi `exportId`, đọc manifest và tải nội dung khi sẵn sàng. Thử hàng đợi, file lỗi và quyền sai scope.
- [x] Đối chiếu các công cụ phụ trợ như danh mục khiếm khuyết, lưu giữ và hold với guard hiện tại. Mỗi lệnh được đưa lên UI có trạng thái, quyền, version khi được yêu cầu và GET kiểm kết quả. Lưu những ca giảm quyền riêng với ca thành công.
- [x] Chạy test báo cáo và PDF. Đối chiếu nguồn, checksum hoặc định dạng đầu ra theo response contract, điều hướng từ biểu đồ về hồ sơ và phản hồi khi bộ lọc rỗng.

**Nghiệm thu** (P1-03, P2-01, P2-03). Tiêu đề, đơn vị và bộ lọc bằng tiếng Việt. Từ số liệu mở đúng hồ sơ trong cùng scope. Hiện riêng hàng đợi, sẵn sàng, lỗi và bộ lọc rỗng. Kiểm mở nội dung đúng `exportId` bằng chuột và bàn phím khi BE báo sẵn sàng.

### T18 · Rà ma trận, hồi quy và bàn giao FE

Tệp gồm `SPEC.md`, `DESIGN.md`, `docs/API-SUP.md`, `UI_UX_AUDIT.md`, `README.md` và `CHANGELOG.md`. [Swagger phân scope](docs/swagger-sup.json)

- [x] So từng hàng của 13 màn với các thao tác Sup trong phạm vi đã xác định ở ma trận. Gắn bài kiểm cho cả API đọc và thao tác ghi. Ghi màn, action và nguyên nhân nếu còn thiếu ca kiểm hoặc thiếu tích hợp. Rà sáu operation `VERIFY_SCOPE_BEFORE_UI` gồm đổi mật khẩu bắt buộc, preview lời mời, upload offline, time anchor, nghĩa vụ an toàn tạm và eligibility cấp gói. Dùng controller, ACL và runtime phù hợp để chốt mục có thể dùng; ghi căn cứ cho mục ngoài quyền hoặc thiếu dữ liệu.
- [ ] Chạy build, mock, suite Docker và lượt demo Ubuntu đã giao. Kiểm lại API đọc và các thao tác được mở trên preview Ubuntu theo từng hàng trong ma trận. Kiểm 13 màn ở 1440/390, so rubric và bảng Before/After. Với mỗi mục P0/P1/P2 còn mở, xác định màn, thao tác và điều kiện, sửa rồi chạy lại ca tương ứng. Gắn bản ghi thực để xác nhận rubric đã đạt.
- [x] Cập nhật knowledge space FE bằng contract, rule và thiết kế hiện hành. Dùng `CHANGELOG.md` cho lịch sử. Bàn giao lệnh mở Web Sup/Studio, cách chạy nhanh và trình diễn, API theo thao tác, bộ fixture, ID demo, mốc GitHub Desktop và kết quả theo môi trường. README dẫn về tài liệu đang dùng.

**Nghiệm thu** (P0-01 đến P2-03). Đủ ảnh và ca kiểm cho 13 màn ở 1440 × 900 và 390 × 844, cùng đăng nhập và shell dùng chung. Số trang tràn ngang hoặc cắt chữ ngoài thiết kế, lỗi JavaScript và lỗi console ngoài ca mô phỏng lỗi đều bằng 0. Kiểm tương phản AA và đối chiếu điểm trước/sau theo rubric trong PLAN. Gắn test cho từng thao tác. Mục thiếu dữ liệu hoặc chưa chạy ở trạng thái chờ.


## Chặng 5 · Hoàn thiện chức năng Supervisor, Nhóm AI riêng & Bản đồ 180° bề mặt đường (ui-v4)

| Task | Nội dung hoàn thành | Kết quả nghiệm thu |
| --- | --- | --- |
| T19 | Mở đủ **20 capability ghi** (`manageOffline`, `manageUrgentDuties`, `manageNotificationSupervisor` + 17 nhóm cũ) trên `docker`, `ubuntu` và `ubuntu --demo`, giữ cờ `--read-only` kiểm thử chỉ đọc. | Đạt · `node --test tools/supervisor-server.test.mjs` **9/9 PASS** |
| T20 | Xây dựng `LockHint` (hiển thị nút bị khóa kèm **lý do & hướng dẫn giải quyết** thay vì ẩn mất) và ngăn **`? Hướng dẫn`** tích hợp trên Topbar (`AppUserGuide.tsx`). | Đạt · `tests/supervisor-v2.spec.ts` kiểm chứng cả chế độ ghi và chỉ đọc |
| T21 | Tái cấu trúc Sidebar **5 nhóm** (tách riêng nhóm **Trí tuệ nhân tạo (AI)** gồm đúng 2 mục không chồng chéo: *Phân tích & Video AI* và *Kiểm tra Models AI*), giữ 100% route alias cũ. | Đạt · `tests/supervisor-v2.spec.ts` + `tests/desktop-24inch.spec.ts` |
| T22 | Xây dựng **View 180° bề mặt đường từ ảnh AI cắt** (`surface-frames.api.ts`, `RoadSurface180Viewer.tsx`, `RouteMap.tsx`): chiếu `frameFileId` + GPS telemetry SRT lên lớp `surface-pins` & nón hướng nhìn `surface-fov` của MapLibre, hỗ trợ góc lia 180° (`-90° → +90°`), zoom `1×–3×`, bật/tắt khung AI, thanh lướt dọc tuyến và phím tắt `←/→`. | Đạt · Kiểm chứng trên tất cả màn có bản đồ (`1920px`, `1440px`, `390px`) |
| T23 | Xây dựng **Trung tâm Nghiệm thu 5 Tab có badge đếm** (`Approvals.tsx`: *Tim tuyến · Phương án sửa chữa · Nghiệm thu sửa chữa · Thi công & Đóng dự án* kèm **Checklist 4 điều kiện đóng dự án** · *Chuyển giao nghĩa vụ*). | Đạt · `tests/supervisor-v2.spec.ts` |
| T24 | Xây dựng **Xử lý cấp bách & An toàn 3 Tab** (`UrgentSafety.tsx`: *Fast Track + Eligibility + Giám sát cảnh báo*, *An toàn tạm thời*, *Yêu cầu tiếp nhận `receiving-requests` ack/appointment & Quá hạn SLA*) và **Điều phối ngoại tuyến 3 Tab** (`OfflineCoordination.tsx`: *Quyền bàn giao cấp & thu hồi*, *Gói dữ liệu*, *Thiết bị ngoại tuyến*). | Đạt · `tests/supervisor-v2.spec.ts` + `tools/supervisor-server.test.mjs` |
| T25 | Xây dựng nhóm AI: **Phân tích & Video AI** (`AiHub.tsx`) và **Kiểm tra Models AI** (`ModelValidation.tsx` đọc MAE/RMSE/Bias thật từ `GET P/reports/items?metric=validationMetrics` + `processing-jobs` + `ai-mock-runs`, 0 mock) + **Nhật ký hoạt động độc lập** (`ActivityLog.tsx` từ `GET P/reports/timeline`). | Đạt · `tests/supervisor-v2.spec.ts` (đã Việt hóa toàn bộ enum) |
| T26 | Nâng cấp **Quản trị & Phong tỏa** (`SystemAdmin.tsx`, `ReportAncillary.tsx` đưa **Phong tỏa pháp lý** lên tab cấp 1), **Tiếp nhận phản ánh** (`Cases.tsx`), **Vòng đời** (`LifecycleActions.tsx`) và **Thiết bị bay** (`DroneRegistry.tsx`) với `LockHint`. | Đạt · `tests/supervisor-v2.spec.ts` |
| T27 | Nghiệm thu đa khung hình (`1920×1000`, `1536×864`, `1440×900`, `390×844` không tràn ngang) & hồi quy toàn suite. | Đạt · `npm run build` (0 lỗi), `proxy` 9/9, `test:fast` 9/9, `desktop-24inch + supervisor-v2` 6/6 PASS |
| T28 | Đồng bộ tài liệu knowledge space FE (`SPEC.md`, `DESIGN.md`, `docs/API-SUP.md`, `CHANGELOG.md`, `TASKS.md`). | Đạt |

## Chặng 6 · Kế hoạch tối ưu UI/UX đóng vai người dùng thật (T29–T36)

- [x] **T29 · Khung Shell, Topbar & Sidebar thu gọn (`railCompact`):** Sửa `z-index: 40` cho `.supRail` và `z-index: 45` cho `.supNavLinks.isFlyout`, gắn `Tooltip` bên phải cho 5 icon nhóm khi thu gọn; kiểm chứng Playwright click thật 5/5 nhóm × mục con khi thu gọn không bị đè.
- [x] **T30 · Xử lý cấp bách & An toàn (`/urgent`) & Phòng thủ `ShortId`:** Bọc phòng thủ `formatShortId(value)` tránh crash `value.trim()` khi BE thiếu trường `id`; map `id ?? obligationId ?? safetyObligationId` cho `temporary-safety-obligations`; Việt hóa thuật ngữ kỹ thuật.
- [x] **T31 · Lịch giám sát (`/`) & Trung tâm Nghiệm thu (`/approvals`):** Tinh chỉnh tương phản Dark mode thẻ sự kiện lịch, dải ảnh hiện trường AI, Việt hóa `SUBMITTED` / `Normal`, nút chính `Duyệt phương án` chuẩn Arc UI.
- [x] **T32 · Tuyến & Bản đồ 180° (`/geometry`), Phạm vi tuyến (`/coverage`) & Hồ sơ dự án (`/project`):** Hero banner ảnh drone thật, tối ưu Dark mode danh sách đoạn tuyến & thẻ bàn giao.
- [x] **T33 · Nhóm AI (`/ai`, `/dataset/...`, `/ai-models`):** Thẻ ảnh AI mặc định kèm chuyển bảng chi tiết; hiển thị tức thì danh sách phát hiện AI ở `Analysis.tsx` không khóa cứng bằng skeleton khi đang sắp xếp.
- [x] **T34 · Nhiệm vụ khảo sát (`/surveys`), Hồ sơ sửa chữa (`/repairs`) & Tiếp nhận phản ánh (`/cases`):** Thẻ ảnh drone khảo sát, sửa icon tìm kiếm `DataTable`, đồng bộ `ImageCompare` và Dark mode.
- [x] **T35 · Dự án & Nguồn lực (`/lifecycle`, `/offline`, `/personnel`, `/drones`):** Đồng bộ Drawer Nhân sự / Thiết bị bay ở cả Light & Dark mode, `LockHint` rõ ràng.
- [x] **T36 · Báo cáo (`/reports`), Nhật ký (`/activity`), Quản trị (`/system`) & Nghiệm thu Playwright 18 màn:** Kiểm chứng đầy đủ 18 màn + 4 màn chi tiết + thu gọn sidebar + 0 `pageerror` + 0 tràn ngang `390×844` / `1366×768` / `1920×1000`.


## ??t ??i so?t & n?ng c?p Web Supervisor (T37?T43)

Xem chi ti?t ??i so?t, ph?m vi API v? k?t qu? tri?n khai t?i [docs/SPEC-GAP-EXCESS-SUP.md](docs/SPEC-GAP-EXCESS-SUP.md).
- [x] T37 ? Video AI Live Overlay & Telemetry Sync
- [x] T38 ? MapLibre Nadir 90?, Pavement Layouts & Geometry Preview
- [x] T39 ? Dashboard ?a d? ?n, H? s? c? nh?n & Qu?n m?t kh?u
- [x] T39b ? ??ng b? Proxy Allowlist (9/9 unit test PASS)
- [x] T40 ? ?i?u ph?i ph?n ?nh (/cases): M?ng tuy?n c?ng ty, Ngo?i ph?m vi c?ng ty & Xem nhanh khi?m khuy?t
- [x] T41 ? Ph? duy?t h?ng lo?t, K? ho?ch g?i & ?i?u ph?i ngo?i tuy?n (prepare/artifacts)
- [x] T42 ? Nh?n s? (organization/phone/contacts), Th?ng k? khi?m khuy?t & Th?ng b?o (safety-measures/weekly-digests)
- [x] T43 ? ??ng b? t?i li?u, Playwright 3 viewport & Deploy Vercel
