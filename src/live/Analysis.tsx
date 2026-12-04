import {lazy,Suspense, useState} from 'react';
import {MapPin} from 'lucide-react';
import {request,pages} from './http';
import {projectRoot} from './schedule';
import {useResource,message} from './resource';
import {DatasetCoverageView} from './Coverage';
import {EvidenceDialog} from '../components/EvidenceDialog/EvidenceDialog';
import {AnalysisPlayer,validBox,type BoundingBox} from './AnalysisPlayer';
import './Analysis.scss';

const PositionMap = lazy(() => import('./RouteMap'));
const defectNames:Record<string,string>={
 POTHOLE:'Ổ gà', ALLIGATOR_CRACK:'Nứt da cá sấu', LONGITUDINAL_CRACK:'Nứt dọc mặt đường',
 OBLIQUE_CRACK:'Nứt xiên mặt đường', TRANSVERSE_CRACK:'Nứt ngang mặt đường', REPAIR_PATCH:'Vết vá', SURFACE:'Bề mặt đường',
};
const defectName=(code:string)=>defectNames[code]??'Phát hiện';
type Work={workId:string,sourceVideoFileId:string,jobId:string,currentAttemptId:string,state:string,errorCode?:string};
type Detection={detectionId:string,frameFileId:string,typeCode:string,timestampMs?:number};
type Candidate=Detection&{projectId:string,jobId:string,runId:string,attemptId:string,sourceVideoFileId:string,timestampMs:number,confidence:number,boundingBox?:BoundingBox};
type Track={workId:string,attemptId:string,sourceVideoFileId:string,positionMeaning:string,measuredTelemetryStatus:string,intervals:{startMs:number,endMs:number,latitude:number,longitude:number}[]};
async function works(project:string,dataset:string,signal:AbortSignal){
 const ds=await request<{projectId:string}>('/datasets/'+dataset,{signal});
 if(ds.projectId!==project)throw Error('Lượt nộp thuộc dự án khác.');
 return pages<Work>(projectRoot(project)+'/ai-videos?datasetId='+dataset,signal);
}
function coordinates(track:Track|undefined,c:Candidate):{text:string; position?:[number,number]}{
 if(track?.workId!==c.runId || track.attemptId!==c.attemptId || track.sourceVideoFileId!==c.sourceVideoFileId ||
 track.positionMeaning!=='DRONE_REFERENCE_NOT_GROUND_LOCATION' || !['PAIRED_SRT','EMBEDDED_SRT','EXTERNAL_SRT'].includes(track.measuredTelemetryStatus))return {text:'Chưa có GPS đo được cho lượt này'};
 const cue=track.intervals?.find(row=>row.startMs<=c.timestampMs&&row.endMs>c.timestampMs);
 if(!cue||!Number.isFinite(cue.latitude)||Math.abs(cue.latitude)>90||!Number.isFinite(cue.longitude)||Math.abs(cue.longitude)>180)return {text:'Chưa có GPS tại khung hình'};
 return {text:cue.latitude.toFixed(6)+', '+cue.longitude.toFixed(6), position:[cue.longitude,cue.latitude]};
}
export function Analysis({project,dataset,workId}:{project:string,dataset:string,workId?:string}){
 const list=useResource(project+dataset,s=>works(project,dataset,s));
 const work=list.data?.find(w=>w.workId===workId);
 if(work)return <Player key={work.workId+'/'+work.currentAttemptId} project={project} work={work}/>;
 return <section className="panel stack"><h1>Lượt phân tích video</h1>{message(list)&&<p role="status">{message(list)}</p>}
 {workId&&list.data?<p>Lượt phân tích không thuộc lần nộp đã chọn.</p>:list.data?.map(w=><a className="rowbtn" key={w.workId} href={'#/'+project+'/dataset/'+dataset+'/'+w.workId}>Xem lượt phân tích · {w.workId.slice(0,8)} · {w.state} {w.errorCode}</a>)}
 {list.data?.length===0&&<p>Chưa có lượt phân tích cho video đã nộp.</p>}
 {list.data&&!workId&&<DatasetCoverageView key={dataset} dataset={dataset}/>}</section>;
}
function Player({project,work}:{project:string,work:Work}){
 const root=projectRoot(project),[index,setIndex]=useState(0),[imgError,setImgError]=useState('');
 const [videoError,setVideoError]=useState(false);
 const [large,setLarge]=useState(false);
 const [showMap,setShowMap]=useState(false);
 const preview=useResource(work.sourceVideoFileId,s=>request<{status:string,contentPath?:string,errorCode?:string}>('/files/'+work.sourceVideoFileId+'/preview',{signal:s}));
 const offset=Math.floor(index/50)*50;
 const track=useResource(work.workId,s=>request<Track>(root+'/ai-videos/'+work.workId+'/telemetry',{signal:s}));
 const page=useResource(work.jobId+'/'+offset,async signal=>{
  if(work.state!=='Ingested')return {items:[] as Detection[],hasMore:false};
  const result=await request<{jobId:string,attemptId:string,items:Detection[],hasMore:boolean}>(root+'/ai-jobs/'+work.jobId+'/detections?offset='+offset+'&limit=50',{signal});
  if(result.jobId!==work.jobId||result.attemptId!==work.currentAttemptId)throw Error('Lượt phân tích đã thay đổi. Hãy mở lại video.');
  return result;
 });
 const row=page.data?.items[index-offset];
 const candidate=useResource(row?.detectionId||'empty',async signal=>{
   if(!row)return null;
   const c=await request<Candidate>(root+'/ai-candidates/'+row.detectionId,{signal});
   if(c.detectionId!==row.detectionId||c.projectId!==project||c.frameFileId!==row.frameFileId||c.sourceVideoFileId!==work.sourceVideoFileId||c.attemptId!==work.currentAttemptId||c.jobId!==work.jobId)throw Error('Nguồn ảnh và lượt phân tích không khớp.');
   return c;
 });const c=candidate.data;
 const gps=c?coordinates(track.data,c):null;
 const box=c?.boundingBox;
 const confidence=c&&Number.isFinite(c.confidence)?(100*c.confidence).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%':'';
 const playable=!videoError&&preview.data?.status==='READY'&&preview.data.contentPath==='/api/v1/files/'+work.sourceVideoFileId+'/preview/content';
 function frame(source:Candidate,alt:string){
  return <div className="sourceFrame"><img data-detection={source.detectionId} src={'/api/v1/files/'+source.frameFileId+'/content'} alt={alt} onError={()=>setImgError(source.detectionId)}/>
   {validBox(box)&&imgError!==source.detectionId&&<i aria-hidden="true" style={{left:100*box.x+'%',top:100*box.y+'%',width:100*box.width+'%',height:100*box.height+'%'}}/>}</div>;
 }
 return <section className="stack panel">
  <div className="analysisHead"><h1>Video khảo sát</h1><p>Lượt {work.workId.slice(0,8)} · {work.state} {work.errorCode}</p></div>
  <div className="analysisGrid">
   <div className="analysisVideo">
    {playable?<AnalysisPlayer src={preview.data!.contentPath!} detection={c} label={c?[defectName(c.typeCode),confidence].filter(Boolean).join(' · '):undefined} onError={()=>setVideoError(true)}/>
     :<div className="analysisPlaceholder">
       <p role="status">{videoError?'Không phát được video.':message(preview)||(preview.data?.status==='PENDING'?'Đang chuẩn bị bản xem video.':'Bản xem video chưa sẵn sàng.')}</p>
       {c&&frame(c,'Ảnh phát hiện AI')}
     </div>}
   </div>
   <aside className="analysisEvidence analysisDetections" aria-label="Danh sách phát hiện AI">
    <h2>Phát hiện AI</h2>
    <div className="analysisNav">
     <button className="secondary" disabled={!index} onClick={()=>setIndex(i=>i-1)}>← Lỗi trước</button>
     <strong>{row?'Lỗi '+(index+1):'—'}</strong>
     <button className="secondary" disabled={!page.data||(!page.data.hasMore&&index-offset+1>=page.data.items.length)} onClick={()=>setIndex(i=>i+1)}>Lỗi sau →</button>
    </div>
    {message(page)&&<p role="status">{message(page)}</p>}{page.data?.items.length===0&&<p>{work.state==='Ingested'?'Không có phát hiện.':'Lượt này chưa có kết quả.'}</p>}
    {row&&message(candidate)&&<p role="status">{message(candidate)}</p>}
    {c&&<p>{defectName(c.typeCode)} · {Number.isFinite(c.timestampMs)?(c.timestampMs/1000).toLocaleString('vi-VN')+' giây':'Chưa có mốc'}{confidence&&' · Độ tin cậy '+confidence}</p>}
    {Boolean(page.data?.items.length)&&<div className="analysisList">
     {page.data?.items.map((item,i)=><button className="secondary" type="button" key={item.detectionId} aria-pressed={index===offset+i} onClick={()=>setIndex(offset+i)}>
      <span>Lỗi {offset+i+1}</span><small>{defectName(item.typeCode)}</small>
     </button>)}
    </div>}
   </aside>
    {c&&<article className="analysisEvidence analysisProof">
     <div className="analysisHead"><h2>Minh chứng phát hiện</h2>
      <button type="button" className="secondary" disabled={imgError===c.detectionId} onClick={()=>setLarge(true)}>Mở ảnh lớn</button></div>
     {imgError===c.detectionId&&<p role="status">Không tải được ảnh minh chứng.</p>}
     <p>GPS drone · {message(track)||gps?.text}</p>
     {gps?.position&&<>
       <button className="secondary analysisMapToggle" type="button" aria-expanded={showMap} onClick={()=>setShowMap(value=>!value)}>
         <MapPin size={17} aria-hidden="true"/>{showMap?'Đóng bản đồ':'Xem vị trí drone trên bản đồ'}
       </button>
       {showMap&&<Suspense fallback={<p role="status">Đang tải bản đồ…</p>}><PositionMap position={gps.position}/></Suspense>}
     </>}
    </article>}
  </div>
  {large&&c&&<EvidenceDialog title="Ảnh phát hiện AI" onClose={()=>setLarge(false)}>
   {frame(c,'Ảnh phát hiện AI phóng lớn')}
  </EvidenceDialog>}
 </section>;
}
