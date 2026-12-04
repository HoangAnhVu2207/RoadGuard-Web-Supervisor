import {useRef,useState} from 'react';
import {ArrowRight,MapPinned,MessageSquare} from 'lucide-react';
import {pages,request} from './http';
import {dateTime,useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {reasonLabel,statusLabel} from './labels';
import {workspaceHref} from './navigation';
import {useCardEntrance} from './motion';
import {EvidenceDialog} from '../components/EvidenceDialog/EvidenceDialog';
import './Records.scss';
import './Cases.scss';

type Case = {id:string; status:string; createdAt:string; reportIds:string[]; defectIds:string[]};
type Photo = {evidenceId:string; contentPath:string; capturedAt?:string; location?:{latitude:number|null; longitude:number|null; accuracyMeters:number|null}};
type Supplement = {id:string; description:string; receivedAt:string; evidence:Photo[]};
type Report = {reportId:string; description:string; receivedAt:string; reporterDisplayName:string; originalEvidence:Photo[]; supplements:Supplement[]};
type Routing = {decisionId:string; outcome:string; reason:string; decidedAt:string};
type Candidates = {missingReasons:string[]; candidates:{route:{routeVersionId:string;projectName?:string;roadSectionId:string};distanceMeters?:number;responsibility:string}[]};
type Source = {reportId:string;evidenceId?:string};
const responsibility: Record<string,string> = {MATCHED:'Thuộc phạm vi tuyến', OUTSIDE_SCOPE:'Ngoài phạm vi', UNKNOWN:'Chưa xác định phạm vi'};

export default function Cases({project,caseId}: {project:string;caseId?:string}) {
  return caseId ? <CaseDetail key={caseId} id={caseId}/> : <CaseList project={project}/>;
}

function CaseList({project}: {project:string}) {
  const scope = useRef<HTMLDivElement>(null);
  const state = useResource(project,signal => pages<Case>('/cases?'+new URLSearchParams({projectId:project,pageSize:'30'}),signal));
  useCardEntrance(scope,state.data);
  return <section className="stack cases">
    <header className="supFeatureTitle"><h1>Phản ánh</h1>{state.data && <p>{state.data.length} hồ sơ</p>}</header>
    <ResourceState state={state} loading="Đang tải hồ sơ phản ánh…"/>
    {state.data?.length === 0 && <EmptyState title="Chưa có hồ sơ phản ánh trong dự án."/>}
    <div className="recordGrid" ref={scope}>{state.data?.map(row => <article className="recordCard stack" key={row.id} data-card-enter>
      <header><h2><MessageSquare size={18} aria-hidden="true"/>Hồ sơ phản ánh</h2><StatusPill>{statusLabel(row.status)}</StatusPill></header>
      <div className="recordFacts"><ShortId value={row.id} label="mã hồ sơ"/><span>{row.reportIds.length} phản ánh</span><span>{dateTime(row.createdAt)}</span></div>
      <a className="secondary recordLink" href={workspaceHref(project,'cases/'+row.id)}>Mở hồ sơ <ArrowRight size={16} aria-hidden="true"/></a>
    </article>)}</div>
  </section>;
}

function CaseDetail({id}: {id:string}) {
  const root = '/cases/'+id;
  const record = useResource(root,signal => request<Case>(root,{signal}));
  const reports = useResource(root+'/reports',signal => pages<Report>(root+'/reports',signal));
  const decisions = useResource(root+'/routing-decisions',signal => pages<Routing>(root+'/routing-decisions',signal));
  const [source,setSource] = useState<Source>();
  return <section className="stack cases caseDetail">
    <header className="supFeatureTitle"><h1>Hồ sơ phản ánh</h1>
      {record.data && <div className="recordFacts"><StatusPill>{statusLabel(record.data.status)}</StatusPill>
        <ShortId value={id} label="mã hồ sơ"/><span>Tiếp nhận {dateTime(record.data.createdAt)}</span></div>}
    </header>
    <ResourceState state={record} loading="Đang tải hồ sơ phản ánh…"/>
    <ResourceState state={reports} loading="Đang tải các phản ánh…"/>
    {reports.data?.length === 0 && <EmptyState title="Chưa có phản ánh trong hồ sơ này."/>}
    {reports.data?.map(report => <article className="recordCard stack" key={report.reportId}>
      <header><h2>{report.reporterDisplayName || 'Người phản ánh'}</h2><ShortId value={report.reportId} label="mã phản ánh"/></header>
      <p>{report.description}</p><small className="recordFacts">Tiếp nhận {dateTime(report.receivedAt)}</small>
      <button className="secondary recordLink" onClick={() => setSource({reportId:report.reportId})}>
        <MapPinned size={16} aria-hidden="true"/>Xem ứng viên định tuyến
      </button>
      <ReportPhotos title="Ảnh gốc" photos={report.originalEvidence} caseId={id} reportId={report.reportId}
        choose={evidenceId => setSource({reportId:report.reportId,evidenceId})}/>
      {report.supplements.map(entry => <section className="caseSupplement" key={entry.id}>
        <p><strong>{entry.description}</strong></p><p className="recordFacts">Tiếp nhận {dateTime(entry.receivedAt)}</p>
        <ReportPhotos title="Ảnh bổ sung" photos={entry.evidence} caseId={id} reportId={report.reportId}
          choose={evidenceId => setSource({reportId:report.reportId,evidenceId})}/>
      </section>)}
      {source?.reportId === report.reportId && <RoutingCandidates root={root} source={source}/>}
    </article>)}
    <section className="panel stack">
      <h2>Lịch sử định tuyến</h2>
      <ResourceState state={decisions} loading="Đang tải lịch sử định tuyến…"/>
      {decisions.data?.length === 0 && <EmptyState title="Chưa có quyết định định tuyến."/>}
      {decisions.data?.map(row => <p key={row.decisionId}>{dateTime(row.decidedAt)} · {statusLabel(row.outcome)}{row.reason && ' · '+row.reason}</p>)}
    </section>
  </section>;
}

function ReportPhotos({title,photos,caseId,reportId,choose}: {title:string;photos:Photo[];caseId:string;reportId:string;choose:(id:string)=>void}) {
  const [large,setLarge] = useState<string>();
  return <section className="casePhotoGroup">
    <h3>{title}</h3>
    {photos.length === 0 && <p className="recordFacts">Chưa có ảnh.</p>}
    <div className="recordPhotos">{photos.map(photo => {
      const expected = '/api/v1/cases/'+caseId+'/reports/'+reportId+'/evidence/'+photo.evidenceId+'/content';
      const coordinates = photo.location;
      return <figure className="casePhoto" key={photo.evidenceId}>
        {photo.contentPath === expected
          ? <button type="button" className="caseImageButton" aria-label={'Mở '+title.toLowerCase()} onClick={() => setLarge(expected)}>
              <img src={expected} loading="lazy" alt={title}/>
            </button> : <p className="recordFacts">Ảnh chưa mở được.</p>}
        <figcaption>{dateTime(photo.capturedAt)} · {coordinates?.latitude != null && coordinates.longitude != null
          ? coordinates.latitude+', '+coordinates.longitude : 'Chưa có GPS ảnh'}</figcaption>
        <button className="secondary" onClick={() => choose(photo.evidenceId)}>Đối chiếu theo ảnh</button>
      </figure>;
    })}</div>
    {large && <EvidenceDialog title={title} onClose={() => setLarge(undefined)}><img src={large} alt={title}/></EvidenceDialog>}
  </section>;
}

function RoutingCandidates({root,source}: {root:string;source:Source}) {
  const query = new URLSearchParams({reportId:source.reportId});
  if (source.evidenceId) query.set('evidenceId',source.evidenceId);
  const path = root+'/routing-candidates?'+query;
  const state = useResource(path,signal => request<Candidates>(path,{signal}));
  return <section className="caseCandidates" aria-label="Ứng viên định tuyến">
    <h3>Ứng viên định tuyến</h3>
    <div aria-live="polite"><ResourceState state={state} loading="Đang đối chiếu với tim tuyến…"/></div>
    {state.data?.missingReasons.map(reason => <p className="recordFacts" key={reason}>{reasonLabel(reason)}</p>)}
    {state.data?.candidates.length === 0 && <EmptyState title="Chưa tìm được tuyến phù hợp."/>}
    {state.data?.candidates.map(row => <article key={row.route.routeVersionId}>
      <h4>{row.route.projectName || 'Đoạn tuyến'}</h4>
      <div className="recordFacts">
        <ShortId value={row.route.roadSectionId} label="mã đoạn"/>
        <span title={row.responsibility}>{responsibility[row.responsibility] ?? 'Chưa xác định trách nhiệm'}</span>
        <span>{typeof row.distanceMeters === 'number' ? Math.round(row.distanceMeters)+' m' : 'Chưa có khoảng cách'}</span>
      </div>
    </article>)}
  </section>;
}
