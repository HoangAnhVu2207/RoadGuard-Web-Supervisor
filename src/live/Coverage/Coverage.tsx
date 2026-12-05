import {useCallback,useRef,useState} from 'react';
import {FileText,MapPinned} from 'lucide-react';
import {request} from '../core/http';
import {dateTime,useResource} from '../core/resource';
import {EmptyState,ResourceState} from '../shared/ResourceState/ResourceState';
import {ShortId,StatusPill} from '../shared/RecordMeta/RecordMeta';
import {cleanProjectCode,defectName,formatDate,formatDateTime,reasonLabel,statusLabel} from '../core/labels';
import {CoverageConfirmation,CoveragePdf,provenanceLabel,sourceLabel} from './CoverageActions';
import {coverageDocuments,roadCoverage} from './coverage.api';
import {usePreviewConfig} from '../core/preview';
import '../shared/RecordMeta/Records.scss';
import './Coverage.scss';

type DatasetCoverage = {methodVersion:string;items:{scope:{targetBand:string;segmentIds:string[]};positionCoverage:string;qualityCoverage:string;overallCoverage:string;coverageStatus?:string;reasons:string[]}[]};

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
  const {capabilities} = usePreviewConfig();
  const coverage = useResource(project+'/road-coverage',signal=>roadCoverage(project,signal));
  const documents = useResource(project+'/handover-documents',signal=>coverageDocuments(project,signal));
  const [saved,setSaved] = useState('');
  const [pendingCommand,setPendingCommand] = useState<string>();
  const commandOwner = useRef<string | undefined>(undefined);
  const allowWrites = capabilities.manageRoadCoverage && coverage.data && documents.data;
  function beginCommand(id:string) {
    if (commandOwner.current && commandOwner.current!==id) return false;
    commandOwner.current = id;
    setPendingCommand(id);
    return true;
  }
  const endCommand = useCallback((id?:string)=>{
    if (id && commandOwner.current!==id) return;
    commandOwner.current = undefined;
    setPendingCommand(undefined);
  },[]);
  function onRefresh() {
    endCommand();
    setSaved('');
    coverage.retry();
    documents.retry();
  }
  function onSaved(message:string) {
    onRefresh();
    setSaved(message);
  }
  const callbacks = {onRefresh,onSaved,pendingCommand,beginCommand,endCommand};
  return <section className="stack roadCoverage">
    <header className="supFeatureTitle">
      <h1>Phạm vi tuyến</h1>
    </header>
    {saved && <p className="coverageSaved" role="status">{saved}</p>}
    <section className="stack coverageSection">
      <h2>Nghĩa vụ theo đoạn</h2>
      <ResourceState state={coverage} loading="Đang tải nghĩa vụ theo đoạn…"/>
      {coverage.data?.scopes.length === 0 && <EmptyState title="Chưa có nghĩa vụ theo đoạn."/>}
      <div className="recordGrid">{coverage.data?.scopes.map(row => <article key={row.obligationId} className="recordCard stack">
        <header><h3>{row.packageName || (row.defectTypeCode ? defectName(row.defectTypeCode) : 'Nghĩa vụ kiểm tra')}</h3>
          <ShortId value={row.obligationId} label="mã nghĩa vụ"/></header>
        <p className="recordFacts"><MapPinned size={16} aria-hidden="true"/>Mốc {row.from.toLocaleString('vi-VN')}–{row.to.toLocaleString('vi-VN')}</p>
        <p className="recordFacts">Bề ngang {row.offsetFrom.toLocaleString('vi-VN')}–{row.offsetTo.toLocaleString('vi-VN')} m</p>
        <div className="recordFacts">Đoạn <ShortId value={row.roadSectionId} label="mã đoạn"/>
          Phiên bản vị trí <ShortId value={row.locationVersion} label="mã phiên bản"/>
          Phạm vi <ShortId value={row.scopeHash} label="mã phạm vi"/></div>
      </article>)}</div>
    </section>
    <div className="coverageTwoCol">
      <section className="panel stack coverageSection">
        <h2>Hồ sơ bàn giao</h2>
        <ResourceState state={documents} loading="Đang tải hồ sơ bàn giao…"/>
        {documents.data?.items.length === 0 && <EmptyState title="Chưa có hồ sơ bàn giao."/>}
        <div className="stack">{documents.data?.items.map(row => <article key={row.id} className="coverageSubCard stack">
          <header><h3>{cleanProjectCode(row.documentNo)}</h3><StatusPill tone={row.isMapped ? 'ok' : 'wait'}>{row.isMapped ? 'Có xác nhận phạm vi' : 'Chờ đối chiếu'}</StatusPill></header>
          <p className="recordFacts">Ngày bàn giao {formatDate(row.handoverDate)}</p>
          {row.fileId ? <a className="secondary recordLink" href={'/api/v1/files/'+row.fileId+'/content'} target="_blank" rel="noreferrer">
            <FileText size={16} aria-hidden="true"/>Xem PDF bàn giao
          </a> : <p className="coverageNote">Chưa đính kèm PDF.</p>}
          {allowWrites && row.canAttachFile && !row.fileId && !row.isMapped &&
            <CoveragePdf project={project} target={{purpose:'DOCUMENT',document:row}} {...callbacks}/>}
        </article>)}</div>
        {allowWrites && documents.data?.items.length===0 &&
          <CoveragePdf project={project} target={{purpose:'DOCUMENT'}} {...callbacks}/>}
      </section>
      {coverage.data && <section className="panel stack coverageSection">
        <h2>Nguồn dùng để đối chiếu</h2>
        {coverage.data.sources.length === 0 && <EmptyState title="Chưa có nguồn đối chiếu."/>}
        {coverage.data.sources.map(row => <div className="coverageRow" key={row.kind+row.id}>
          <strong>{sourceLabel[row.kind] ?? 'Hồ sơ đối chiếu'}</strong>
          <div className="recordFacts"><ShortId value={row.id} compact/>
            {(row.from || row.to) && <span>{formatDate(row.from, row.from ?? '')}{row.to && ' – '+formatDate(row.to, row.to)}</span>}
            {row.provenance && <span title={row.provenance}>{provenanceLabel[row.provenance] ?? 'Chưa rõ nguồn gốc'}</span>}
          </div>
          {row.fileId && <a className="secondary recordLink" href={'/api/v1/files/'+row.fileId+'/content'} target="_blank" rel="noreferrer">
            <FileText size={16} aria-hidden="true"/>Xem PDF nguồn
          </a>}
        </div>)}
        {allowWrites && <CoveragePdf project={project} target={{purpose:'MAINTENANCE_BASIS'}} {...callbacks}/>}
        {allowWrites && documents.data && <CoverageConfirmation coverage={coverage.data} documents={documents.data.items} {...callbacks}/>}
      </section>}
    </div>
    <section className="panel stack coverageSection">
      <h2>Lịch sử xác nhận</h2>
      {coverage.data?.history.length === 0 && <EmptyState title="Chưa có xác nhận phạm vi."/>}
      {coverage.data?.history.map(row => <div className="coverageRow" key={row.id}>
        <div className="recordFacts"><strong>{row.actorDisplay || 'Chưa có tên người xác nhận'}</strong>
          <StatusPill>{provenanceLabel[row.provenance] ?? row.provenance}</StatusPill>
          <ShortId value={row.id} label="mã xác nhận" compact/>
        </div>
        <p>{formatDateTime(row.confirmedAtUtc)}{row.reason && ' · '+row.reason}</p>
        <p className="recordFacts">{formatDateTime(row.applicableFromUtc)} đến trước {formatDateTime(row.applicableToUtc)}
          <span>{sourceLabel[row.sourceKind]}</span><ShortId value={row.sourceId} label="mã nguồn" compact/>
          {row.supersedesId && <><span>Thay xác nhận</span><ShortId value={row.supersedesId} label="mã xác nhận trước" compact/></>}
        </p>
      </div>)}
    </section>
  </section>;
}
