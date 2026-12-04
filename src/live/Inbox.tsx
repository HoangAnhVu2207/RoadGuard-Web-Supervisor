import {useRef,useState} from 'react';
import {errorText,pages,request} from './http';
import {dateTime,message,useResource} from './resource';
import './Records.scss';

type Notification = {id:string;message:string;read:boolean;occurredAt:string;version:string;metadata?:{eventCode?:string;senderKind?:string}};
type Scope = {classification:string;title?:string;sourceKind:string;sourceId:string;projectId?:string;taskProjectId?:string;taskId?:string;datasetId?:string;eventCode?:string};
type Clock = {id:string;kind:string;targetId:string;currentDueAt:string;originalDueAt:string;completedAt?:string;acknowledgedAt?:string;overdue:boolean;appointedRole?:string;extensions:{id:string;at:string;newDueAt:string;reason:string}[]};

export function Inbox({project,id}:{project:string;id?:string}){
  if(id)return <NotificationDetails key={id} project={project} id={id}/>;
  return <NotificationList project={project}/>;
}

function NotificationList({project}:{project:string}){
  const state=useResource('notifications',signal=>pages<Notification>('/notifications',signal));
  return <section className="panel stack"><h1>Thông báo</h1>
    {message(state)&&<p role="status">{message(state)}</p>}
    {state.data?.length===0&&<p>Bạn chưa có thông báo.</p>}
    {state.data?.map(row=><a key={row.id} className="rowbtn" href={'#/'+project+'/notifications/'+row.id}>
      {row.message}<small>{dateTime(row.occurredAt)} · {row.read?'Đã đọc':'Chưa đọc'}</small>
    </a>)}
  </section>;
}

function NotificationDetails({project,id}:{project:string;id:string}){
  const path='/notifications/'+id;
  const [revision,setRevision]=useState(0);
  const [status,setStatus]=useState('');
  const [saving,setSaving]=useState(false);
  const markIntent=useRef<{version:string;key:string}|null>(null);
  const detail=useResource(path+revision,signal=>request<Notification>(path,{signal}));
  const scope=useResource(path+'/scope',signal=>request<Scope>(path+'/scope',{signal}));
  const source=scope.data;
  const data=detail.data;
  const sourceProject=source?.taskProjectId||source?.projectId;
  const guid=(value?:string)=>Boolean(value&&/^[a-f0-9-]{36}$/i.test(value));
  const href=source&&guid(sourceProject)&&guid(source.datasetId) ? '#/'+sourceProject+'/dataset/'+source.datasetId : undefined;
  async function markRead(){
    if(!data||saving)return;
    setSaving(true);setStatus('');
    if(markIntent.current?.version!==data.version)markIntent.current={version:data.version,key:crypto.randomUUID()};
    try{
      const {requestToken}=await request<{requestToken:string}>('/auth/web/csrf');
      await request(path+'/read',{method:'POST',headers:{'X-CSRF-TOKEN':requestToken,'Idempotency-Key':markIntent.current.key,'If-Match':'"'+data.version.replaceAll('"','')+'"'}});
      setRevision(value=>value+1);
    }catch(error){setStatus(errorText(error));}
    finally{setSaving(false);}
  }
  return <section className="panel stack">
    <a href={'#/'+project+'/notifications'}>← Thông báo</a><h1>{source?.title||'Chi tiết thông báo'}</h1>
    {message(detail)&&<p role="status">{message(detail)}</p>}
    {data&&<>
      <p>{data.message}</p><p>{dateTime(data.occurredAt)} · {data.read?'Đã đọc':'Chưa đọc'}</p>
      {(data.metadata?.eventCode||source?.eventCode)&&<small>{data.metadata?.eventCode||source?.eventCode}</small>}
      {!data.read&&location.port==='4177'&&<button disabled={saving} onClick={markRead}>Đánh dấu đã đọc</button>}
    </>}
    {message(scope)&&<p role="status">{message(scope)}</p>}
    {href&&<a className="rowbtn" href={href}>Mở clip khảo sát</a>}
    {status&&<p role="status">{status}</p>}
  </section>;
}

async function clockPage(project:string,signal:AbortSignal,cursor?:object){
  const query=new URLSearchParams({limit:'25'});
  if(cursor)query.set('cursor',JSON.stringify(cursor));
  return request<{items:Clock[];continuation?:object}>('/projects/'+project+'/clocks?'+query,{signal});
}

export function Duties({project}:{project:string}){
  const [cursor,setCursor]=useState<object>();
  const state=useResource(project+JSON.stringify(cursor),signal=>clockPage(project,signal,cursor));
  return <section className="panel stack"><h1>Nghĩa vụ và thời hạn</h1>
    {message(state)&&<p role="status">{message(state)}</p>}
    {state.data?.items.length===0&&<p>Chưa có thời hạn trong phạm vi của bạn.</p>}
    {state.data?.items.map(clock=><article className="recordCard stack" key={clock.id}>
      <h2>{clock.kind}</h2><p>{clock.completedAt?'Đã hoàn tất':clock.overdue?'Quá hạn':'Đang theo dõi'}</p>
      <p>Hạn hiện tại {dateTime(clock.currentDueAt)} · Hạn ban đầu {dateTime(clock.originalDueAt)}</p>
      {clock.appointedRole&&<p>Vai trò được giao {clock.appointedRole}</p>}
      {clock.acknowledgedAt&&<p>Đã tiếp nhận {dateTime(clock.acknowledgedAt)}</p>}
      {clock.extensions.map(extension=><p key={extension.id}>{dateTime(extension.at)} · Gia hạn đến {dateTime(extension.newDueAt)} · {extension.reason}</p>)}
    </article>)}
    <div className="recordActions">
      {cursor&&<button className="secondary" onClick={()=>setCursor(undefined)}>Về trang đầu</button>}
      {state.data?.continuation&&<button className="secondary" onClick={()=>setCursor(state.data?.continuation)}>Trang sau</button>}
    </div>
  </section>;
}
