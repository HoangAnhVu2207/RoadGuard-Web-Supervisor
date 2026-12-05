const statuses: Record<string, string> = {
  UNKNOWN: 'Chưa xác định', UNAVAILABLE: 'Chưa có dữ liệu', NOT_APPLICABLE: 'Không áp dụng',
  AVAILABLE: 'Có dữ liệu', BLOCKED: 'Chưa đủ điều kiện', NOT_STARTED: 'Chưa bắt đầu',
  CONSTRUCTIONCOMPLETION: 'Hoàn thành thi công', OPERATIONALCLOSURE: 'Đóng vận hành',
  DECLARECONSTRUCTION: 'Trình hồ sơ hoàn thành thi công', CONFIRMCONSTRUCTION: 'Xác nhận hoàn thành thi công',
  CLOSEDEFECT: 'Đã đóng khiếm khuyết', OPERATIONALCLOSE: 'Đã ghi nhận đóng vận hành',
  ISSUETRANSFER: 'Đề nghị chuyển nghĩa vụ', ACCEPTTRANSFER: 'Đã tiếp nhận nghĩa vụ',
  RENEWEDHANDLINGSCOPE: 'Phạm vi xử lý bổ sung', BASIS_INVALIDATED: 'Cần đối chiếu lại căn cứ',
  PLANNED: 'Dự kiến', SUSPENDED: 'Đang tạm dừng',
  VERIFY: 'Đã xác minh', REVOKED: 'Đã thu hồi', COMMITTED: 'Đã ghi nhận',
  ACTIVE: 'Đang hoạt động', INACTIVE: 'Ngừng hoạt động', RETIRED: 'Ngừng sử dụng', MAINTENANCE: 'Đang bảo trì',
  ENABLED: 'Đang hoạt động', DISABLED: 'Đã vô hiệu hóa', LOCKED: 'Đã khóa', INVITED: 'Đã gửi lời mời',
  OPEN: 'Đang theo dõi', CLOSED: 'Đã đóng', DRAFT: 'Bản nháp', ASSIGNED: 'Đã giao', ACCEPTED: 'Đã tiếp nhận',
  PENDING: 'Đang chờ', READY: 'Sẵn sàng', SCHEDULED: 'Đã lên lịch', OVERDUE: 'Quá hạn',
  SUBMITTED: 'Đã nộp', IN_PROGRESS: 'Đang thực hiện', COMPLETED: 'Đã hoàn tất', CONFIRMED: 'Đã xác nhận',
  CANCELED: 'Đã hủy', CANCELLED: 'Đã hủy', DECLINED: 'Đã từ chối', REASSIGNED: 'Đã luân chuyển',
  REJECTED: 'Đã từ chối', NEEDS_SUPPLEMENT: 'Chờ bổ sung', SUPPLEMENT_REQUIRED: 'Chờ bổ sung',
  PENDING_SUPPLEMENT: 'Chờ bổ sung', NEEDS_REVISION: 'Cần chỉnh sửa',
  PASSED: 'Đạt chuẩn', VERIFIED: 'Đã xác minh', FAILED: 'Xử lý thất bại', SUCCEEDED: 'Đã hoàn tất',
  INGESTED: 'Đã phân tích', RUNNING: 'Đang phân tích', QUEUED: 'Đang xếp hàng',
  PROCESSING: 'Đang phân tích', EXPIRED: 'Đã hết hạn', ELIGIBLE: 'Đủ điều kiện',
  NOT_ELIGIBLE: 'Chưa đủ điều kiện', COMPLETE: 'Đầy đủ', PARTIAL: 'Có dữ liệu một phần',
};
export const statusLabel = (code?: string) => statuses[code?.toUpperCase() ?? ''] ?? 'Chưa xác định';

const roles: Record<string,string> = {
  SUP: 'Giám sát viên', SUPERVISOR: 'Giám sát viên', PM: 'Quản lý dự án', PROJECT_MANAGER: 'Quản lý dự án',
  OPERATOR: 'Người điều khiển thiết bị bay', DRONE_OPERATOR: 'Người điều khiển thiết bị bay',
  CREW: 'Đội hiện trường', FIELD_CREW: 'Đội hiện trường', REPORTER: 'Người phản ánh',
  CITIZEN: 'Người dân', INVESTOR_REP: 'Đại diện chủ đầu tư', ADMIN: 'Quản trị viên',
};
export const roleLabel = (code?: string) => roles[code?.replace(/([a-z])([A-Z])/g,'$1_$2').toUpperCase() ?? ''] ?? 'Chưa có vai trò';

