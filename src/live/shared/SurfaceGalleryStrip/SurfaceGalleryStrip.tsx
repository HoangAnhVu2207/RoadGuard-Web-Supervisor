import {ArrowRight, Camera, Compass, Sparkles} from 'lucide-react';
import {useResource} from '../../core/resource';
import {loadProjectSurfaceFrames, type SurfaceFrame} from '../RouteMap/surface-frames.api';
import {defectName} from '../../core/labels';
import {workspaceHref} from '../../core/navigation';
import './SurfaceGalleryStrip.scss';

function formatMs(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function SurfaceGalleryStrip({project, max = 6}: {project: string; max?: number}) {
  const state = useResource('surface-gallery/' + project, () => loadProjectSurfaceFrames(project));
  const frames: SurfaceFrame[] = (state.data?.frames ?? []).slice(0, max);

  if (!frames.length) return null;

  return <section className="panel rgGalleryStrip" aria-label="Ảnh mặt đường AI mới nhất">
    <div className="rgGalleryHead">
      <div className="rgGalleryTitle">
        <span className="rgGalleryIcon" aria-hidden="true"><Camera size={17}/></span>
        <div>
          <h2>Ảnh hiện trường AI mới nhất</h2>
          <p>{state.data?.frames.length} khung hình trích xuất từ chuyến bay drone · bấm để mở Video &amp; góc nhìn 180°</p>
        </div>
      </div>
      <a className="rgGalleryMore" href={workspaceHref(project, 'ai')}>
        Xem tất cả Video AI <ArrowRight size={14} aria-hidden="true"/>
      </a>
    </div>
    <div className="rgGalleryTrack">
      {frames.map(frame => <a
        key={frame.id}
        className="rgGalleryCard"
        href={workspaceHref(project, `dataset/${frame.datasetId}/${frame.workId}`)}
        title={`Mở Video AI · ${defectName(frame.typeCode)} (${Math.round(frame.confidence * 100)}%)`}
      >
        <div className="rgGalleryImgWrap">
          <img
            src={`/api/v1/files/${encodeURIComponent(frame.frameFileId)}/content`}
            alt={defectName(frame.typeCode)}
            loading="lazy"
          />
          <div className="rgGalleryScrim" aria-hidden="true"/>
          <span className="rgGalleryBadge">
            <Sparkles size={11} aria-hidden="true"/>
            {defectName(frame.typeCode)} · {Math.round(frame.confidence * 100)}%
          </span>
          <span className="rgGalleryTime">{formatMs(frame.timestampMs)}</span>
          {frame.gpsAvailable && <span className="rgGalleryGps"><Compass size={11} aria-hidden="true"/>180°</span>}
        </div>
      </a>)}
    </div>
  </section>;
}
