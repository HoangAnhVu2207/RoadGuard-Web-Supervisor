import {useRef,useState} from 'react';
import {ArrowUpRight,Bell,CalendarClock,Video} from 'lucide-react';
import {errorText,pages,request} from './http';
import {dateTime,useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {roleLabel} from './labels';
import {useCardEntrance} from './motion';
import {usePreviewConfig} from './preview';
import {workspaceHref} from './navigation';
import {repairItems,repairItemHref} from './repairs.api';
import {clockPage,type Clock} from './clock.api';
import {ClockActions} from './ClockActions';
import './Inbox.scss';
import './Records.scss';

export type NotificationMetadata = {
  eventCode:string|null; senderKind:string|null; projectId:string|null; taskId:string|null;
  taskProjectId:string|null; taskCode:string|null; datasetId:string|null; assessmentId:string|null;
};
type Notification = {id:string;message:string;read:boolean;occurredAt:string;version:string;metadata?:NotificationMetadata|null};
type Scope = {classification:string;title?:string;sourceKind:string;sourceId:string;projectId?:string;taskProjectId?:string;taskId?:string;datasetId?:string;eventCode?:string};
const clockLabels: Record<string,string> = {
  FastTrackExecution:'Thực hiện xử lý khẩn', DeviceHandover:'Bàn giao thiết bị', FinishedDataSync:'Đồng bộ minh chứng',
  ProjectManagerReview:'Quản lý dự án xem xét', SupervisorInitialApproval:'Giám sát viên duyệt phương án',
  SupervisorFinalConfirmation:'Giám sát viên xác nhận hoàn tất', CrewSupplement:'Đội hiện trường bổ sung',
  SupervisorEscalation:'Giám sát viên tiếp nhận quá hạn', DangerAcknowledgment:'Tiếp nhận cảnh báo an toàn',
  FirstSafetyCheck:'Kiểm tra an toàn lần đầu',
};
const guid = (value?:string|null): value is string => Boolean(value && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value));

export function Inbox({project,id}: {project:string;id?:string}) {
  if (id) return <NotificationDetails key={id} id={id}/>;
  return <NotificationList project={project}/>;
}

function NotificationList({project}: {project:string}) {
  const state = useResource('notifications',signal=>pages<Notification>('/notifications',signal));
  const [unreadOnly,setUnreadOnly] = useState(false);
  const rows = unreadOnly ? state.data?.filter(row=>!row.read) : state.data;
  const scope = useRef<HTMLElement>(null);
  useCardEntrance(scope,rows);
  return <section className="stack supInbox" ref={scope}>
    <header className="supFeatureTitle"><h1>Thông báo</h1>
      {state.data && <p>{state.data.filter(row=>!row.read).length} thông báo chưa đọc</p>}
    </header>
    {Boolean(state.data?.length) && <div className="inboxFilters" aria-label="Lọc thông báo">
      <button type="button" className="secondary" aria-pressed={!unreadOnly} onClick={()=>setUnreadOnly(false)}>Tất cả</button>
      <button type="button" className="secondary" aria-pressed={unreadOnly} onClick={()=>setUnreadOnly(true)}>Chưa đọc</button>
    </div>}
    <ResourceState state={state} loading="Đang tải thông báo…"/>
    {rows?.length===0 && (unreadOnly
      ? <EmptyState title="Bạn đã đọc tất cả thông báo."><button type="button" className="secondary" onClick={()=>setUnreadOnly(false)}>Xem tất cả</button></EmptyState>
      : <EmptyState title="Bạn chưa có thông báo."/> )}
    {rows?.map(row=><article key={row.id} className={'recordCard inboxCard'+(row.read?'':' inboxUnread')} data-card-enter>
      <Bell size={18} aria-hidden="true"/>
      <div className="stack">
        <header><h2>{row.message}</h2><StatusPill tone={row.read?'neutral':'wait'}>{row.read?'Đã đọc':'Chưa đọc'}</StatusPill></header>
        <p className="recordFacts">{dateTime(row.occurredAt)}</p>
        <a className="recordLink" href={'#/'+project+'/notifications/'+row.id}>Mở thông báo <ArrowUpRight size={16} aria-hidden="true"/></a>
      </div>
    </article>)}
  </section>;
}

