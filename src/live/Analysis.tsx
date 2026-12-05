import {lazy,Suspense,useLayoutEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Film,Maximize2,MapPin,RefreshCw} from 'lucide-react';
import {request,writeJson} from './http';
import {projectRoot} from './schedule';
import {useResource} from './resource';
import {EmptyState,LoadingState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {defectName,reasonLabel,statusLabel} from './labels';
import {workspaceHref} from './navigation';
import {DatasetCoverageView} from './Coverage';
import {EvidenceDialog} from '../components/EvidenceDialog/EvidenceDialog';
import {AnalysisPlayer,validBox,type BoundingBox} from './AnalysisPlayer';
import {useCheckedCommand} from './useCheckedCommand';
import {usePreviewConfig} from './preview';
import './Analysis.scss';

const PositionMap = lazy(() => import('./RouteMap'));
type Work = {workId:string;sourceVideoFileId:string;jobId:string;currentAttemptId:string;state:string;errorCode?:string};
type Job = {id:string;jobType:string;status:string;attemptNumber:number;version?:string;error?:string};
type Preview = {sourceVideoFileId:string;status:string;contentPath?:string;errorCode?:string};
type Detection = {detectionId:string;frameFileId?:string;typeCode:string|null;timestampMs?:number};
type Candidate = Detection & {frameFileId:string;projectId:string;jobId:string;runId:string;attemptId:string;sourceVideoFileId:string;timestampMs:number;confidence:number;boundingBox?:BoundingBox};
type Track = {workId:string;attemptId:string;sourceVideoFileId:string;positionMeaning:string;measuredTelemetryStatus:string;
  intervals:{startMs:number;endMs:number;latitude:number;longitude:number}[]};
const pageSize = 50;
const workLabels: Record<string,string> = {
  Pending:'Đang chờ phân tích', Admitted:'Đã tiếp nhận phân tích', Running:'Đang phân tích',
  ArtifactsReady:'Đang lưu kết quả phân tích', Ingested:'Đã phân tích',
  RetryableFailed:'Phân tích thất bại', TerminalFailed:'Phân tích thất bại', Cancelled:'Đã hủy phân tích',
};
const previewLabels: Record<string,string> = {
  PENDING:'Đang chuẩn bị bản xem video.', PROCESSING:'Bản xem video đang được tạo.',
  FAILED:'Tạo bản xem video thất bại.', ABSENT:'Chưa có nguồn để tạo bản xem video.',
};

function WorkStatus({work}: {work:Work}) {
  const tone = work.state === 'Ingested' ? 'ok' : work.state === 'Cancelled' ? 'neutral'
    : work.state === 'RetryableFailed' || work.state === 'TerminalFailed' ? 'issue' : 'wait';
  return <StatusPill tone={tone}>{workLabels[work.state] ?? statusLabel(work.state)}</StatusPill>;
}

function RefreshAnalysis({refresh}: {refresh:() => void}) {
  return <button type="button" className="secondary analysisRefresh" onClick={refresh}>
    <RefreshCw size={15} aria-hidden="true"/>Kiểm tra lại phân tích
  </button>;
}

async function works(project:string,dataset:string,signal:AbortSignal) {
  const submission = await request<{projectId:string;surveyTaskId:string}>('/datasets/'+dataset,{signal});
  if (submission.projectId !== project) throw Error('Lượt nộp thuộc dự án khác.');
  const rows: Work[] = [];
  const path = projectRoot(project)+'/ai-videos?datasetId='+dataset;
  for (;;) {
    const page = await request<{items:Work[];hasMore:boolean}>(path+'&offset='+rows.length+'&limit='+pageSize,{signal});
    rows.push(...page.items);
    if (!page.hasMore) break;
    if (!page.items.length) throw Error('Danh sách lượt phân tích chưa tải đầy đủ.');
  }
  return {taskId:submission.surveyTaskId,rows};
}

function coordinates(track:Track | undefined,candidate:Candidate): {text:string; position?:[number,number]} {
  if (track?.workId !== candidate.runId || track.attemptId !== candidate.attemptId || track.sourceVideoFileId !== candidate.sourceVideoFileId ||
      track.positionMeaning !== 'DRONE_REFERENCE_NOT_GROUND_LOCATION' ||
      !['PAIRED_SRT','EMBEDDED_SRT','EXTERNAL_SRT'].includes(track.measuredTelemetryStatus)) {
    return {text:'Chưa có GPS đo được cho lượt này'};
  }
  const cue = track.intervals?.find(row => row.startMs <= candidate.timestampMs && row.endMs > candidate.timestampMs);
  if (!cue || !Number.isFinite(cue.latitude) || Math.abs(cue.latitude)>90 ||
      !Number.isFinite(cue.longitude) || Math.abs(cue.longitude)>180) return {text:'Chưa có GPS tại khung hình'};
  return {text:cue.latitude.toFixed(6)+', '+cue.longitude.toFixed(6), position:[cue.longitude,cue.latitude]};
}

function timestamp(value?: number) {
  if (value === undefined || !Number.isFinite(value) || value < 0) return 'Chưa có mốc video';
  const seconds = Math.floor(value/1000);
  const units = [Math.floor(seconds/60), seconds%60].map(unit => String(unit).padStart(2,'0'));
  return units.join(':') + ',' + String(value%1000).padStart(3,'0');
}

export function Analysis({project,dataset,workId}: {project:string;dataset:string;workId?:string}) {
  const list = useResource(project+dataset,signal => works(project,dataset,signal));
  const work = list.data?.rows.find(row => row.workId === workId);
  if (work) return <Player key={work.workId+'/'+work.currentAttemptId} project={project} work={work} refresh={list.retry}/>;
  const taskId = list.data?.taskId;
  return <section className="stack analysisRuns">
    <a className="supBack" href={workspaceHref(project,taskId ? 'surveys/'+taskId : 'surveys')}>
      <ArrowLeft size={17} aria-hidden="true"/>{taskId ? 'Về nhiệm vụ khảo sát' : 'Về danh sách nhiệm vụ khảo sát'}
    </a>
    <header className="supFeatureTitle analysisHead">
      <div><h1>Lượt phân tích video</h1>
        {!!list.data?.rows.length && !workId && <p>{list.data.rows.length} lượt phân tích</p>}
      </div>
      {list.data && <RefreshAnalysis refresh={list.retry}/>}
    </header>
    <ResourceState state={list} loading="Đang tải lượt phân tích…"/>
    {workId && list.data ? <EmptyState title="Lượt phân tích này không nằm trong lượt nộp đã chọn.">
      Quay về danh sách để mở lượt phân tích khác.
    </EmptyState> : list.data?.rows.map(row => <article className="panel analysisRun" key={row.workId}>
      <header><h2><Film size={18} aria-hidden="true"/>Lượt phân tích</h2>
        <WorkStatus work={row}/>
      </header>
      <div className="analysisRunFacts">
        <span>Mã lượt <ShortId value={row.workId} label="mã lượt phân tích"/></span>
        {row.errorCode && <span title={row.errorCode}>{reasonLabel(row.errorCode)}</span>}
      </div>
      <a className="secondary analysisRunAction" href={workspaceHref(project,'dataset/'+dataset+'/'+row.workId)}>
        Xem lượt phân tích <ArrowRight size={16} aria-hidden="true"/>
      </a>
    </article>)}
    {!workId && list.data?.rows.length === 0 && <EmptyState title="Chưa có lượt phân tích cho video đã nộp."/>}
    {list.data && !workId && <div className="panel"><DatasetCoverageView key={dataset} dataset={dataset}/></div>}
  </section>;
}

function Player({project,work,refresh}: {project:string;work:Work;refresh:() => void}) {
  const [index,setIndex] = useState(0);
  const [videoError,setVideoError] = useState(false);
  const [videoRetry,setVideoRetry] = useState(0);
  const [large,setLarge] = useState(false);
  const [showMap,setShowMap] = useState(false);
  const [jobReason,setJobReason] = useState('');
  const {capabilities} = usePreviewConfig();
  const list = useRef<HTMLDivElement>(null);
  const root = projectRoot(project);
  const offset = Math.floor(index/pageSize)*pageSize;
  const previewResource = '/files/'+work.sourceVideoFileId+'/preview';
  const previewPath = '/api/v1'+previewResource+'/content';
  const jobPath = '/processing-jobs/'+work.jobId;
  const readPreview = async (signal?:AbortSignal) => {
    const result = await request<Preview>(previewResource,{signal});
    if (result.sourceVideoFileId !== work.sourceVideoFileId || (result.status === 'READY' && result.contentPath !== previewPath)) {
      throw Error('Nguồn bản xem video không khớp.');
    }
    return result;
  };
  const readJob = async (signal?:AbortSignal) => {
    const result = await request<Job>(jobPath,{signal});
    if (result.id !== work.jobId || result.jobType !== 'AI_ANALYSIS' || !Number.isSafeInteger(result.attemptNumber) || result.attemptNumber < 1) {
      throw Error('Thông tin công việc phân tích không khớp.');
    }
    return result;
  };
  const preview = useResource(work.sourceVideoFileId,readPreview);
  const job = useResource(work.jobId+'/'+work.currentAttemptId,readJob);
  const retryPreview = useCheckedCommand(
    (_:true,key)=>writeJson<Preview>(previewResource+'/retry','POST','{}',key),
    async receipt=>{
      if (receipt.sourceVideoFileId!==work.sourceVideoFileId) throw Error('Phản hồi tạo lại bản xem không khớp video.');
      return readPreview();
    },
    ()=>{setVideoError(false);preview.retry();},
  );
  const retryJob = useCheckedCommand(
    (input:{version:string;reason:string;attempt:number},key)=>writeJson<Job>(jobPath+'/retry','POST',JSON.stringify({reason:input.reason}),key,input.version),
    async (receipt,input)=>{
      if (receipt.id!==work.jobId || receipt.attemptNumber!==input.attempt+1) throw Error('Phản hồi phân tích lại không khớp công việc.');
      const fresh = await readJob();
      if (fresh.attemptNumber<receipt.attemptNumber) throw Error('Chưa đọc được lần xử lý mới.');
      return fresh;
    },
    ()=>{setJobReason('');refresh();},
  );
  const track = useResource(work.workId,signal => request<Track>(root+'/ai-videos/'+work.workId+'/telemetry',{signal}));
  const page = useResource(work.jobId+'/'+offset,async signal => {
    if (work.state !== 'Ingested') return {items:[] as Detection[],hasMore:false};
    const result = await request<{jobId:string;attemptId:string;items:Detection[];hasMore:boolean}>(
      root+'/ai-jobs/'+work.jobId+'/detections?offset='+offset+'&limit='+pageSize,{signal});
    if (result.jobId !== work.jobId || result.attemptId !== work.currentAttemptId) {
      throw Error('Lượt phân tích đã thay đổi. Hãy kiểm tra lại phân tích.');
    }
    return result;
  });
  const row = page.data?.items[index-offset];
  const candidate = useResource(row?.detectionId ?? 'no-detection',async signal => {
    if (!row) return null;
    const result = await request<Candidate>(root+'/ai-candidates/'+row.detectionId,{signal});
    if (result.detectionId !== row.detectionId || result.projectId !== project ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(result.frameFileId) ||
        (row.frameFileId && result.frameFileId !== row.frameFileId) || result.sourceVideoFileId !== work.sourceVideoFileId ||
        result.attemptId !== work.currentAttemptId || result.jobId !== work.jobId || result.runId !== work.workId) {
      throw Error('Nguồn ảnh và lượt phân tích không khớp.');
    }
    return result;
  });
  const detection = row ? candidate.data : undefined;
  const gps = detection ? coordinates(track.data,detection) : undefined;
  const confidence = detection && Number.isFinite(detection.confidence)
    ? (100*detection.confidence).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%' : '';
  const playable = !videoError && preview.data?.status === 'READY';
  const failed = work.state === 'RetryableFailed' || work.state === 'TerminalFailed';
  const canRetryJob = capabilities.retryAnalysis && work.state==='RetryableFailed' && job.data?.status==='FAILED' && job.data.version;
  const errorCode = work.errorCode ?? (failed && job.data?.status === 'FAILED' ? job.data.error : undefined);
  const hasNext = Boolean(page.data && (page.data.hasMore || index-offset+1 < page.data.items.length));
  const hasSelection = Boolean(row || index>0);

  useLayoutEffect(() => {
    const panel = list.current;
    const active = panel?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!panel || !active) return;
    const panelTop = panel.getBoundingClientRect().top;
    const itemTop = active.getBoundingClientRect().top-panelTop;
    if (itemTop < 0) panel.scrollTop += itemTop;
    else if (itemTop+active.offsetHeight > panel.clientHeight) panel.scrollTop += itemTop+active.offsetHeight-panel.clientHeight;
  },[index,page.data]);

  function select(value: number) {
    setLarge(false);
    setIndex(value);
  }

  const name = detection ? defectName(detection.typeCode) : row ? defectName(row.typeCode) : '';
  const retryMedia = () => {
    setVideoError(false);
    setVideoRetry(value => value+1);
    preview.retry();
  };
  return <section className="stack analysisScreen">
    <header className="analysisHead">
      <h1>Video khảo sát</h1>
      <div className="analysisRunFacts"><WorkStatus work={work}/>
        <ShortId value={work.workId} label="mã lượt phân tích"/>
        {job.data && <span>Lần xử lý {job.data.attemptNumber}</span>}
        {job.error && <span title={job.error}>Chưa đọc được số lần xử lý</span>}
        {errorCode && <span title={errorCode}>{reasonLabel(errorCode)}</span>}
      </div>
      <RefreshAnalysis refresh={refresh}/>
    </header>
    {capabilities.retryAnalysis && (canRetryJob || retryJob.status.busy || retryJob.status.stale || retryJob.status.unresolved) &&
      <form className="panel analysisRetry" onSubmit={event=>{
        event.preventDefault();
        if (canRetryJob && job.data?.version && jobReason.trim()) {
          void retryJob.execute({version:job.data.version,reason:jobReason.trim(),attempt:job.data.attemptNumber});
        }
      }}>
        <label>Lý do phân tích lại<input value={jobReason} onChange={event=>setJobReason(event.target.value)}
          required maxLength={1000} disabled={retryJob.status.busy||retryJob.status.unresolved}/></label>
        <button type="submit" className="secondary" disabled={!canRetryJob||!jobReason.trim()||retryJob.status.busy||retryJob.status.stale||retryJob.status.unresolved}>
          {retryJob.status.busy?'Đang gửi…':'Phân tích lại'}
        </button>
        {retryJob.status.error && <p role="status">{retryJob.status.error}</p>}
        {retryJob.status.stale && <button className="secondary" type="button" onClick={()=>{retryJob.reset();job.retry();}}>Tải lại phiên bản công việc</button>}
        {retryJob.status.unresolved && <button className="secondary" type="button" onClick={()=>void retryJob.execute()}>Kiểm tra lệnh phân tích lại</button>}
      </form>}
    <div className="analysisGrid">
      <div className="panel analysisVideo">
        {playable
          ? <AnalysisPlayer key={videoRetry} src={previewPath} detection={detection}
              label={detection ? [name,confidence].filter(Boolean).join(' · ') : undefined} onError={() => setVideoError(true)}/>
          : <div className="analysisPlaceholder">
              {preview.data === undefined ? <ResourceState state={preview} loading="Đang tải video khảo sát…"/>
                : <EmptyState title={videoError ? 'Chưa phát được video.' : previewLabels[preview.data.status] ?? 'Bản xem video chưa sẵn sàng.'}>
                  {preview.data.status === 'FAILED' && preview.data.errorCode &&
                    <p className="analysisPreviewCode" title={preview.data.errorCode}>{reasonLabel(preview.data.errorCode)}</p>}
                  <div className="analysisPreviewActions">
                    <button className="secondary" type="button" onClick={retryMedia}>Kiểm tra lại video</button>
                    {capabilities.retryVideoPreview && preview.data.status==='FAILED' && !retryPreview.status.unresolved &&
                      <button className="secondary" type="button" disabled={retryPreview.status.busy} onClick={()=>void retryPreview.execute(true)}>
                        {retryPreview.status.busy?'Đang gửi…':'Tạo lại bản xem'}
                      </button>}
                  </div>
                </EmptyState>}
            </div>}
        {retryPreview.status.error && <p role="status">{retryPreview.status.error}</p>}
        {retryPreview.status.unresolved && <button type="button" className="secondary" onClick={()=>void retryPreview.execute()}>Kiểm tra lệnh tạo bản xem</button>}
        <div className="analysisNav" aria-label="Chuyển phát hiện">
          <button className="secondary" aria-disabled={!index} onClick={() => {if (index) select(index-1);}}>
            <ArrowLeft size={16} aria-hidden="true"/>Lỗi trước
          </button>
          <strong aria-live="polite">{hasSelection ? 'Lỗi '+(index+1) : '—'}</strong>
          <button className="secondary" aria-disabled={!hasNext} onClick={() => {if (hasNext) select(index+1);}}>
            Lỗi sau<ArrowRight size={16} aria-hidden="true"/>
          </button>
        </div>
      </div>
      <aside className="panel analysisEvidence analysisDetections" aria-label="Danh sách phát hiện AI">
        <h2>Phát hiện AI</h2>
        <ResourceState state={page} loading="Đang tải danh sách phát hiện…"/>
        {page.data?.items.length === 0 && <EmptyState title={work.state === 'Ingested' ? 'Không có phát hiện.'
          : failed || work.state === 'Cancelled' ? 'Lượt này không có kết quả.' : 'Lượt này chưa có kết quả.'}/>}
        <div ref={list} className={'analysisList'+(hasSelection && !page.data ? ' analysisListPending' : '')}>
          {page.data?.items.map((item,localIndex) => <button className="secondary" type="button" key={item.detectionId}
            aria-current={index === offset+localIndex ? 'true' : undefined} onClick={() => select(offset+localIndex)}>
            <span>{defectName(item.typeCode)}{item.timestampMs !== undefined && <small>{timestamp(item.timestampMs)}</small>}</span>
            <span className="analysisNumber">Lỗi {offset+localIndex+1}</span>
          </button>)}
        </div>
      </aside>
      {(hasSelection || (!page.data && !page.error)) && <article className="panel analysisEvidence analysisProof">
        <h2>Minh chứng phát hiện</h2>
        {detection ? <EvidenceFrame key={detection.detectionId} detection={detection} name={name} confidence={confidence}
          open={() => setLarge(true)}/> : <div className="analysisFrameDetails" aria-busy={!candidate.error && !page.error}>
          <div className="analysisFrameStage">
            <div className="analysisFrameState">
              {row ? <ResourceState state={candidate} loading="Đang tải minh chứng…"/>
                : page.error ? <EmptyState title="Chưa mở được phát hiện."/>
                : <LoadingState label="Đang chọn phát hiện…"/>}
            </div>
          </div>
          <div className="analysisFrameCaption" aria-hidden="true"/>
        </div>}
        <div className="analysisPosition">
          <strong>Vị trí thiết bị bay (GPS)</strong>
          {detection ? <>
            <ResourceState state={track} loading="Đang đối chiếu GPS…"/>
            {track.data && <p data-testid="detection-gps">{gps?.text}</p>}
            {gps?.position && <button className="secondary analysisMapToggle" type="button" aria-expanded={showMap} onClick={() => setShowMap(value => !value)}>
              <MapPin size={17} aria-hidden="true"/>{showMap ? 'Đóng bản đồ' : 'Xem vị trí thiết bị bay trên bản đồ'}
            </button>}
          </> : <p>{candidate.error || page.error ? 'Chưa đọc được vị trí của phát hiện.' : 'Đang chờ thông tin khung hình…'}</p>}
        </div>
        {showMap && gps?.position && <Suspense fallback={<LoadingState label="Đang tải bản đồ…"/>}>
          <PositionMap position={gps.position}/>
        </Suspense>}
      </article>}
    </div>
    {large && detection && <EvidenceDialog title="Ảnh phát hiện AI" onClose={() => setLarge(false)}>
      <FrameImage source={detection} alt="Ảnh phát hiện AI phóng lớn"/>
    </EvidenceDialog>}
  </section>;
}

