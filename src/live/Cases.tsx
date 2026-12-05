import {useRef, useState, type FormEvent} from 'react';
import {ArrowRight, ImageOff, MapPinned, MessageSquare} from 'lucide-react';
import {pages, request, writeJson} from './http';
import {dateTime, useResource} from './resource';
import {EmptyState, ResourceState} from './ResourceState';
import {ShortId, StatusPill} from './RecordMeta';
import {statusLabel} from './labels';
import {workspaceHref} from './navigation';
import {useCardEntrance} from './motion';
import {usePreviewConfig} from './preview';
import {useCheckedCommand} from './useCheckedCommand';
import {routingReason, unassigned, type CaseRecord, type CaseReport, type EvidenceSource, type Photo, type RoutingCandidates,
  type RoutingDecision, type RoutingReply} from './cases.api';
import {EvidenceDialog} from '../components/EvidenceDialog/EvidenceDialog';
import './Records.scss';
import './Cases.scss';

const caseStatuses: Record<string,string> = {
  UNASSIGNED:'Chưa gán dự án', OPEN:'Đang xác minh', AWAITING_EVIDENCE:'Chờ minh chứng',
  CONCLUDED:'Đã kết luận', LINKED:'Đã liên kết',
};
const locationSources: Record<string,string> = {EXIF:'Dữ liệu EXIF', CAPTURE:'Thiết bị lúc chụp', MANUAL:'Người phản ánh nhập'};
const decisions: Record<string,string> = {
  NEEDS_LOCATION_EVIDENCE:'Cần bổ sung vị trí', OUTSIDE_COMPANY_SCOPE:'Ngoài phạm vi công ty',
};
const decisionStates: Record<string,string> = {
  EFFECTIVE:'Có hiệu lực', REVIEW_REQUIRED:'Cần đối chiếu lại', SUPERSEDED:'Đã được thay thế',
};
const methods: Record<string,string> = {FIELD:'Kiểm tra hiện trường', DRONE:'Khảo sát bằng thiết bị bay', EXISTING_EVIDENCE:'Xem minh chứng có sẵn'};
const distance = new Intl.NumberFormat('vi-VN', {maximumFractionDigits:1});
const sameSource = (first:EvidenceSource,second:EvidenceSource) =>
  first.reportId === second.reportId && (first.evidenceId ?? null) === (second.evidenceId ?? null);

export default function Cases({project, caseId}: {project:string; caseId?:string}) {
  const [waiting, setWaiting] = useState(false);
  return caseId
    ? <CaseDetail key={caseId} id={caseId} project={project}/>
    : <CaseList project={project} waiting={waiting} setWaiting={setWaiting}/>;
}

function CaseList({project, waiting, setWaiting}: {project:string; waiting:boolean; setWaiting:(value:boolean)=>void}) {
  const list = useRef<HTMLDivElement>(null);
  const query = new URLSearchParams(waiting ? {status:'UNASSIGNED',pageSize:'30'} : {projectId:project,pageSize:'30'});
  const path = '/cases?'+query;
  const state = useResource(path, async signal => {
    const rows = await pages<CaseRecord>(path, signal);
    return rows.filter(row => waiting ? unassigned(row) : row.projectId === project);
  });
  useCardEntrance(list,state.data);
  return <section className="stack cases">
    <header className="supFeatureTitle"><h1>Phản ánh</h1>{state.data && <p>{state.data.length} hồ sơ</p>}</header>
    <div className="caseTabs" role="group" aria-label="Phạm vi hồ sơ phản ánh">
      <button type="button" aria-pressed={!waiting} onClick={()=>setWaiting(false)}>Trong dự án</button>
      <button type="button" aria-pressed={waiting} onClick={()=>setWaiting(true)}>Chưa gán dự án</button>
    </div>
    <ResourceState state={state} loading="Đang tải hồ sơ phản ánh…"/>
    {state.data?.length === 0 && <EmptyState title={waiting ? 'Chưa có hồ sơ chờ gán dự án.' : 'Chưa có hồ sơ phản ánh trong dự án.'}/>}
    <div className="recordGrid" ref={list}>
      {state.data?.map(row => <article className="recordCard stack" key={row.id} data-card-enter>
        <header><h2><MessageSquare size={18} aria-hidden="true"/>Hồ sơ phản ánh</h2><StatusPill>{caseStatuses[row.status] ?? statusLabel(row.status)}</StatusPill></header>
        <div className="recordFacts"><ShortId value={row.id} label="mã hồ sơ"/><span>{row.reportIds.length} phản ánh</span><span>{dateTime(row.createdAt)}</span></div>
        <a className="secondary recordLink" href={workspaceHref(project,'cases/'+row.id)}>Mở hồ sơ <ArrowRight size={16} aria-hidden="true"/></a>
      </article>)}
    </div>
  </section>;
}

