import {useRef,useState} from 'react';
import {CalendarRange, ClipboardList, FileClock, HardHat, ListChecks, ShieldCheck} from 'lucide-react';
import {request} from './http';
import {ReportDetails,ReportExportHistory,reportStateLabel} from './ReportDetails';
import {ReportAncillary,ReportDefectStatistics} from './ReportAncillary';
import {emptyPeriod,guid,number,reportPeriod,reportReason,type Period,type ReportMetric,type ReportSummary} from './reporting.api';
import {dateTime,useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {defectName,metricLabel,reasonLabel,statusLabel} from './labels';
import {LifecycleActions,type LifecycleView} from './LifecycleActions';
import './Operations.scss';
import './Records.scss';


export function Lifecycle({project}: {project:string}) {
  const path = '/projects/'+project+'/lifecycle';
  const state = useResource(path,signal => request<LifecycleView>(path,{signal}));
  const [updated,setUpdated] = useState<LifecycleView>();
  const [notice,setNotice] = useState('');
  const data = updated ?? state.data;
  return <section className="stack supLifecycle">
    <header className="supFeatureTitle"><h1>Vòng đời dự án</h1></header>
    {notice && <p role="status">{notice}</p>}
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
        {Boolean(data.responsibilities?.length) && <p>{data.responsibilities?.filter(row=>row.currentProjectId===project).length} nghĩa vụ do dự án phụ trách</p>}
        <a className="recordLink" href={'#/'+project+'/duties'}>Xem nghĩa vụ và thời hạn</a>
      </section>
      <LifecycleActions key={project} data={data} onSaved={(saved,message)=>{setUpdated(saved);setNotice(message);}} reload={()=>{
        setNotice('');
        void request<LifecycleView>(path).then(setUpdated).catch(()=>{setUpdated(undefined);state.retry();});
      }}/>
      <section className="panel stack lifecycleSupporting">
        <h2>Lịch sử vòng đời</h2>
        {data.history.length === 0 && !data.actions?.some(row=>row.projectId===project) && <EmptyState title="Chưa có thay đổi vòng đời."/>}
        {data.history.map(row => <article key={row.id}>
          <strong>{statusLabel(row.kind)}</strong><p>{dateTime(row.recordedAtUtc)}{row.reason && ' · '+row.reason}</p>
        </article>)}
        {data.actions?.filter(row=>row.projectId===project).map(row=><article key={row.id}>
          <strong>{statusLabel(row.kind)}</strong><p>{dateTime(row.at)}</p>
        </article>)}
      </section>
    </>}
  </section>;
}

function metricValue(item: ReportMetric) {
  if (item.value == null) return 'Chưa có số liệu';
  if (item.unit === 'percent') return number.format(item.value)+'%';
  if (item.unit === 'bytes') return number.format(item.value/(1024*1024))+' MiB';
  const units: Record<string,string> = {m:'m',m2:'m²',m3:'m³','m²':'m²','m³':'m³',mm:'mm',kg:'kg',cm:'cm'};
  return number.format(item.value)+(units[item.unit] ? ' '+units[item.unit] : '');
}

const reportOrder = ['repairItemsByStatus','reportsReceived','surveyTasksByStatus','defectsByStatus','repairAcceptanceRate'];
const metricTitle = (item:ReportMetric) => {
  const {status,band} = item.dimensions;
  if (status && !guid.test(status)) return reportStateLabel(status);
  if (band) {
    const positions: Record<string,string> = {FULL:'Toàn mặt đường',TOTAL:'Toàn tuyến',EDGE:'Lề đường',CARRIAGEWAY:'Mặt đường'};
    return positions[band] ?? defectName(band);
  }
  return '';
};

function MetricGroup({code,rows,filtered,onOpen}: {code:string; rows:ReportMetric[]; filtered:boolean; onOpen:()=>void}) {
  const total = rows.every(row=>row.unit==='count' && row.value!=null)
    ? rows.reduce((sum,row)=>sum+(row.value ?? 0),0) : 0;
  const showChart = total>0 && rows.some(row=>row.dimensions.status);
  const render = (row:ReportMetric,index:number) => {
    const status = row.dimensions.status;
    const title = metricTitle(row);
    return <li className="reportMetricRow" key={index}>
      <div>
        {status && guid.test(status) ? <ShortId value={status} label="mã đoạn"/> : title && <span>{title}</span>}
        <strong className={row.value==null?'metricUnavailable':''}>{metricValue(row)}</strong>
      </div>
      {showChart && row.value!=null && <span className="reportBar" aria-hidden="true">
        <span style={{width:(row.value/total)*100+'%'}}/>
      </span>}
      {row.reasonCodes.length>0 && <small title={row.reasonCodes.join(', ')}>{row.reasonCodes.map(reportReason).join(' · ')}</small>}
    </li>;
  };
  return <article className="recordCard reportMetric">
    <h2>{metricLabel(code)}</h2>
    {filtered && rows.every(row=>!row.periodApplicable) && <span className="recordFacts">Theo trạng thái hiện hành</span>}
    <ul>{rows.slice(0,4).map(render)}</ul>
    {rows.length>4 && <details><summary>Xem thêm {rows.length-4} dòng</summary><ul>{rows.slice(4).map(render)}</ul></details>}
    <button type="button" className="secondary recordLink" aria-controls="report-comparison" onClick={onOpen}>Đối chiếu {metricLabel(code)}</button>
  </article>;
}

