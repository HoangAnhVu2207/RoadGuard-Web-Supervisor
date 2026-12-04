import {useState} from 'react';
import {CalendarRange, ClipboardList, FileClock, HardHat, ListChecks, ShieldCheck} from 'lucide-react';
import {request} from './http';
import {ReportDetails} from './ReportDetails';
import {dateTime,useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {StatusPill} from './RecordMeta';
import {defectName,metricLabel,reasonLabel,statusLabel} from './labels';
import './Operations.scss';
import './Records.scss';

type History = {id:string;kind:string;recordedAtUtc:string;reason:string};
type LifecycleView = {constructionCompletion:string;operationalClosure:string;warrantyRecorded:boolean;acceptsNewReports:boolean;operationalClosureEligibility:string;outstandingMandatoryObligationIds:string[];missingReasons:string[];history:History[]};
type Metric = {code:string;dimensions:Record<string,string>;value:number|null;unit:string;availability:string;reasonCodes:string[]};
type Summary = {readAt:string;metrics:Metric[];warnings:string[]};

export function Lifecycle({project}: {project:string}) {
  const path = '/projects/'+project+'/lifecycle';
  const state = useResource(path,signal => request<LifecycleView>(path,{signal}));
  const data = state.data;
  return <section className="stack supLifecycle">
    <header className="supFeatureTitle"><h1>Vòng đời dự án</h1></header>
    <ResourceState state={state} loading="Đang tải vòng đời dự án…"/>
    {data && <>
      <div className="lifecycleGrid">
        <article className="recordCard lifecycleCard"><HardHat size={20} aria-hidden="true"/><div>
          <h2>Hoàn thành thi công</h2><StatusPill>{statusLabel(data.constructionCompletion)}</StatusPill>
        </div></article>
        <article className="recordCard lifecycleCard"><ShieldCheck size={20} aria-hidden="true"/><div>
          <h2>Bảo hành</h2><StatusPill>{data.warrantyRecorded ? 'Đã ghi thời hạn' : 'Chưa ghi thời hạn'}</StatusPill>
        </div></article>
        <article className="recordCard lifecycleCard"><ClipboardList size={20} aria-hidden="true"/><div>
          <h2>Tiếp nhận phản ánh</h2><StatusPill>{data.acceptsNewReports ? 'Đang tiếp nhận' : 'Ngừng tiếp nhận'}</StatusPill>
        </div></article>
        <article className="recordCard lifecycleCard"><ListChecks size={20} aria-hidden="true"/><div>
          <h2>Đóng vận hành</h2>
          <StatusPill>{statusLabel(data.operationalClosure)}</StatusPill>
          <p>{statusLabel(data.operationalClosureEligibility)} để đóng vận hành</p>
        </div></article>
      </div>
      <section className="panel stack lifecycleSupporting">
        <h2>Điều kiện và nghĩa vụ</h2>
        {data.missingReasons.length ? <ul>{data.missingReasons.map(reason => <li key={reason} title={reason}>{reasonLabel(reason)}</li>)}</ul>
          : <p>Chưa ghi nhận điều kiện còn thiếu.</p>}
        <p>{data.outstandingMandatoryObligationIds.length} nghĩa vụ bắt buộc còn mở</p>
      </section>
      <section className="panel stack lifecycleSupporting">
        <h2>Lịch sử vòng đời</h2>
        {data.history.length === 0 && <EmptyState title="Chưa có thay đổi vòng đời."/>}
        {data.history.map(row => <article key={row.id}>
          <strong>{statusLabel(row.kind)}</strong><p>{dateTime(row.recordedAtUtc)}{row.reason && ' · '+row.reason}</p>
        </article>)}
      </section>
    </>}
  </section>;
}

function metricValue(item: Metric) {
  if (item.value == null) return 'Chưa có số liệu';
  if (item.unit === 'percent') return item.value.toLocaleString('vi-VN',{maximumFractionDigits:1})+'%';
  if (item.unit === 'bytes') return (item.value/(1024*1024)).toLocaleString('vi-VN',{maximumFractionDigits:2})+' MiB';
  return item.value.toLocaleString('vi-VN');
}

export function Reports({project}: {project:string}) {
  const [period,setPeriod] = useState<{from?:string;to?:string}>({});
  const [error,setError] = useState('');
  const [detail,setDetail] = useState<string>();
  const query = new URLSearchParams();
  if (period.from) query.set('from',period.from+'T00:00:00+07:00');
  if (period.to) query.set('to',period.to+'T23:59:59.999+07:00');
  const path = '/projects/'+project+'/reports/summary?'+query;
  const state = useResource(path,signal => request<Summary>(path,{signal}));
  const metrics = Array.from(new Set(state.data?.metrics.map(metric => metric.code)));
  return <section className="stack supReports">
    <header className="supFeatureTitle"><h1>Báo cáo dự án</h1>
      {state.data && <p>Dữ liệu lúc {dateTime(state.data.readAt)}</p>}
    </header>
    <form className="panel recordActions reportFilters" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const from = String(fields.get('from') || '');
      const to = String(fields.get('to') || '');
      if (from && to && from>to) {setError('Ngày kết thúc phải từ ngày bắt đầu trở đi.');return;}
      setError('');
      setPeriod({from,to});
    }}>
      <CalendarRange size={21} className="reportFilterIcon" aria-hidden="true"/>
      <label>Từ ngày<input name="from" type="date"/></label>
      <label>Đến ngày<input name="to" type="date"/></label>
      <button className="primary">Lọc báo cáo</button>
      {error && <p role="alert">{error}</p>}
    </form>
    <ResourceState state={state} loading="Đang tổng hợp báo cáo…"/>
    {state.data?.metrics.length === 0 && <EmptyState title="Chưa có chỉ số cho kỳ này.">Thử chọn khoảng thời gian khác.</EmptyState>}
    {state.data && <>
      <div className="recordGrid reportGrid">{state.data.metrics.map((item,index) => <article key={item.code+index} className="recordCard reportMetric">
        <h2>{metricLabel(item.code)}</h2>
        <strong className={item.value==null ? 'metricUnavailable' : ''}>{metricValue(item)}</strong>
        {item.dimensions?.status && <p>{statusLabel(item.dimensions.status)}</p>}
        {item.dimensions?.band && <p>{defectName(item.dimensions.band)}</p>}
        {item.reasonCodes.length>0 && <small>{item.reasonCodes.map(reasonLabel).join(' · ')}</small>}
      </article>)}</div>
      {state.data.warnings.length>0 && <details className="recordCard reportWarnings"><summary>Giới hạn dữ liệu ({state.data.warnings.length})</summary>
        <ul>{state.data.warnings.map(warning => <li key={warning} title={warning}>{reasonLabel(warning)}</li>)}</ul>
      </details>}
    </>}
    <section className="panel stack">
      <h2>Đối chiếu chi tiết</h2>
      <div className="recordActions">
        <label>Chỉ số<select value={detail === 'timeline' ? '' : detail ?? ''} onChange={event => setDetail(event.target.value||undefined)}>
          <option value="">Chọn chỉ số cần đối chiếu</option>
          {metrics.map(code => <option key={code} value={code}>{metricLabel(code)}</option>)}
        </select></label>
        <button className="secondary reportHistory" aria-pressed={detail==='timeline'} onClick={() => setDetail(detail==='timeline' ? undefined : 'timeline')}>
          <FileClock size={16} aria-hidden="true"/>Lịch sử dự án
        </button>
      </div>
      {detail && <ReportDetails key={project+'/'+query+'/'+detail} project={project} query={query} detail={detail}/>}
    </section>
  </section>;
}