function CaseDetail({id, project}: {id:string; project:string}) {
  const {capabilities} = usePreviewConfig();
  const root = '/cases/'+encodeURIComponent(id);
  const [recordOverride, setRecord] = useState<CaseRecord>();
  const [historyOverride, setHistory] = useState<RoutingDecision[]>();
  const [notice, setNotice] = useState('');
  const [source, setSource] = useState<EvidenceSource>();
  const [cursors, setCursors] = useState<string[]>([]);
  const candidateHeading = useRef<HTMLHeadingElement>(null);
  const record = useResource(root, signal => request<CaseRecord>(root,{signal}));
  const current = recordOverride ?? record.data;
  const allowed = current?.id === id && (current.projectId === project || unassigned(current));
  const reportsPath = root+'/reports';
  const historyPath = root+'/routing-decisions';
  const reports = useResource(allowed ? reportsPath+'/'+current.version : '', async signal => {
    if (!allowed) return null;
    const rows = await pages<CaseReport>(reportsPath,signal);
    if (rows.some(row => row.caseId !== id || !current.reportIds.includes(row.reportId))) {
      throw Error('Nguồn phản ánh đã thay đổi. Tải lại hồ sơ để đối chiếu.');
    }
    return rows;
  });
  const history = useResource(allowed && !historyOverride ? historyPath : '', signal =>
    allowed && !historyOverride ? pages<RoutingDecision>(historyPath,signal) : Promise.resolve(null));

  const query = new URLSearchParams();
  if (source) query.set('reportId',source.reportId);
  if (source?.evidenceId) query.set('evidenceId',source.evidenceId);
  const cursor = cursors.at(-1);
  if (cursor) query.set('cursor',cursor);
  const candidatesPath = root+'/routing-candidates?'+query;
  const candidateState = useResource(allowed && source ? candidatesPath+'/'+current.version : '', async signal => {
    if (!allowed || !source) return null;
    const result = await request<RoutingCandidates>(candidatesPath,{signal});
    if (result.source.caseId !== id || !sameSource(result.source,source)) {
      throw Error('Kết quả định tuyến không khớp ảnh hoặc phản ánh đã chọn.');
    }
    return result;
  });
  const candidateData = candidateState.data;
  const candidateRows = candidateData && [...candidateData.candidates].sort((left,right)=>
    Number(right.distanceMeters != null)-Number(left.distanceMeters != null));
  const historyRows = historyOverride ?? history.data;
  function choose(value:EvidenceSource) {
    setCursors([]);
    setSource(value);
    candidateHeading.current?.focus({preventScroll:true});
    candidateHeading.current?.scrollIntoView({block:'start'});
  }
  function reload() {
    setRecord(undefined);
    setHistory(undefined);
    setSource(undefined);
    setCursors([]);
    setNotice('');
    record.retry();
    reports.retry();
    history.retry();
  }

  return <section className="stack cases caseDetail">
    <header className="supFeatureTitle"><h1>Hồ sơ phản ánh</h1>
      {allowed && <div className="recordFacts"><StatusPill>{caseStatuses[current.status] ?? statusLabel(current.status)}</StatusPill>
        <ShortId value={id} label="mã hồ sơ"/><span>Mở hồ sơ {dateTime(current.createdAt)}</span>
        {current.verificationMethod && <span>{methods[current.verificationMethod] ?? statusLabel(current.verificationMethod)}</span>}
      </div>}
    </header>
    {!recordOverride && <ResourceState state={record} loading="Đang tải hồ sơ phản ánh…"/>}
    {current && !allowed && <EmptyState title="Hồ sơ này thuộc dự án khác."/>}
    {notice && <p className="caseNotice" role="status">{notice}</p>}
    {allowed && <div className="caseColumns">
      <div className="stack caseReports">
        <ResourceState state={reports} loading="Đang tải các phản ánh…"/>
        {reports.error && <button className="secondary recordLink" type="button" onClick={reload}>Tải lại hồ sơ</button>}
        {reports.data?.length === 0 && <EmptyState title="Chưa có phản ánh trong hồ sơ này."/>}
        {reports.data?.map(report => <article className="recordCard stack" key={report.reportId}>
          <header><h2>{report.reporterDisplayName || 'Người phản ánh'}</h2><ShortId value={report.reportId} label="mã phản ánh"/></header>
          <p className="caseDescription">{report.description}</p>
          <p className="recordFacts">Tiếp nhận {dateTime(report.receivedAt)}</p>
          <ReportPhotos title="Ảnh gốc" photos={report.originalEvidence} caseId={id} reportId={report.reportId} source={source} choose={choose}/>
          {report.supplements.map(entry => <section className="caseSupplement" key={entry.id}>
            <header><h3>Bổ sung phản ánh</h3><ShortId value={entry.id} label="mã bổ sung"/></header>
            <p className="caseDescription">{entry.description}</p><p className="recordFacts">Tiếp nhận {dateTime(entry.receivedAt)}</p>
            <ReportPhotos title="Ảnh bổ sung" photos={entry.evidence} caseId={id} reportId={report.reportId} source={source} choose={choose}/>
          </section>)}
          <button className="secondary recordLink" type="button" aria-pressed={source?.reportId === report.reportId && !source.evidenceId}
            onClick={()=>choose({reportId:report.reportId})}><MapPinned size={16} aria-hidden="true"/>Xem ứng viên theo phản ánh</button>
        </article>)}
      </div>
      <div className="stack caseRouting">
        <section className="recordCard stack caseCandidates" aria-labelledby="case-candidates-title">
          <h2 id="case-candidates-title" ref={candidateHeading} tabIndex={-1}>Ứng viên định tuyến</h2>
          {!source && <p className="recordFacts">Chọn ảnh hoặc phản ánh cần đối chiếu.</p>}
          {source && <>
            <div className="recordFacts"><ShortId value={source.reportId} label="mã phản ánh đã chọn"/>
              {source.evidenceId && <ShortId value={source.evidenceId} label="mã ảnh đã chọn"/>}
            </div>
            <ResourceState state={candidateState} loading="Đang đối chiếu với tim tuyến…"/>
          </>}
          <div aria-live="polite">{candidateData?.missingReasons.map(reason => <p className="recordFacts" key={reason}>{routingReason(reason)}</p>)}</div>
          {candidateData?.candidates.length === 0 && <EmptyState title="Chưa có ứng viên định tuyến."/>}
          {candidateRows?.map(row => <div className="caseCandidate" key={row.route.routeVersionId}>
            <h3>{row.route.roadSectionName ?? row.route.roadSectionCode ?? 'Đoạn tuyến'}</h3>
            <p className="recordFacts">{row.route.projectName} · Phiên bản {row.route.versionNo}</p>
            <div className="recordFacts"><ShortId value={row.route.roadSectionId} label="mã đoạn"/>
              <ShortId value={row.route.routeVersionId} label="mã phiên bản tuyến"/>
            </div>
            <p>{typeof row.distanceMeters === 'number' ? distance.format(row.distanceMeters)+' m tới tim tuyến' : 'Chưa có khoảng cách tới tim tuyến'}</p>
            <p className="recordFacts">{row.responsibility === 'MATCHED' ? 'Đã đối chiếu trách nhiệm' : 'Chưa xác định trách nhiệm'}</p>
            {row.missingReasons.map(reason => <p className="recordFacts" key={reason}>{routingReason(reason)}</p>)}
          </div>)}
          {(cursor || candidateData?.nextCursor) && <nav className="recordActions" aria-label="Trang ứng viên">
            <button className="secondary" disabled={!cursor} onClick={()=>setCursors(previous=>previous.slice(0,-1))}>Trang trước</button>
            <button className="secondary" disabled={!candidateData?.nextCursor} onClick={()=>{
              if (candidateData?.nextCursor) setCursors(previous=>[...previous,candidateData.nextCursor!]);
            }}>Trang sau</button>
          </nav>}
        </section>
        {capabilities.decideCase && unassigned(current) && <CaseActions
          record={current} project={project} root={root} candidates={candidateData?.source.caseVersion === current.version ? candidateData : undefined}
          onStale={reload} onSaved={(updated, rows, message)=>{setRecord(updated);setHistory(rows);setNotice(message);}}/>}
        <section className="recordCard stack caseHistory" aria-labelledby="case-history-title">
          <h2 id="case-history-title">Lịch sử định tuyến</h2>
          {!historyOverride && <ResourceState state={history} loading="Đang tải lịch sử định tuyến…"/>}
          {current.routingSource && <p>Ghi nguồn khi gán dự án · {dateTime(current.routingSource.recordedAt)}</p>}
          {historyRows?.length === 0 && <EmptyState title="Chưa có quyết định định tuyến."/>}
          {historyRows?.map(row => <div className="caseCandidate" key={row.decisionId}>
            <h3>{decisions[row.outcome] ?? statusLabel(row.outcome)}</h3>
            <p>{row.reason}</p>
            <p className="recordFacts">{dateTime(row.decidedAt)} · {decisionStates[row.state] ?? statusLabel(row.state)}</p>
            <div className="recordFacts"><ShortId value={row.decisionId} label="mã quyết định"/>
              <ShortId value={row.reportId} label="mã phản ánh"/>{row.evidenceId && <ShortId value={row.evidenceId} label="mã ảnh"/>}
            </div>
          </div>)}
        </section>
      </div>
    </div>}
  </section>;
}

