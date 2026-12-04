import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import s from './Media.module.scss';

const marks = [2, 7, 13];

function timestamp(second: number) {
  return '0:' + String(second).padStart(2, '0');
}

export default function Media() {
  const video = useRef<HTMLVideoElement>(null);
  const [selected, setSelected] = useState(0);

  function selectMark(index: number) {
    setSelected(index);
    if (video.current) {
      video.current.pause();
      video.current.currentTime = marks[index];
    }
  }

  return <>
    <div className="heading"><div><div className="eyebrow">KHẢO SÁT CƠ SỞ</div><h1>Video khảo sát</h1></div></div>
    <div className="two">
      <section className="stack">
        <video className={s.player} ref={video} controls preload="metadata" poster="/media/frame2.jpg"
          src="/media/road.mp4" onLoadedMetadata={event => { event.currentTarget.currentTime = marks[selected]; }} />
        <div className={s.navigation} role="group" aria-label="Chuyển lỗi trong video">
          <button disabled={selected === 0} onClick={() => selectMark(selected - 1)}>
            <ChevronLeft size={17} aria-hidden="true" /> Lỗi trước
          </button>
          <span role="status">Lỗi {selected + 1}/{marks.length} · {timestamp(marks[selected])}</span>
          <button disabled={selected === marks.length - 1} onClick={() => selectMark(selected + 1)}>
            Lỗi sau <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
        <h2>DJI_0162 · Kênh Đông</h2>
        <p className="sub">Clip DJI dài 18 giây với ba mốc lỗi minh họa.</p>
      </section>
      <aside className="panel">
        <h2>Mốc đối chiếu</h2>
        {marks.map((second, index) => <button key={second} className={s.mark}
          aria-pressed={selected === index} onClick={() => selectMark(index)}>
          <img src={'/media/frame' + second + '.jpg'} alt="" />
          <span><b>Khung hình {timestamp(second)}</b><small>Xem vị trí trong clip</small></span>
        </button>)}
      </aside>
    </div>
  </>;
}
