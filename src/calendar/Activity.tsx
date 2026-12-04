import { day, initialWeek, type Activity as CalendarActivity } from './activities';

export default function Activity({ activity }: { activity: CalendarActivity }) {
  const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })
    .format(initialWeek + day * activity.day);
  return <>
    <div className="heading"><div><div className="eyebrow">{activity.project}</div><h1>{activity.title}</h1></div></div>
    <section className="stack panel">
      <h2>{activity.status}</h2>
      <p>{date} · {activity.hour}:00 · Giờ Việt Nam</p>
      <p className="sub">Phụ trách hiện trường · {activity.field ? 'Crew' : 'Operator'}</p>
      {activity.evidenceSecond ? <figure className="taskEvidence"><img src={'/media/frame' + activity.evidenceSecond + '.jpg'} alt="Mặt đường Kênh Đông tại mốc đối chiếu" /><figcaption>Ảnh minh họa hồ sơ hiện trường · Kênh Đông</figcaption></figure>
        : <p>{activity.field ? 'Chưa có minh chứng đo đạc.' : 'Chưa có video được nộp.'}</p>}
    </section>
  </>;
}

