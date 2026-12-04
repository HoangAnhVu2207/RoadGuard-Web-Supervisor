import {useEffect, useLayoutEffect, useRef, useState} from 'react';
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

export function AnalysisPlayer({src,detection,label,onError}:{
  src:string;detection?:DetectionFrame|null;label?:string;onError:()=>void;
}){
  const video=useRef<HTMLVideoElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const presentation=useRef<number|undefined>(undefined);
  const [origin,setOrigin]=useState<number>();
  const [pausedFrame,setPausedFrame]=useState<{mediaTime:number;currentTime:number}>();
  const [fit,setFit]=useState<{width:number;height:number}>();
  const timestampMs=detection?.timestampMs;
  const hasTimestamp=timestampMs!==undefined&&Number.isSafeInteger(timestampMs)&&timestampMs>=0;

  useLayoutEffect(()=>{
    const element=video.current!;
    function resize(){
      const {clientWidth,clientHeight,videoWidth,videoHeight}=element;
      if(!videoWidth||!videoHeight||!clientWidth||!clientHeight)return;
      const scale=Math.min(clientWidth/videoWidth,clientHeight/videoHeight);
      setFit({width:videoWidth*scale,height:videoHeight*scale});
    }
    function loaded(){
      if(!element.seeking && element.paused) setOrigin(time=>time??element.currentTime);
      resize();
      sync();
    }
    function sync(){
      const mediaTime=presentation.current;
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
    const syncEvents=['seeked','seeking','play','pause','ended','emptied'];
    for(const event of syncEvents)element.addEventListener(event,sync);
    element.addEventListener('loadeddata',loaded);
    element.addEventListener('resize',resize);
    if(typeof element.requestVideoFrameCallback==='function')callback=element.requestVideoFrameCallback(observeFrame);
    if(element.readyState>=2)loaded();
    return ()=>{
      if(callback)element.cancelVideoFrameCallback(callback);
      observer.disconnect();
      for(const event of syncEvents)element.removeEventListener(event,sync);
      element.removeEventListener('loadeddata',loaded);
      element.removeEventListener('resize',resize);
    };
  },[]);

  function seek(){
    const element=video.current;
    if(!element||origin===undefined||!hasTimestamp)return;
    // The result rounds PTS to milliseconds. Seek to the upper edge of that millisecond.
    const time=origin+(timestampMs+.5)/1000;
    if(!Number.isFinite(element.duration)||time>=element.duration)return;
    element.pause();
    if(element.currentTime!==time)element.currentTime=time;
  }
  useEffect(()=>{seek();},[origin,detection?.detectionId,timestampMs]);

  const box=detection?.boundingBox;
  const inFrame=origin!==undefined&&pausedFrame!==undefined&&timestampMs!==undefined
    && Math.round((pausedFrame.mediaTime-origin)*1000)===timestampMs
    && Math.abs((pausedFrame.currentTime-origin)*1000-timestampMs)<2;
  const showBox=inFrame&&fit&&validBox(box);
  useGSAP(()=>{
    if(showBox&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      gsap.from('.analysisPlayerBox',{opacity:.3,duration:.15,ease:'power1.out'});
    }
  },{scope:stage,dependencies:[showBox,detection?.detectionId],revertOnUpdate:true});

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
    <button type="button" className="secondary analysisPlayerSeek"
      disabled={origin===undefined||!hasTimestamp} onClick={seek}>
      <Crosshair size={16} aria-hidden="true"/>Về khung hình lỗi
    </button>
  </>;
}
