import {useRef,useState} from 'react';
import {ArrowUpRight,Bell,CalendarClock,Video} from 'lucide-react';
import {errorText,pages,request} from './http';
import {dateTime,useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {roleLabel} from './labels';
import {useCardEntrance} from './motion';
import './Inbox.scss';
import './Records.scss';

type Notification = {id:string;message:string;read:boolean;occurredAt:string;version:string;metadata?:{eventCode?:string;senderKind?:string}};
type Scope = {classification:string;title?:string;sourceKind:string;sourceId:string;projectId?:string;taskProjectId?:string;taskId?:string;datasetId?:string;eventCode?:string};
type Clock = {id:string;kind:string;targetId:string;currentDueAt:string;originalDueAt:string;completedAt?:string;acknowledgedAt?:string;overdue:boolean;appointedRole?:string;extensions:{id:string;at:string;newDueAt:string;reason:string}[]};
const clockLabels: Record<string,string> = {
  FastTrackExecution:'Thực hiện xử lý khẩn', DeviceHandover:'Bàn giao thiết bị', FinishedDataSync:'Đồng bộ minh chứng',
  ProjectManagerReview:'Quản lý dự án xem xét', SupervisorInitialApproval:'Giám sát viên duyệt phương án',
  SupervisorFinalConfirmation:'Giám sát viên xác nhận hoàn tất', CrewSupplement:'Đội hiện trường bổ sung',
  SupervisorEscalation:'Giám sát viên tiếp nhận quá hạn', DangerAcknowledgment:'Tiếp nhận cảnh báo an toàn',
  FirstSafetyCheck:'Kiểm tra an toàn lần đầu',
};
const guid = (value?:string) => Boolean(value && /^[a-f0-9-]{36}$/i.test(value));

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
  const href = source && guid(sourceProject) && guid(source.datasetId) ? '#/'+sourceProject+'/dataset/'+source.datasetId : undefined;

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
      <div className="recordActions">
        {href && <a className="recordLink" href={href}><Video size={16} aria-hidden="true"/> Xem video &amp; phân tích AI <ArrowUpRight size={16} aria-hidden="true"/></a>}
        {!data.read && location.port==='4177' && <button className="secondary" disabled={saving} onClick={()=>void markRead()}>{saving?'Đang lưu…':'Đánh dấu đã đọc'}</button>}
      </div>
      {status && <p role="alert">{status}</p>}
    </article>}
    {!detail.error && <ResourceState state={scope} loading="Đang tìm hồ sơ liên quan…"/>}
  </section>;
}

async function clockPage(project:string,signal:AbortSignal,cursor?:object) {
  const query = new URLSearchParams({limit:'25'});
  if (cursor) query.set('cursor',JSON.stringify(cursor));
  return request<{items:Clock[];continuation?:object}>('/projects/'+project+'/clocks?'+query,{signal});
}

export function Duties({project}: {project:string}) {
  const [cursor,setCursor] = useState<object>();
  const state = useResource(project+JSON.stringify(cursor),signal=>clockPage(project,signal,cursor));
  const scope = useRef<HTMLElement>(null);
  useCardEntrance(scope,state.data);
  return <section className="stack supInbox" ref={scope}>
    <header className="supFeatureTitle"><h1>Nghĩa vụ và thời hạn</h1></header>
    <ResourceState state={state} loading="Đang tải nghĩa vụ…"/>
    {state.data?.items.length===0 && <EmptyState title="Chưa có thời hạn trong phạm vi của bạn."/>}
    {state.data?.items.map(clock=><article className="recordCard stack clockCard" key={clock.id} data-card-enter>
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
      </details>
    </article>)}
    <div className="recordActions">
      {cursor && <button className="secondary" onClick={()=>setCursor(undefined)}>Về trang đầu</button>}
      {state.data?.continuation && <button className="secondary" onClick={()=>setCursor(state.data?.continuation)}>Trang sau</button>}
    </div>
  </section>;
}
