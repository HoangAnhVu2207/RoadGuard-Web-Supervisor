import {useMemo, useState} from 'react';
import {
  Activity, AlertTriangle, ArrowRight, CalendarDays, FolderKanban, LayoutGrid, List, MapPin,
  Plus, RefreshCw, Route, Search, ShieldCheck,
} from 'lucide-react';
import SegmentedControl from '@/components/arc/segmented-control/segmented-control';
import {type Project} from '../core/schedule';
import {useResource} from '../core/resource';
import {usePreviewConfig} from '../core/preview';
import {workspaceHref} from '../core/navigation';
import {cleanProjectCode, formatDateTime, formatDistance} from '../core/labels';
import {EmptyState} from '../shared/ResourceState/ResourceState';
import {ShortId, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {PageHeader} from '../shared/PageHeader/PageHeader';
import {KpiCard, KpiStrip} from '../shared/KpiCard/KpiCard';
import {
  getOverviewLength, getOverviewOpenDefects, getOverviewWarranty, loadDashboardData,
} from './dashboard.api';
import './Dashboard.scss';

type FilterKind = 'all' | 'defects' | 'warranty';
type ViewMode = 'list' | 'cards';

export default function Dashboard({projects, onRefresh}: {projects: Project[]; onRefresh: () => void}) {
  const {capabilities} = usePreviewConfig();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKind>('all');
  const [view, setView] = useState<ViewMode>('list');
  const [rev, setRev] = useState(0);
  const key = projects.map(p => p.projectId).join(',') + '/' + rev;
  const data = useResource(key, signal =>
    projects.length ? loadDashboardData(projects, signal) : Promise.resolve({overviews: new Map(), events: []}),
  );

  const overviews = data.data?.overviews;
  const events = data.data?.events ?? [];

  const enriched = useMemo(() => projects.map(p => {
    const ov = overviews?.get(p.projectId);
    const lengthMeters = getOverviewLength(ov);
    const openDefects = getOverviewOpenDefects(ov);
    const warranty = getOverviewWarranty(ov);
    const locality = ov?.locality ?? ov?.localityName ?? '';
    const pm = ov?.primaryProjectManagerName ?? p.primaryProjectManagerName ?? '';
    const code = cleanProjectCode(p.projectCode);
    return {project: p, ov, lengthMeters, openDefects, warranty, locality, pm, code};
  }), [projects, overviews]);

  const metrics = useMemo(() => {
    let totalLength = 0;
    let openDefects = 0;
    let activeWarranties = 0;
    let expiringWarranties = 0;
    for (const item of enriched) {
      totalLength += item.lengthMeters;
      if (typeof item.openDefects === 'number') openDefects += item.openDefects;
      if (item.warranty.active) activeWarranties += 1;
      if (item.warranty.expiring) expiringWarranties += 1;
    }
    return {totalLength, openDefects, activeWarranties, expiringWarranties};
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter(item => {
      if (filter === 'defects' && !(item.openDefects && item.openDefects > 0)) return false;
      if (filter === 'warranty' && !item.warranty.active) return false;
      if (!q) return true;
      return `${item.project.name} ${item.code} ${item.locality} ${item.pm} ${item.project.projectId}`
        .toLowerCase().includes(q);
    });
  }, [enriched, filter, query]);

  return <section className="stack supDashboard">
    <PageHeader
      title="Tổng quan đa dự án"
      subtitle="Giám sát tiến độ tuyến đường, kỳ bảo hành, khiếm khuyết đang mở và hoạt động gần đây."
      actions={<>
        <button type="button" className="secondary" onClick={() => { setRev(v => v + 1); onRefresh(); }}>
          <RefreshCw size={15} aria-hidden="true"/>Làm mới
        </button>
        {capabilities.createProject && <a className="supDashCreateBtn" href="#/projects/new">
          <Plus size={16} aria-hidden="true"/>Tạo dự án mới
        </a>}
      </>}
    />

    <KpiStrip>
      <KpiCard
        label="Dự án đang quản lý"
        value={projects.length}
        hint="Trong phạm vi Giám sát"
        icon={<FolderKanban size={18}/>}
        tone="default"
      />
      <KpiCard
        label="Tổng chiều dài tuyến"
        value={metrics.totalLength > 0 ? formatDistance(metrics.totalLength) : '—'}
        hint={metrics.totalLength > 0 ? 'Tổng tim tuyến đã công bố' : 'Chưa có số liệu tim tuyến'}
        icon={<Route size={18}/>}
        tone="default"
      />
      <KpiCard
        label="Dự án đang bảo hành"
        value={metrics.activeWarranties}
        hint={metrics.expiringWarranties > 0 ? `${metrics.expiringWarranties} dự án sắp hết hạn` : 'Đang trong kỳ bảo hành'}
        icon={<ShieldCheck size={18}/>}
        tone={metrics.expiringWarranties > 0 ? 'wait' : 'ok'}
      />
      <KpiCard
        label="Khiếm khuyết đang mở"
        value={metrics.openDefects}
        hint={metrics.openDefects > 0 ? 'Cần theo dõi & nghiệm thu' : 'Không có lỗi tồn đọng'}
        icon={<AlertTriangle size={18}/>}
        tone={metrics.openDefects > 0 ? 'issue' : 'ok'}
      />
    </KpiStrip>

    <div className="supDashGrid">
      <div className="panel supDashProjects">
        <div className="supDashToolbar">
          <div className="supDashToolbarLeft">
            <h2>Danh sách dự án</h2>
            <span className="supDashCountPill">{filtered.length}/{projects.length}</span>
          </div>
          <div className="supDashToolbarRight">
            <SegmentedControl
              value={filter}
              onValueChange={v => setFilter(v as FilterKind)}
              options={[
                {value: 'all', label: 'Tất cả'},
                {value: 'defects', label: 'Có lỗi mở'},
                {value: 'warranty', label: 'Đang bảo hành'},
              ]}
            />
            <div className="supDashViewToggle" role="group" aria-label="Kiểu hiển thị">
              <button type="button" className={view === 'list' ? 'isActive' : ''} aria-label="Xem dạng danh sách"
                onClick={() => setView('list')}><List size={15}/></button>
              <button type="button" className={view === 'cards' ? 'isActive' : ''} aria-label="Xem dạng lưới thẻ"
                onClick={() => setView('cards')}><LayoutGrid size={15}/></button>
            </div>
          </div>
        </div>

        <div className="supDashSearchRow">
          <label className="supDashSearch">
            <Search size={15} aria-hidden="true"/>
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Tìm theo tên dự án, mã dự án, địa bàn hoặc PM chính…"
              aria-label="Tìm dự án"
            />
          </label>
        </div>

        {!projects.length ? <div className="supDashEmptyWrap">
          <EmptyState title="Chưa có dự án trong phạm vi Giám sát.">
            {capabilities.createProject
              ? <a className="supDashCreateBtn" href="#/projects/new"><Plus size={15}/>Tạo dự án đầu tiên</a>
              : 'Liên hệ quản trị viên để được phân công dự án.'}
          </EmptyState>
        </div> : !filtered.length ? <div className="supDashEmptyWrap">
          <EmptyState title="Không tìm thấy dự án phù hợp bộ lọc.">
            <button type="button" className="secondary" onClick={() => { setQuery(''); setFilter('all'); }}>Xóa bộ lọc</button>
          </EmptyState>
        </div> : view === 'list' ? (
          <div className="supDashList" role="list" aria-label="Danh sách dự án">
            {filtered.map(({project: p, lengthMeters, openDefects, warranty, locality, pm, code}) => (
              <article key={p.projectId} className="supDashRow" role="listitem">
                <div className="supDashRowMain">
                  <div className="supDashRowTitleLine">
                    {code && <span className="supDashCodeBadge">{code}</span>}
                    <h3><a href={workspaceHref(p.projectId, 'project')}>{p.name}</a></h3>
                  </div>
                  <div className="supDashRowSub">
                    <ShortId value={p.projectId} label="mã dự án" compact/>
                    {locality && <span className="supDashMetaItem"><MapPin size={12} aria-hidden="true"/>{locality}</span>}
                    {pm && <span className="supDashMetaItem">PM: {pm}</span>}
                  </div>
                </div>

                <div className="supDashRowMetrics">
                  <div className="supDashMetricCell">
                    <span>Chiều dài</span>
                    <strong>{lengthMeters > 0 ? formatDistance(lengthMeters) : '—'}</strong>
                  </div>
                  <div className="supDashMetricCell">
                    <span>Bảo hành</span>
                    <StatusPill tone={warranty.expiring ? 'wait' : warranty.active ? 'ok' : 'neutral'}>
                      {warranty.label}
                    </StatusPill>
                  </div>
                  <div className="supDashMetricCell isCompact">
                    <span>Lỗi mở</span>
                    {typeof openDefects === 'number'
                      ? <StatusPill tone={openDefects > 0 ? 'issue' : 'ok'}>{openDefects > 0 ? `${openDefects} lỗi` : '0 lỗi'}</StatusPill>
                      : <strong className="supDashMuted">—</strong>}
                  </div>
                </div>

                <div className="supDashRowActions">
                  <a className="supDashIconLink" href={workspaceHref(p.projectId, 'geometry')} title="Bản đồ & Tim tuyến" aria-label={`Bản đồ tuyến ${p.name}`}>
                    <MapPin size={15} aria-hidden="true"/>
                  </a>
                  <a className="supDashIconLink" href={workspaceHref(p.projectId, 'approvals')} title="Trung tâm Nghiệm thu" aria-label={`Nghiệm thu ${p.name}`}>
                    <ShieldCheck size={15} aria-hidden="true"/>
                  </a>
                  <a className="supDashIconLink" href={workspaceHref(p.projectId)} title="Lịch giám sát" aria-label={`Lịch ${p.name}`}>
                    <CalendarDays size={15} aria-hidden="true"/>
                  </a>
                  <a className="supDashOpenBtn" href={workspaceHref(p.projectId, 'project')}>
                    Mở dự án <ArrowRight size={14} aria-hidden="true"/>
                  </a>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="supDashCards">
            {filtered.map(({project: p, lengthMeters, openDefects, warranty, locality, pm, code}) => (
              <article key={p.projectId} className="supDashCard">
                <header className="supDashCardHead">
                  <div className="supDashCardTopMeta">
                    {code && <span className="supDashCodeBadge">{code}</span>}
                    <ShortId value={p.projectId} label="mã dự án" compact/>
                  </div>
                  {typeof openDefects === 'number' && (
                    <StatusPill tone={openDefects > 0 ? 'issue' : 'ok'}>
                      {openDefects > 0 ? `${openDefects} lỗi mở` : 'Ổn định'}
                    </StatusPill>
                  )}
                </header>

                <h3 className="supDashCardTitle">
                  <a href={workspaceHref(p.projectId, 'project')}>{p.name}</a>
                </h3>
                {(locality || pm) && <p className="supDashCardSub">
                  {locality && <span><MapPin size={12} aria-hidden="true"/>{locality}</span>}
                  {pm && <span>PM: {pm}</span>}
                </p>}

                <div className="supDashCardStats">
                  <div>
                    <span>Chiều dài tuyến</span>
                    <strong>{lengthMeters > 0 ? formatDistance(lengthMeters) : '—'}</strong>
                  </div>
                  <div>
                    <span>Bảo hành</span>
                    <strong>{warranty.label}</strong>
                  </div>
                </div>

                <footer className="supDashCardFoot">
                  <div className="supDashQuickIcons">
                    <a className="supDashIconLink" href={workspaceHref(p.projectId, 'geometry')} title="Bản đồ tuyến"><MapPin size={15}/></a>
                    <a className="supDashIconLink" href={workspaceHref(p.projectId, 'approvals')} title="Nghiệm thu"><ShieldCheck size={15}/></a>
                    <a className="supDashIconLink" href={workspaceHref(p.projectId)} title="Lịch"><CalendarDays size={15}/></a>
                  </div>
                  <a className="supDashOpenBtn" href={workspaceHref(p.projectId, 'project')}>
                    Mở dự án <ArrowRight size={14} aria-hidden="true"/>
                  </a>
                </footer>
              </article>
            ))}
          </div>
        )}
      </div>

      <aside className="panel supDashTimeline" aria-label="Hoạt động gần đây">
        <header className="supDashTimelineHead">
          <h2><Activity size={16} aria-hidden="true"/>Hoạt động gần đây</h2>
          {events.length > 0 && <span className="supDashCountPill">{events.length}</span>}
        </header>
        {!events.length ? (
          <div className="supDashTimelineEmpty">
            <Activity size={20} aria-hidden="true"/>
            <p>Chưa ghi nhận hoạt động mới trên các dự án.</p>
          </div>
        ) : (
          <ol className="supDashEventList">
            {events.map(ev => (
              <li key={ev.id}>
                <span className="supDashEventDot" aria-hidden="true"/>
                <a href={workspaceHref(ev.projectId, 'activity')}>
                  <span className="supDashEventProj">{ev.projectName}</span>
                  <strong className="supDashEventTitle">{ev.title}</strong>
                  {ev.occurredAt && <time>{formatDateTime(ev.occurredAt)}</time>}
                </a>
              </li>
            ))}
          </ol>
        )}
      </aside>
    </div>
  </section>;
}
