import {useState} from 'react';
import {request} from './http';
import {ReportDetails} from './ReportDetails';
import {dateTime,message,useResource} from './resource';
import './Records.scss';

type History = {id:string;kind:string;recordedAtUtc:string;reason:string};
type LifecycleView = {constructionCompletion:string;operationalClosure:string;warrantyRecorded:boolean;acceptsNewReports:boolean;operationalClosureEligibility:string;outstandingMandatoryObligationIds:string[];missingReasons:string[];history:History[]};
type Metric = {code:string;dimensions:Record<string,string>;value:number|null;unit:string;availability:string;reasonCodes:string[]};
type Summary = {readAt:string;metrics:Metric[];warnings:string[]};

export function Lifecycle({project}:{project:string}){
  const path='/projects/'+project+'/lifecycle';
  const state=useResource(path,signal=>request<LifecycleView>(path,{signal}));
  const data=state.data;
  return <section className="panel stack"><h1>Vòng đời dự án</h1>
    {message(state)&&<p role="status">{message(state)}</p>}
    {data&&<><div className="recordGrid">
      <article className="recordCard stack"><h2>Thi công</h2><p>{data.constructionCompletion}</p></article>
      <article className="recordCard stack"><h2>Đóng vận hành</h2><p>{data.operationalClosure}</p><p>{data.operationalClosureEligibility}</p></article>
      <article className="recordCard stack"><h2>Bảo hành</h2><p>{data.warrantyRecorded?'Đã ghi thời hạn':'Chưa ghi thời hạn'}</p><p>{data.acceptsNewReports?'Đang tiếp nhận phản ánh':'Đã ngừng nhận phản ánh'}</p></article>
    </div>
    <h2>Điều kiện còn thiếu</h2>
    {data.missingReasons.length?<ul>{data.missingReasons.map(reason=><li key={reason}>{reason}</li>)}</ul>:<p>API chưa ghi nhận điều kiện thiếu.</p>}
    <p>{data.outstandingMandatoryObligationIds.length} nghĩa vụ bắt buộc còn mở</p>
    <h2>Lịch sử</h2>
    {data.history.length===0&&<p>Chưa có thay đổi vòng đời.</p>}
    {data.history.map(row=><p key={row.id}>{dateTime(row.recordedAtUtc)} · {row.kind} · {row.reason}</p>)}</>}
  </section>;
}

export function Reports({project}:{project:string}){
  const [period,setPeriod]=useState<{from?:string;to?:string}>({});
  const [error,setError]=useState('');
  const [detail,setDetail]=useState<string>();
  const query=new URLSearchParams();
  if(period.from)query.set('from',period.from+'T00:00:00+07:00');
  if(period.to)query.set('to',period.to+'T23:59:59.999+07:00');
  const path='/projects/'+project+'/reports/summary?'+query;
  const state=useResource(path,signal=>request<Summary>(path,{signal}));
  return <section className="panel stack"><h1>Báo cáo dự án</h1>
    <form className="recordActions" onSubmit={event=>{
      event.preventDefault();
      const fields=new FormData(event.currentTarget);
      const from=String(fields.get('from')||''),to=String(fields.get('to')||'');
      if(from&&to&&from>to){setError('Ngày kết thúc phải từ ngày bắt đầu trở đi.');return;}
      setError('');setPeriod({from,to});
    }}>
      <label>Từ ngày<input name="from" type="date"/></label>
      <label>Đến ngày<input name="to" type="date"/></label>
      <button className="secondary">Lọc báo cáo</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {message(state)&&<p role="status">{message(state)}</p>}
    {state.data&&<p>Dữ liệu lúc {dateTime(state.data.readAt)}</p>}
    {state.data?.metrics.length===0&&<p>Chưa có chỉ số cho bộ lọc này.</p>}
    <div className="recordGrid">{state.data?.metrics.map((item,index)=><article key={item.code+index} className="recordCard stack">
      <h2>{item.code}</h2>
      <p>{item.value==null?'Chưa có số liệu':item.value.toLocaleString('vi-VN')+' '+item.unit}</p>
      {Object.values(item.dimensions||{}).filter(Boolean).length>0&&<small>{Object.values(item.dimensions||{}).filter(Boolean).join(' · ')}</small>}
      {item.reasonCodes.length>0&&<small>{item.reasonCodes.join(' · ')}</small>}
    </article>)}</div>
    {state.data?.warnings.map(warning=><p key={warning}>{warning}</p>)}
    <div className="recordActions">
      <label>Chỉ số<select value={detail==='timeline'?'':detail||''} onChange={event=>setDetail(event.target.value||undefined)}>
        <option value="">Chọn chỉ số cần đối chiếu</option>
        {[...new Set(state.data?.metrics.map(metric=>metric.code))].map(code=><option key={code}>{code}</option>)}
      </select></label>
      <button className="secondary" onClick={()=>setDetail(detail==='timeline'?undefined:'timeline')}>Lịch sử dự án</button>
    </div>
    {detail&&<ReportDetails key={project+'/'+query+'/'+detail} project={project} query={query} detail={detail}/>}
  </section>;
}