export function Reports({project,retentionFile}: {project:string; retentionFile?:string}) {
  const [period,setPeriod] = useState<Period>(emptyPeriod);
  const [error,setError] = useState('');
  const [detail,setDetail] = useState<string>();
  const [panel,setPanel] = useState<{file?:string; value:'exports' | 'admin' | 'closed'}>();
  const firstDay = useRef<HTMLInputElement>(null);
  const comparison = useRef<HTMLHeadingElement>(null);
  const query = reportPeriod(period);
  const path = '/projects/'+project+'/reports/summary'+(query.size?'?'+query:'');
  const state = useResource(path,async signal=>{
    const summary = await request<ReportSummary>(path,{signal});
    if (summary.projectId!==project) throw Error('Báo cáo không khớp với dự án đang mở.');
    return summary;
  });
  const groups = new Map<string,ReportMetric[]>();
  for (const metric of state.data?.metrics ?? []) {
    const rows = groups.get(metric.code) ?? [];
    rows.push(metric);
    groups.set(metric.code,rows);
  }
  const codes = [...new Set([...reportOrder,...groups.keys()])].filter(code=>groups.has(code));
  const opened = (panel?.file===retentionFile ? panel?.value : undefined) ?? (retentionFile ? 'admin' : undefined);

  function openDetail(code:string) {
    setDetail(code);
    comparison.current?.focus({preventScroll:true});
    comparison.current?.scrollIntoView({block:'start'});
  }

  return <section className="stack supReports">
    <header className="supFeatureTitle"><h1>Báo cáo dự án</h1>
      {state.data && <p>Dữ liệu lúc {dateTime(state.data.readAt)}</p>}
    </header>
    <form className="panel recordActions reportFilters" aria-label="Lọc kỳ báo cáo" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const from = String(fields.get('from') || '');
      const to = String(fields.get('to') || '');
      if (Boolean(from)!==Boolean(to)) {setError('Chọn cả ngày bắt đầu và ngày kết thúc.');return;}
      if (from && to && from>to) {setError('Ngày kết thúc phải từ ngày bắt đầu trở đi.');return;}
      setError('');
      setPeriod({from,to});
    }}>
      <CalendarRange size={21} className="reportFilterIcon" aria-hidden="true"/>
      <label>Từ ngày<input name="from" type="date" ref={firstDay}/></label>
      <label>Đến ngày<input name="to" type="date"/></label>
      <button className="primary">Lọc báo cáo</button>
      <button type="reset" className="secondary" onClick={()=>{setPeriod(emptyPeriod);setError('');firstDay.current?.focus();}}>Đặt lại bộ lọc</button>
      {error && <p role="alert">{error}</p>}
    </form>
    {period.from && <p className="recordFacts">Kỳ báo cáo từ {period.from.split('-').reverse().join('/')} đến {period.to.split('-').reverse().join('/')} · giờ Việt Nam</p>}
    <ResourceState state={state} loading="Đang tổng hợp báo cáo…"/>
    {state.data?.metrics.length === 0 && <EmptyState title="Chưa có chỉ số cho kỳ này.">Thử chọn khoảng thời gian khác.</EmptyState>}
    {state.data && <>
      <div className="recordGrid reportGrid">{codes.map(code=><MetricGroup key={code} code={code} rows={groups.get(code)!}
        filtered={!!period.from} onOpen={()=>openDetail(code)}/>)}</div>
      {state.data.warnings.length>0 && <details className="recordCard reportWarnings"><summary>Giới hạn dữ liệu ({state.data.warnings.length})</summary>
        <ul>{state.data.warnings.map(warning => <li key={warning} title={warning}>{reportReason(warning)}</li>)}</ul>
      </details>}
    </>}
    <section className="panel stack reportComparison" id="report-comparison">
      <h2 ref={comparison} tabIndex={-1}>Đối chiếu chi tiết</h2>
      <div className="recordActions">
        <label>Chỉ số<select value={detail === 'timeline' ? '' : detail ?? ''} onChange={event => setDetail(event.target.value||undefined)}>
          <option value="">Chọn chỉ số cần đối chiếu</option>
          {codes.map(code => <option key={code} value={code}>{metricLabel(code)}</option>)}
        </select></label>
        <button className="secondary reportHistory" aria-pressed={detail==='timeline'} onClick={() => setDetail(detail==='timeline' ? undefined : 'timeline')}>
          <FileClock size={16} aria-hidden="true"/>Lịch sử dự án
        </button>
      </div>
      {detail && <ReportDetails key={project+'/'+query+'/'+detail} project={project} query={query} detail={detail}/>}
    </section>
    <div className="reportUtilities stack">
      <details className="recordCard" open={opened==='exports'}>
        <summary onClick={event=>{event.preventDefault();setPanel({file:retentionFile,value:opened==='exports'?'closed':'exports'});}}>Tệp đã xuất</summary>
        {opened==='exports' && <ReportExportHistory project={project}/>}
      </details>
      <ReportDefectStatistics project={project}/>
      <details className="recordCard" open={opened==='admin'}>
        <summary onClick={event=>{event.preventDefault();setPanel({file:retentionFile,value:opened==='admin'?'closed':'admin'});}}>Danh mục và lưu giữ</summary>
        {opened==='admin' && <ReportAncillary key={retentionFile ?? project} project={project} initialFile={retentionFile}/>}
      </details>
    </div>
  </section>;
}
