export type CaseRecord = {
  id: string;
  projectId: string | null;
  status: string;
  version: string;
  createdAt: string;
  reportIds: string[];
  defectIds: string[];
  verificationMethod?: string;
  routingSource?: {eventId:string; recordedAt:string; source:{reportId:string; evidenceId?:string}};
};

export type Photo = {
  evidenceId: string;
  contentPath: string;
  capturedAt?: string;
  locationSource?: string;
  location?: {latitude:number | null; longitude:number | null; accuracyMeters:number | null};
};

type Supplement = {id:string; description:string; receivedAt:string; evidence:Photo[]};
export type CaseReport = {
  caseId: string;
  reportId: string;
  description: string;
  receivedAt: string;
  reporterDisplayName: string;
  originalEvidence: Photo[];
  supplements: Supplement[];
};

export type EvidenceSource = {reportId:string; evidenceId?:string};
export type RoutingDecision = EvidenceSource & {
  decisionId: string;
  outcome: string;
  reason: string;
  decidedAt: string;
  state: string;
};
export type RoutingReply = {decision:RoutingDecision; caseVersion:string};
export type RoutingCandidates = {
  source: EvidenceSource & {caseId:string; caseVersion:string};
  evaluationVersion: string;
  missingReasons: string[];
  nextCursor?: string;
  candidates: {
    route: {routeVersionId:string; versionNo:number; projectName?:string; roadSectionId:string; roadSectionName?:string; roadSectionCode?:string};
    distanceMeters: number | null;
    distanceMethod?: string;
    responsibility: string;
    missingReasons: string[];
  }[];
};

export const unassigned = (row:CaseRecord) => row.projectId == null && row.status === 'UNASSIGNED';
const reasons: Record<string,string> = {
  EVIDENCE_NOT_SELECTED:'Chọn một ảnh để đối chiếu vị trí.',
  GPS_MISSING:'Ảnh được chọn chưa có tọa độ GPS.',
  SPATIAL_DISTANCE_IS_NOT_RESPONSIBILITY:'Cần hồ sơ phạm vi để xác nhận bên chịu trách nhiệm.',
  AUTHORITATIVE_CORRIDOR_UNAVAILABLE:'Chưa có ranh giới hành lang đã xác nhận.',
  EVIDENCE_SCOPE_NOT_CONFIRMED_FOR_RESPONSIBILITY:'Phạm vi từ ảnh chưa được xác nhận.',
  VERIFIED_EVENT_TIME_UNAVAILABLE:'Chưa xác minh được thời điểm ghi nhận vị trí.',
  GEOMETRY_VERTEX_LIMIT:'Hình học vượt giới hạn số điểm đối chiếu.',
  GEOMETRY_MISSING:'Chưa có hình học tuyến.',
  GEOMETRY_INVALID:'Hình học tuyến không hợp lệ.',
  NATIVE_CRS_TRANSFORM_UNAVAILABLE:'Chưa có phép chuyển hệ tọa độ tuyến.',
  CRS_UNSUPPORTED:'Hệ tọa độ tuyến chưa được hỗ trợ.',
  COORDINATES_OUTSIDE_CRS_AREA:'Tọa độ tuyến nằm ngoài vùng của hệ tọa độ.',
  DISTANCE_UNAVAILABLE:'Chưa tính được khoảng cách.',
  SOURCE_OUTSIDE_SUPPORTED_CRS_AREA:'Vị trí ảnh nằm ngoài vùng hệ tọa độ được hỗ trợ.',
  SOURCE_ACCURACY_MISSING:'Ảnh chưa có độ chính xác vị trí.',
  RESPONSIBILITY_SOURCE_MISSING:'Chưa có hồ sơ phạm vi trách nhiệm.',
  TEST_ONLY_MAPPING:'Hồ sơ phạm vi dùng dữ liệu kiểm thử.',
  RESPONSIBILITY_SOURCE_STALE:'Hồ sơ phạm vi cần được đối chiếu lại.',
  MAPPING_NOT_APPLICABLE_AT_SERVER_RECEIPT:'Hồ sơ phạm vi chưa áp dụng vào giờ tiếp nhận.',
};
export const routingReason = (code:string) => reasons[code] ?? code;
