import {useRef,useState} from 'react';
import {ArrowUpRight, ClipboardCheck, Image as ImageIcon} from 'lucide-react';
import {errorText,request,writeJson} from './http';
import {dateTime,useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {roleLabel} from './labels';
import {useCardEntrance} from './motion';
import {ReportExport} from './ReportDetails';
import {EvidenceDialog} from '../components/EvidenceDialog/EvidenceDialog';
import {normalRepairs,repairItemHref,repairRoot,repairStatus,supervisorDecision,type RepairItem} from './repairs.api';
import './Repairs.scss';

type Evidence = {fileId:string;purpose:string;capturedAt?:string};
type History = {
  decisions:{id:string;at:string;reason:string;role:string;result:string}[];
  attempts:{id:string;taskId:string;serverReceivedAt:string;evidence:Evidence[]}[];
  intakeSubmissions?:{taskId:string;submissionId:string;effective:boolean}[];
};
type Photo = {src:string;label:string;capturedAt?:string};
const photoLabels: Record<string,string> = {
  BEFORE:'Trước sửa chữa', AFTER:'Sau sửa chữa', SAFETY:'Kiểm tra an toàn',
};
const decisionLabels: Record<string,string> = {
  APPROVED:'Đã duyệt phương án', CONFIRMED:'Đã xác nhận hoàn tất',
  RETURNED:'Yêu cầu bổ sung', REJECTED:'Đã trả lại',
};
const labelFor = (state: string) => repairStatus[state] || 'Chưa xác định trạng thái';
const toneFor = (state: string) => supervisorDecision(state) ? 'wait' : state==='Confirmed' ? 'ok' : 'neutral';

function EvidencePhoto({photo,open}: {photo:Photo;open:(photo:Photo)=>void}) {
  const [failed,setFailed] = useState(false);
  return <button type="button" className="secondary repairPhoto" onClick={()=>open(photo)} disabled={failed}>
    {failed ? <span className="repairImageUnavailable"><ImageIcon size={23} aria-hidden="true"/>Ảnh chưa tải được</span>
      : <img loading="lazy" alt="" src={photo.src} onError={()=>setFailed(true)}/>}
    <span><strong>{photo.label}</strong>{photo.capturedAt && <small>{dateTime(photo.capturedAt)}</small>}</span>
  </button>;
}

function SubmissionPhotos({path,open}: {path:string;open:(photo:Photo)=>void}) {
  const state = useResource(path,signal=>request<{evidence:Evidence[]}>(path,{signal}));
  const taskPath = path.split('/submissions/')[0];
  return <>
    <ResourceState state={state} loading="Đang tải ảnh đo đạc…"/>
    {state.data?.evidence.length === 0 && <EmptyState title="Hồ sơ này chưa có ảnh đo đạc."/>}
    {state.data && <div className="repairPhotos">
      {state.data.evidence.map(evidence=><EvidencePhoto key={evidence.fileId}
        photo={{src:'/api/v1'+taskPath+'/evidence/'+evidence.fileId+'/content',label:'Minh chứng đo đạc',capturedAt:evidence.capturedAt}} open={open}/>)}
    </div>}
  </>;
}

export function Repairs({project,pack,id}: {project:string;pack?:string;id?:string}) {
  if (pack && id) return <ItemDetail key={id} project={project} path={repairRoot(project)+'/'+pack+'/items/'+id}/>;
  return <Queue project={project}/>;
}

function Queue({project}: {project:string}) {
  const state = useResource(project,signal=>normalRepairs(project,signal));
  const scope = useRef<HTMLElement>(null);
  useCardEntrance(scope,state.data);
  return <section className="stack supRepairs" ref={scope}>
    <header className="supFeatureTitle"><h1>Hồ sơ sửa chữa</h1>
      {state.data && <p>{state.data.length} hạng mục sửa chữa thông thường</p>}
    </header>
    <ResourceState state={state} loading="Đang tải hồ sơ sửa chữa…"/>
    {state.data?.length === 0 && <EmptyState title="Chưa có hồ sơ sửa chữa.">Hạng mục sẽ hiện khi quản lý dự án lập phương án sửa chữa.</EmptyState>}
    {state.data?.length ? <div className="repairQueue">
      {state.data.map(({item,pack})=><article className="recordCard stack" data-card-enter key={item.id}>
        <header><h2>{item.repairPlan || 'Hạng mục sửa chữa'}</h2><StatusPill tone={toneFor(item.state)}>{labelFor(item.state)}</StatusPill></header>
        <div className="recordFacts">
          <span>Hạng mục <ShortId value={item.id} label="mã hạng mục"/></span>
          <span>Khiếm khuyết <ShortId value={item.defectId} label="mã khiếm khuyết"/></span>
        </div>
        <a className="recordLink" href={repairItemHref(project,pack,item.id)}>Mở hồ sơ <ArrowUpRight size={16} aria-hidden="true"/></a>
      </article>)}
    </div> : null}
  </section>;
}

function ItemDetail({project,path}: {project:string;path:string}) {
  const [revision,setRevision] = useState(0);
  const [reason,setReason] = useState('');
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [photo,setPhoto] = useState<Photo|null>(null);
  const intent = useRef<{fingerprint:string;key:string}|undefined>(undefined);
  const item = useResource(path+revision,signal=>request<RepairItem>(path,{signal}));
  const history = useResource(path+'/history'+revision,signal=>request<History>(path+'/history',{signal}));
  const current = item.data;
  const action = current?.mode.toUpperCase()==='NORMAL' && supervisorDecision(current.state);
  const sources = history.data?.intakeSubmissions?.filter(source=>source.effective);
  const localWrite = location.origin==='http://127.0.0.1:4177';

  async function decide() {
    if (!action || !current || busy) return;
    setBusy(true);
    setNotice('');
    const fingerprint = JSON.stringify([action,current.version,reason.trim()]);
    if (intent.current?.fingerprint!==fingerprint) intent.current={fingerprint,key:crypto.randomUUID()};
    try {
      await writeJson(path+'/'+action,'POST',JSON.stringify({reason:reason.trim()}),intent.current.key,current.version);
      intent.current=undefined;
      setReason('');
      setNotice('Đã lưu quyết định.');
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setRevision(value=>value+1);
      setBusy(false);
    }
  }

  return <article className="stack supRepairDetail">
    <header className="panel stack repairHeading">
      <div className="repairHeadingTitle">
        <h1>Hạng mục sửa chữa</h1>
        {current && <div data-testid="repair-state"><StatusPill tone={toneFor(current.state)}>{labelFor(current.state)}</StatusPill></div>}
      </div>
      <ResourceState state={item} loading="Đang tải hạng mục sửa chữa…"/>
      {current && <>
        {current.repairPlan && <h2>{current.repairPlan}</h2>}
        <div className="recordFacts">
          <span>Hạng mục <ShortId value={current.id} label="mã hạng mục"/></span>
          <span>Khiếm khuyết <ShortId value={current.defectId} label="mã khiếm khuyết"/></span>
        </div>
      </>}
    </header>
    <ResourceState state={history} loading="Đang tải minh chứng…"/>
    {history.data && <div className="repairComparison">
      <section className="panel stack">
        <h2>Hồ sơ đo đạc</h2>
        {sources?.map(source=><SubmissionPhotos key={source.submissionId}
          path={path+'/source-tasks/'+source.taskId+'/submissions/'+source.submissionId} open={setPhoto}/>)}
        {!sources?.length && <EmptyState title="Chưa có hồ sơ đo đạc liên kết."/>}
      </section>
      <section className="panel stack">
        <h2>Minh chứng sửa chữa</h2>
        {history.data.attempts.map(attempt=><div key={attempt.id} className="repairAttempt">
          <p>Tiếp nhận {dateTime(attempt.serverReceivedAt)}</p>
          {attempt.evidence.length ? <div className="repairPhotos">{attempt.evidence.map((evidence,index)=>
            <EvidencePhoto key={evidence.fileId+index} photo={{
              src:'/api/v1'+path+'/source-tasks/'+attempt.taskId+'/evidence/'+evidence.fileId+'/content',
              label:photoLabels[evidence.purpose.toUpperCase()] || 'Minh chứng sửa chữa',
              capturedAt:evidence.capturedAt,
            }} open={setPhoto}/>)}</div> : <EmptyState title="Lần nộp này chưa có ảnh."/>}
        </div>)}
        {history.data.attempts.length===0 && <EmptyState title="Chưa có báo cáo sửa chữa."/>}
      </section>
    </div>}
    {action && localWrite && <form className="panel stack repairDecision" onSubmit={event=>{event.preventDefault();void decide();}}>
      <h2><ClipboardCheck size={20} aria-hidden="true"/> Quyết định giám sát</h2>
      <div className="recordActions">
        <label>Lý do quyết định<input value={reason} onChange={event=>setReason(event.target.value)} required/></label>
        <button className="primary" disabled={busy||!reason.trim()}>
          {busy ? 'Đang lưu…' : action==='approve' ? 'Duyệt phương án sửa chữa' : 'Xác nhận hoàn tất sửa chữa'}
        </button>
      </div>
    </form>}
    {notice && <p role="status">{notice}</p>}
    {history.data?.decisions.length ? <details className="panel repairHistory">
      <summary>Lịch sử quyết định ({history.data.decisions.length})</summary>
      {history.data.decisions.map(decision=><p key={decision.id}>
        <strong>{decisionLabels[decision.result?.toUpperCase()] || 'Quyết định đã lưu'}</strong>
        <span>{dateTime(decision.at)} · {roleLabel(decision.role)}</span>
        {decision.reason}
      </p>)}
    </details> : null}
    {photo && <EvidenceDialog title={photo.label} onClose={()=>setPhoto(null)}><img src={photo.src} alt={photo.label}/></EvidenceDialog>}
    {current?.state==='Confirmed' && localWrite && <ReportExport project={project} repairItem={current.id}/>}
  </article>;
}
