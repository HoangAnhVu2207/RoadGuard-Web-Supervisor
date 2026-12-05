import {request} from '../core/http';
import {formatDate, statusLabel} from '../core/labels';
import {projectRoot, type Project} from '../core/schedule';

export type WarrantyOverview = {
  startDate?: string | null;
  endDate?: string | null;
  status?: string | null;
};

export type ProjectOverview = {
  projectId: string;
  status?: string | null;
  lifecycleState?: string | null;
  locality?: string | null;
  localityName?: string | null;
  routeLengthMeters?: number | null;
  totalLengthMeters?: number | null;
  warranties?: WarrantyOverview[] | null;
  warrantyStatus?: string | null;
  activeWarrantyCount?: number | null;
  openDefects?: {value?: number | null; availability?: string} | null;
  openDefectCount?: number | null;
  pendingApprovalCount?: number | null;
  primaryProjectManagerName?: string | null;
};

export type DashboardEvent = {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  occurredAt: string;
  eventType?: string;
};

export function getOverviewLength(ov?: ProjectOverview): number {
  const len = ov?.totalLengthMeters ?? ov?.routeLengthMeters ?? 0;
  return Number.isFinite(len) && len > 0 ? len : 0;
}

export function getOverviewOpenDefects(ov?: ProjectOverview): number | null {
  if (typeof ov?.openDefects?.value === 'number') return ov.openDefects.value;
  if (typeof ov?.openDefectCount === 'number') return ov.openDefectCount;
  return null;
}

export function getOverviewWarranty(ov?: ProjectOverview): {
  active: boolean;
  expiring: boolean;
  label: string;
} {
  const list = ov?.warranties;
  if (list && list.length > 0) {
    const active = list.find(w => w.status?.toUpperCase() === 'ACTIVE') ?? list[0];
    const from = formatDate(active.startDate ?? undefined, '');
    const to = formatDate(active.endDate ?? undefined, '');
    const range = from && to ? `${from} – ${to}` : to ? `Đến ${to}` : from ? `Từ ${from}` : 'Đang bảo hành';
    const endMs = active.endDate ? Date.parse(active.endDate) : NaN;
    const now = Date.now();
    const isActive = active.status ? active.status.toUpperCase() === 'ACTIVE' : (!Number.isFinite(endMs) || endMs >= now);
    const expiring = Number.isFinite(endMs) && endMs >= now && endMs - now <= 30 * 86400_000;
    return {active: isActive, expiring, label: range};
  }
  if ((ov?.activeWarrantyCount ?? 0) > 0 || ov?.warrantyStatus === 'ACTIVE') {
    return {active: true, expiring: false, label: 'Đang bảo hành'};
  }
  if (ov?.warrantyStatus) {
    return {active: false, expiring: false, label: statusLabel(ov.warrantyStatus)};
  }
  return {active: false, expiring: false, label: 'Chưa ghi bảo hành'};
}

function normalizeOverviewList(raw: unknown): ProjectOverview[] {
  if (Array.isArray(raw)) return raw as ProjectOverview[];
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as ProjectOverview[];
    if (Array.isArray(obj.overviews)) return obj.overviews as ProjectOverview[];
    if (Array.isArray(obj.data)) return obj.data as ProjectOverview[];
  }
  return [];
}

const eventLabels: Record<string, string> = {
  PROJECT_CREATED: 'Khởi tạo dự án mới',
  ROAD_GEOMETRY_SUBMITTED: 'Trình duyệt hồ sơ tim tuyến',
  ROAD_GEOMETRY_CONFIRMED: 'Xác nhận hồ sơ tim tuyến',
  ROAD_GEOMETRY_REJECTED: 'Trả lại bản trình tim tuyến',
  REPAIR_APPROVED: 'Phê duyệt phương án sửa chữa',
  REPAIR_CONFIRMED: 'Nghiệm thu hoàn tất sửa chữa',
  SURVEY_SUBMITTED: 'Nộp dữ liệu khảo sát drone',
  WARRANTY_RECORDED: 'Ghi nhận thời hạn bảo hành',
  HANDOVER_DOCUMENT_ADDED: 'Bổ sung biên bản bàn giao',
};

function formatEventTitle(ev: {summary?: string; description?: string; title?: string; eventType?: string; kind?: string}): string {
  const direct = ev.summary || ev.title || ev.description;
  if (direct && !/^[A-Z0-9_]+$/.test(direct.trim())) return direct;
  const code = (ev.eventType || ev.kind || direct || '').toUpperCase();
  if (eventLabels[code]) return eventLabels[code];
  if (code) return statusLabel(code);
  return 'Cập nhật hồ sơ dự án';
}

export async function loadDashboardData(projects: Project[], signal: AbortSignal) {
  const overviews = new Map<string, ProjectOverview>();
  const ids = projects.map(p => p.projectId).filter(Boolean);
  for (let i = 0; i < ids.length; i += 20) {
    const chunk = ids.slice(i, i + 20);
    try {
      const params = new URLSearchParams();
      for (const id of chunk) params.append('ids', id);
      const raw = await request<unknown>('/projects/overviews?' + params.toString(), {signal});
      for (const item of normalizeOverviewList(raw)) {
        if (item?.projectId) overviews.set(item.projectId, item);
      }
    } catch {
      // Bỏ qua lỗi cục bộ để danh sách dự án vẫn hiển thị
    }
  }

  const timelineResults = await Promise.allSettled(
    projects.slice(0, 6).map(async p => {
      const raw = await request<{
        items?: Array<{
          id?: string;
          eventId?: string;
          eventType?: string;
          kind?: string;
          title?: string;
          summary?: string;
          description?: string;
          occurredAt?: string;
          createdAt?: string;
        }>;
      }>(projectRoot(p.projectId) + '/reports/timeline?limit=4', {signal});
      return (raw?.items ?? []).map((ev, idx) => ({
        id: ev.id ?? ev.eventId ?? `${p.projectId}-${idx}`,
        projectId: p.projectId,
        projectName: p.name,
        title: formatEventTitle(ev),
        occurredAt: ev.occurredAt ?? ev.createdAt ?? '',
        eventType: ev.eventType ?? ev.kind,
      }));
    }),
  );

  const events: DashboardEvent[] = [];
  for (const res of timelineResults) {
    if (res.status === 'fulfilled') events.push(...res.value);
  }
  events.sort((a, b) => (Date.parse(b.occurredAt) || 0) - (Date.parse(a.occurredAt) || 0));

  return {overviews, events: events.slice(0, 12)};
}
