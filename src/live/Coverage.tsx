import {FileText,MapPinned} from 'lucide-react';
import {request} from './http';
import {dateTime,useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {defectName,reasonLabel,statusLabel} from './labels';
import './Records.scss';
import './Coverage.scss';

type Scope = {obligationId:string;roadSectionId:string;locationVersion:string;from:number;to:number;packageName?:string;defectTypeCode?:string};
type Coverage = {scopes:Scope[];sources:{kind:string;id:string;from?:string;to?:string;provenance:string}[];history:{id:string;reason:string;confirmedAtUtc:string;actorDisplay?:string}[]};
type Documents = {items:{id:string;documentNo:string;handoverDate:string;fileId?:string;isMapped:boolean}[]};
type DatasetCoverage = {methodVersion:string;items:{scope:{targetBand:string;segmentIds:string[]};positionCoverage:string;qualityCoverage:string;overallCoverage:string;coverageStatus?:string;reasons:string[]}[]};

const sourceLabel: Record<string,string> = {HANDOVER:'Hồ sơ bàn giao', WARRANTY:'Hồ sơ bảo hành', ROAD_GEOMETRY:'Tim tuyến'};
const provenanceLabel: Record<string,string> = {TEST_ONLY:'Dữ liệu kiểm thử', REAL_SOURCE:'Nguồn thực tế'};

export function DatasetCoverageView({dataset}: {dataset:string}) {
  const path = '/datasets/'+dataset+'/coverage';
  const state = useResource(path,signal => request<DatasetCoverage>(path,{signal}));
  return <section className="stack coverageSection">
    <h2>Phạm vi bay của lượt nộp</h2>
    <ResourceState state={state} loading="Đang tải đánh giá phạm vi…"/>
    {state.data?.items.length === 0 && <EmptyState title="Chưa có đánh giá phạm vi cho lượt nộp này."/>}
    <div className="recordGrid">{state.data?.items.map((row,index) => <article className="recordCard stack" key={row.scope.targetBand+index}>
      <header><h3>{defectName(row.scope.targetBand)}</h3><StatusPill>{statusLabel(row.coverageStatus || row.overallCoverage)}</StatusPill></header>
      <p className="recordFacts">{row.scope.segmentIds.length} đoạn · Định vị {statusLabel(row.positionCoverage)} · Chất lượng {statusLabel(row.qualityCoverage)}</p>
      {!!row.reasons.length && <p className="coverageNote">{row.reasons.map(reasonLabel).join(' · ')}</p>}
    </article>)}</div>
  </section>;
}

export default function RoadCoverage({project}: {project:string}) {
  const path = '/projects/'+project;
  const coverage = useResource(path+'/road-coverage',signal => request<Coverage>(path+'/road-coverage',{signal}));
  const documents = useResource(path+'/handover-documents',signal => request<Documents>(path+'/handover-documents',{signal}));
  return <section className="stack roadCoverage">
    <header className="supFeatureTitle"><h1>Phạm vi tuyến</h1></header>
    <section className="stack coverageSection">
      <h2>Nghĩa vụ theo đoạn</h2>
      <ResourceState state={coverage} loading="Đang tải nghĩa vụ theo đoạn…"/>
      {coverage.data?.scopes.length === 0 && <EmptyState title="Chưa có nghĩa vụ theo đoạn."/>}
      <div className="recordGrid">{coverage.data?.scopes.map(row => <article key={row.obligationId} className="recordCard stack">
        <header><h3>{row.packageName || (row.defectTypeCode ? defectName(row.defectTypeCode) : 'Nghĩa vụ kiểm tra')}</h3>
          <ShortId value={row.obligationId} label="mã nghĩa vụ"/></header>
        <p className="recordFacts"><MapPinned size={16} aria-hidden="true"/>Mốc {row.from.toLocaleString('vi-VN')}–{row.to.toLocaleString('vi-VN')}</p>
        <div className="recordFacts">Đoạn <ShortId value={row.roadSectionId} label="mã đoạn"/>
          Phiên bản vị trí <ShortId value={row.locationVersion} label="mã phiên bản"/></div>
      </article>)}</div>
    </section>
    <section className="stack coverageSection">
      <h2>Hồ sơ bàn giao</h2>
      <ResourceState state={documents} loading="Đang tải hồ sơ bàn giao…"/>
      {documents.data?.items.length === 0 && <EmptyState title="Chưa có hồ sơ bàn giao."/>}
      <div className="recordGrid">{documents.data?.items.map(row => <article key={row.id} className="recordCard stack">
        <header><h3>{row.documentNo}</h3><StatusPill>{row.isMapped ? 'Đã đối chiếu' : 'Chờ đối chiếu'}</StatusPill></header>
        <p className="recordFacts">Ngày bàn giao {row.handoverDate}</p>
        {row.fileId ? <a className="secondary recordLink" href={'/api/v1/files/'+row.fileId+'/content'} target="_blank" rel="noreferrer">
          <FileText size={16} aria-hidden="true"/>Xem PDF bàn giao
        </a> : <p className="coverageNote">Chưa đính kèm PDF.</p>}
      </article>)}</div>
    </section>
    {coverage.data && <section className="panel stack coverageSection">
      <h2>Nguồn dùng để đối chiếu</h2>
      {coverage.data.sources.length === 0 && <EmptyState title="Chưa có nguồn đối chiếu."/>}
      {coverage.data.sources.map(row => <div className="coverageRow" key={row.kind+row.id}>
        <strong>{sourceLabel[row.kind] ?? 'Hồ sơ đối chiếu'}</strong>
        <div className="recordFacts"><ShortId value={row.id}/><span>{row.from || 'Chưa có ngày đầu'} – {row.to || 'Chưa có ngày cuối'}</span>
          {row.provenance && <span title={row.provenance}>{provenanceLabel[row.provenance] ?? 'Chưa rõ nguồn gốc'}</span>}
        </div>
      </div>)}
    </section>}
    <section className="panel stack coverageSection">
      <h2>Lịch sử xác nhận</h2>
      {coverage.data?.history.length === 0 && <EmptyState title="Chưa có xác nhận phạm vi."/>}
      {coverage.data?.history.map(row => <div className="coverageRow" key={row.id}>
        <strong>{row.actorDisplay || 'Chưa có tên người xác nhận'}</strong>
        <p>{dateTime(row.confirmedAtUtc)}{row.reason && ' · '+row.reason}</p>
      </div>)}
    </section>
  </section>;
}
