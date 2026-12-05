import {useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {Camera, Crosshair} from 'lucide-react';
import gsap from 'gsap';
import {useGSAP} from '@gsap/react';
import './AnalysisPlayer.scss';

gsap.registerPlugin(useGSAP);

export type BoundingBox={x:number;y:number;width:number;height:number};

export function validBox(box?:BoundingBox):box is BoundingBox {
  return !!box && [box.x,box.y,box.width,box.height].every(Number.isFinite)
    && box.x>=0 && box.y>=0 && box.width>0 && box.height>0
    && box.x+box.width<=1.000001 && box.y+box.height<=1.000001;
}

export type OverlayDetection={
  detectionId:string;
  timestampMs:number;
  boundingBox?:BoundingBox;
  label:string;
  confidence?:number;
  active?:boolean;
};
type DetectionFrame={detectionId:string;timestampMs:number;boundingBox?:BoundingBox};
export type ScrubberMarker={id:string;timestampMs:number;confidence?:number;label:string;active:boolean};

function fmtClock(ms:number) {
  if (!Number.isFinite(ms) || ms < 0) return '00:00';
  const total = Math.floor(ms / 1000);
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

export function AnalysisPlayer({
  src, detection, detections, label, onError,
  showOverlay = true, showLabels = true, playbackRate = 1, pauseAtDetection = false,
  markers, onSelectMarker, onTimeUpdateMs, extraControls,
}:{
  src:string;
  detection?:DetectionFrame|null;
  detections?:OverlayDetection[];
  label?:string;
  onError:()=>void;
  showOverlay?:boolean;
  showLabels?:boolean;
  playbackRate?:number;
  pauseAtDetection?:boolean;
  markers?:ScrubberMarker[];
  onSelectMarker?:(id:string)=>void;
  onTimeUpdateMs?:(ms:number)=>void;
  extraControls?:ReactNode;
}){
  const video=useRef<HTMLVideoElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const presentation=useRef<number|undefined>(undefined);
  const lastPausedId=useRef<string>('');
  const [origin,setOrigin]=useState<number>();
  const [durationMs,setDurationMs]=useState(0);
  const [currentMs,setCurrentMs]=useState(0);
  const [isPlaying,setIsPlaying]=useState(false);
  const [presentedMs,setPresentedMs]=useState<number>();
  const [fit,setFit]=useState<{width:number;height:number}>();
  const [snapshotStatus,setSnapshotStatus]=useState('');
  const timestampMs=detection?.timestampMs;
  const hasTimestamp=timestampMs!==undefined&&Number.isSafeInteger(timestampMs)&&timestampMs>=0;

  useLayoutEffect(()=>{
    const element=video.current!;
    function resize(){
      const rect=element.getBoundingClientRect();
      const {videoWidth,videoHeight}=element;
      if(!videoWidth||!videoHeight||!rect.width||!rect.height)return;
      const scale=Math.min(rect.width/videoWidth,rect.height/videoHeight);
      setFit({width:videoWidth*scale,height:videoHeight*scale});
    }
    function syncTime(mediaTime?:number){
      const base = origin ?? 0;
      const rawSec = mediaTime !== undefined ? mediaTime : element.currentTime;
      const ms = Math.max(0, Math.round((rawSec - base) * 1000));
      setCurrentMs(Math.max(0, Math.round(element.currentTime * 1000)));
      if(element.readyState>=2) setPresentedMs(ms);
      setIsPlaying(!element.paused && !element.ended);
      onTimeUpdateMs?.(ms);
    }
    function loaded(){
      if(!element.seeking && element.paused) setOrigin(time=>time??element.currentTime);
      if(Number.isFinite(element.duration) && element.duration > 0) setDurationMs(Math.round(element.duration * 1000));
      resize();
      syncTime(presentation.current);
    }
    function sync(){
      syncTime(presentation.current);
    }
    let callback=0;
    function observeFrame(_:number,{mediaTime}:VideoFrameCallbackMetadata){
      presentation.current=mediaTime;
      syncTime(mediaTime);
      callback=element.requestVideoFrameCallback(observeFrame);
    }
    const observer=new ResizeObserver(resize);
    observer.observe(element);
    const syncEvents=['seeked','seeking','play','pause','ended','emptied','timeupdate'];
    for(const event of syncEvents)element.addEventListener(event,sync);
    element.addEventListener('loadeddata',loaded);
    element.addEventListener('durationchange',loaded);
    element.addEventListener('resize',resize);
    if(typeof element.requestVideoFrameCallback==='function')callback=element.requestVideoFrameCallback(observeFrame);
    if(element.readyState>=2)loaded();
    return ()=>{
      if(callback)element.cancelVideoFrameCallback(callback);
      observer.disconnect();
      for(const event of syncEvents)element.removeEventListener(event,sync);
      element.removeEventListener('loadeddata',loaded);
      element.removeEventListener('durationchange',loaded);
      element.removeEventListener('resize',resize);
    };
  },[origin, onTimeUpdateMs]);

  useEffect(()=>{
    if(video.current) video.current.playbackRate = playbackRate;
  },[playbackRate]);

  useEffect(()=>{
    if(!pauseAtDetection || !markers?.length || !video.current || video.current.paused) return;
    const hit = markers.find(m => Math.abs(m.timestampMs - currentMs) <= 280 && m.id !== lastPausedId.current);
    if (hit) {
      lastPausedId.current = hit.id;
      video.current.pause();
      onSelectMarker?.(hit.id);
    }
  },[pauseAtDetection, markers, currentMs, onSelectMarker]);

  function seek(){
    const element=video.current;
    if(!element||origin===undefined||!hasTimestamp)return;
    // The result rounds PTS to milliseconds. Seek to the upper edge of that millisecond.
    const time=origin+(timestampMs+.5)/1000;
    if(!Number.isFinite(element.duration)||time>=element.duration)return;
    element.pause();
    if(element.currentTime!==time)element.currentTime=time;
  }
  useEffect(()=>{
    lastPausedId.current = detection?.detectionId ?? '';
    seek();
  },[origin,detection?.detectionId,timestampMs]);

  // Gom toàn bộ detections có boundingBox hợp lệ theo mốc thời gian (giống FE_Drone_Web MissionViewport)
  const validDetections = useMemo(() => {
    const items: OverlayDetection[] = [];
    if (detections && detections.length > 0) {
      for (const d of detections) {
        if (validBox(d.boundingBox) && Number.isFinite(d.timestampMs)) items.push(d);
      }
    }
    if (detection && validBox(detection.boundingBox) && Number.isFinite(detection.timestampMs)) {
      const exists = items.some(d => d.detectionId === detection.detectionId);
      if (!exists) {
        items.push({
          detectionId: detection.detectionId,
          timestampMs: detection.timestampMs,
          boundingBox: detection.boundingBox,
          label: label ?? 'Phát hiện AI',
          active: true,
        });
      }
    }
    return items;
  }, [detections, detection, label]);

  // Chọn các bounding box cần vẽ ngay tại khung hình hiện tại (cả lúc đang phát lẫn lúc đang dừng)
  const activeBoxes = useMemo(() => {
    if (!showOverlay || !fit || presentedMs === undefined || !validDetections.length) return [];
    const windowMs = isPlaying ? 350 : 120;
    const matched = validDetections.filter(d => Math.abs(d.timestampMs - presentedMs) <= windowMs);
    if (matched.length > 0) return matched;
    // Khi dừng đúng tại detection đang chọn (sai số seek nhỏ)
    if (!isPlaying && detection && validBox(detection.boundingBox) && timestampMs !== undefined && Math.abs(presentedMs - timestampMs) <= 250) {
      return [{
        detectionId: detection.detectionId,
        timestampMs,
        boundingBox: detection.boundingBox,
        label: label ?? 'Phát hiện AI',
        active: true,
      }];
    }
    return [];
  }, [showOverlay, fit, presentedMs, validDetections, isPlaying, detection, timestampMs, label]);

  const showBox = activeBoxes.length > 0;
  const activeKey = activeBoxes.map(b => b.detectionId).join(',');

  useGSAP(()=>{
    if(showBox&&!isPlaying&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      gsap.from('.analysisPlayerBox',{opacity:.45,duration:.14,ease:'power1.out'});
    }
  },{scope:stage,dependencies:[showBox,activeKey,isPlaying],revertOnUpdate:true});

  function captureSnapshot() {
    const element = video.current;
    if (!element || !element.videoWidth || !element.videoHeight) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = element.videoWidth;
      canvas.height = element.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(element, 0, 0, canvas.width, canvas.height);
      if (showOverlay && activeBoxes.length > 0) {
        for (const item of activeBoxes) {
          const b = item.boundingBox!;
          const x = b.x * canvas.width;
          const y = b.y * canvas.height;
          const w = b.width * canvas.width;
          const h = b.height * canvas.height;
          ctx.lineWidth = Math.max(2, Math.round(canvas.width / 480));
          ctx.strokeStyle = item.active ? '#ffdc55' : '#f97316';
          ctx.strokeRect(x, y, w, h);
          if (showLabels && item.label) {
            const fontSize = Math.max(14, Math.round(canvas.width / 72));
            ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
            const textW = ctx.measureText(item.label).width;
            const padX = 8;
            const boxH = fontSize + 10;
            const lx = Math.min(x, canvas.width - textW - padX * 2 - 4);
            const ly = y > boxH + 4 ? y - boxH - 2 : y + 4;
            ctx.fillStyle = item.active ? '#ffdc55' : '#f97316';
            ctx.fillRect(Math.max(2, lx), ly, textW + padX * 2, boxH);
            ctx.fillStyle = item.active ? '#2f230c' : '#ffffff';
            ctx.fillText(item.label, Math.max(2, lx) + padX, ly + fontSize + 2);
          }
        }
      }
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `roadguard-frame-${fmtClock(currentMs).replace(':', '-')}.png`;
      a.click();
      setSnapshotStatus('Đã lưu ảnh khung hình PNG.');
      window.setTimeout(() => setSnapshotStatus(''), 2500);
    } catch {
      setSnapshotStatus('Không thể chụp ảnh do hạn chế nguồn video.');
      window.setTimeout(() => setSnapshotStatus(''), 3000);
    }
  }

  const maxMs = durationMs || Math.max(1, ...(markers?.map(m => m.timestampMs) ?? [1]));

  return <>
    <div className="analysisPlayerStage" ref={stage}>
      <video ref={video} aria-label="Video khảo sát" controls playsInline preload="auto" crossOrigin="use-credentials" src={src} onError={onError}/>
      {showBox && fit && <div className="analysisPlayerPicture" style={fit}>
        <svg className="analysisPlayerBox" aria-hidden="true" data-testid="video-detection-box"
          width="100%" height="100%" viewBox="0 0 1 1" preserveAspectRatio="none">
          {activeBoxes.map(item => {
            const b = item.boundingBox!;
            return <rect key={item.detectionId} x={b.x} y={b.y} width={b.width} height={b.height}
              className={item.active ? 'isPrimary' : 'isSecondary'}
              vectorEffect="non-scaling-stroke"/>;
          })}
        </svg>
        {showLabels && activeBoxes.map(item => {
          const b = item.boundingBox!;
          const isRightEdge = b.x + b.width > 0.72 || b.x > 0.65;
          const isTopEdge = b.y < 0.1;
          return <span key={item.detectionId}
            className={'analysisPlayerBoxTag' + (item.active ? ' isPrimary' : ' isSecondary') + (isRightEdge ? ' isRightEdge' : '') + (isTopEdge ? ' isTopEdge' : '')}
            data-testid={item.active ? 'video-detection-label' : undefined}
            style={{
              left: isRightEdge ? undefined : `${b.x * 100}%`,
              right: isRightEdge ? `${Math.max(0, (1 - (b.x + b.width)) * 100)}%` : undefined,
              top: `${b.y * 100}%`,
            }}
            onClick={() => onSelectMarker?.(item.detectionId)}>
            {item.label}
          </span>;
        })}
        {activeBoxes.length > 0 && <span className="analysisPlayerLiveBadge" aria-hidden="true">
          {activeBoxes.length} lỗi trên khung hình · {fmtClock(presentedMs ?? currentMs)}
        </span>}
      </div>}
    </div>

    {markers && markers.length > 0 && <div className="analysisScrubber" aria-label="Mốc phát hiện theo dòng thời gian video">
      <div className="analysisScrubberBar" onClick={e => {
        const el = video.current;
        if (!el || !durationMs) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        el.currentTime = (ratio * durationMs) / 1000;
      }}>
        <div className="analysisScrubberProgress" style={{width: `${Math.min(100, (currentMs / maxMs) * 100)}%`}}/>
        {markers.map(m => {
          const left = Math.max(0.5, Math.min(99.5, (m.timestampMs / maxMs) * 100));
          const tone = m.active ? 'isActive' : (m.confidence ?? 0) >= 0.7 ? 'isHigh' : 'isMid';
          return <button key={m.id} type="button" className={'analysisScrubberDot ' + tone}
            style={{left: `${left}%`}} title={`${fmtClock(m.timestampMs)} · ${m.label}`}
            aria-label={`Tới mốc ${fmtClock(m.timestampMs)} ${m.label}`}
            onClick={ev => { ev.stopPropagation(); onSelectMarker?.(m.id); }}/>;
        })}
      </div>
      <div className="analysisScrubberMeta">
        <span>{fmtClock(currentMs)} / {fmtClock(durationMs)}</span>
        <span>{markers.length} mốc phát hiện trên dòng thời gian</span>
      </div>
    </div>}

    <div className="analysisPlayerToolbar">
      <button type="button" className="secondary analysisPlayerSeek"
        disabled={origin===undefined||!hasTimestamp} onClick={seek}>
        <Crosshair size={15} aria-hidden="true"/>Về khung hình lỗi
      </button>
      <button type="button" className="secondary analysisPlayerSeek"
        disabled={!fit} onClick={captureSnapshot} title="Chụp khung hình hiện tại kèm lớp phát hiện AI (PNG)">
        <Camera size={15} aria-hidden="true"/>Chụp khung hình
      </button>
      {snapshotStatus && <span className="analysisSnapshotStatus" role="status">{snapshotStatus}</span>}
      {extraControls}
    </div>
  </>;
}
