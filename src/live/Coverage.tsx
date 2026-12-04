import {request} from './http';
import {dateTime,message,useResource} from './resource';
import './Records.scss';

type Scope = {obligationId:string;roadSectionId:string;locationVersion:string;from:number;to:number;packageName?:string;defectTypeCode?:string};
type Coverage = {scopes:Scope[];sources:{kind:string;id:string;from?:string;to?:string;provenance:string}[];history:{id:string;reason:string;confirmedAtUtc:string;actorDisplay?:string}[]};
type Documents = {items:{id:string;documentNo:string;handoverDate:string;fileId?:string;isMapped:boolean}[]};
type DatasetCoverage = {methodVersion:string;items:{scope:{targetBand:string;segmentIds:string[]};positionCoverage:string;qualityCoverage:string;overallCoverage:string;coverageStatus?:string;reasons:string[]}[]};

export function DatasetCoverageView({dataset}:{dataset:string}){
  const path='/datasets/'+dataset+'/coverage';
  const state=useResource(path,signal=>request<DatasetCoverage>(path,{signal}));
  return <section className="stack">
    <h2>Phạm vi bay của lượt nộp</h2>
    {message(state)&&<p role="status">{message(state)}</p>}
    {state.data?.items.length===0&&<p>Chưa có đánh giá phạm vi cho lượt nộp này.</p>}
    {state.data?.items.map((row,index)=><article className="recordCard stack" key={row.scope.targetBand+index}>
      <h3>{row.scope.targetBand} · {row.scope.segmentIds.length} đoạn</h3>
      <p>Tổng hợp {row.coverageStatus||row.overallCoverage} · Vị trí {row.positionCoverage} · Chất lượng {row.qualityCoverage}</p>
      {!!row.reasons.length&&<p>{row.reasons.join(' · ')}</p>}
    </article>)}
  </section>;
}

export default function RoadCoverage({project}:{project:string}){
  const path='/projects/'+project;
  const coverage=useResource(path+'/road-coverage',signal=>request<Coverage>(path+'/road-coverage',{signal}));
  const documents=useResource(path+'/handover-documents',signal=>request<Documents>(path+'/handover-documents',{signal}));
  return <section className="panel stack"><h1>Phạm vi tuyến</h1>
    <h2>Nghĩa vụ theo đoạn</h2>
    {message(coverage)&&<p role="status">{message(coverage)}</p>}
    {coverage.data?.scopes.length===0&&<p>Chưa có nghĩa vụ theo đoạn.</p>}
    <div className="recordGrid">{coverage.data?.scopes.map(row=><article key={row.obligationId} className="recordCard stack">
      <h3>{row.packageName||row.defectTypeCode||'Nghĩa vụ '+row.obligationId.slice(0,8)}</h3>
      <p>Đoạn {row.roadSectionId.slice(0,8)} · Mốc {row.from.toLocaleString('vi-VN')}–{row.to.toLocaleString('vi-VN')}</p>
      <small>Phiên bản vị trí {row.locationVersion}</small>
    </article>)}</div>
    <h2>Hồ sơ bàn giao</h2>
    {message(documents)&&<p role="status">{message(documents)}</p>}
    {documents.data?.items.length===0&&<p>Chưa có hồ sơ bàn giao.</p>}
    <div className="recordGrid">{documents.data?.items.map(row=><article key={row.id} className="recordCard stack">
      <h3>{row.documentNo}</h3><p>{row.handoverDate} · {row.fileId?'Đã có tệp':'Chưa có tệp'}</p>
      <small>{row.isMapped?'Đã được dùng để xác nhận phạm vi':'Chưa được dùng để xác nhận phạm vi'}</small>
    </article>)}</div>
    {!!coverage.data?.sources.length&&<><h2>Nguồn dùng để đối chiếu</h2>
      {coverage.data.sources.map(row=><p key={row.kind+row.id}>{row.kind} · {row.from||'Chưa có ngày đầu'} – {row.to||'Chưa có ngày cuối'} · {row.provenance}</p>)}</>}
    <h2>Lịch sử xác nhận</h2>
    {coverage.data?.history.length===0&&<p>Chưa có xác nhận phạm vi.</p>}
    {coverage.data?.history.map(row=><p key={row.id}>{dateTime(row.confirmedAtUtc)} · {row.actorDisplay||'Chưa có tên người duyệt'} · {row.reason}</p>)}
  </section>;
}
