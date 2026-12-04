import {useState} from 'react';
import {pages,request} from './http';
import {dateTime,message,useResource} from './resource';
import './Records.scss';

type Case = {id:string; status:string; createdAt:string; reportIds:string[]; defectIds:string[]};
type Photo = {evidenceId:string; contentPath:string; capturedAt?:string; location?:{latitude:number|null; longitude:number|null; accuracyMeters:number|null}};
type Supplement = {id:string; description:string; receivedAt:string; evidence:Photo[]};
type Report = {reportId:string; description:string; receivedAt:string; reporterDisplayName:string; originalEvidence:Photo[]; supplements:Supplement[]};
type Routing = {decisionId:string; outcome:string; reason:string; decidedAt:string};
type Candidates = {missingReasons:string[]; candidates:{route:{routeVersionId:string;projectName?:string;roadSectionId:string};distanceMeters?:number;responsibility:string}[]};

export default function Cases({project,caseId}:{project:string;caseId?:string}){
  return caseId ? <CaseDetail key={caseId} project={project} id={caseId}/> : <CaseList project={project}/>;
}

function CaseList({project}:{project:string}){
  const state=useResource(project,signal=>pages<Case>('/cases?'+new URLSearchParams({projectId:project,pageSize:'30'}),signal));
  return <section className="panel stack"><h1>Phản ánh</h1>
    {message(state)&&<p role="status">{message(state)}</p>}
    {state.data?.length===0&&<p>Chưa có hồ sơ phản ánh trong dự án.</p>}
    {state.data?.map(row=><a key={row.id} className="rowbtn" href={'#/'+project+'/cases/'+row.id}>Hồ sơ {row.id.slice(0,8)}
      <small>{row.status} · {row.reportIds.length} phản ánh · {dateTime(row.createdAt)}</small>
    </a>)}
  </section>;
}

function CaseDetail({project,id}:{project:string;id:string}){
  const root='/cases/'+id;
  const record=useResource(root,signal=>request<Case>(root,{signal}));
  const reports=useResource(root+'/reports',signal=>pages<Report>(root+'/reports',signal));
  const decisions=useResource(root+'/routing-decisions',signal=>pages<Routing>(root+'/routing-decisions',signal));
  const [source,setSource]=useState<{reportId:string;evidenceId?:string}>();
  return <section className="panel stack"><a href={'#/'+project+'/cases'}>← Phản ánh</a><h1>Hồ sơ phản ánh</h1>
    {message(record)&&<p role="status">{message(record)}</p>}
    {record.data&&<p>{record.data.status} · tiếp nhận {dateTime(record.data.createdAt)}</p>}
    {message(reports)&&<p role="status">{message(reports)}</p>}
    {reports.data?.length===0&&<p>Chưa có phản ánh trong hồ sơ này.</p>}
    {reports.data?.map(report=><article className="recordCard stack" key={report.reportId}>
      <h2>{report.reporterDisplayName}</h2>
      <p>{report.description}</p><small>Tiếp nhận {dateTime(report.receivedAt)} · {report.reportId}</small>
      <button className="secondary" onClick={()=>setSource({reportId:report.reportId})}>Xem ứng viên định tuyến</button>
      <ReportPhotos title="Ảnh gốc" photos={report.originalEvidence} caseId={id} reportId={report.reportId} choose={evidenceId=>setSource({reportId:report.reportId,evidenceId})}/>
      {report.supplements.map(entry=><section key={entry.id}>
        <p>{entry.description} · {dateTime(entry.receivedAt)}</p>
        <ReportPhotos title="Ảnh bổ sung" photos={entry.evidence} caseId={id} reportId={report.reportId} choose={evidenceId=>setSource({reportId:report.reportId,evidenceId})}/>
      </section>)}
      {source?.reportId===report.reportId&&<RoutingCandidates root={root} source={source}/>}
    </article>)}
    <h2>Lịch sử định tuyến</h2>{message(decisions)&&<p role="status">{message(decisions)}</p>}
    {decisions.data?.length===0&&<p>Chưa có quyết định định tuyến.</p>}
    {decisions.data?.map(row=><p key={row.decisionId}>{dateTime(row.decidedAt)} · {row.outcome} · {row.reason}</p>)}
  </section>;
}

function ReportPhotos({title,photos,caseId,reportId,choose}:{title:string;photos:Photo[];caseId:string;reportId:string;choose:(id:string)=>void}){
  return <section><h3>{title}</h3>
    {photos.length===0&&<p>Chưa có ảnh.</p>}
    <div className="recordPhotos">{photos.map(photo=>{
      const expected='/api/v1/cases/'+caseId+'/reports/'+reportId+'/evidence/'+photo.evidenceId+'/content';
      const coordinates=photo.location;
      return <figure key={photo.evidenceId}>
        {photo.contentPath===expected ? <a href={expected} target="_blank" rel="noreferrer"><img src={expected} loading="lazy" alt={title}/></a> : <p>Ảnh chưa mở được.</p>}
        <figcaption>{dateTime(photo.capturedAt)} · {coordinates?.latitude!=null&&coordinates.longitude!=null ? coordinates.latitude+', '+coordinates.longitude : 'Chưa có GPS'}</figcaption>
        <button className="secondary" onClick={()=>choose(photo.evidenceId)}>Đối chiếu theo ảnh</button>
      </figure>;
    })}</div>
  </section>;
}

function RoutingCandidates({root,source}:{root:string;source:{reportId:string;evidenceId?:string}}){
  const query=new URLSearchParams({reportId:source.reportId});
  if(source.evidenceId)query.set('evidenceId',source.evidenceId);
  const path=root+'/routing-candidates?'+query;
  const state=useResource(path,signal=>request<Candidates>(path,{signal}));
  return <section aria-label="Ứng viên định tuyến">
    <h3>Ứng viên định tuyến</h3>
    {message(state)&&<p role="status">{message(state)}</p>}
    {state.data?.candidates.length===0&&<p>Chưa tìm được ứng viên.</p>}
    {state.data?.candidates.map(row=><p key={row.route.routeVersionId}>{row.route.projectName??row.route.roadSectionId} · {row.responsibility} · {typeof row.distanceMeters==='number'?Math.round(row.distanceMeters)+' m':'Chưa có khoảng cách'}</p>)}
  </section>;
}
