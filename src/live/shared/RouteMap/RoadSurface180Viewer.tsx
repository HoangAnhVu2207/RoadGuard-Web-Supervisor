import {useMemo, useState} from 'react';
import {
  ChevronLeft, ChevronRight, Compass, ExternalLink, Eye, EyeOff, Film, ImageOff, MapPin, RefreshCw, ZoomIn, ZoomOut,
} from 'lucide-react';
import {defectName} from '../../core/labels';
import {validBox} from '../../Analysis/AnalysisPlayer';
import {workspaceHref} from '../../core/navigation';
import type {SurfaceFrame} from './surface-frames.api';
import './RoadSurface180Viewer.scss';

function formatClock(ms: number) {
  if (!Number.isFinite(ms) || ms < 0) return '00:00';
  const sec = Math.floor(ms / 1000);
  return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
}

export function RoadSurface180Viewer({
  project,
  frames,
  loading,
  activeIndex,
  angleOffset,
  fallbackVideoHref,
  onSelectIndex,
  onAngleChange,
  onRefresh,
}: {
  project?: string;
  frames: SurfaceFrame[];
  loading: boolean;
  activeIndex: number;
  angleOffset: number;
  fallbackVideoHref?: string;
  onSelectIndex: (index: number) => void;
  onAngleChange: (offset: number) => void;
  onRefresh?: () => void;
}) {
  const [zoom, setZoom] = useState(1.15);
  const [showBox, setShowBox] = useState(true);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  const safeIndex = frames.length ? Math.max(0, Math.min(activeIndex, frames.length - 1)) : 0;
  const current = frames[safeIndex];
  const box = current && showBox && validBox(current.boundingBox) ? current.boundingBox : undefined;

  // Chuyển góc lia 180° [-90, +90] sang dịch chuyển ngang + góc nghiêng mặt đường
  const panPercent = useMemo(() => -(angleOffset / 90) * 18, [angleOffset]);
  const yawDeg = useMemo(() => (angleOffset / 90) * 14, [angleOffset]);

  if (loading) {
    return <div className="surface180Panel isLoading" role="status" aria-live="polite">
      <Compass size={18} aria-hidden="true" className="surface180Spin"/>
      <span>Đang tổng hợp ảnh bề mặt đường do AI cắt dọc theo tim tuyến…</span>
    </div>;
  }

  if (!frames.length) {
    return <div className="surface180Panel isEmpty" role="region" aria-label="Bề mặt đường 180 độ từ ảnh AI">
      <div className="surface180EmptyIcon" aria-hidden="true"><ImageOff size={22}/></div>
      <div className="surface180EmptyText">
        <strong>Tuyến này chưa có ảnh bề mặt đường do AI cắt</strong>
        <p>Hệ thống chỉ dựng góc nhìn bề mặt 180° từ các khung hình AI đã trích xuất thật của dự án (không dùng ảnh mẫu). Bạn vẫn có thể xoay 180° trên bản đồ MapLibre hoặc mở video khảo sát gốc.</p>
        <div className="surface180EmptyActions">
          {fallbackVideoHref && <a className="surface180Link" href={fallbackVideoHref}>
            <Film size={14} aria-hidden="true"/>Mở video khảo sát gốc
          </a>}
          {project && <a className="surface180Link" href={workspaceHref(project, 'ai')}>
            <ExternalLink size={14} aria-hidden="true"/>Mở Phân tích &amp; Video AI
          </a>}
          {onRefresh && <button type="button" className="secondary" onClick={onRefresh}>
            <RefreshCw size={14} aria-hidden="true"/>Quét lại ảnh AI
          </button>}
        </div>
      </div>
    </div>;
  }

  const imageUrl = `/api/v1/files/${current.frameFileId}/content`;
  const failed = Boolean(imgFailed[current.frameFileId]);

  return <section className="surface180Panel" tabIndex={0}
    aria-label="Trình xem bề mặt đường 180 độ từ ảnh AI cắt"
    onKeyDown={e => {
      if (e.key === 'ArrowLeft' && safeIndex > 0) { e.preventDefault(); onSelectIndex(safeIndex - 1); }
      if (e.key === 'ArrowRight' && safeIndex < frames.length - 1) { e.preventDefault(); onSelectIndex(safeIndex + 1); }
    }}>
    <header className="surface180Head">
      <div className="surface180HeadLeft">
        <span className="surface180Badge"><Compass size={14} aria-hidden="true"/>Bề mặt đường 180° · Ảnh AI cắt</span>
        <strong className="surface180Counter">Ảnh {safeIndex + 1} / {frames.length}</strong>
        <span className="surface180Defect">{defectName(current.typeCode)}</span>
        {current.confidence > 0 && <span className="surface180Conf">{Math.round(current.confidence * 100)}%</span>}
      </div>
      <div className="surface180Tools">
        <button type="button" className="secondary" aria-pressed={showBox} onClick={() => setShowBox(v => !v)}
          title="Bật hoặc tắt khung khoanh AI trên ảnh bề mặt đường">
          {showBox ? <Eye size={14} aria-hidden="true"/> : <EyeOff size={14} aria-hidden="true"/>}
          {showBox ? 'Ẩn khung AI' : 'Hiện khung AI'}
        </button>
        <button type="button" className="secondary" onClick={() => setZoom(z => Math.max(1, Number((z - 0.35).toFixed(2))))}
          aria-label="Thu nhỏ ảnh bề mặt đường"><ZoomOut size={14}/></button>
        <span className="surface180ZoomLabel">{Math.round(zoom * 100)}%</span>
        <button type="button" className="secondary" onClick={() => setZoom(z => Math.min(3, Number((z + 0.35).toFixed(2))))}
          aria-label="Phóng to ảnh bề mặt đường"><ZoomIn size={14}/></button>
        {project && <a className="surface180Link" href={workspaceHref(project, `dataset/${current.datasetId}/${current.workId}`)}>
          <Film size={14} aria-hidden="true"/>Video AI gốc
        </a>}
      </div>
    </header>

    <div className="surface180Stage">
      <button type="button" className="surface180Nav isPrev" disabled={safeIndex === 0}
        aria-label="Ảnh bề mặt trước đó" onClick={() => onSelectIndex(safeIndex - 1)}>
        <ChevronLeft size={20}/>
      </button>

      <div className="surface180Viewport">
        {failed ? <div className="surface180ImgError">
          <ImageOff size={20} aria-hidden="true"/>
          <span>Không tải được tệp ảnh bề mặt (<code>{current.frameFileId.slice(0, 8)}</code>).</span>
        </div> : <div className="surface180Canvas" style={{
          transform: `perspective(950px) rotateY(${yawDeg}deg) translateX(${panPercent}%) scale(${zoom})`,
        }}>
          <img
            src={imageUrl}
            alt={`Ảnh bề mặt đường AI cắt · ${defectName(current.typeCode)} tại ${formatClock(current.timestampMs)}`}
            onError={() => setImgFailed(prev => ({...prev, [current.frameFileId]: true}))}
          />
          {box && <div className="surface180Bbox" style={{
            left: `${box.x * 100}%`,
            top: `${box.y * 100}%`,
            width: `${box.width * 100}%`,
            height: `${box.height * 100}%`,
          }}><span>{defectName(current.typeCode)}</span></div>}
        </div>}

        <div className="surface180MetaBar">
          <span>Mốc video: <b>{formatClock(current.timestampMs)}</b></span>
          <span><MapPin size={13} aria-hidden="true"/>{current.position
            ? `${current.position[1].toFixed(6)}, ${current.position[0].toFixed(6)}`
            : 'Chưa có GPS đo được cho khung hình này'}</span>
          <span>Góc lia bề mặt: <b>{angleOffset > 0 ? `+${angleOffset}°` : `${angleOffset}°`}</b> (phạm vi 180°)</span>
        </div>
      </div>

      <button type="button" className="surface180Nav isNext" disabled={safeIndex >= frames.length - 1}
        aria-label="Ảnh bề mặt tiếp theo" onClick={() => onSelectIndex(safeIndex + 1)}>
        <ChevronRight size={20}/>
      </button>
    </div>

    <div className="surface180ScrubRow">
      <label className="surface180Range">
        <span>Lướt dọc tuyến ({safeIndex + 1}/{frames.length})</span>
        <input type="range" min={0} max={Math.max(0, frames.length - 1)} step={1} value={safeIndex}
          aria-label="Lướt dọc các ảnh bề mặt đường AI cắt"
          onChange={e => onSelectIndex(Number(e.target.value))}/>
      </label>
      <label className="surface180Range">
        <span>Lia mặt đường 180° ({angleOffset > 0 ? `+${angleOffset}°` : `${angleOffset}°`})</span>
        <input type="range" min={-90} max={90} step={1} value={angleOffset}
          aria-label="Lia góc quan sát bề mặt 180 độ"
          onChange={e => onAngleChange(Number(e.target.value))}/>
      </label>
    </div>

    <div className="surface180Strip" role="list" aria-label="Băng ảnh bề mặt đường theo tuyến">
      {frames.map((frame, i) => <button key={frame.id} type="button"
        className={'surface180Thumb' + (i === safeIndex ? ' isCurrent' : '')}
        aria-current={i === safeIndex ? 'true' : undefined}
        onClick={() => onSelectIndex(i)}>
        <img src={`/api/v1/files/${frame.frameFileId}/content`} alt="" loading="lazy"/>
        <span>{formatClock(frame.timestampMs)}</span>
      </button>)}
    </div>
  </section>;
}
