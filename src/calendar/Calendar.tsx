import { useEffect, useState } from 'react';
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, FileCheck2, List, Play, Route, SlidersHorizontal, Wrench } from 'lucide-react';
import { day, dossiers, events, initialWeek } from './activities';
import s from './Calendar.module.scss';

const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const weekLabels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];
const reviewTypes = ['Hồ sơ tuyến', 'Sửa chữa Normal', 'Sửa chữa Normal'];
const reviewStates = ['PM đã trình', 'Chờ phê duyệt', 'Đã nộp minh chứng'];
const reviewIcons = [Route, Wrench, FileCheck2];

function todayInVietnam() {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts();
  const value = (name: string) => Number(parts.find(part => part.type === name)?.value);
  return Date.UTC(value('year'), value('month') - 1, value('day'));
}

type Props = { open: (index: number) => void; done: number[]; media: () => void; visit: (path: string) => void };

export default function Calendar({ open, done, media, visit }: Props) {
  const [week, setWeek] = useState<number>(() => history.state?.calendar?.week ?? initialWeek);
  const [agenda, setAgenda] = useState<boolean>(() => history.state?.calendar?.agenda ?? false);
  const [project, setProject] = useState<string>(() => history.state?.calendar?.project ?? '');
  useEffect(() => {
    history.replaceState({ ...history.state, calendar: { week, agenda, project } }, '');
  }, [week, agenda, project]);
  const dates = weekLabels.map((_, i) => week + i * day);
  const rows = events.filter(event => week === initialWeek && (!project || event.project === project));
  const today = todayInVietnam();
  const pending = dossiers.map((title, index) => ({ title, index })).filter(({ index }) => !done.includes(index));
  function changeWeek(next: number) {
    setWeek(next);
  }
  return <>
    <div className="heading">
      <div><h1>Lịch giám sát</h1><p className={s.summary}>{rows.length} hoạt động trong tuần <span>·</span> Giờ Việt Nam</p></div>
      <label className={s.filter}><SlidersHorizontal size={16} /><select aria-label="Lọc lịch theo dự án" value={project} onChange={event => { setProject(event.target.value); }}>
        <option value="">Tất cả dự án</option><option>Kênh Đông</option><option>Đường số 2</option>
      </select></label>
    </div>
    <div className={s.columns}>
      <section className={s.calendar} aria-label="Lịch hoạt động">
        <div className={s.toolbar}>
          <div><button className={s.icon} aria-label="Tuần trước" onClick={() => changeWeek(week - 7 * day)}><ChevronLeft /></button>
            <strong>{dateFormat.format(week)} – {dateFormat.format(dates[6])}<small> / {new Date(dates[6]).getUTCFullYear()}</small></strong>
            <button className={s.icon} aria-label="Tuần sau" onClick={() => changeWeek(week + 7 * day)}><ChevronRight /></button></div>
          <div><button onClick={() => changeWeek(today - ((new Date(today).getUTCDay() + 6) % 7) * day)}>Hôm nay</button>
            <button className={s.switchView} aria-pressed={agenda} onClick={() => setAgenda(!agenda)}>{agenda ? <CalendarDays /> : <List />}{agenda ? 'Xem tuần' : 'Danh sách'}</button></div>
        </div>
        {!agenda && <div className={s.grid}><div className={s.days}><small>GMT+7</small>{dates.map((date, i) => <div key={date} data-today={date === today || undefined}><small>{weekLabels[i]}</small><b>{new Date(date).getUTCDate()}</b></div>)}</div>
          <div className={s.body}><div>{Array.from({ length: 9 }, (_, i) => <label key={i}>{String(i + 8).padStart(2, '0')}:00</label>)}</div>
            {dates.map((date, i) => <div className={s.day} key={date} data-today={date === today || undefined}>{rows.filter(row => row.day === i).map(row => <button key={row.title} className={row.field ? s.field : s.flight} style={{ top: (row.hour - 8) * 56 }} onClick={() => visit(row.destination ?? 'activities/' + row.id)}>
              <small>{row.hour}:00</small><b>{row.title}</b><span>{row.project}</span></button>)}</div>)}
          </div></div>}
        <div className={agenda ? s.agenda : s.smallAgenda}>{rows.length ? rows.map(row => <button key={row.title} onClick={() => visit(row.destination ?? 'activities/' + row.id)}>
          <strong>{dateFormat.format(dates[row.day])} · {row.hour}:00</strong> {row.title} · {row.project}</button>) : <p>Chưa có lịch trong tuần này.</p>}</div>
        <div className={s.legend}><span>Khảo sát</span><span>Đo đạc</span></div>
      </section>
      <aside className={s.rail}>
        <section className={s.queue}><div className={s.qtitle}><ClipboardCheck size={19}/><h2>Cần duyệt</h2><b>{pending.length}</b></div>
          {pending.map(({ title, index }) => { const Icon = reviewIcons[index]; return <button key={title} onClick={() => open(index)}>
            {index === 0 ? <span className={s.stamp}><Icon size={17}/></span> :
              <img className={s.reviewThumb} src={'/media/frame' + (index === 1 ? 7 : 13) + '.jpg'} loading="lazy" alt="" />}<span className={s.caption}><small>{reviewTypes[index]}</small><strong>{title}</strong><span>{reviewStates[index]}</span></span><ChevronRight size={15}/></button>; })}
          {!pending.length && <p>Đã xem hết hồ sơ mẫu.</p>}
        </section>
        <button className={s.videoCard} onClick={media} aria-label="Mở video DJI_0162 · Kênh Đông">
          <img src="/media/frame2.jpg" alt="" width="960" height="540"/><span className={s.time}>0:18</span>
          <span className={s.videoInfo}><span className={s.play}><Play size={17} fill="currentColor"/></span><span><small>Video khảo sát</small><strong>DJI_0162 · Kênh Đông</strong></span><ArrowUpRight size={17}/></span>
        </button>
      </aside>
    </div>
  </>;
}
