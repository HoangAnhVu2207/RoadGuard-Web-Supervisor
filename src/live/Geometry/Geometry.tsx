import {lazy,Suspense,useMemo,useRef,useState,type CSSProperties} from 'react';
import {ChevronRight, Eye, MapPin, RefreshCw, Route, Search} from 'lucide-react';
import {geometry,decideRoute,loadPavementLayouts,previewRouteDraft,segmentColors,segmentSet,validArea,validLine,type RoutePreviewResult,type Segment} from './geometry.api';
import {useResource} from '../core/resource';
import {EmptyState,LoadingState,ResourceState} from '../shared/ResourceState/ResourceState';
import {ReadOnlyBanner,ShortId,StatusPill} from '../shared/RecordMeta/RecordMeta';
import {cleanRouteName,formatDistance,reasonLabel,statusLabel} from '../core/labels';
import {errorText} from '../core/http';
import {usePreviewConfig} from '../core/preview';
import './Geometry.scss';

const RouteMap=lazy(()=>import('../shared/RouteMap/RouteMap'));
const noSegments:Segment[]=[];
function station(meters:number|null){
 if(meters==null||!Number.isFinite(meters))return '—';
 const rounded=Math.round(Math.abs(meters));
 return (meters<0?'−':'')+Math.floor(rounded/1000)+'+'+String(rounded%1000).padStart(3,'0');
}
const decisions: Record<string,string> = {
  SUBMITTED: 'Chờ giám sát duyệt', CONFIRMED: 'Đã xác nhận', REJECTED: 'Đã trả về quản lý dự án',
  DRAFT: 'Bản nháp', CHANGES_REQUESTED: 'Yêu cầu chỉnh sửa',
};