function FrameImage({source,alt,onLoad,onError}: {source:Candidate;alt:string;onLoad?:()=>void;onError?:()=>void}) {
  const box = source.boundingBox;
  const [size,setSize] = useState<{width:number;height:number}>();
  return <div className="sourceFrame">
    <img data-detection={source.detectionId} src={'/api/v1/files/'+source.frameFileId+'/content'} alt={alt}
      onLoad={event => {
        const {naturalWidth:width,naturalHeight:height} = event.currentTarget;
        if (width && height) setSize({width,height});
        onLoad?.();
      }} onError={onError}/>
    {size && validBox(box) && <svg className="sourceFrameBox" data-testid="frame-detection-box"
      viewBox={'0 0 '+size.width+' '+size.height} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect x={box.x*size.width} y={box.y*size.height} width={box.width*size.width} height={box.height*size.height}
        vectorEffect="non-scaling-stroke"/>
    </svg>}
  </div>;
}

function EvidenceFrame({detection,name,confidence,open}: {detection:Candidate;name:string;confidence:string;open:()=>void}) {
  const [attempt,setAttempt] = useState(0);
  const [status,setStatus] = useState<'loading'|'ready'|'error'>('loading');
  return <div className="analysisFrameDetails">
    <div className="analysisFrameStage" aria-busy={status === 'loading'}>
      {status !== 'error' && <FrameImage key={attempt} source={detection} alt="Ảnh phát hiện AI"
        onLoad={() => setStatus('ready')} onError={() => setStatus('error')}/>}
      {status === 'loading' && <div className="analysisFrameState"><LoadingState label="Đang tải ảnh…"/></div>}
      {status === 'error' && <div className="analysisFrameState"><EmptyState title="Chưa tải được ảnh minh chứng.">
        <button className="secondary" type="button" onClick={() => {setStatus('loading');setAttempt(value => value+1);}}>Thử tải lại ảnh</button>
      </EmptyState></div>}
    </div>
    <div className="analysisFrameCaption">
      <div><h3>{name}</h3><p>Mốc {timestamp(detection.timestampMs)}{confidence && ' · Độ tin cậy '+confidence}</p></div>
      <button type="button" className="secondary" disabled={status !== 'ready'} onClick={open}>
        <Maximize2 size={16} aria-hidden="true"/>Mở ảnh lớn
      </button>
    </div>
  </div>;
}
