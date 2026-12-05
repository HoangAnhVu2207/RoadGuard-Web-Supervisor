import {useMemo, useState} from 'react';
import {
  Activity, AlertTriangle, ArrowRight, CalendarDays, FolderKanban, MapPin, Plus, RefreshCw,
  Route, Search, ShieldCheck,
} from 'lucide-react';
import {type Project} from '../core/schedule';
import {useResource} from '../core/resource';
import {usePreviewConfig} from '../core/preview';
import {workspaceHref} from '../core/navigation';
import {formatDateTime, formatDistance, statusLabel} from '../core/labels';
import {EmptyState} from '../shared/ResourceState/ResourceState';
import {ShortId, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {PageHeader} from '../shared/PageHeader/PageHeader';
import {KpiCard, KpiStrip} from '../shared/KpiCard/KpiCard';
import {loadDashboardData} from './dashboard.api';
import './Dashboard.scss';

export default function Dashboard({projects, onRefresh}: {projects: Project[]; onRefresh: () => void}) {
  const {capabilities} = usePreviewConfig();
  const [query, setQuery] = useState('');
  const [rev, setRev] = useState(0);
  const key = projects.map(p => p.projectId).join(',') + '/' + rev;
  const data = useResource(key, signal => projects.length ? loadDashboardData(projects, signal) : Promise.resolve({overviews: new Map(), events: []}));

  const overviews = data.data?.overviews;
  const events = data.data?.events ?? [];

  const metrics = useMemo(() => {
    let totalLength = 0;
    let openDefects = 0;
    let activeWarranties = 0;
    for (const p of projects) {
      const ov = overviews?.get(p.projectId);
      const len = ov?.routeLengthMeters ?? ov?.totalLengthMeters ?? 0;
      if (Number.isFinite(len) && len > 0) totalLength += len;
      if (typeof ov?.openDefectCount === 'number') openDefects += ov.openDefectCount;
      if ((ov?.activeWarrantyCount ?? 0) > 0 || ov?.warrantyStatus === 'ACTIVE') activeWarranties += 1;
    }
    return {totalLength, openDefects, activeWarranties};
  }, [projects, overviews]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(p =>
      `${p.name} ${p.projectCode ?? ''} ${p.primaryProjectManagerName ?? ''}`.toLowerCase().includes(q),
    );
  }, [projects, query]);

  return <section className="stack supDashboard">
    <PageHeader
      title="Tổng quan đa dự án"
      subtitle="Theo dõi chiều dài tuyến, bảo hành, khiếm khuyết đang mở và hoạt động gần đây trên toàn bộ dự án Giám sát."
      actions={<>
        <button type="button" className="secondary" onClick={() => { setRev(v => v + 1); onRefresh(); }}>
          <RefreshCw size={15} aria-hidden="true"/>Làm mới
        </button>
        {capabilities.createProject && <a className="primary supDashCreate" href="#/projects/new">
          <Plus size={16} aria-hidden="true"/>Tạo dự án
        </a>}
      </>}
    />

    <KpiStrip>
      <KpiCard label="Dự án đang quản lý" value={projects.length} icon={<FolderKanban size={18}/>} tone="default"/>
      <KpiCard label="Tổng chiều dài tuyến" value={metrics.totalLength > 0 ? formatDistance(metrics.totalLength) : '—'} icon={<Route size={18}/>} tone="default"/>
      <KpiCard label="Dự án đang bảo hành" value={metrics.activeWarranties} icon={<ShieldCheck size={18}/>} tone="ok"/>
      <KpiCard label="Khiếm khuyết đang mở" value={metrics.openDefects} icon={<AlertTriangle size={18}/>} tone={metrics.openDefects > 0 ? 'wait' : 'ok'}/>
    </KpiStrip>

    <div className="supDashGrid">
      <div className="stack supDashProjects">
        <div className="supDashToolbar">
          <h2>Danh sách dự án ({filtered.length})</h2>
          <label className="supDashSearch">
            <Search size={15} aria-hidden="true"/>
            <input type="search" value={query} onChange={e => setQuery(e.target.value)}
              placeholder="Tìm theo tên dự án, mã hoặc PM chính…" aria-label="Tìm dự án"/>
          </label>
        </div>

        {!projects.length ? <EmptyState title="Chưa có dự án trong phạm vi Giám sát.">
          {capabilities.createProject ? <a className="primary" href="#/projects/new">Tạo dự án đầu tiên</a> : 'Liên hệ quản trị viên để được phân công dự án.'}
        </EmptyState> : !filtered.length ? <EmptyState title="Không tìm thấy dự án khớp từ khóa.">
          <button type="button" className="secondary" onClick={() => setQuery('')}>Xóa bộ lọc</button>
        </EmptyState> : <div className="supDashCards">
          {filtered.map(p => {
            const ov = overviews?.get(p.projectId);
            const len = ov?.routeLengthMeters ?? ov?.totalLengthMeters;
            const st = ov?.status ?? ov?.lifecycleState;
            const tone = st === 'CLOSED' || st === 'OPERATIONAL_CLOSED' ? 'neutral' : 'ok';
            const pm = ov?.primaryProjectManagerName ?? p.primaryProjectManagerName;
            return <article key={p.projectId} className="panel supDashCard">
              <header className="supDashCardHead">
                <div>
                  <h3><a href={workspaceHref(p.projectId, 'project')}>{p.name}</a></h3>
                  <div className="supDashCardSub">
                    {p.projectCode && <span className="supDashCode">{p.projectCode}</span>}
                    <ShortId value={p.projectId} label="mã dự án" compact/>
                  </div>
                </div>
                {st && <StatusPill tone={tone}>{statusLabel(st)}</StatusPill>}
              </header>

              <dl className="supDashFacts">
                <div><dt>PM chính</dt><dd>{pm || 'Chưa phân công'}</dd></div>
                <div><dt>Chiều dài tuyến</dt><dd>{len && len > 0 ? formatDistance(len) : 'Đang cập nhật'}</dd></div>
                <div><dt>Khiếm khuyết mở</dt><dd>{typeof ov?.openDefectCount === 'number' ? ov.openDefectCount : '—'}</dd></div>
                <div><dt>Bảo hành</dt><dd>{ov?.warrantyStatus ? statusLabel(ov.warrantyStatus) : (ov?.activeWarrantyCount ? `${ov.activeWarrantyCount} đợt` : '—')}</dd></div>
              </dl>

              <footer className="supDashCardLinks">
                <a className="primary" href={workspaceHref(p.projectId, 'project')}>Mở hồ sơ <ArrowRight size={14} aria-hidden="true"/></a>
                <a className="secondary" href={workspaceHref(p.projectId, 'geometry')}><MapPin size={14} aria-hidden="true"/>Bản đồ tuyến</a>
                <a className="secondary" href={workspaceHref(p.projectId, 'approvals')}><ShieldCheck size={14} aria-hidden="true"/>Nghiệm thu</a>
                <a className="secondary" href={workspaceHref(p.projectId)}><CalendarDays size={14} aria-hidden="true"/>Lịch</a>
              </footer>
            </article>;
          })}
        </div>}
      </div>

      <aside className="panel supDashTimeline" aria-label="Hoạt động gần đây">
        <header className="supDashTimelineHead">
          <h2><Activity size={17} aria-hidden="true"/>Hoạt động gần đây</h2>
        </header>
        {!events.length ? <p className="supDashEmptyNote">Chưa ghi nhận hoạt động mới trên các dự án.</p>
          : <ul className="supDashEventList">
            {events.map(ev => <li key={ev.id}>
              <a href={workspaceHref(ev.projectId, 'activity')}>
                <strong>{ev.projectName}</strong>
                <span>{ev.title}</span>
                {ev.occurredAt && <time>{formatDateTime(ev.occurredAt)}</time>}
              </a>
            </li>)}
          </ul>}
      </aside>
    </div>
  </section>;
}