function NotificationDetails({id}: {id:string}) {
  const {capabilities} = usePreviewConfig();
  const path = '/notifications/'+id;
  const [revision,setRevision] = useState(0);
  const [status,setStatus] = useState('');
  const [saving,setSaving] = useState(false);
  const markIntent = useRef<{version:string;key:string}|null>(null);
  const detail = useResource(path+revision,signal=>request<Notification>(path,{signal}));
  const scope = useResource(path+'/scope',signal=>request<Scope>(path+'/scope',{signal}));
  const source = scope.data;
  const data = detail.data;
  const sourceProject = source?.taskProjectId || source?.projectId;
  const isRepair = source?.sourceKind==='RepairWork' && guid(source.sourceId) && guid(sourceProject);
  const repair = useResource(isRepair ? sourceProject+'/'+source.sourceId : '',async signal=>{
    if (!isRepair) return undefined;
    return (await repairItems(sourceProject,signal)).find(({item})=>item.id===source.sourceId);
  });
  const destination = (()=>{
    if (!source || !guid(sourceProject)) return;
    if (guid(source.datasetId)) return {href:workspaceHref(sourceProject,'dataset/'+source.datasetId),label:'Xem video & phân tích AI',icon:Video};
    const task = source.taskId ?? source.sourceId;
    if (guid(task) && source.sourceKind==='SurveyTask') return {href:workspaceHref(sourceProject,'survey/'+task),label:'Mở nhiệm vụ khảo sát'};
    if (guid(task) && ['FieldTask','FieldInspectionTask'].includes(source.sourceKind)) return {href:workspaceHref(sourceProject,'field/'+task),label:'Mở nhiệm vụ hiện trường'};
    if (repair.data) return {href:repairItemHref(sourceProject,repair.data.pack,repair.data.item.id),label:'Mở hạng mục sửa chữa'};
  })();

  async function markRead() {
    if (!data || saving) return;
    setSaving(true);
    setStatus('');
    if (markIntent.current?.version!==data.version) markIntent.current={version:data.version,key:crypto.randomUUID()};
    try {
      const {requestToken} = await request<{requestToken:string}>('/auth/web/csrf');
      await request(path+'/read',{method:'POST',headers:{
        'X-CSRF-TOKEN':requestToken, 'Idempotency-Key':markIntent.current.key,
        'If-Match':'"'+data.version.replaceAll('"','')+'"',
      }});
      setRevision(value=>value+1);
    } catch (error) {
      setStatus(errorText(error));
    } finally {
      setSaving(false);
    }
  }

  return <section className="stack supInbox">
    <header className="supFeatureTitle"><h1>{source?.title||'Chi tiết thông báo'}</h1></header>
    <ResourceState state={detail} loading="Đang tải nội dung thông báo…"/>
    {data && <article className="panel stack inboxDetail">
      <div className="recordFacts">
        <StatusPill tone={data.read?'neutral':'wait'}>{data.read?'Đã đọc':'Chưa đọc'}</StatusPill>
        <span>{dateTime(data.occurredAt)}</span><ShortId value={data.id} label="mã thông báo"/>
      </div>
      <p>{data.message}</p>
      {data.metadata?.taskCode && data.metadata.taskCode.length<=48 && <p className="recordFacts">Mã nhiệm vụ {data.metadata.taskCode}</p>}
      <div className="recordActions">
        {destination && <a className="recordLink" href={destination.href}>{destination.icon && <destination.icon size={16} aria-hidden="true"/>}
          {destination.label} <ArrowUpRight size={16} aria-hidden="true"/></a>}
        {!data.read && capabilities.markNotificationRead && <button className="secondary" disabled={saving} onClick={()=>void markRead()}>{saving?'Đang lưu…':'Đánh dấu đã đọc'}</button>}
      </div>
      {status && <p role="alert">{status}</p>}
    </article>}
    {isRepair && <ResourceState state={repair} loading="Đang mở hạng mục sửa chữa…"/>}
    {!detail.error && <ResourceState state={scope} loading="Đang tìm hồ sơ liên quan…"/>}
  </section>;
}

export function Duties({project}: {project:string}) {
  const [cursor,setCursor] = useState<object>();
  const [verified,setVerified] = useState<Record<string,Clock>>({});
  const [notice,setNotice] = useState('');
  const state = useResource(project+JSON.stringify(cursor),signal=>clockPage(project,signal,cursor));
  const clocks = state.data?.items.map(clock=>verified[clock.id] ?? clock);
  const scope = useRef<HTMLElement>(null);
  useCardEntrance(scope,state.data);
  function goToPage(next?:object) {
    setVerified({});
    setNotice('');
    setCursor(next);
  }
  return <section className="stack supInbox" ref={scope}>
    <header className="supFeatureTitle"><h1>Nghĩa vụ và thời hạn</h1></header>
    {notice && <p role="status">{notice}</p>}
    <ResourceState state={state} loading="Đang tải nghĩa vụ…"/>
    {state.data?.items.length===0 && <EmptyState title="Chưa có thời hạn trong phạm vi của bạn."/>}
    {state.statusCode===409 && cursor && <button type="button" className="secondary" onClick={()=>goToPage()}>Tải lại từ trang đầu</button>}
    {clocks?.map(clock=><article className="recordCard stack clockCard" key={clock.id} data-card-enter>
      <header>
        <h2>{clockLabels[clock.kind] || 'Nghĩa vụ dự án'}</h2>
        <StatusPill tone={clock.completedAt?'ok':clock.overdue?'issue':'neutral'}>
          {clock.completedAt?'Đã hoàn tất':clock.overdue?'Quá hạn':'Đang theo dõi'}
        </StatusPill>
      </header>
      <div className="recordFacts">
        <strong><CalendarClock size={16} aria-hidden="true"/> Hạn {dateTime(clock.currentDueAt)}</strong>
        {clock.appointedRole && <span>{roleLabel(clock.appointedRole)}</span>}
        <ShortId value={clock.id} label="mã nghĩa vụ"/>
      </div>
      <details>
        <summary>Thông tin thời hạn</summary>
        <p>Hạn ban đầu {dateTime(clock.originalDueAt)}</p>
        {clock.acknowledgedAt && <p>Tiếp nhận {dateTime(clock.acknowledgedAt)}</p>}
        {clock.extensions.map(extension=><p key={extension.id}>{dateTime(extension.at)} · Gia hạn đến {dateTime(extension.newDueAt)} · {extension.reason}</p>)}
        {clock.appointments?.map(appointment=><p key={appointment.id}>{dateTime(appointment.effectiveAt)} · {appointment.reason}</p>)}
      </details>
      <ClockActions key={clock.version} clock={clock} saved={(updated,message)=>{
        setVerified(previous=>({...previous,[updated.id]:updated}));
        setNotice(message);
      }} reload={()=>{goToPage();state.retry();}}/>
    </article>)}
    <div className="recordActions">
      {cursor && <button className="secondary" onClick={()=>goToPage()}>Về trang đầu</button>}
      {state.data?.continuation && <button className="secondary" onClick={()=>goToPage(state.data?.continuation)}>Trang sau</button>}
    </div>
  </section>;
}