const defectTypes: Record<string,string> = {
  POTHOLE:'Ổ gà', ALLIGATOR_CRACK:'Nứt da cá sấu', LONGITUDINAL_CRACK:'Nứt dọc mặt đường',
  OBLIQUE_CRACK:'Nứt xiên mặt đường', TRANSVERSE_CRACK:'Nứt ngang mặt đường', REPAIR_PATCH:'Vết vá',
  SURFACE:'Bề mặt đường', LEFT_EDGE:'Lề trái', RIGHT_EDGE:'Lề phải',
};
export const defectName = (code?: string | null) => defectTypes[code?.toUpperCase() ?? ''] ?? 'Chưa phân loại';

const reasons: Record<string,string> = {
  POSITION_EVIDENCE_NOT_AVAILABLE:'Thiếu minh chứng định vị',
  QUALITY_EVIDENCE_NOT_AVAILABLE:'Thiếu minh chứng chất lượng',
  SOURCE_NOT_EXTERNALLY_VERIFIED:'Nguồn chưa được xác minh',
  LIFECYCLE_AUTHORITY_SOURCE_NOT_VERIFIED:'Chưa xác minh hồ sơ làm căn cứ',
  OBLIGATION_INVENTORY_NOT_VERIFIED:'Chưa đối chiếu danh sách nghĩa vụ',
  HUY02_REPAIR_FACTS_UNAVAILABLE:'Chưa đủ dữ liệu sửa chữa',
  EMPTY_DENOMINATOR:'Chưa có đoạn để tính tỷ lệ', HUY01_REPORTING_READER_UNAVAILABLE:'Chưa đồng bộ dữ liệu nguồn',
  HUY_CASE_LIFECYCLE_NOT_INTEGRATED:'Dữ liệu vòng đời phản ánh chưa đầy đủ',
  MAPPED_ANH01_AUDITS_ONLY:'Chỉ có các thay đổi đã đối chiếu',
  HUY_TIMELINE_READER_UNAVAILABLE:'Chưa tổng hợp đủ lịch sử từ các nguồn',
  REPORTER_SPATIAL_SCOPE_UNAVAILABLE:'Thiếu phạm vi vị trí của phản ánh',
  LEGACY_SPATIAL_SCOPE_UNAVAILABLE:'Thiếu phạm vi vị trí của hồ sơ cũ',
  SOURCE_MANIFEST_UNREADABLE:'Chưa đọc được danh mục tệp nguồn',
  SOURCE_MANIFEST_METADATA_MISMATCH:'Thông tin danh mục tệp nguồn chưa khớp',
  SOURCE_FILES_NOT_VERIFIED:'Chưa xác minh đủ tệp nguồn',
  PER_RUN_VALUES_IN_DRILLDOWN:'Giá trị theo lượt nằm trong phần đối chiếu',
  MISSING_TELEMETRY:'Thiếu dữ liệu GPS',
  FRAME_LIMIT_EXCEEDED:'Lượt phân tích vượt giới hạn khung hình',
  PREVIEW_ENCODE_FAILED:'Chưa chuyển đổi được video để xem.',
  PREVIEW_AUDIO_POLICY_UNSET:'Bản xem của video có âm thanh chưa được hỗ trợ.',
};
export const reasonLabel = (code: string) => reasons[code.toUpperCase()] ?? 'Chưa có diễn giải cho mã này';

const metrics: Record<string,string> = {
  repairAcceptanceRate:'Tỷ lệ nghiệm thu sửa chữa', surveyTasksByStatus:'Nhiệm vụ khảo sát',
  legacyUnclassified:'Hồ sơ cũ chưa phân loại', baselineCoverageByBand:'Phạm vi khảo sát cơ sở',
  verifiedSourceBytes:'Dung lượng nguồn đã xác minh', validationMetrics:'Kết quả kiểm tra dữ liệu',
  reportsReceived:'Phản ánh tiếp nhận', casesByStatus:'Hồ sơ phản ánh',
  projectDistinctDefects:'Khiếm khuyết trong dự án', matchedDistinctDefects:'Khiếm khuyết đã đối chiếu',
  explicitSharedParts:'Phần giao nhau đã ghi nhận', segmentRelatedDefects:'Khiếm khuyết theo đoạn',
  sourcedAllocatedQuantity:'Khối lượng đã phân bổ', sourcedUnallocatedQuantity:'Khối lượng chưa phân bổ',
  defectsByStatus:'Khiếm khuyết', repairItemsByStatus:'Hạng mục sửa chữa',
};
export const metricLabel = (code: string) => metrics[code] ?? 'Chỉ số dự án';
