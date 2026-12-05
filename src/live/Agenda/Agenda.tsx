import {useRef,useState} from 'react';
import {ArrowDown, ArrowRight, ChevronLeft, ChevronRight, ClipboardCheck, Clock3, Plane, Plus, RefreshCw, Route, Ruler, User} from 'lucide-react';
import SegmentedControl from '@/components/arc/segmented-control/segmented-control';
import {Button} from '@/components/arc/button/button';
import Tooltip from '@/components/arc/tooltip/tooltip';
import {fields, plans, surveys, schedule, monday, day, weekDate, taskLabel, projectRoot} from '../core/schedule';
import {useResource} from '../core/resource';
import {ApiError, request} from '../core/http';
import {normalRepairs, repairItemHref, repairStatus, supervisorDecision} from '../Repairs/repairs.api';
import {EmptyState,ResourceState} from '../shared/ResourceState/ResourceState';
import {DeadlinePill, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {SurfaceGalleryStrip} from '../shared/SurfaceGalleryStrip/SurfaceGalleryStrip';
import {deadlineMeta, formatDateTime, statusLabel} from '../core/labels';
import {workspaceHref} from '../core/navigation';
import {usePreviewConfig} from '../core/preview';
import './Agenda.scss';

type Settings = {week: number; mode: 'week' | 'list'};
const saved = new Map<string, Settings>();
const vnOffset = 7 * 3600000;
const dateLabel = new Intl.DateTimeFormat('vi-VN', {day:'2-digit', month:'2-digit', year:'numeric', timeZone:'UTC'});
export function clearAgenda() { saved.clear(); }

function taskStatusView(status?: string): {text: string; tone: 'neutral' | 'ok' | 'wait' | 'issue'} {
  const code = status?.toUpperCase() ?? '';
  if (code === 'SUBMITTED') return {text: 'Đã nộp · Chờ PM', tone: 'wait'};
  if (code === 'COMPLETED' || code === 'CONFIRMED' || code === 'PASSED') return {text: statusLabel(status), tone: 'ok'};
  if (code === 'OVERDUE' || code === 'FAILED' || code === 'REJECTED') return {text: statusLabel(status), tone: 'issue'};
  if (code === 'NEEDS_SUPPLEMENT' || code === 'SUPPLEMENT_REQUIRED' || code === 'PENDING_SUPPLEMENT') return {text: statusLabel(status), tone: 'wait'};
  return {text: statusLabel(status), tone: 'neutral'};
}

function eventStateClass(at: string, status?: string): string {
  const code = status?.toUpperCase() ?? '';
  if (code === 'CANCELLED' || code === 'CANCELED') return ' isCanceled';
  if (code === 'SUBMITTED') return ' isSubmitted';
  const meta = deadlineMeta(at, status);
  if (meta?.tone === 'done') return ' isDone';
  if (meta?.tone === 'overdue') return ' isOverdue';
  return '';
}

export default function Agenda({project}: {project: string}) {
  const {capabilities} = usePreviewConfig();
  const [settings, setSettings] = useState<Settings>(() => saved.get(project) ?? {week: monday(), mode:'week'});
  const [refresh, setRefresh] = useState(0);
  const queue = useRef<HTMLHeadingElement>(null);
  const {week, mode} = settings;
  const key = project + '/' + refresh;
  const flightPlans = useResource('plans'+key, signal => plans(project, signal));
  const surveyTasks = useResource('surveys'+key, signal => surveys(project, signal));
  const fieldTasks = useResource('field'+key, signal => fields(project, signal));
  const repairs = useResource('pending-repair'+key, signal => normalRepairs(project, signal));
  const route = useResource('route'+key, async signal => {
    try { return await request<{status: string}>(projectRoot(project)+'/road-geometry-submission',{signal}); }
    catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; }
  });
  const events = schedule(project, flightPlans.data ?? [], surveyTasks.data ?? [], fieldTasks.data ?? []);
  const days = Array.from({length:7}, (_, index) => {
    const stamp = week + index*day;
    return {stamp, rows:events.filter(event => Math.floor((Date.parse(event.at)+vnOffset)/day) === stamp/day)};
  });
  const eventCount = days.reduce((total, entry) => total + entry.rows.length, 0);
  const allScheduleLoaded = Boolean(flightPlans.data && surveyTasks.data && fieldTasks.data);
  const waitingRepairs = repairs.data?.filter(({item}) => supervisorDecision(item.state));
  const waitingRoute = route.data?.status.toUpperCase() === 'SUBMITTED';
  const waitingCount = route.data !== undefined && waitingRepairs
    ? Number(waitingRoute) + waitingRepairs.length : undefined;
  const today = Math.floor((Date.now()+vnOffset)/day)*day;
  function update(value: Partial<Settings>) {
    const updated = {...settings, ...value};
    saved.set(project, updated);
    setSettings(updated);
  }

  return <div className="agenda stack">
    <header className="agendaPageTitle">
      <div><h1>Lịch giám sát</h1>
        <p><span><Clock3 size={14} aria-hidden="true"/>Giờ Việt Nam</span>
          {allScheduleLoaded && <span data-testid="agenda-week-count">{eventCount} hoạt động trong tuần</span>}</p>
      </div>
      {capabilities.createProject && <a className="primary" href="#/projects/new"><Plus size={17} aria-hidden="true"/>Tạo dự án</a>}
    </header>
    <button className="secondary agendaQueueShortcut" type="button" onClick={() => {
      queue.current?.scrollIntoView({block:'start'});
      queue.current?.focus({preventScroll:true});
    }}><ArrowDown size={17} aria-hidden="true"/>Đến Cần duyệt{waitingCount !== undefined && <span>{waitingCount}</span>}</button>
    <div className="agendaLayout">
      <section className="panel agendaCalendar" aria-label="Lịch giám sát theo tuần">
        <div className="agendaTitle">
          <div className="agendaWeekNav">
            <h2 data-testid="agenda-week" aria-live="polite">{dateLabel.format(week)} – {dateLabel.format(week+6*day)}</h2>
            <div className="agendaArrows">
              <Tooltip content="Tuần trước">
                <Button variant="ghost" size="sm" className="agendaIcon" onClick={() => update({week:week-7*day})} aria-label="Tuần trước"><ChevronLeft size={18}/></Button>
              </Tooltip>
              <Button variant="secondary" size="sm" className="agendaToday" onClick={() => update({week:monday()})}>Hôm nay</Button>
              <Tooltip content="Tuần sau">
                <Button variant="ghost" size="sm" className="agendaIcon" onClick={() => update({week:week+7*day})} aria-label="Tuần sau"><ChevronRight size={18}/></Button>
              </Tooltip>
            </div>
          </div>
          <Tooltip content="Tải lại lịch">
            <Button variant="ghost" size="sm" className="agendaIcon agendaRefresh" onClick={() => setRefresh(value => value+1)} aria-label="Tải lại lịch"><RefreshCw size={16}/></Button>
          </Tooltip>
        </div>
        <div className="agendaTools">
          <SegmentedControl
            value={mode}
            onValueChange={v => update({mode: v as 'week' | 'list'})}
            options={[
              {value: 'week', label: 'Theo tuần'},
              {value: 'list', label: 'Lịch danh sách'},
            ]}
          />
          <a href={workspaceHref(project,'surveys')}>Xem nhiệm vụ khảo sát <ArrowRight size={15} aria-hidden="true"/></a>
        </div>
        {mode === 'week' && <ol className="agendaWeekStrip" aria-label="Ngày trong tuần">
          {days.map(({stamp,rows}) => <li key={stamp} aria-current={stamp === today ? 'date' : undefined}>
            <span>{weekDate(stamp).split(',')[0]}</span>
            <time dateTime={new Date(stamp).toISOString().slice(0,10)}>{new Date(stamp).getUTCDate()}</time>
            <span className="agendaWeekDot" data-events={rows.length > 0} aria-hidden="true"/>
            <span className="supSrOnly">{rows.length} hoạt động</span>
          </li>)}
        </ol>}
        <div className={'agendaDays'+(mode === 'list' ? ' isList' : '')}>
          {days.map(({stamp,rows}) => <article key={stamp} className={rows.length ? undefined : 'agendaDayEmpty'}
            aria-current={stamp === today ? 'date' : undefined}>
            <h3><span>{weekDate(stamp).split(',')[0]}</span>
              <time dateTime={new Date(stamp).toISOString().slice(0,10)}>{new Date(stamp).getUTCDate()}</time>
            </h3>
            <div className="agendaEvents">
              {rows.map(event => {
                const hhmm = formatDateTime(event.at).split(' ')[1] ?? '';
                const stText = event.status ? taskStatusView(event.status).text : '';
                const tooltip = `${hhmm} · ${event.label}${event.code ? ` (#${event.code})` : ''}${stText ? ` — ${stText}` : ''}`;
                return <a key={event.id} className={event.kind + eventStateClass(event.at, event.status)} href={event.href} title={tooltip}>
                  <div className="agendaEventTop">
                    <time dateTime={event.at} className="agendaEventTime">{hhmm}</time>
                    {event.code && <span className="agendaEventCode">#{event.code}</span>}
                  </div>
                  <span className="agendaEventLabel">{event.label}</span>
                  {stText && <span className="agendaEventStatus">{stText}</span>}
                </a>;
              })}
              {!rows.length && <span className="supSrOnly">Chưa có lịch trong ngày</span>}
            </div>
          </article>)}
        </div>
        {(!allScheduleLoaded || eventCount === 0) && <div className="agendaState">
          <ResourceState state={flightPlans} loading="Đang tải kế hoạch bay…"/>
          <ResourceState state={surveyTasks} loading="Đang tải lịch khảo sát…"/>
          <ResourceState state={fieldTasks} loading="Đang tải lịch hiện trường…"/>
          {allScheduleLoaded && <EmptyState title="Tuần này chưa có hoạt động.">Dùng mũi tên để xem tuần khác.</EmptyState>}
        </div>}
      </section>
      <aside className="panel agendaQueue">
        <h2 tabIndex={-1} ref={queue}><ClipboardCheck size={19} aria-hidden="true"/> Cần duyệt
          {waitingCount !== undefined && <span className="agendaCount">{waitingCount}</span>}</h2>
        <ResourceState state={route} loading="Đang tải bản trình tim tuyến…"/>
        {waitingRoute && <a href={workspaceHref(project,'geometry')}><Route size={18} aria-hidden="true"/>
          <span>Bản trình tim tuyến<small>Mở hồ sơ đối chiếu</small></span><ArrowRight size={16} aria-hidden="true"/>
        </a>}
        <ResourceState state={repairs} loading="Đang tải hồ sơ sửa chữa…"/>
        {waitingRepairs?.slice(0,4).map(({item,pack}) => <a key={item.id} href={repairItemHref(project,pack,item.id)}>
          <ClipboardCheck size={18} aria-hidden="true"/>
          <span>{repairStatus[item.state]}<small>Hạng mục #{item.id.slice(0,4)}</small></span>
          <ArrowRight size={16} aria-hidden="true"/>
        </a>)}
        {waitingRepairs && waitingRepairs.length > 4 && <a href={workspaceHref(project,'repairs')}>
          <ClipboardCheck size={18} aria-hidden="true"/><span>Xem {waitingRepairs.length} hồ sơ chờ</span><ArrowRight size={16} aria-hidden="true"/>
        </a>}
        {waitingCount === 0 && <EmptyState title="Chưa có hồ sơ cần duyệt.">Bản trình tim tuyến và hạng mục sửa chữa thuộc quyền Supervisor sẽ hiện ở đây.</EmptyState>}
        <div className="agendaQuickNav">
          <h3>Lối tắt điều hành</h3>
          <a href={workspaceHref(project, 'approvals')}>
            <ClipboardCheck size={16} aria-hidden="true"/><span>Trung tâm Nghiệm thu<small>5 mục PM trình duyệt</small></span><ArrowRight size={15}/>
          </a>
          <a href={workspaceHref(project, 'urgent')}>
            <Route size={16} aria-hidden="true"/><span>Xử lý cấp bách &amp; An toàn<small>Fast Track · Nghĩa vụ SLA</small></span><ArrowRight size={15}/>
          </a>
          <a href={workspaceHref(project, 'ai')}>
            <Plane size={16} aria-hidden="true"/><span>Phân tích &amp; Video AI<small>Xem lỗi theo thời gian · 180°</small></span><ArrowRight size={15}/>
          </a>
        </div>
      </aside>
    </div>
    <SurfaceGalleryStrip project={project} max={6}/>
    <div className="agendaTaskLists">
      <section className="panel agendaTasks">
        <div className="agendaTasksHead">
          <h2><Plane size={18} aria-hidden="true"/>Nhiệm vụ khảo sát</h2>
          {surveyTasks.data && <span className="agendaCount">{surveyTasks.data.length}</span>}
        </div>
        <ResourceState state={surveyTasks} loading="Đang tải nhiệm vụ khảo sát…"/>
        {surveyTasks.data?.map(task => {
          const st = taskStatusView(task.status);
          return <a data-testid="survey-task" className="agendaTask" key={task.id} href={workspaceHref(project,'survey/'+task.id)}>
            <div className="agendaTaskTop">
              <div className="agendaTaskTitle">
                <strong>{taskLabel(task)}</strong>
                <span className="agendaCodeTag">Mã #{task.id.slice(0,4)}</span>
              </div>
              <StatusPill tone={st.tone}>{st.text}</StatusPill>
            </div>
            <div className="agendaTaskBottom">
              <DeadlinePill at={task.dueAt} status={task.status} prefix="Hạn nộp"/>
              <span className="agendaTaskActor"><User size={13} aria-hidden="true"/>{task.operatorDisplayName || 'Chưa phân công người bay'}</span>
            </div>
          </a>;
        })}
        {surveyTasks.data?.length === 0 && <EmptyState title="Chưa có nhiệm vụ khảo sát."/>}
      </section>
      <section className="panel agendaTasks">
        <div className="agendaTasksHead">
          <h2><Ruler size={18} aria-hidden="true"/>Nhiệm vụ hiện trường</h2>
          {fieldTasks.data && <span className="agendaCount">{fieldTasks.data.length}</span>}
        </div>
        <ResourceState state={fieldTasks} loading="Đang tải nhiệm vụ hiện trường…"/>
        {fieldTasks.data?.map(task => {
          const st = taskStatusView(task.status);
          return <a className="agendaTask" key={task.id} href={workspaceHref(project,'field/'+task.id)}>
            <div className="agendaTaskTop">
              <div className="agendaTaskTitle">
                <strong>Nhiệm vụ đo đạc</strong>
                <span className="agendaCodeTag">Mã #{task.id.slice(0,4)}</span>
              </div>
              <StatusPill tone={st.tone}>{st.text}</StatusPill>
            </div>
            <div className="agendaTaskBottom">
              <DeadlinePill at={task.dueAt} status={task.status} prefix="Hạn nộp"/>
            </div>
          </a>;
        })}
        {fieldTasks.data?.length === 0 && <EmptyState title="Chưa có nhiệm vụ hiện trường."/>}
      </section>
    </div>
  </div>;
}
