import {request} from '../core/http';
import {projectRoot, type Project} from '../core/schedule';

export type ProjectOverview = {
  projectId: string;
  status?: string;
  lifecycleState?: string;
  routeLengthMeters?: number | null;
  totalLengthMeters?: number | null;
  warrantyStatus?: string | null;
  activeWarrantyCount?: number | null;
  openDefectCount?: number | null;
  pendingApprovalCount?: number | null;
  primaryProjectManagerName?: string | null;
  localityName?: string | null;
};

export type DashboardEvent = {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  occurredAt: string;
  eventType?: string;
};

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

export async function loadDashboardData(projects: Project[], signal: AbortSignal) {
  const overviews = new Map<string, ProjectOverview>();
  const ids = projects.map(p => p.projectId).filter(Boolean);
  for (let i = 0; i < ids.length; i += 20) {
    const chunk = ids.slice(i, i + 20);
    try {
      const raw = await request<unknown>('/projects/overviews?ids=' + encodeURIComponent(chunk.join(',')), {signal});
      for (const item of normalizeOverviewList(raw)) {
        if (item?.projectId) overviews.set(item.projectId, item);
      }
    } catch {
      // Nếu BE chưa bật endpoint overviews hoặc lỗi cục bộ, vẫn hiển thị danh sách dự án bình thường
    }
  }

  const timelineResults = await Promise.allSettled(
    projects.slice(0, 5).map(async p => {
      const raw = await request<{items?: Array<{id?: string; eventId?: string; eventType?: string; summary?: string; description?: string; occurredAt?: string; createdAt?: string}>}>(
        projectRoot(p.projectId) + '/reports/timeline?limit=5',
        {signal},
      );
      return (raw?.items ?? []).map((ev, idx) => ({
        id: ev.id ?? ev.eventId ?? `${p.projectId}-${idx}`,
        projectId: p.projectId,
        projectName: p.name,
        title: ev.summary ?? ev.description ?? ev.eventType ?? 'Cập nhật hồ sơ dự án',
        occurredAt: ev.occurredAt ?? ev.createdAt ?? '',
        eventType: ev.eventType,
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
