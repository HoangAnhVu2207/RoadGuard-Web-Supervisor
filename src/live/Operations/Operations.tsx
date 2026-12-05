import {lazy,Suspense,useMemo,useRef,useState} from 'react';
import {
  ArrowRight,BarChart3,CalendarRange,ClipboardList,Download,FileClock,HardHat,
  ListChecks,Map as MapIcon,ShieldCheck,SlidersHorizontal,
} from 'lucide-react';
import {Button} from '@/components/arc/button/button';
import {request} from '../core/http';
import {ReportDetails,ReportExportHistory,reportStateLabel} from './ReportDetails';
import {emptyPeriod,guid,number,reportPeriod,reportReason,type Period,type ReportMetric,type ReportSummary} from './reporting.api';
import {geometry,segmentSet,validArea,validLine} from '../Geometry/geometry.api';
import {useResource} from '../core/resource';
import {EmptyState,LoadingState,ResourceState} from '../shared/ResourceState/ResourceState';
import {ShortId,StatusPill} from '../shared/RecordMeta/RecordMeta';
import {defectName,formatBytes,formatDateTime,metricLabel,reasonLabel,statusLabel} from '../core/labels';
import {workspaceHref} from '../core/navigation';
import {LifecycleActions,type LifecycleView} from '../Lifecycle/LifecycleActions';
import './Operations.scss';
import '../shared/RecordMeta/Records.scss';

const RouteMap = lazy(() => import('../shared/RouteMap/RouteMap'));

function lifecycleTone(code?: string, ok?: boolean): 'ok' | 'wait' | 'neutral' {
  if (ok) return 'ok';
  const c = code?.toUpperCase() ?? '';
  if (['CONFIRMED', 'COMPLETED', 'ACTIVE', 'CLOSED'].includes(c)) return 'ok';
  if (['DECLARED', 'PENDING', 'IN_PROGRESS', 'ELIGIBLE'].includes(c)) return 'wait';
  return 'neutral';
}

