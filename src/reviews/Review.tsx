import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { dossiers } from '../calendar/activities';
import s from './Review.module.scss';

type Props = { selected: number; setSelected: (index: number) => void; done: number[]; submit: () => void; map: () => void };
const actions = [['Xác nhận tim tuyến', 'Trả lại PM'], ['Phê duyệt đề xuất'], ['Xác nhận hoàn tất', 'Yêu cầu chỉnh sửa']];

export default function Review({ selected, setSelected, done, submit, map }: Props) {
  const [choice, setChoice] = useState('');
  const [reason, setReason] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const processed = done.includes(selected);
  const image = '/media/frame' + (selected === 1 ? 7 : 13) + '.jpg';
  return <>
    <div className="heading"><h1>Cần duyệt</h1><strong>{done.length}/{dossiers.length} đã xử lý</strong></div>
    <div className="two"><section className="panel stack">
      <div className={s.reviewNav}><button disabled={selected === 0} onClick={() => setSelected(selected - 1)} aria-label="Hồ sơ trước"><ChevronLeft size={18}/></button>
        <span>Hồ sơ {selected + 1}/{dossiers.length} · Kênh Đông</span>
        <button disabled={selected === dossiers.length - 1} onClick={() => setSelected(selected + 1)} aria-label="Hồ sơ sau"><ChevronRight size={18}/></button></div>
      <h2>{dossiers[selected]}</h2>
      {selected === 0 ? <div className={s.route}>
        <strong>Km 0+000 — Km 2+400</strong><div className={s.strip}><i/><i/><i/><i/></div>
        <button className="secondary" onClick={map}>Xem bản đồ tuyến</button>
      </div> : <>
        <button className={s.photo} onClick={() => dialog.current?.showModal()} aria-label="Phóng to ảnh minh chứng">
          <img className={s.evidence} src={image} alt="Khung hình DJI minh họa mặt đường Kênh Đông"/>
          <span><Expand size={15}/> Phóng to ảnh</span>
        </button>
        <dialog ref={dialog} className={s.lightbox} aria-label="Ảnh minh chứng">
          <div><strong>{dossiers[selected]}</strong><button aria-label="Đóng ảnh" onClick={() => dialog.current?.close()}><X size={19}/></button></div>
          <img src={image} alt="Khung hình DJI minh họa mặt đường Kênh Đông, toàn ảnh"/>
        </dialog>
      </>}
      <div className="actions">{!processed && actions[selected].map((action, index) =>
        <button key={action} className={index ? 'secondary' : 'primary'} aria-pressed={choice === action} onClick={() => setChoice(action)}>{action}</button>)}</div>
      {choice && !processed && <form className="stack" onSubmit={event => { event.preventDefault(); if (reason.trim()) submit(); }}>
        <label>Ghi chú quyết định<textarea required value={reason} onChange={event => setReason(event.target.value)}/></label>
        <button className="primary" disabled={!reason.trim()}>Ghi nhận · {choice}</button>
      </form>}
      {processed && <strong role="status">Đã ghi nhận quyết định mẫu</strong>}
    </section>
    <aside className="panel"><h2>Danh sách hồ sơ</h2>{dossiers.map((title, i) =>
      <button className="rowbtn" aria-pressed={selected === i} key={title} onClick={() => setSelected(i)}>{done.includes(i) ? '✓ ' : ''}{title}</button>)}</aside>
    </div>
  </>;
}

