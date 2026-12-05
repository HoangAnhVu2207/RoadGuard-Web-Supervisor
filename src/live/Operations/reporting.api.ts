import {ApiError,request} from '../core/http';
import {reasonLabel,statusLabel} from '../core/labels';

export type Page<T> = {items:T[]; nextCursor?:string | null};
export type Period = {from:string; to:string};
export type SourceRef = {type:string; id:string; version:string};
export type ReportMetric = {
  code:string;
  dimensions:{status?:string; band?:string};
  value:number | null;
  unit:string;
  periodApplicable:boolean;
  availability:string;
  reasonCodes:string[];
};
export type ReportSummary = {projectId:string; readAt:string; metrics:ReportMetric[]; warnings:string[]};
export type ReportItem = SourceRef & {metric:string; status?:string; segmentId?:string; band?:string; datasetId?:string};
export type ReportEvent = {eventId:string; action:string; occurredAt:string; actorDisplay?:string; source:SourceRef; summary:string};
export type Availability = {availability:string; reasonCodes:string[]};
export type ExportRow = {
  id:string; projectId:string; kind:string; format:'PDF' | 'ZIP'; status:string; createdAt:string;
  expiresAt?:string; errorCode?:string; completeness:string; missingSections:string[];
};
export type ExportJob = ExportRow & {snapshotId:string; snapshotHash:string; artifactId?:string};
export type ExportManifest = {
  projectId:string; snapshotId:string; snapshotHash:string; kind:string; format:string; snapshotAt:string;
  filters:{repairItemIds?:string[]};
  sourceRevisions:{kind:string; id:string; version:string}[];
  files:{fileId:string; sha256:string; included:boolean; mediaType:string}[];
  sections:{name:string; availability:string; reasonCodes:string[]}[];
};

export const emptyPeriod:Period = {from:'',to:''};
export const guid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
export const number = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});

export function reportPeriod(period:Period) {
  return new URLSearchParams(period.from && period.to ? {
    from:new Date(period.from+'T00:00:00+07:00').toISOString(),
    to:new Date(period.to+'T23:59:59.999+07:00').toISOString(),
  } : {});
}

const reasons: Record<string,string> = {
  CASE_CANDIDATE_HISTORY_NOT_INCLUDED:'Chưa gồm lịch sử đối chiếu hồ sơ phản ánh',
  REAL_AI_NONTERMINAL_HISTORY_NOT_RECORDED:'Chưa ghi lịch sử phân tích AI đang xử lý',
  DEFECT_SHARED_IDENTITY_OR_SCOPE_UNKNOWN:'Chưa xác định phần giao nhau hoặc phạm vi khiếm khuyết',
  DEFECT_SEGMENT_RELATION_UNKNOWN:'Chưa đối chiếu khiếm khuyết theo đoạn',
  REPORTER_EVIDENCE_ACCESS_NOT_AVAILABLE:'Chưa có minh chứng của người phản ánh trong bản xuất',
  BASIS_UNCONFIRMED:'Chưa xác nhận căn cứ lưu giữ',
  BASIS_STALE:'Căn cứ lưu giữ cần được đối chiếu',
  ACTIVE_HOLD:'Đang áp dụng lệnh giữ',
  INVENTORY_INCOMPLETE:'Chưa đủ dữ liệu về các hồ sơ dùng tệp này',
  OBLIGATION_UNRESOLVED:'Chưa xác định đủ nghĩa vụ lưu giữ',
  OTHER_SCOPE_OBLIGATIONS:'Tệp có nghĩa vụ lưu giữ ở phạm vi khác',
  RETENTION_PERIOD_ACTIVE:'Thời hạn lưu giữ vẫn còn hiệu lực',
  export_source_access_revoked:'Quyền đọc nguồn xuất đã thay đổi',
  export_source_unavailable:'Chưa lấy được nguồn để xuất tệp',
  export_storage_unavailable:'Kho tệp đang gián đoạn',
  export_expired:'Bản xuất đã hết hạn',
};

export const reportReason = (code:string) => reasons[code] ?? reasonLabel(code);

export const exportStatus = (status:string) => ({
  QUEUED:'Đang xếp hàng', RUNNING:'Đang tạo tệp', SUCCEEDED:'Sẵn sàng tải',
  FAILED:'Tạo tệp thất bại', CANCELED:'Đã hủy', EXPIRED:'Đã hết hạn',
}[status] ?? statusLabel(status));

export const exportPending = (status:string) => status==='QUEUED' || status==='RUNNING';

export async function getExport(root:string, project:string, id:string, signal?:AbortSignal) {
  const result = await request<ExportJob>(root+'/'+encodeURIComponent(id),{signal});
  if (result.projectId !== project || result.id !== id || !result.snapshotId || !result.snapshotHash) {
    throw Error('Mã tệp xuất không khớp với dự án đang mở.');
  }
  return result;
}

export async function getManifest(path:string, job:ExportJob, repairItem:string | undefined, signal:AbortSignal) {
  const manifest = await request<ExportManifest>(path,{signal});
  if (manifest.projectId !== job.projectId || manifest.snapshotId !== job.snapshotId ||
    manifest.snapshotHash !== job.snapshotHash || manifest.kind !== job.kind || manifest.format !== job.format) {
    throw Error('Danh mục không khớp với tệp xuất đã chọn.');
  }
  if (repairItem && (manifest.filters.repairItemIds?.length !== 1 || manifest.filters.repairItemIds[0] !== repairItem ||
    !manifest.sourceRevisions.some(source=>source.kind==='RepairItem' && source.id===repairItem))) {
    throw Error('Danh mục không khớp với hạng mục sửa chữa đang mở.');
  }
  return manifest;
}

export async function downloadExport(url:string, job:ExportJob) {
  const response = await fetch(url,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30_000)});
  if (!response.ok) {
    const details = await response.json().catch(()=>({}));
    throw new ApiError(response.status,details.code,details.correlationId ?? response.headers.get('x-correlation-id') ?? undefined,
      details.code && reasons[details.code]);
  }
  const blob = await response.blob();
  const signature = new TextDecoder().decode(await blob.slice(0,5).arrayBuffer());
  const pdf = job.format==='PDF';
  if (blob.type !== (pdf ? 'application/pdf' : 'application/zip') || !signature.startsWith(pdf ? '%PDF-' : 'PK')) {
    throw Error('Nội dung tệp không đúng định dạng '+job.format+'.');
  }
  const checksum = response.headers.get('etag')?.replaceAll('"','');
  if (checksum && /^[a-f\d]{64}$/i.test(checksum) && crypto.subtle) {
    const bytes = await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    const digest = Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
    if (checksum.toLowerCase() !== digest) throw Error('Mã kiểm tra nội dung của tệp không khớp.');
  }
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = 'RoadGuard-'+job.id+'.'+job.format.toLowerCase();
  link.click();
  window.setTimeout(()=>URL.revokeObjectURL(href),1_000);
}