export function Lifecycle({project}: {project:string}) {
  const path = '/projects/'+project+'/lifecycle';
  const state = useResource(path,signal => request<LifecycleView>(path,{signal}));
  const [updated,setUpdated] = useState<LifecycleView>();
  const [notice,setNotice] = useState('');
  const data = updated ?? state.data;
  const steps = data ? [
    {num: 1, title: 'Hoàn thành thi công', icon: HardHat, status: statusLabel(data.constructionCompletion), tone: lifecycleTone(data.constructionCompletion), sub: data.constructionCompletion?.toUpperCase() === 'CONFIRMED' ? 'Đã xác nhận hoàn thành thi công' : 'Chờ PM trình khai báo & Supervisor xác nhận'},
    {num: 2, title: 'Bảo hành', icon: ShieldCheck, status: data.warrantyRecorded ? 'Đã ghi thời hạn' : 'Chưa ghi thời hạn', tone: lifecycleTone(undefined, data.warrantyRecorded), sub: data.warrantyRecorded ? 'Đã có hồ sơ căn cứ bảo hành' : 'Ghi nhận thời hạn tại Hồ sơ dự án'},
    {num: 3, title: 'Tiếp nhận phản ánh', icon: ClipboardList, status: data.acceptsNewReports ? 'Đang tiếp nhận' : 'Ngừng tiếp nhận', tone: lifecycleTone(undefined, data.acceptsNewReports), sub: data.acceptsNewReports ? 'Cho phép điều phối phản ánh vào dự án' : 'Đã ngừng nhận phản ánh mới'},
    {num: 4, title: 'Đóng vận hành', icon: ListChecks, status: statusLabel(data.operationalClosure), tone: lifecycleTone(data.operationalClosure), sub: `${statusLabel(data.operationalClosureEligibility)} để đóng vận hành`},
  ] : [];

  return <section className="stack supLifecycle">
    <header className="supFeatureTitle">
      <h1>Vòng đời dự án</h1>
      <p>Theo dõi tiến trình 4 giai đoạn từ hoàn thành thi công, bảo hành đến đóng vận hành.</p>
    </header>
    {notice && <p role="status">{notice}</p>}
    <ResourceState state={state} loading="Đang tải vòng đời dự án…"/>
    {data && <>
      <ol className="lifecycleStepper" aria-label="Bốn giai đoạn vòng đời">
        {steps.map(({num, title, icon: Icon, status, tone, sub}, i) => <li key={title} className={'lifecycleStep is-' + tone}>
          <div className="lifecycleStepTop">
            <span className="lifecycleStepNum">Bước {num}</span>
            <span className="lifecycleStepIcon"><Icon size={18} aria-hidden="true"/></span>
          </div>
          <h2>{title}</h2>
          <StatusPill tone={tone}>{status}</StatusPill>
          {sub && <p>{sub}</p>}
          {i < steps.length - 1 && <ArrowRight size={16} aria-hidden="true" className="lifecycleConnector"/>}
        </li>)}
      </ol>
      <LifecycleActions key={project} data={data} onSaved={(saved,message)=>{setUpdated(saved);setNotice(message);}} reload={()=>{
        setNotice('');
        void request<LifecycleView>(path).then(setUpdated).catch(()=>{setUpdated(undefined);state.retry();});
      }}/>
      <div className="lifecycleTwoCol">
        <section className="panel stack lifecycleSupporting">
          <h2>Điều kiện và nghĩa vụ</h2>
          {data.missingReasons.length ? <ul>{data.missingReasons.map(reason => <li key={reason} title={reason}>{reasonLabel(reason)}</li>)}</ul>
            : <p>Chưa ghi nhận điều kiện còn thiếu.</p>}
          <div className="lifecycleCounts">
            <span><strong>{data.outstandingMandatoryObligationIds.length}</strong> nghĩa vụ bắt buộc còn mở</span>
            {Boolean(data.responsibilities?.length) && <span><strong>{data.responsibilities?.filter(row=>row.currentProjectId===project).length}</strong> nghĩa vụ do dự án phụ trách</span>}
          </div>
          <a className="secondary recordLink" href={'#/'+project+'/duties'}>Xem nghĩa vụ và thời hạn <ArrowRight size={15} aria-hidden="true"/></a>
        </section>
        <section className="panel stack lifecycleSupporting">
          <h2>Lịch sử vòng đời</h2>
          {data.history.length === 0 && !data.actions?.some(row=>row.projectId===project) && <EmptyState title="Chưa có thay đổi vòng đời."/>}
          {data.history.map(row => <article className="lifecycleHistoryRow" key={row.id}>
            <strong>{statusLabel(row.kind)}</strong><p>{formatDateTime(row.recordedAtUtc)}{row.reason && ' · '+row.reason}</p>
          </article>)}
          {data.actions?.filter(row=>row.projectId===project).map(row=><article className="lifecycleHistoryRow" key={row.id}>
            <strong>{statusLabel(row.kind)}</strong><p>{formatDateTime(row.at)}</p>
          </article>)}
        </section>
      </div>
    </>}
  </section>;
}

function metricValue(item: ReportMetric) {
  if (item.value == null) return '—';
  if (item.unit === 'percent') return number.format(item.value)+'%';
  if (item.unit === 'bytes') return formatBytes(item.value);
  const units: Record<string,string> = {m:'m',m2:'m²',m3:'m³','m²':'m²','m³':'m³',mm:'mm',kg:'kg',cm:'cm'};
  return number.format(item.value)+(units[item.unit] ? ' '+units[item.unit] : '');
}

const primaryCodes = ['repairItemsByStatus','defectsByStatus','reportsReceived','surveyTasksByStatus'] as const;
const metricTitle = (item:ReportMetric) => {
  const {status,band} = item.dimensions;
  if (status && !guid.test(status)) return reportStateLabel(status);
  if (band) {
    const positions: Record<string,string> = {FULL:'Toàn mặt đường',TOTAL:'Toàn tuyến',EDGE:'Lề đường',CARRIAGEWAY:'Mặt đường'};
    return positions[band] ?? defectName(band);
  }
  return '';
};

function summarizeRows(rows?: ReportMetric[]) {
  if (!rows?.length) return {headline: '—', unavailable: true, breakdown: [] as {label: string; value: string}[]};
  const valid = rows.filter(r => r.value != null);
  if (!valid.length) return {headline: '—', unavailable: true, breakdown: []};
  if (valid.every(r => r.unit === 'count')) {
    const total = valid.reduce((s, r) => s + (r.value ?? 0), 0);
    const breakdown = valid.map(r => ({label: metricTitle(r) || 'Tổng', value: number.format(r.value!)}));
    return {headline: number.format(total), unavailable: false, breakdown};
  }
  return {headline: metricValue(valid[0]), unavailable: false, breakdown: valid.slice(1).map(r => ({label: metricTitle(r), value: metricValue(r)}))};
}

