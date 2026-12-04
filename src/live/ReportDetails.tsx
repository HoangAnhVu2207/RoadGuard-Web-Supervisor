import {useEffect,useRef,useState} from 'react';
import {errorText,request,writeJson} from './http';
import {dateTime,useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {defectName,metricLabel,reasonLabel,statusLabel} from './labels';
import './Records.scss';
import './ReportDetails.scss';

type Item = {id:string;type:string;status?:string;band?:string};
type Event = {eventId:string;action:string;occurredAt:string;actorDisplay?:string;summary:string};
type Rows = {items:(Item|Event)[];nextCursor?:string;availability:{availability:string;reasonCodes:string[]}};

export function ReportDetails({project,query,detail}:{project:string;query:URLSearchParams;detail:string}){
  const [cursors,setCursors]=useState<string[]>([]);
  const timeline=detail==='timeline';
  const args=new URLSearchParams(query);
  args.set('pageSize','25');
  if(cursors.length)args.set('cursor',cursors[cursors.length-1]);
  if(timeline){args.set('aggregateType','Project');args.set('aggregateId',project);}
  else args.set('metric',detail);
  const path='/projects/'+project+'/reports/'+(timeline?'timeline':'items')+'?'+args;
  const state=useResource(path,signal=>request<Rows>(path,{signal}));
  const data=state.data;
  return <section className="recordCard stack">
    <h3>{timeline?'Dòng thời gian':metricLabel(detail)}</h3>
    <ResourceState state={state} loading="Đang tải dữ liệu đối chiếu…"/>
    {data?.items.length===0&&<EmptyState title="Chưa có mục trong kỳ đã chọn."/>}
    {data?.availability.reasonCodes.length ? <p>{data.availability.reasonCodes.map(reasonLabel).join(' · ')}</p> : null}
    {data?.items.map(row=>'eventId' in row?
      <p className="reportDetailsRow" key={row.eventId}>{dateTime(row.occurredAt)} · {row.actorDisplay || 'Chưa có tên'} · {row.summary || statusLabel(row.action)}</p>:
      <div className="recordFacts reportDetailsRow" key={row.id}>
        <ShortId value={row.id}/>{row.status && <StatusPill>{statusLabel(row.status)}</StatusPill>}
        {row.band && <span>{defectName(row.band)}</span>}
      </div>)}
    <div className="recordActions">
      <button className="secondary" disabled={!cursors.length} onClick={()=>setCursors(values=>values.slice(0,-1))}>Trang trước</button>
      <button className="secondary" disabled={!data?.nextCursor} onClick={()=>setCursors(values=>[...values,data!.nextCursor!])}>Trang sau</button>
    </div>
  </section>;
}

type Export = {id:string;projectId:string;status:string;expiresAt?:string;errorCode?:string;completeness:string;missingSections:string[]};
const terminal=new Set(['SUCCEEDED','FAILED','CANCELED','EXPIRED']);
export function ReportExport({project,repairItem}:{project:string;repairItem:string}){
  const root='/projects/'+project+'/exports';
  const [job,setJob]=useState<Export>();
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  const [watch,setWatch]=useState(0);
  const retry=useRef<{body:string;key:string}|undefined>(undefined);
  const jobId=job?.id;
  const status=job?.status;

  useEffect(()=>{
    if(!jobId||terminal.has(status||''))return;
    const control=new AbortController();
    let timer=0;
    async function poll(){
      try{
        const next=await request<Export>(root+'/'+jobId,{signal:control.signal});
        if(control.signal.aborted)return;
        if(next.id!==jobId||next.projectId!==project)throw Error('Mã tệp xuất không thuộc dự án đang mở.');
        setJob(next);
        if(!terminal.has(next.status))timer=window.setTimeout(poll,2000);
      }catch(error){if(!control.signal.aborted)setError(errorText(error));}
    }
    timer=window.setTimeout(poll,1200);
    return ()=>{control.abort();window.clearTimeout(timer);};
  },[jobId,status,root,project,watch]);

  async function create(){
    if(saving)return;
    const body=JSON.stringify({kind:'DOSSIER',format:'PDF',repairItemIds:[repairItem]});
    if(retry.current?.body!==body)retry.current={body,key:crypto.randomUUID()};
    setSaving(true);setError('');
    try{
      setJob(await writeJson<Export>(root,'POST',body,retry.current.key));
      retry.current=undefined;
    }catch(error){setError(errorText(error));}
    finally{setSaving(false);}
  }
  const downloading=job?.status==='SUCCEEDED'&&!!job.expiresAt&&Date.parse(job.expiresAt)>Date.now();
  return <section className="recordCard stack reportExport">
    <h2>Xuất hồ sơ PDF</h2>
    <p>Hạng mục sửa chữa đang mở.</p>
    <div className="recordActions"><button className="primary" disabled={saving||!!(job&&!terminal.has(job.status))} onClick={create}>{saving?'Đang gửi…':'Tạo bản PDF'}</button>
      {error&&job&&!terminal.has(job.status)&&<button className="secondary" onClick={()=>{setError('');setWatch(value=>value+1);}}>Kiểm tra lại</button>}</div>
    {error&&<p role="alert">{error}</p>}
    {job&&<p role="status">{statusLabel(job.status)} · {statusLabel(job.completeness)}{job.errorCode&&' · '+reasonLabel(job.errorCode)}</p>}
    {job?.missingSections.length ? <p>{job.missingSections.map(reasonLabel).join(' · ')}</p> : null}
    {job?.expiresAt&&<p>Hết hạn {dateTime(job.expiresAt)}</p>}
    {downloading&&<div className="recordActions">
      <a href={'/api/v1'+root+'/'+job.id+'/content'}>Tải PDF</a>
      <a href={'/api/v1'+root+'/'+job.id+'/manifest'} target="_blank" rel="noreferrer">Xem danh mục tệp</a>
    </div>}
  </section>;
}
