import {useRef,useState} from 'react';
import {ArrowDown, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, Clock3, List, Plane, Plus, RefreshCw, Route, Ruler} from 'lucide-react';
import {fields, plans, surveys, schedule, monday, day, weekDate, taskLabel, projectRoot} from './schedule';
import {useResource, dateTime} from './resource';
import {ApiError, request} from './http';
import {normalRepairs, repairItemHref, repairStatus, supervisorDecision} from './repairs.api';
import {EmptyState,ResourceState} from './ResourceState';
import {StatusPill} from './RecordMeta';
import {statusLabel} from './labels';
import {workspaceHref} from './navigation';
import {usePreviewConfig} from './preview';
import './Agenda.scss';

type Settings = {week: number; mode: 'week' | 'list'};
const saved = new Map<string, Settings>();
const vnOffset = 7 * 3600000;
const dateLabel = new Intl.DateTimeFormat('vi-VN', {day:'numeric', month:'numeric', year:'numeric', timeZone:'UTC'});
export function clearAgenda() { saved.clear(); }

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
              <button className="agendaIcon" onClick={() => update({week:week-7*day})} aria-label="Tuần trước"><ChevronLeft size={19}/></button>
              <button className="agendaToday" onClick={() => update({week:monday()})}>Hôm nay</button>
              <button className="agendaIcon" onClick={() => update({week:week+7*day})} aria-label="Tuần sau"><ChevronRight size={19}/></button>
            </div>
          </div>
          <button className="agendaIcon agendaRefresh" onClick={() => setRefresh(value => value+1)} aria-label="Tải lại lịch" title="Tải lại lịch"><RefreshCw size={17}/></button>
        </div>
        <div className="agendaTools">
          <div className="agendaTabs" role="group" aria-label="Kiểu lịch">
            <button aria-pressed={mode === 'week'} onClick={() => update({mode:'week'})}><CalendarDays size={16} aria-hidden="true"/>Theo tuần</button>
            <button aria-pressed={mode === 'list'} onClick={() => update({mode:'list'})}><List size={16} aria-hidden="true"/>Lịch danh sách</button>
          </div>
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
              {rows.map(event => <a key={event.id} className={event.kind} href={event.href}>
                <time dateTime={event.at}>{dateTime(event.at).split(' ')[0]}</time><span>{event.label}</span>
              </a>)}
              {!rows.length && <span className="agendaEmpty" aria-label="Chưa có lịch trong ngày">–</span>}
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
        {waitingCount === 0 && <EmptyState title="Chưa có hồ sơ cần duyệt.">Bản trình tim tuyến và hạng mục sửa chữa sẽ hiện ở đây.</EmptyState>}
      </aside>
    </div>
    <div className="agendaTaskLists">
      <section className="panel agendaTasks"><h2><Plane size={18} aria-hidden="true"/>Nhiệm vụ khảo sát</h2>
        <ResourceState state={surveyTasks} loading="Đang tải nhiệm vụ khảo sát…"/>
        {surveyTasks.data?.map(task => <a data-testid="survey-task" className="agendaTask" key={task.id} href={workspaceHref(project,'survey/'+task.id)}>
          <span>{taskLabel(task)} <small>Mã #{task.id.slice(0,4)}</small></span><StatusPill>{statusLabel(task.status)}</StatusPill>
          <span className="agendaTaskMeta">{task.operatorDisplayName || 'Chưa có tên người điều khiển'} · Hạn {dateTime(task.dueAt)}</span>
        </a>)}
        {surveyTasks.data?.length === 0 && <EmptyState title="Chưa có nhiệm vụ khảo sát."/>}
      </section>
      <section className="panel agendaTasks"><h2><Ruler size={18} aria-hidden="true"/>Nhiệm vụ hiện trường</h2>
        <ResourceState state={fieldTasks} loading="Đang tải nhiệm vụ hiện trường…"/>
        {fieldTasks.data?.map(task => <a className="agendaTask" key={task.id} href={workspaceHref(project,'field/'+task.id)}>
          <span>Nhiệm vụ đo đạc <small>Mã #{task.id.slice(0,4)}</small></span><StatusPill>{statusLabel(task.status)}</StatusPill>
          <span className="agendaTaskMeta">Hạn {dateTime(task.dueAt)}</span>
        </a>)}
        {fieldTasks.data?.length === 0 && <EmptyState title="Chưa có nhiệm vụ hiện trường."/>}
      </section>
    </div>
  </div>;
}
