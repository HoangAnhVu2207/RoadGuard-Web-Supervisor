import {useState} from 'react';
import {Expand} from 'lucide-react';
import ImageCompare from '@/components/arc/image-compare/image-compare';
import SegmentedControl from '@/components/arc/segmented-control/segmented-control';
import {Button} from '@/components/arc/button/button';
import {formatDateTime} from '../../core/labels';
import './BeforeAfterSlider.scss';

export type ComparePhoto = {src: string; label: string; capturedAt?: string};

export function BeforeAfterSlider({
  before,
  after,
  onOpen,
}: {
  before: ComparePhoto;
  after: ComparePhoto;
  onOpen: (photo: ComparePhoto) => void;
}) {
  const [mode, setMode] = useState<'slider' | 'side'>('slider');

  const beforeCaption = `${before.label}${before.capturedAt ? ` · ${formatDateTime(before.capturedAt)}` : ''}`;
  const afterCaption = `${after.label}${after.capturedAt ? ` · ${formatDateTime(after.capturedAt)}` : ''}`;

  return <div className="baWrap">
    <div className="baHeader">
      <span className="baTitle">So sánh trước &amp; sau sửa chữa</span>
      <SegmentedControl
        value={mode}
        onValueChange={v => setMode(v as 'slider' | 'side')}
        options={[
          {value: 'slider', label: 'Vuốt trượt'},
          {value: 'side', label: 'Song song'},
        ]}
      />
    </div>

    {mode === 'slider' ? <div className="baStage">
      <ImageCompare
        before={<img src={before.src} alt={before.label}/>}
        after={<img src={after.src} alt={after.label}/>}
        labels={[beforeCaption, afterCaption]}
        label="Tỷ lệ so sánh ảnh trước và sau sửa chữa"
        aspectRatio="16 / 10"
      />
      <div className="baFooter">
        <Button type="button" variant="secondary" size="sm" onClick={() => onOpen(before)}>
          <Expand size={14} aria-hidden="true"/>Phóng to ảnh trước
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => onOpen(after)}>
          <Expand size={14} aria-hidden="true"/>Phóng to ảnh sau
        </Button>
      </div>
    </div> : <div className="baSideGrid">
      {[before, after].map(photo => <button key={photo.src} type="button" className="secondary baSideCard" onClick={() => onOpen(photo)}>
        <img src={photo.src} alt={photo.label} loading="lazy"/>
        <span>
          <strong>{photo.label}</strong>
          {photo.capturedAt && <small>{formatDateTime(photo.capturedAt)}</small>}
        </span>
      </button>)}
    </div>}
  </div>;
}
