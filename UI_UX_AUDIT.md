# Product Design Audit · RoadGuard Supervisor

## Giai đoạn 1 · Bằng chứng trước khi sửa

**05/12/2026, giờ Việt Nam.** Audit theo Product Design trên Chrome thật, phiên Supervisor và dữ liệu Docker local. Bản chạy cũ ở `D:/Project FE/RoadGuard-Supervisor-Web/preview` dùng làm mốc. Mỗi màn được chụp tại **1440 × 900** và **390 × 844**. Tập ảnh gồm 26 ảnh của 13 màn, 4 ảnh phụ của chi tiết nhiệm vụ và thông báo, 2 ảnh lịch tham chiếu. Trình duyệt ghi nhận 0 lỗi console hoặc JavaScript và 1 trang tràn ngang khi tải trực tiếp. Hai URL chức năng đi vào trang báo thiếu hồ sơ.

- **Lịch tham chiếu** có lưới tuần và cột việc cần duyệt trên desktop. Agenda mobile rút còn những ngày có việc. Ngày, giờ và loại sự kiện có cấp bậc rõ. Lấy các mẫu đọc này áp dụng lên dữ liệu thật, giữ trạng thái rỗng của tuần và hàng đợi. [Lịch 4176](http://127.0.0.1:4176/#/calendar)
- **Bằng chứng Chrome** gồm ảnh, độ rộng tài liệu, tiêu đề, trạng thái, thông báo console và thông tin player. Dữ liệu nhiệm vụ và lịch chủ yếu thuộc dự án kiểm thử. Player dùng clip DJI có phân tích và GPS. Màn bản đồ của dự án kiểm thử có ba đoạn công bố và thiếu tim tuyến WGS84. [Kết quả gốc](E:/RoadGuardTestsTemp/sup-ux-20261205/before/results.json)
- **Thang đánh giá** dựa trên việc nhìn thấy ngay tiêu đề, trạng thái và hành động trong màn đầu, khả năng đến đúng công việc và đọc trạng thái. Mốc 0,5 giây là chuẩn thiết kế định tính. Bằng chứng này giới hạn ở các phiên và hướng thao tác được ghi trong bảng.

### Rà soát 13 màn

| Màn | Quan sát ở 1440 px và 390 px | Ưu tiên |
| --- | --- | --- |
| 1. Lịch giám sát | Tiêu đề và lưới dễ nhận ra trên desktop, hàng đợi trống chìm trong nội dung. Mobile lặp bảy hàng, sáu hàng trống đẩy Cần duyệt xuống dưới, mất bộ chọn chế độ. Hạn nộp khó nhận diện và thẻ hiện trường lộ mã nội bộ. | P0-01, P1-01, P1-02, P2-01 |
| 2. Nhiệm vụ khảo sát | URL danh sách đi vào “Không tìm thấy hồ sơ”. URL chi tiết cũ mở được, song thao tác mở video lẫn với thời gian, trạng thái hiển thị `SUBMITTED` và mã đầy đủ. Mobile nút Điều hướng chiếm khoảng 245 px ở trang báo thiếu hồ sơ. | P0-01, P0-02, P1-03 |
| 3. Lượt phân tích | Lượt phân tích được trình bày như liên kết văn bản. Trạng thái `Ingested`, phạm vi `SURFACE` và nguyên nhân thiếu dữ liệu dạng mã làm chậm việc quét. Chưa có trạng thái có hướng xử lý cho danh sách rỗng. | P1-03, P2-01 |
| 4. Xem video và phát hiện AI | Video và danh sách đã đứng cạnh nhau trên desktop. Mobile bị ngắt bởi khối điều khiển riêng. Ảnh minh chứng thiếu ngay trong khung khi video phát được. Chọn lỗi đổi dữ liệu bất đồng bộ, thẻ ảnh có thể biến mất trong lúc chờ và tạo đổi chiều cao. | P0-03, P1-03, P2-02 |
| 5. Phản ánh | Màn rỗng có câu mô tả chung. Điều hướng và công cụ kiểm thử lấn chỗ. Cần khôi phục phân cấp tên hồ sơ, trạng thái và thời điểm khi có dữ liệu, đặt ảnh và ứng viên tuyến ngay trong hồ sơ. | P1-01, P1-03, P2-01 |
| 6. Tuyến và đoạn | Danh sách lý trình giữ bố cục rõ và có màu theo đoạn. Đẩy trạng thái bản trình lên cùng tiêu đề, nhãn trạng thái thiếu WGS84 cần giải thích vẫn xem được các đoạn. | P1-03, P2-01 |
| 7. Phạm vi tuyến | Tên hạng mục `POTHOLE`, nguồn `HANDOVER` và mã phiên bản dài gây khó quét. Hồ sơ bàn giao, nguồn đối chiếu và xác nhận cần thứ tự riêng rõ ràng. | P1-03, P2-01 |
| 8. Hồ sơ sửa chữa | Trạng thái hoàn tất chìm dưới tên, ID khiếm khuyết dài. Ảnh thật có sẵn, mobile khung ảnh đứng độc lập và chiếm nhiều chiều cao trước phần kiểm tra khác. | P0-01, P1-03, P2-02 |
| 9. Thông tin dự án | Tên bị gãy vì nhét vào hàng thanh công cụ nhỏ, sau đó mới tới PM và PDF. Ưu tiên tên, người phụ trách và hành động mở hồ sơ. | P1-03 |
| 10. Vòng đời | Ba thẻ gộp bảo hành và tiếp nhận. Dòng mã điều kiện làm trang đạt **413 px ở viewport 390 px**, che cạnh phải thẻ. Trạng thái `UNKNOWN` thiếu ngữ cảnh. | P0-01, P1-03, P2-01 |
| 11. Báo cáo | Tên API và đơn vị `count`/`percent` chiếm cấp tiêu đề. Cụm KPI dày, ngày và mục phân rã khó phân biệt. | P1-03, P2-01 |
| 12. Nhân sự | URL màn hiện báo “Không tìm thấy hồ sơ” ở cả hai viewport, thiếu đường dẫn nghiệp vụ. Ma trận đã có API danh bạ và thành viên dự án. | P0-02, P1-03, P2-01 |
| 13. Thiết bị bay | Có đủ lọc và nút cập nhật. Số sê-ri dài lặp ở nút và thân thẻ, chia đều độ nổi cho mọi dòng. Trạng thái và cách xử lý khi lọc rỗng cần rõ hơn. | P1-03, P2-01 |

### P0 · Luồng và điểm nghẽn

- **P0-01 · Giữ vị trí và phạm vi.** Đổi dự án giữ module, bỏ ID hồ sơ cũ và về danh sách an toàn. Giữ tuần và chế độ lịch khi trở lại. Dùng đường dẫn ngược theo nghiệp vụ, focus tiêu đề khi điều hướng. Chặn tràn do mã dài và loại bỏ hàng Điều hướng co giãn bất thường trên mobile.
- **P0-02 · Bổ sung điểm vào Khảo sát và Nhân sự.** Nhiệm vụ có danh sách và chi tiết, lấy người bay, hạn và trạng thái từ BE. Đặt hành động **Xem video & phân tích AI →** nổi bật ở lượt nộp. Nhân sự đọc danh bạ công ty và thành viên dự án qua các API đã có, tìm theo tên và lọc vai trò.
- **P0-03 · Liền mạch khi so phát hiện.** Đặt **Lỗi trước** và **Lỗi sau** ngay dưới player. Giữ vị trí phát và điểm cuộn khi đổi phát hiện, kể cả ở ranh giới phân trang. Giữ khung minh chứng cố định, hiển thị ảnh có sẵn và khung khoanh trực tiếp bằng SVG theo kích thước vùng hình và dữ liệu đúng clip. Giữ GPS drone tách khỏi vị trí khiếm khuyết.

### P1 · Bố cục và thứ tự thông tin

- **P1-01 · Điều hướng bốn nhóm.** Sidebar cao theo viewport, có nút thu gọn, trạng thái mục đang xem và menu mobile. Đưa chuông thông báo cùng bộ chọn dự án lên header. Công cụ tạo fixture hiện khi chạy kiểm thử có chủ đích.
- **P1-02 · Lịch ưu tiên việc sắp tới.** Desktop giữ bảy cột và cột hồ sơ cần duyệt. Mobile hiển thị ngày có việc với lối tắt đến hàng đợi. Hiện số hoạt động và hồ sơ dựa trên dữ liệu đã đọc, giữ giờ Việt Nam.
- **P1-03 · Ba lớp thông tin.** Dùng tiêu đề và trạng thái, 2–3 chi tiết nghiệp vụ, rồi hành động khi dữ liệu cho phép. Đồng nhất nền ngà, thẻ trắng, viền và màu cam ấm. Việt hóa trạng thái và số liệu trong từng màn. Dùng `#` và bốn ký tự đầu với mã tra cứu nội bộ. Duy trì khả năng sao chép mã đầy đủ, các liên kết dữ liệu dùng nguyên ID. Giữ ảnh thật trên hồ sơ AI, phản ánh và sửa chữa. Chia vòng đời theo bốn nhóm trong đặc tả.

### P2 · Trạng thái và chuyển động

- **P2-01 · Đang tải, rỗng và lỗi.** Dành không gian ổn định cho đọc dữ liệu, phân biệt danh sách rỗng với lỗi quyền và lỗi mạng. Cung cấp thao tác tải lại GET hoặc đặt lại bộ lọc khi phù hợp, thông báo thiếu minh chứng và tọa độ tại đúng khối.
- **P2-02 · Chuyển động có ngữ cảnh.** GSAP theo scope cho chuyển cảnh thẻ, trượt drawer và nhấn khung khoanh. Dùng transform/opacity và hủy tween khi rời cảnh. Tôn trọng `prefers-reduced-motion`, giữ focus và vị trí cuộn.
- **P2-03 · Bàn phím và vùng chạm.** Kiểm tên điều khiển, tab, Escape, trả focus và nút chạm 44 px ở menu mobile, toolbar, modal và trình duyệt phát hiện. Kiểm đặc biệt tên dự án dài, biểu mẫu lọc, độ rộng tài liệu và lỗi console tại hai viewport.

### Trình tự thực hiện

1. Ghim bộ ảnh, xác nhận URL, ma trận scope và tạo test hồi quy.
2. Sửa shell, URL và lịch. Kiểm chuyển dự án, lịch và menu.
3. Sửa danh sách, trang có dữ liệu, player và trạng thái theo các mục trên. Kiểm nhiệm vụ → phân tích → video, bản đồ và minh chứng bằng WebSession local.
4. Chụp lại 13 màn ở hai viewport, chạy ca tương tác và ghi kết quả đo trong bảng nghiệm thu.


## Before vs. After Verification Table

Kiểm lại trên Chrome với bản dựng mới và phiên Supervisor của Docker local. Có 30 lượt chụp, gồm 13 màn ở hai kích thước và 4 lượt kiểm tra bổ sung cho chi tiết nhiệm vụ và thông báo. **0/30 tràn ngang, 0 lỗi console hoặc JavaScript, 0 yêu cầu cùng origin thất bại trong lượt chụp.** Trước khi sửa, màn Vòng đời rộng 413 px ở viewport 390 px. Sau khi sửa, chiều rộng tài liệu khớp viewport ở cả 30 lượt và thanh điều hướng desktop cao 900 px với nội dung vừa khung 900 px. [Số đo trước](E:/RoadGuardTestsTemp/sup-ux-20261205/before/results.json) · [Số đo sau](E:/RoadGuardTestsTemp/sup-ux-20261205/after/results.json)

| Mục | Trước | Sau và cách kiểm | Kết quả |
| --- | --- | --- | --- |
| P0-01 · Phạm vi dự án và vị trí | Đổi dự án từ chi tiết dễ giữ đường dẫn hồ sơ cũ. Vòng đời tràn ngang ở 390 px. | Playwright đổi dự án từ Hồ sơ sửa chữa, về đúng danh sách của dự án mới và bỏ ID cũ. Quay lại lịch giữ tuần và chế độ. Chrome đo Vòng đời vừa 390 px. | Đạt |
| P0-02 · Nhiệm vụ khảo sát và nhân sự | Hai URL danh sách mở trang báo thiếu hồ sơ. Hành động xem video nằm lẫn trong chi tiết. | Danh sách khảo sát mở đúng nhiệm vụ, hiển thị người bay, hạn, trạng thái và nút **Xem video & phân tích AI →**. Danh bạ đọc theo phạm vi công ty và dự án, đã kiểm bộ lọc tên và vai trò. | Đạt |
| P0-03 · Video, ảnh và khung khoanh | Khi đổi phát hiện, khối ảnh có thể biến mất trong lúc chờ. Ảnh minh chứng vắng trên cả hai ảnh chụp ban đầu. | Giữ video, focus và điểm cuộn khi đi hai chiều qua phát hiện 50 và 51 với API trả chậm. Kiểm khung SVG theo thời điểm phát hiện và ảnh gốc hiện đủ khung ở hai kích thước. GPS drone đọc từ cue SRT bao phủ mốc phát hiện khi có dữ liệu. | Đạt |
| P1-01 · Bốn nhóm điều hướng | Khối Điều hướng lấn chỗ trên mobile, công cụ kiểm thử đứng chung luồng nghiệp vụ. | Desktop có bốn nhóm và nút thu gọn. Mobile có menu riêng. Chuông và bộ chọn dự án nằm trên header. Công cụ tạo dữ liệu mẫu xuất hiện trong chế độ kiểm thử. | Đạt |
| P1-02 · Lịch và việc cần duyệt | Mobile lặp bảy ngày, phần lớn ngày trống đẩy việc cần duyệt xuống dưới. | Desktop có lưới tuần và cột Cần duyệt. Mobile đọc các ngày có việc, đổi được chế độ và mở trực tiếp hồ sơ cần xử lý. Lịch hiển thị giờ Việt Nam. | Đạt |
| P1-03 · Thứ tự thông tin, màu và mã | Nhiều thẻ lộ giá trị kỹ thuật hoặc ID dài. Ảnh sửa chữa chiếm chiều cao trước nội dung chính. | Rà 13 màn theo thứ tự tiêu đề và trạng thái, thông tin nghiệp vụ rồi hành động. Nền ngà, thẻ trắng, viền và điểm nhấn cam theo bảng màu đã chốt. Mã tra cứu hiện bốn ký tự và sao chép đủ ID. Mở ảnh sửa chữa và kiểm xem báo cáo tại hai kích thước. | Đạt |
| P2-01 · Đang tải, rỗng và lỗi | Trạng thái rỗng chung chung, giá trị kỹ thuật xuất hiện tại nơi thiếu dữ liệu. | Kiểm trạng thái chờ, rỗng, thiếu quyền và lỗi tạm thời. Đã thử nút tải lại và đặt lại bộ lọc. Thông báo thiếu tọa độ, minh chứng hoặc hồ sơ hiện tại đúng phần liên quan. | Đạt |
| P2-02 · GSAP | Đổi nội dung có thể làm dịch vùng đọc. | `useGSAP` giới hạn animation trong component và dọn theo context. Kiểm `prefers-reduced-motion` và đo 5 thao tác mở danh sách, mở menu và đổi phát hiện. Mẫu đo trên máy local đạt 60 FPS, khoảng khung hình p95 là 16,8–17,0 ms. [Số đo chuyển động](E:/RoadGuardTestsTemp/sup-ux-20261205/motion.json) | Đạt |
| P2-03 · Bàn phím và vùng chạm | Điểm vào menu quá rộng trên mobile. Một số thao tác chưa có kiểm tra focus. | Kiểm nút chạm từ 44 px tại menu mobile và điều hướng AI, Escape đóng hộp thoại, focus trở lại nút mở, tiêu đề dài vừa khung và trang vừa viewport. | Đạt |

Playwright đạt **35/35**, gồm luồng Docker tạo dự án với PDF, PM trình tim tuyến, Supervisor xác nhận và PM giao nhiệm vụ cho Operator. Luồng đọc dùng lượt phân tích DJI đã tồn tại và kiểm ảnh, khung khoanh, mốc thời gian và GPS thực tế. Bản dựng Vite hoàn tất. [Ca kiểm thử UI/UX](tests/ux-audit.spec.ts) · [Ca kiểm thử Supervisor](tests/supervisor.spec.ts) · [Luồng liên vai trò](tests/local-workflow.spec.ts)

Phản ánh trong phạm vi tài khoản Docker hiện ở trạng thái rỗng. Với bản đồ, dữ liệu thật trong lượt chụp có lý trình và các đoạn công bố nhưng thiếu hình học WGS84. Hai ca riêng dùng WGS84 giả lập để xác nhận MapLibre vẽ tim tuyến, chọn đoạn, thu phóng và đặt lại góc nhìn ở 1440 px và 390 px. [Bản đồ desktop](E:/RoadGuardTestsTemp/sup-ux-20261205/playwright-verified/supervisor-MapLibre-vẽ-tuy-b5a2e-ạn-có-tọa-độ-WGS84-ở-1440px/map.png) · [Bản đồ mobile](E:/RoadGuardTestsTemp/sup-ux-20261205/playwright-verified/supervisor-MapLibre-vẽ-tuy-e3017-oạn-có-tọa-độ-WGS84-ở-390px/map.png)

Ảnh kiểm thử cuối của lịch, ảnh minh chứng và hai nút chuyển phát hiện. [Lịch desktop](E:/RoadGuardTestsTemp/sup-ux-20261205/after/01-calendar-1440.png) · [Lịch mobile](E:/RoadGuardTestsTemp/sup-ux-20261205/after/01-calendar-390.png) · [Minh chứng desktop](E:/RoadGuardTestsTemp/sup-ux-20261205/proof-1440.png) · [Minh chứng mobile](E:/RoadGuardTestsTemp/sup-ux-20261205/proof-390.png)