function ReportRouteOverview({project, secondaryCodes, groups, onOpen}: {
  project: string; secondaryCodes: string[]; groups: Map<string, ReportMetric[]>; onOpen: (code: string) => void;
}) {
  const geomState = useResource('report-geom/'+project, signal => geometry(project, signal));
  const data = geomState.data;
  const setId = data?.sets[0]?.id;
  const routeVersionId = data?.submission.confirmedRouteVersionId;
  const roadSectionId = data?.submission.roadSectionId;
  const segState = useResource(
    data?.routePath && setId && routeVersionId && roadSectionId ? `report-seg/${project}/${routeVersionId}/${setId}` : '',
    signal => data?.routePath && setId && routeVersionId && roadSectionId
      ? segmentSet(project, roadSectionId, routeVersionId, data.routePath, setId, signal) : Promise.resolve(null),
  );
  const [selectedSeg, setSelectedSeg] = useState('');
  const segments = segState.data?.segments ?? [];
  const line = validLine(segState.data?.route?.wgs84Centerline) ? segState.data!.route!.wgs84Centerline : data?.line;
  const canMap = validLine(line) || segments.some(s => validLine(s.wgs84Geometry) || validArea(s.wgs84Geometry));

  return <div className="reportRouteSplit">
    <section className="panel stack reportRouteMapCol">
      <h2><MapIcon size={18} aria-hidden="true"/>Phân bố tuyến &amp; đoạn dự án</h2>
      <ResourceState state={geomState} loading="Đang tải hình học tuyến…"/>
      {canMap ? <Suspense fallback={<LoadingState label="Đang tải bản đồ tuyến…"/>}>
        <RouteMap project={project} line={line} segments={segments} selected={selectedSeg} onSelect={setSelectedSeg}/>
      </Suspense> : geomState.data !== undefined && <EmptyState title="Dự án chưa có dữ liệu tọa độ WGS84 để hiển thị bản đồ."/>}
    </section>
    <aside className="panel stack reportSecondaryCol">
      <h2>Chỉ số chi tiết bổ sung</h2>
      {!secondaryCodes.length && <EmptyState title="Không có chỉ số bổ sung."/>}
      <div className="reportSecondaryList">
        {secondaryCodes.map(code => {
          const rows = groups.get(code) ?? [];
          return <div key={code} className="reportSecCard">
            <div className="reportSecHead">
              <h3>{metricLabel(code)}</h3>
              <button type="button" className="reportTextBtn" onClick={() => onOpen(code)}>Đối chiếu</button>
            </div>
            <ul>{rows.slice(0, 5).map((row, idx) => <li key={idx}>
              <span>{row.dimensions.status && guid.test(row.dimensions.status)
                ? <ShortId value={row.dimensions.status} label="mã đoạn" compact/>
                : metricTitle(row) || 'Tổng hợp'}</span>
              <strong className={row.value == null ? 'isMuted' : ''}>{metricValue(row)}</strong>
            </li>)}</ul>
            {rows.length > 5 && <details><summary>Xem thêm {rows.length - 5} dòng</summary>
              <ul>{rows.slice(5).map((row, idx) => <li key={idx}>
                <span>{row.dimensions.status && guid.test(row.dimensions.status)
                  ? <ShortId value={row.dimensions.status} label="mã đoạn" compact/>
                  : metricTitle(row) || 'Tổng hợp'}</span>
                <strong className={row.value == null ? 'isMuted' : ''}>{metricValue(row)}</strong>
              </li>)}</ul>
            </details>}
          </div>;
        })}
      </div>
    </aside>
  </div>;
}

function isoDaysAgo(days: number) {
  const now = new Date(Date.now() + 7 * 3600_000);
  const start = new Date(now.getTime() - days * 86400_000);
  return {from: start.toISOString().slice(0, 10), to: now.toISOString().slice(0, 10)};
}

