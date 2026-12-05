import {useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {Crosshair} from 'lucide-react';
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

type DetectionFrame={detectionId:string;timestampMs:number;boundingBox?:BoundingBox};
export type ScrubberMarker={id:string;timestampMs:number;confidence?:number;label:string;active:boolean};

function fmtClock(ms:number) {
  if (!Number.isFinite(ms) || ms < 0) return '00:00';
  const total = Math.floor(ms / 1000);
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

export function AnalysisPlayer({
  src, detection, label, onError,
  showOverlay = true, playbackRate = 1, pauseAtDetection = false,
  markers, onSelectMarker, extraControls,
}:{
  src:string;
  detection?:DetectionFrame|null;
  label?:string;
  onError:()=>void;
  showOverlay?:boolean;
  playbackRate?:number;
  pauseAtDetection?:boolean;
  markers?:ScrubberMarker[];
  onSelectMarker?:(id:string)=>void;
  extraControls?:ReactNode;
}){
  const video=useRef<HTMLVideoElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const presentation=useRef<number|undefined>(undefined);
  const lastPausedId=useRef<string>('');
  const [origin,setOrigin]=useState<number>();
  const [durationMs,setDurationMs]=useState(0);
  const [currentMs,setCurrentMs]=useState(0);
  const [pausedFrame,setPausedFrame]=useState<{mediaTime:number;currentTime:number}>();
  const [fit,setFit]=useState<{width:number;height:number}>();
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
    function loaded(){
      if(!element.seeking && element.paused) setOrigin(time=>time??element.currentTime);
      if(Number.isFinite(element.duration) && element.duration > 0) setDurationMs(Math.round(element.duration * 1000));
      resize();
      sync();
    }
    function sync(){
      const mediaTime=presentation.current;
      setCurrentMs(Math.max(0, Math.round(element.currentTime * 1000)));
      setPausedFrame(element.paused&&!element.seeking&&element.readyState>=2&&mediaTime!==undefined
        ?{mediaTime,currentTime:element.currentTime}:undefined);
    }
    let callback=0;
    function observeFrame(_:number,{mediaTime}:VideoFrameCallbackMetadata){
      presentation.current=mediaTime;
      if(element.paused)sync();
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
  },[]);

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

  const box=detection?.boundingBox;
  const inFrame=origin!==undefined&&pausedFrame!==undefined&&timestampMs!==undefined
    && Math.round((pausedFrame.mediaTime-origin)*1000)===timestampMs
    && Math.abs((pausedFrame.currentTime-origin)*1000-timestampMs)<2;
  const showBox=showOverlay&&inFrame&&fit&&validBox(box);
  useGSAP(()=>{
    if(showBox&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      gsap.from('.analysisPlayerBox',{opacity:.3,duration:.15,ease:'power1.out'});
    }
  },{scope:stage,dependencies:[showBox,detection?.detectionId],revertOnUpdate:true});

  const maxMs = durationMs || Math.max(1, ...(markers?.map(m => m.timestampMs) ?? [1]));

  return <>
    <div className="analysisPlayerStage" ref={stage}>
      <video ref={video} aria-label="Video khảo sát" controls playsInline preload="auto" src={src} onError={onError}/>
      {showBox&&<div className="analysisPlayerPicture" style={fit}>
        <svg className="analysisPlayerBox" aria-hidden="true" data-testid="video-detection-box"
          width="100%" height="100%" viewBox="0 0 1 1" preserveAspectRatio="none">
          <rect x={box.x} y={box.y} width={box.width} height={box.height} vectorEffect="non-scaling-stroke"/>
        </svg>
        {label&&<span className="analysisPlayerLabel" aria-hidden="true" data-testid="video-detection-label"
          data-side={box.y < .26 && box.x < .5 ? 'right' : 'left'}>
          {label}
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
      {extraControls}
    </div>
  </>;
}