function ReportPhotos({title, photos, caseId, reportId, source, choose}: {
  title:string; photos:Photo[]; caseId:string; reportId:string; source?:EvidenceSource; choose:(source:EvidenceSource)=>void;
}) {
  return <section className="casePhotoGroup">
    <h3>{title}</h3>
    {photos.length === 0 && <p className="recordFacts">Chưa có ảnh.</p>}
    <div className="recordPhotos">{photos.map(photo => <CasePhoto key={photo.evidenceId} title={title} photo={photo}
      path={'/api/v1/cases/'+caseId+'/reports/'+reportId+'/evidence/'+photo.evidenceId+'/content'}
      active={source?.reportId === reportId && source.evidenceId === photo.evidenceId}
      choose={()=>choose({reportId,evidenceId:photo.evidenceId})}/>)}</div>
  </section>;
}

function CasePhoto({title, photo, path, active, choose}: {title:string; photo:Photo; path:string; active:boolean; choose:()=>void}) {
  const [opened, setOpened] = useState(false);
  const [failed, setFailed] = useState(false);
  const [largeFailed, setLargeFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const coordinates = photo.location;
  const validPath = photo.contentPath === path;
  return <figure className="casePhoto">
    {validPath && !failed
      ? <button type="button" className="caseImageButton" aria-label={'Mở '+title.toLowerCase()} onClick={()=>{setLargeFailed(false);setOpened(true);}}>
          <img key={attempt} src={path} loading="lazy" alt={title} onError={()=>setFailed(true)}/>
        </button>
      : <div className="caseImageFallback">
          <ImageOff size={21} aria-hidden="true"/><span>{validPath ? 'Chưa tải được ảnh' : 'Chưa có đường dẫn ảnh cho phản ánh này'}</span>
          {validPath && <button className="secondary" type="button" onClick={()=>{setAttempt(value=>value+1);setFailed(false);}}>Tải lại ảnh</button>}
        </div>}
    <figcaption>
      <span>{photo.capturedAt ? 'Chụp '+dateTime(photo.capturedAt) : 'Chưa có giờ chụp'}</span>
      {coordinates?.latitude != null && coordinates.longitude != null
        ? <span>GPS {coordinates.latitude}, {coordinates.longitude}{coordinates.accuracyMeters != null && ' · ±'+distance.format(coordinates.accuracyMeters)+' m'}</span>
        : <span>Chưa có GPS ảnh</span>}
      {photo.locationSource && locationSources[photo.locationSource] && <span>Nguồn GPS · {locationSources[photo.locationSource]}</span>}
    </figcaption>
    <button type="button" className="secondary" aria-pressed={active} onClick={choose}>Đối chiếu theo ảnh</button>
    {opened && <EvidenceDialog title={title} onClose={()=>setOpened(false)}>
      {largeFailed ? <EmptyState title="Chưa tải được ảnh."><button className="secondary" onClick={()=>setLargeFailed(false)}>Tải lại ảnh</button></EmptyState>
        : <img src={path} alt={title} onError={()=>setLargeFailed(true)}/>}
    </EvidenceDialog>}
  </figure>;
}

type CaseCommand = {
  action:'triage' | 'routing-decisions';
  version:string;
  body:string;
  method?:string;
};
type CaseAction = {kind:'triage'} | {kind:'routing-decisions'; evaluation:RoutingCandidates};
function CaseActions({record, project, root, candidates, onStale, onSaved}: {
  record:CaseRecord; project:string; root:string; candidates?:RoutingCandidates; onStale:()=>void;
  onSaved:(updated:CaseRecord, rows:RoutingDecision[], message:string)=>void;
}) {
  const [choosing, setChoosing] = useState<CaseAction>();
  const command = useCheckedCommand(
    (input:CaseCommand,key) => writeJson<CaseRecord | RoutingReply>(root+'/'+input.action,'POST',input.body,key,input.version),
    async (receipt,input) => {
      const [updated, rows] = await Promise.all([
        request<CaseRecord>(root),
        pages<RoutingDecision>(root+'/routing-decisions',AbortSignal.timeout(20_000)),
      ]);
      const triage = input.action === 'triage';
      const verified = triage
        ? updated.projectId === project && updated.verificationMethod === input.method
        : 'decision' in receipt && rows.some(row => row.decisionId === receipt.decision.decisionId);
      if (updated.id !== record.id || !verified) throw Error('Chưa đọc được kết quả điều phối của hồ sơ.');
      return {updated,rows,message:triage ? 'Đã gán hồ sơ cho dự án đang chọn.' : 'Đã đọc lại quyết định bổ sung vị trí.'};
    },
    ({updated,rows,message}) => {setChoosing(undefined);onSaved(updated,rows,message);},
  );
  const {status} = command;
  const locked = status.busy || status.unresolved || status.stale;
  function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choosing || locked) return;
    const fields = new FormData(event.currentTarget);
    const reason = String(fields.get('reason') ?? '').trim();
    if (!reason) return;
    if (choosing.kind === 'triage') {
      const method = String(fields.get('method'));
      void command.execute({action:choosing.kind, version:record.version, method, body:JSON.stringify({projectId:project,verificationMethod:method,reason})});
    } else {
      const {source,evaluationVersion} = choosing.evaluation;
      void command.execute({action:choosing.kind,version:source.caseVersion,body:JSON.stringify({
        outcome:'NEEDS_LOCATION_EVIDENCE',reason,reportId:source.reportId,evidenceId:source.evidenceId,routingEvaluationVersion:evaluationVersion,
      })});
    }
  }
  return <section className="recordCard stack caseCommands">
    <h2>Điều phối hồ sơ</h2>
    {!choosing && <div className="recordActions">
      <button className="primary" type="button" onClick={()=>setChoosing({kind:'triage'})}>Gán vào dự án đang chọn</button>
      {candidates && <button className="secondary" type="button" onClick={()=>setChoosing({kind:'routing-decisions',evaluation:candidates})}>Ghi nhận cần bổ sung vị trí</button>}
    </div>}
    {choosing && <form className="stack" onSubmit={save}>
      <h3>{choosing.kind === 'triage' ? 'Gán vào dự án đang chọn' : 'Ghi nhận cần bổ sung vị trí'}</h3>
      <fieldset disabled={locked}>
        {choosing.kind === 'triage' && <label><span>Cách xác minh</span>
          <select name="method" required defaultValue=""><option value="" disabled>Chọn cách xác minh</option>
            {Object.entries(methods).map(([value,label])=><option value={value} key={value}>{label}</option>)}
          </select>
        </label>}
        {choosing.kind === 'routing-decisions' && <p className="recordFacts">
          <ShortId value={choosing.evaluation.source.reportId} label="mã phản ánh của quyết định"/>
          {choosing.evaluation.source.evidenceId && <ShortId value={choosing.evaluation.source.evidenceId} label="mã ảnh của quyết định"/>}
        </p>}
        <label>Lý do<textarea name="reason" maxLength={choosing.kind === 'triage' ? 1000 : 2000} required rows={3}/></label>
      </fieldset>
      {status.error && <p role="alert">{status.error}</p>}
      <div className="recordActions">
        {status.unresolved ? <button type="button" className="secondary" onClick={()=>void command.execute()}>Kiểm tra lại kết quả</button>
          : status.stale ? <button type="button" className="secondary" onClick={onStale}>Tải bản mới</button>
          : <button className="primary" disabled={status.busy}>{status.busy ? 'Đang lưu…' : 'Xác nhận'}</button>}
        {!locked && <button className="secondary" type="button" onClick={()=>{command.reset();setChoosing(undefined);}}>Hủy</button>}
      </div>
    </form>}
  </section>;
}