export function Reports({project}: {project:string}) {
  const [period,setPeriod] = useState<Period>(emptyPeriod);
  const [fromInput,setFromInput] = useState('');
  const [toInput,setToInput] = useState('');
  const [error,setError] = useState('');
  const [tab,setTab] = useState<'comparison' | 'route' | 'exports'>('comparison');
  const [detail,setDetail] = useState<string>('timeline');
  const firstDay = useRef<HTMLInputElement>(null);
  const comparison = useRef<HTMLHeadingElement>(null);
  const query = reportPeriod(period);
  const path = '/projects/'+project+'/reports/summary'+(query.size?'?'+query:'');
  const state = useResource(path,async signal=>{
    const summary = await request<ReportSummary>(path,{signal});
    if (summary.projectId!==project) throw Error('Báo cáo không khớp với dự án đang mở.');
    return summary;
  });

  const {groups, allCodes, secondaryCodes} = useMemo(() => {
    const map = new Map<string,ReportMetric[]>();
    for (const metric of state.data?.metrics ?? []) {
      const rows = map.get(metric.code) ?? [];
      rows.push(metric);
      map.set(metric.code,rows);
    }
    const ordered = [...new Set([...primaryCodes, ...map.keys()])].filter(code => map.has(code));
    const secondary = ordered.filter(c => !(primaryCodes as readonly string[]).includes(c));
    return {groups: map, allCodes: ordered, secondaryCodes: secondary};
  }, [state.data]);

  function openDetail(code:string) {
    setTab('comparison');
    setDetail(code);
    requestAnimationFrame(() => {
      comparison.current?.focus({preventScroll:true});
      comparison.current?.scrollIntoView({block:'nearest'});
    });
  }

  function applyQuick(days: number | null) {
    setError('');
    if (days === null) { setFromInput(''); setToInput(''); setPeriod(emptyPeriod); return; }
    const range = isoDaysAgo(days);
    setFromInput(range.from);
    setToInput(range.to);
    setPeriod(range);
  }

  const verifiedBytes = groups.get('verifiedSourceBytes')?.[0]?.value;
  const acceptanceRate = groups.get('repairAcceptanceRate')?.[0];

  return <section className="stack supReports">
    <header className="reportPageHead">
      <div className="supFeatureTitle">
        <h1>Báo cáo dự án</h1>
        {state.data && <p>Cập nhật lúc {formatDateTime(state.data.readAt)}</p>}
      </div>
      <a className="secondary reportSystemLink" href={workspaceHref(project, 'system')}>
        <SlidersHorizontal size={15} aria-hidden="true"/>Danh mục &amp; Lưu giữ
      </a>
    </header>

    <form className="panel reportFilterBar" aria-label="Lọc kỳ báo cáo" onSubmit={event => {
      event.preventDefault();
      if (Boolean(fromInput)!==Boolean(toInput)) {setError('Chọn cả ngày bắt đầu và ngày kết thúc.');return;}
      if (fromInput && toInput && fromInput>toInput) {setError('Ngày kết thúc phải từ ngày bắt đầu trở đi.');return;}
      setError('');
      setPeriod({from: fromInput, to: toInput});
    }}>
      <div className="reportFilterInputs">
        <CalendarRange size={19} className="reportFilterIcon" aria-hidden="true"/>
        <label>Từ ngày<input name="from" type="date" lang="vi-VN" ref={firstDay} value={fromInput}
          aria-invalid={Boolean(error)} onChange={e => { setFromInput(e.target.value); setError(''); }}/></label>
        <label>Đến ngày<input name="to" type="date" lang="vi-VN" value={toInput}
          aria-invalid={Boolean(error)} onChange={e => { setToInput(e.target.value); setError(''); }}/></label>
        <Button variant="primary" size="sm" type="submit">Lọc báo cáo</Button>
        <Button type="button" variant="secondary" size="sm" onClick={()=>{applyQuick(null); firstDay.current?.focus();}}>Đặt lại bộ lọc</Button>
      </div>
      <div className="reportQuickPresets" role="group" aria-label="Chọn nhanh khoảng thời gian">
        <button type="button" onClick={() => applyQuick(7)}>7 ngày</button>
        <button type="button" onClick={() => applyQuick(30)}>30 ngày</button>
        <button type="button" onClick={() => applyQuick(null)}>Toàn kỳ</button>
      </div>
      {error && <p className="reportFilterError" role="alert">{error}</p>}
    </form>

    {period.from && <p className="recordFacts">Kỳ báo cáo từ {period.from.split('-').reverse().join('/')} đến {period.to.split('-').reverse().join('/')} · giờ Việt Nam</p>}
    <ResourceState state={state} loading="Đang tổng hợp báo cáo…"/>
    {state.data?.metrics.length === 0 && <EmptyState title="Chưa có chỉ số cho kỳ này.">Thử chọn khoảng thời gian khác.</EmptyState>}

    {/* Tầng 2: Đúng 4 KPI chính, bấm trực tiếp vào thẻ để đối chiếu */}
    {state.data && state.data.metrics.length > 0 && <>
      <div className="reportKpi4">
        {primaryCodes.map(code => {
          const rows = groups.get(code);
          const sum = summarizeRows(rows);
          const extraNote = code === 'repairItemsByStatus' && acceptanceRate?.value != null
            ? `Tỷ lệ nghiệm thu: ${number.format(acceptanceRate.value)}%`
            : code === 'surveyTasksByStatus' && verifiedBytes != null
            ? `Nguồn xác minh: ${formatBytes(verifiedBytes)}`
            : code === 'defectsByStatus' && groups.get('matchedDistinctDefects')?.[0]?.value != null
            ? `Đã đối chiếu: ${number.format(groups.get('matchedDistinctDefects')![0].value!)}`
            : sum.breakdown.slice(0, 2).map(b => `${b.label}: ${b.value}`).join(' · ');
          const active = tab === 'comparison' && detail === code;
          return <button key={code} type="button" className={'reportKpiCard' + (active ? ' isSelected' : '')}
            aria-label={'Đối chiếu ' + metricLabel(code)} aria-controls="report-comparison"
            onClick={() => openDetail(code)}>
            <span className="reportKpiLabel">{metricLabel(code)}</span>
            <strong className={sum.unavailable ? 'isUnavailable' : ''}>{sum.headline}</strong>
            <span className="reportKpiSub">{extraNote || 'Bấm để xem đối chiếu chi tiết'}</span>
          </button>;
        })}
      </div>
      {state.data.warnings.length>0 && <details className="recordCard reportWarnings"><summary>Lưu ý dữ liệu ({state.data.warnings.length})</summary>
        <ul>{state.data.warnings.map(warning => <li key={warning} title={warning}>{reportReason(warning)}</li>)}</ul>
      </details>}
    </>}

    {/* Tầng 3: 3 tab rõ ràng tận dụng toàn bộ chiều rộng 24 inch */}
    <div className="reportTabs" role="tablist" aria-label="Nội dung báo cáo">
      <button type="button" role="tab" aria-selected={tab === 'comparison'} className={tab === 'comparison' ? 'isActive' : ''}
        onClick={() => setTab('comparison')}>
        <BarChart3 size={15} aria-hidden="true"/>Đối chiếu &amp; Lịch sử dự án
      </button>
      <button type="button" role="tab" aria-selected={tab === 'route'} className={tab === 'route' ? 'isActive' : ''}
        onClick={() => setTab('route')}>
        <MapIcon size={15} aria-hidden="true"/>Phân bố theo tuyến &amp; Chỉ số phụ
      </button>
      <button type="button" role="tab" aria-selected={tab === 'exports'} className={tab === 'exports' ? 'isActive' : ''}
        onClick={() => setTab('exports')}>
        <Download size={15} aria-hidden="true"/>Tệp đã xuất
      </button>
    </div>

    {tab === 'comparison' && <section className="panel stack reportComparison" id="report-comparison">
      <div className="reportComparisonHead">
        <h2 ref={comparison} tabIndex={-1}>Đối chiếu chi tiết</h2>
        <div className="recordActions">
          <label className="reportMetricSelect">
            <span>Chỉ số</span>
            <select aria-label="Chỉ số" value={detail === 'timeline' ? '' : detail ?? ''} onChange={event => setDetail(event.target.value || 'timeline')}>
              <option value="">Chọn chỉ số cần đối chiếu</option>
              {allCodes.map(code => <option key={code} value={code}>{metricLabel(code)}</option>)}
            </select>
          </label>
          <button type="button" className="secondary reportHistory" aria-pressed={detail==='timeline'} onClick={() => setDetail('timeline')}>
            <FileClock size={16} aria-hidden="true"/>Lịch sử dự án
          </button>
        </div>
      </div>
      {detail && <ReportDetails key={project+'/'+query+'/'+detail} project={project} query={query} detail={detail}/>}
    </section>}

    {tab === 'route' && <ReportRouteOverview project={project} secondaryCodes={secondaryCodes} groups={groups} onOpen={openDetail}/>}

    {tab === 'exports' && <section className="panel stack">
      <h2>Tệp đã xuất</h2>
      <ReportExportHistory project={project}/>
    </section>}
  </section>;
}