export function Geometry({project}:{project:string}){
 const {capabilities}=usePreviewConfig();
 const [refresh,setRefresh]=useState(0),[selected,setSelected]=useState(''),[chosenSet,setChosenSet]=useState('');
 const [segQuery,setSegQuery]=useState('');
 const [reason,setReason]=useState(''),[date,setDate]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [previewResult,setPreviewResult]=useState<RoutePreviewResult|null>(null);
 const [previewBusy,setPreviewBusy]=useState(false);
 const command=useRef<{signature:string;key:string}>(undefined);
 const state=useResource(project+'/'+refresh,signal=>geometry(project,signal)),data=state.data;
 const routePath=data?.routePath;
 const setId=(data?.sets.find(set=>set.id===chosenSet)??data?.sets[0])?.id;
 const routeVersionId=data?.submission.confirmedRouteVersionId;
 const roadSectionId=data?.submission.roadSectionId;
 const result=useResource(project+'/'+(routeVersionId??'none')+'/'+(setId??'none')+'/'+refresh,
   signal=>routePath&&setId&&routeVersionId&&roadSectionId
     ?segmentSet(project,roadSectionId,routeVersionId,routePath,setId,signal):Promise.resolve(null));
 const pavement=useResource(project+'/pavement/'+(setId??'none')+'/'+refresh,
   signal=>routePath&&setId?loadPavementLayouts(project,routePath,setId,signal):Promise.resolve([]));
 const pavementGeoJson=useMemo(()=>{
   const features:unknown[]=[];
   for(const layout of pavement.data??[]){
     if(Array.isArray(layout.slabsGeoJson?.features)) features.push(...layout.slabsGeoJson.features);
     if(Array.isArray(layout.jointsGeoJson?.features)) features.push(...layout.jointsGeoJson.features);
     if(Array.isArray(layout.geoJson?.features)) features.push(...layout.geoJson.features);
   }
   return features.length?{type:'FeatureCollection' as const,features}:undefined;
 },[pavement.data]);
 const segments=result.data?.segments??noSegments;
 const current=segments.find(s=>s.id===selected);
 const totalLengthMeters = segments.reduce((sum, s) => {
   if (s.startStationMeters != null && s.endStationMeters != null) return sum + Math.abs(s.endStationMeters - s.startStationMeters);
   return sum;
 }, 0);
 const filteredSegments = segQuery.trim()
   ? segments.filter(s => `đoạn ${s.sequence} ${station(s.startStationMeters)} ${station(s.endStationMeters)}`.toLowerCase().includes(segQuery.trim().toLowerCase()))
   : segments;

 async function runPreview(){
   if(!data||previewBusy)return;
   setPreviewBusy(true);setNotice('');
   try {
     const res=await previewRouteDraft(project,data.submission.draftId,data.draft.version,reason.trim(),date,data.submission.roadSectionId);
     setPreviewResult(res);
     setNotice('Đã tạo bản xem trước quyết định.');
   } catch(e) {setNotice(errorText(e));}
   finally {setPreviewBusy(false);}
 }

 async function decide(action:'confirm'|'reject'){
   if(!data||busy)return;
   if (action==='confirm' && !data.readiness?.ready) return;
   const note=reason.trim();
   const signature=JSON.stringify([data.draft.version,action,note,date]);
   if(command.current?.signature!==signature)command.current={signature,key:crypto.randomUUID()};
   setBusy(true);setNotice('');
   try {
     await decideRoute(project,data.submission.draftId,data.draft.version,action,note,date,command.current.key);
     setNotice(action==='confirm'?'Đã xác nhận tim tuyến.':'Đã trả lại tim tuyến.');
   } catch(e) {setNotice(errorText(e));}
   finally {setRefresh(v=>v+1);setBusy(false);}
 }
 const packetRoute=result.data?.route;
 const mapLine=validLine(packetRoute?.wgs84Centerline)?packetRoute.wgs84Centerline:data?.line;
 const widthProfile=packetRoute?packetRoute.widthProfile??[]:data?.widthProfile;
 const sampleOnly=data?.sampleOnly||packetRoute?.sampleOnly;
 const geometryWarning=result.data?.warning??data?.routeWarning;
 const hasMappedSegments=segments.some(({wgs84Geometry})=>validLine(wgs84Geometry)||validArea(wgs84Geometry));
 const checkingPackage=Boolean(setId&&result.data===undefined&&!result.error);
 const canDraw=!checkingPackage&&!sampleOnly&&!geometryWarning&&(validLine(mapLine)||hasMappedSegments);
 const draftStatus = data?.draft.status.toUpperCase() ?? '';
 const statusTone = draftStatus === 'CONFIRMED' ? 'ok' : draftStatus === 'SUBMITTED' ? 'wait' : draftStatus === 'REJECTED' ? 'issue' : 'neutral';

 return <section className="stack routeReview">
   <div className="routeSummary">
     <h1>Tuyến và đoạn</h1>
     <button className="secondary" onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={16} aria-hidden="true"/>Tải lại bản trình</button>
   </div>
   <ResourceState state={state} loading="Đang tải bản trình tim tuyến…"/>
   {data===null&&<EmptyState title="Chưa có bản trình tim tuyến.">
     Bản trình sẽ xuất hiện sau khi quản lý dự án nộp tim tuyến.
   </EmptyState>}
   {notice&&<p role="status">{notice}</p>}
   {data&&<>
     {draftStatus === 'SUBMITTED' && !capabilities.decideRoadGeometry && <ReadOnlyBanner
       note="Bản trình tim tuyến đang chờ giám sát duyệt. Môi trường hiện tại đang ở chế độ chỉ đọc nên chưa bật nút xác nhận hoặc trả lại."/>}
     <div className="panel routeSummary routeIdentity">
       <h2><Route size={21} aria-hidden="true"/>{cleanRouteName(data.draft.roadName||data.draft.roadCode)}</h2>
       <div className="routeIdentityFacts">
         {totalLengthMeters > 0 && <span className="routeLengthPill">Tổng chiều dài · {formatDistance(totalLengthMeters)}</span>}
         <StatusPill tone={statusTone}>{decisions[draftStatus] ?? statusLabel(data.draft.status)}</StatusPill>
         <ShortId value={data.submission.draftId} label="mã bản trình" compact/>
       </div>
     </div>
     <div className="routeReviewGrid" data-route-version={routeVersionId} data-segment-set={setId}>
      <article className="panel routePanel stack">
       <h3><MapPin size={17} aria-hidden="true"/>{routePath?'Bản đồ tuyến đã xác nhận':'Bản đồ tim tuyến đang trình'}</h3>
       {canDraw?<Suspense fallback={<LoadingState label="Đang tải bản đồ…"/>}><RouteMap project={project} line={mapLine} segments={segments} widthProfile={widthProfile} pavementGeoJson={pavementGeoJson} selected={current?.id??''} onSelect={setSelected}/></Suspense>
        :checkingPackage
          ? <ResourceState state={result} loading="Đang tải vị trí các đoạn…"/>
          : <EmptyState title={geometryWarning??(sampleOnly?'Tuyến đang dùng hình học minh họa.':'Chưa có tọa độ WGS84.')}>
            {segments.length>0 ? 'Bạn vẫn có thể xem các đoạn theo lý trình.' : 'Bản đồ sẽ hiển thị khi có dữ liệu vị trí phù hợp.'}
          </EmptyState>}
       {canDraw&&current&&!validLine(current.wgs84Geometry)&&!validArea(current.wgs84Geometry)&&
         <p role="status">Chưa có tọa độ WGS84 cho đoạn {current.sequence}.</p>}
       {data.readiness&&<details className="routeReadiness"><summary>{data.readiness.ready?'Đủ điều kiện trình duyệt':'Cần kiểm tra dữ liệu tim tuyến'}</summary>
        <p>Kiểm tra hệ tọa độ · {statusLabel(data.readiness.crsStatus)}</p>
        {[...new Set([...data.readiness.missingFields,...data.readiness.errors,...data.readiness.warnings])].map(issue=><p key={issue} title={issue}>{reasonLabel(issue)}</p>)}
       </details>}
      </article>
      <aside className="panel routeSegments" aria-label="Các đoạn đường">
       <div className="routeSegmentsHead">
         <h3>Đoạn đã công bố <span>{segments.length}</span></h3>
         {totalLengthMeters > 0 && <p className="routeSegSummary">{formatDistance(totalLengthMeters)} · Màu viền phân biệt đoạn liên tiếp trên bản đồ</p>}
       </div>
       {data.sets.length>1&&<label>Bộ đoạn<select value={setId} onChange={event=>{setChosenSet(event.target.value);setSelected('');}}>
         {data.sets.map(set=><option value={set.id} key={set.id}>#{set.id.slice(0,4)}</option>)}</select></label>}
       {setId&&<ResourceState state={result} loading="Đang tải bộ đoạn…"/>}
       {(!setId || result.data?.segments.length===0)&&<EmptyState title="Tuyến chưa có bộ đoạn công bố."/>}
       {segments.length>0&&<>
         {segments.length > 5 && <label className="routeSegSearch">
           <Search size={14} aria-hidden="true"/>
           <input type="search" value={segQuery} onChange={e => setSegQuery(e.target.value)} placeholder="Lọc theo số đoạn hoặc lý trình…" aria-label="Lọc đoạn"/>
         </label>}
         <p className="sub segmentSelection" aria-live="polite">{current?'Đang xem đoạn '+current.sequence+' · Km '+station(current.startStationMeters)+' đến Km '+station(current.endStationMeters):'Chọn một đoạn để đối chiếu trên bản đồ.'}</p>
         <div className="segmentRuler" role="group" aria-label="Thước đoạn tuyến">
           {segments.map((segment, index) => <button key={segment.id} type="button"
             className="segmentRulerBar"
             aria-label={'Chọn đoạn ' + segment.sequence + ' trên thước'}
             aria-pressed={current?.id === segment.id}
             title={`Đoạn ${segment.sequence} · Km ${station(segment.startStationMeters)} – ${station(segment.endStationMeters)}`}
             style={{'--segment-color': segmentColors[index % segmentColors.length]} as CSSProperties}
             onClick={() => setSelected(segment.id)}/>)}
         </div>
         <div className="segmentList">{filteredSegments.map((segment)=>{
           const colorIndex = segments.findIndex(s => s.id === segment.id);
           return <button type="button" key={segment.id} aria-pressed={current?.id===segment.id}
             style={{'--segment-color':segmentColors[colorIndex%segmentColors.length]} as CSSProperties}
             onClick={()=>setSelected(segment.id)}>
             <span><strong>Đoạn {segment.sequence}</strong><small> · Km {station(segment.startStationMeters)} – {station(segment.endStationMeters)}</small></span>
             <ChevronRight size={16} aria-hidden="true"/>
           </button>;
         })}</div>
       </>}
      </aside>
     </div>
     {capabilities.decideRoadGeometry&&data.draft.status==='SUBMITTED'&&<div className="panel routeForm">
       <h2>Quyết định bản trình</h2>
       <label>Ngày hiệu lực<input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label>
       <label>Lý do quyết định<input value={reason} onChange={event=>setReason(event.target.value)}/></label>
       {previewResult&&<div className="routePreviewBox">
         <strong>Bản xem trước quyết định</strong>
         {previewResult.summary&&<p>{previewResult.summary}</p>}
         {previewResult.effectiveFrom&&<p>Hiệu lực dự kiến: {previewResult.effectiveFrom}</p>}
         {previewResult.warnings?.map(w=><p key={w}>{reasonLabel(w)}</p>)}
         {previewResult.errors?.map(e=><p key={e}>{reasonLabel(e)}</p>)}
       </div>}
       <div className="actions">
         <button className="secondary" type="button" disabled={previewBusy||busy} onClick={()=>void runPreview()}>
           <Eye size={15} aria-hidden="true"/>{previewBusy?'Đang xem trước…':'Xem trước quyết định'}
         </button>
         <button className="primary" disabled={busy||!date||!reason.trim()||!data.readiness?.ready} onClick={()=>void decide('confirm')}>Xác nhận tim tuyến</button>
         <button className="secondary" disabled={busy||!reason.trim()} onClick={()=>void decide('reject')}>Trả lại quản lý dự án</button>
       </div>
     </div>}
   </>}
 </section>;
}
