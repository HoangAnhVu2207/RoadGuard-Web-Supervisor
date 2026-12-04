import {useState} from 'react';
import {ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, Clock3, List, Plane, RefreshCw, Route, Ruler} from 'lucide-react';
import {fields, plans, surveys, schedule, monday, day, weekDate, taskLabel, projectRoot} from './schedule';
import {useResource, message, dateTime} from './resource';
import {ApiError, request} from './http';
import {normalRepairs, repairItemHref, repairStatus, supervisorDecision} from './repairs.api';
import './Agenda.scss';

type Settings = {week: number; mode: 'week' | 'list'};
const saved = new Map<string, Settings>();
const vnOffset = 7 * 3600000;
const dateLabel = new Intl.DateTimeFormat('vi-VN', {day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC'});
const todayStamp = () => Math.floor((Date.now() + vnOffset) / day) * day;
export function clearAgenda() { saved.clear(); }

export default function Agenda({project}: {project: string}) {
  const [settings, setSettings] = useState<Settings>(() => saved.get(project) ?? {week: monday(), mode: 'week'});
  const [refresh, setRefresh] = useState(0);
  const {week, mode} = settings;
  const key = project + '/' + refresh;
  const p = useResource('plans' + key, signal => plans(project, signal));
  const t = useResource('surveys' + key, signal => surveys(project, signal));
  const f = useResource('field' + key, signal => fields(project, signal));
  const repairs = useResource('pending-repair' + key, signal => normalRepairs(project, signal));
  const route = useResource('route' + key, async signal => {
    try { return await request<{status: string}>(projectRoot(project) + '/road-geometry-submission', {signal}); }
    catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; }
  });
  const events = schedule(project, p.data || [], t.data || [], f.data || []);
  const waitingRepairs = repairs.data?.filter(({item}) => supervisorDecision(item.state));
  const waitingRoute = route.data?.status.toUpperCase() === 'SUBMITTED';
  const today = todayStamp();
  function update(value: Partial<Settings>) {
    const updated = {...settings, ...value};
    saved.set(project, updated);
    setSettings(updated);
  }
  return <div className="agenda stack">
    <div className="agendaLayout">
      <section className="panel agendaCalendar" aria-label="Lịch tuần">
        <div className="agendaTitle">
          <div className="agendaWeekNav">
            <button className="agendaToday" onClick={() => update({week: monday()})}>Hôm nay</button>
            <div className="agendaArrows">
              <button className="agendaIcon" onClick={() => update({week: week - 7 * day})} aria-label="Tuần trước"><ChevronLeft size={18}/></button>
              <button className="agendaIcon" onClick={() => update({week: week + 7 * day})} aria-label="Tuần sau"><ChevronRight size={18}/></button>
            </div>
            <h2 data-testid="agenda-week" aria-live="polite">{dateLabel.format(week)} – {dateLabel.format(week + 6 * day)}</h2>
          </div>
          <button className="agendaIcon agendaRefresh" onClick={() => setRefresh(value => value + 1)} aria-label="Tải lại" title="Tải lại"><RefreshCw size={17}/></button>
        </div>
        <div className="agendaTools">
          <span className="agendaZone"><Clock3 size={15} aria-hidden="true"/>Giờ Việt Nam</span>
          <div className="agendaTabs" role="group" aria-label="Kiểu lịch">
            <button aria-pressed={mode === 'week'} onClick={() => update({mode: 'week'})}><CalendarDays size={16} aria-hidden="true"/>Theo tuần</button>
            <button aria-pressed={mode === 'list'} onClick={() => update({mode: 'list'})}><List size={16} aria-hidden="true"/>Lịch danh sách</button>
          </div>
        </div>
        <div className={'agendaDays' + (mode === 'list' ? ' isList' : '')}>
          {Array.from({length: 7}, (_, i) => {
            const stamp = week + i * day;
            const rows = events.filter(event => Math.floor((Date.parse(event.at) + vnOffset) / day) === stamp / day);
            const current = stamp === today;
            return <article key={stamp} aria-current={current ? 'date' : undefined}>
              <h3><span>{weekDate(stamp).split(',')[0]}</span><time dateTime={new Date(stamp).toISOString().slice(0, 10)}>{new Date(stamp).getUTCDate()}</time></h3>
              <div className="agendaEvents">
                {rows.map(event => <a key={event.id} className={event.kind} href={event.href}>
                  <time dateTime={event.at}>{dateTime(event.at).split(' ')[0]}</time><span>{event.label}</span>
                </a>)}
                {!rows.length && <span className="agendaEmpty" aria-label="Không có lịch">—</span>}
              </div>
            </article>;
          })}
        </div>
        {message(p) && <p role="status">Kế hoạch · {message(p)}</p>}
      </section>
      <aside className="panel agendaQueue">
        <h2><ClipboardCheck size={19} aria-hidden="true"/> Cần duyệt</h2>
        {message(route) && <p role="status">{message(route)}</p>}
        {waitingRoute &&
          <a href={'#/' + project + '/geometry'}><Route size={18} aria-hidden="true"/><span>Tim tuyến đang chờ<small>Mở bản trình của PM</small></span><ArrowUpRight size={16} aria-hidden="true"/></a>}
        {message(repairs) && <p role="status">Hồ sơ sửa chữa · {message(repairs)}</p>}
        {waitingRepairs?.slice(0, 4).map(({item, pack}) => <a key={item.id} href={repairItemHref(project, pack, item.id)}>
          <ClipboardCheck size={18} aria-hidden="true"/>
          <span>{repairStatus[item.state]}<small>Hạng mục {item.id.slice(0, 8)}</small></span>
          <ArrowUpRight size={16} aria-hidden="true"/>
        </a>)}
        {waitingRepairs && waitingRepairs.length > 4 &&
          <a href={'#/' + project + '/repairs'}><ClipboardCheck size={18} aria-hidden="true"/><span>Xem {waitingRepairs.length} hồ sơ chờ</span><ArrowUpRight size={16} aria-hidden="true"/></a>}
        {route.data !== undefined && waitingRepairs?.length === 0 && !waitingRoute &&
          <p className="sub">Dự án này chưa có bản trình tim tuyến hoặc hạng mục Normal chờ duyệt.</p>}
      </aside>
    </div>
    <div className="agendaTaskLists">
      <section className="panel agendaTasks"><h2><Plane size={18} aria-hidden="true"/>Nhiệm vụ khảo sát</h2>{message(t) && <p role="status">{message(t)}</p>}
        {t.data?.map(task => <a data-testid="survey-task" className="rowbtn" key={task.id} href={'#/' + project + '/survey/' + task.id}>
          {taskLabel(task)} · {task.id.slice(0, 8)}<small>{task.operatorDisplayName || 'Operator'} · {task.status} · Hạn {dateTime(task.dueAt)}</small>
        </a>)}
        {t.data?.length === 0 && <p>Chưa có nhiệm vụ khảo sát.</p>}
      </section>
      <section className="panel agendaTasks"><h2><Ruler size={18} aria-hidden="true"/>Nhiệm vụ hiện trường</h2>{message(f) && <p role="status">{message(f)}</p>}
        {f.data?.map(task => <a className="rowbtn" key={task.id} href={'#/' + project + '/field/' + task.id}>
          Đo đạc · {task.taskCode || task.id.slice(0, 8)}<small>{task.status} · Hạn {dateTime(task.dueAt)}</small>
        </a>)}
        {f.data?.length === 0 && <p>Chưa có nhiệm vụ hiện trường.</p>}
      </section>
    </div>
  </div>;
}
