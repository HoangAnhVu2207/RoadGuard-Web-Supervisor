import {useMemo, useRef} from 'react';
import {ArrowRight, Film, Plane} from 'lucide-react';
import {request, pages} from '../core/http';
import {useResource} from '../core/resource';
import {EmptyState, ResourceState} from '../shared/ResourceState/ResourceState';
import {DeadlinePill, ShortId, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {MediaPreviewCard} from '../shared/MediaPreviewCard/MediaPreviewCard';
import {loadProjectSurfaceFrames} from '../shared/RouteMap/surface-frames.api';
import {duplicatedPrefixes, formatDateTime, statusLabel} from '../core/labels';
import {useCardEntrance} from '../core/motion';
import {projectRoot, surveys, taskLabel, type Task, type Plan, type Dataset} from '../core/schedule';
import {workspaceHref} from '../core/navigation';
import './Task.scss';

const isCompleted = (status?: string) => ['COMPLETED', 'APPROVED', 'CONFIRMED', 'CANCELLED'].includes((status ?? '').toUpperCase());

export function SurveyIndex({project}: {project: string}) {
  const state = useResource(project, signal => surveys(project, signal));
  const framesState = useResource('surface-gallery/' + project, () => loadProjectSurfaceFrames(project));
  const scope = useRef<HTMLDivElement>(null);
  const dupIds = useMemo(() => duplicatedPrefixes((state.data ?? []).map(t => t.id)), [state.data]);
  const frames = framesState.data?.frames ?? [];
  useCardEntrance(scope, state.data);
  return <section className="stack supTasks">
    <header className="supFeatureTitle">
      <h1>Nhiệm vụ khảo sát</h1>
      {state.data && <p>{state.data.length} nhiệm vụ · xem trước ảnh mặt đường từ drone</p>}
    </header>
    <ResourceState state={state} loading="Đang tải nhiệm vụ khảo sát…"/>
    {state.data?.length === 0 && <EmptyState title="Chưa có nhiệm vụ khảo sát.">
      Nhiệm vụ sẽ xuất hiện khi quản lý dự án phân công chuyến bay.
    </EmptyState>}
    <div className="rgMediaGrid" ref={scope}>
      {state.data?.map((task, idx) => {
        const previewFrame = frames.length ? frames[idx % frames.length] : undefined;
        const imgSrc = previewFrame ? `/api/v1/files/${encodeURIComponent(previewFrame.frameFileId)}/content` : undefined;
        const href = workspaceHref(project, 'surveys/' + task.id);
        return <MediaPreviewCard
          key={task.id}
          href={href}
          imageSrc={imgSrc}
          imageAlt={taskLabel(task)}
          topLeft={<StatusPill tone={isCompleted(task.status) ? 'ok' : task.status === 'SUBMITTED' ? 'wait' : 'neutral'}>
            {statusLabel(task.status)}
          </StatusPill>}
          topRight={<span className="rgMediaGlassPill">{previewFrame ? 'Ảnh bay AI' : 'Khảo sát drone'}</span>}
          bottomLeft={task.dueAt ? <DeadlinePill at={task.dueAt} status={task.status} prefix="Hạn nộp"/> : undefined}
          title={<><Plane size={16} aria-hidden="true"/>{taskLabel(task)}</>}
          subtitle={`Người điều khiển: ${task.operatorDisplayName ?? 'Chưa phân công'}`}
          meta={<span className="supTaskCodeChip">Mã <ShortId value={task.id} label="mã nhiệm vụ" disambiguate={dupIds} compact/></span>}
          actions={<a className="secondary supTaskLink" href={href}>Mở nhiệm vụ <ArrowRight size={15} aria-hidden="true"/></a>}
        />;
      })}
    </div>
  </section>;
}

export default function Detail({project,kind,id,occurrenceId}: {project:string;kind:string;id:string;occurrenceId?:string}) {
  const field = kind === 'field';
  const plan = kind === 'plan';
  const path = plan ? '/survey-plans/'+id : field ? projectRoot(project)+'/field-inspection-tasks/'+id : '/survey-tasks/'+id;
  const detail = useResource(path+project, async signal => {
    const row = await request<Task & Plan>(path,{signal});
    if (row.projectId !== project) throw Error('Hồ sơ thuộc dự án khác.');
    return row;
  });
  const operators = useResource(!field && !plan ? project : '', signal => field || plan ? Promise.resolve([]) : surveys(project,signal));
  const data = detail.data;
  const occurrence = plan && occurrenceId ? data?.occurrences?.find(row=>row.id===occurrenceId) : undefined;
  const operator = data?.operatorDisplayName || operators.data?.find(task => task.id === id)?.operatorDisplayName;
  const recordLabel = plan ? 'Mã kế hoạch' : 'Mã nhiệm vụ';
  const dueOrStart = occurrence?.plannedStartAt ?? (plan ? data?.plannedAt : data?.dueAt);
  const currentStatus = occurrence?.status ?? data?.status;
  return <section className="stack supTasks">
    <header className="supFeatureTitle">
      <h1>{plan ? 'Kế hoạch bay' : field ? 'Nhiệm vụ hiện trường' : data ? taskLabel(data) : 'Nhiệm vụ khảo sát'}</h1>
    </header>
    <ResourceState state={detail} loading="Đang tải hồ sơ…"/>
    {data && plan && occurrenceId && !occurrence && <EmptyState title="Lượt bay không còn trong kế hoạch này.">
      <a className="recordLink" href={workspaceHref(project,'plan/'+id)}>Mở kế hoạch bay</a>
    </EmptyState>}
    {data && (!plan || !occurrenceId || occurrence) && <>
      <article className="panel supTaskCard">
        <header>
          <h2>Thông tin {occurrence ? 'lượt bay' : plan ? 'kế hoạch' : 'nhiệm vụ'}</h2>
          <StatusPill tone={isCompleted(currentStatus) ? 'ok' : currentStatus === 'SUBMITTED' ? 'wait' : 'neutral'}>
            {statusLabel(currentStatus)}
          </StatusPill>
        </header>
        {dueOrStart && <div className="supTaskHighlight">
          <DeadlinePill at={dueOrStart} prefix={plan ? 'Giờ bay dự kiến' : 'Hạn nộp'} status={currentStatus}/>
          <span className="supTaskCodeChip">{recordLabel} #{id.slice(0, 4)}</span>
        </div>}
        <dl className="supTaskFacts">
          <div><dt>{recordLabel}</dt><dd><ShortId value={id} label={recordLabel.toLowerCase()}/></dd></div>
          <div><dt>{plan ? 'Giờ bay dự kiến' : 'Hạn hoàn thành'}</dt><dd>{formatDateTime(dueOrStart)}</dd></div>
          {occurrence && <div><dt>Mã lượt bay</dt><dd><ShortId value={occurrence.id} label="mã lượt bay"/></dd></div>}
          {occurrence?.plannedEndAt && <div><dt>Giờ kết thúc dự kiến</dt><dd>{formatDateTime(occurrence.plannedEndAt)}</dd></div>}
          {!field && !plan && <div><dt>Người điều khiển</dt><dd>{operator ?? (operators.data === undefined && !operators.error ? 'Đang tải…' : data.operatorId
            ? <ShortId value={data.operatorId} label="mã nhân sự"/> : 'Chưa có thông tin')}</dd></div>}
          {field && data.taskCode && <div><dt>Mã hiện trường</dt><dd><ShortId value={data.taskCode} label="mã hiện trường"/></dd></div>}
        </dl>
        {data.instructions && <p className="supTaskInstructions">{data.instructions}</p>}
      </article>
      {plan && data.occurrences?.length ? <section className="panel supTaskCard">
        <h2>Các lượt trong kế hoạch</h2>
        <ul className="supTaskOccurrences">{data.occurrences.map(row => <li key={row.id}>
          <a className="recordLink" aria-current={row.id===occurrenceId?'page':undefined}
            href={workspaceHref(project,'plan/'+id+'/'+row.id)}>{formatDateTime(row.plannedStartAt)}</a>
          <StatusPill>{statusLabel(row.status)}</StatusPill>
        </li>)}</ul>
      </section> : null}
      {!field && !plan && <Datasets project={project} task={id}/>}
    </>}
  </section>;
}

function Datasets({project,task}: {project:string;task:string}) {
  const state = useResource(task,signal => pages<Dataset>('/survey-tasks/'+task+'/datasets',signal));
  return <section className="stack supTaskDatasets">
    <h2>Các lượt nộp video</h2>
    <ResourceState state={state} loading="Đang tải lượt nộp video…"/>
    {state.data?.length === 0 && <EmptyState title="Chưa có lượt nộp video.">
      Video sẽ xuất hiện sau khi người điều khiển nộp dữ liệu chuyến bay.
    </EmptyState>}
    {state.data?.map(dataset => <article className="panel supTaskCard" key={dataset.id}>
      <header><h3><Film size={18} aria-hidden="true"/>Lượt nộp {dataset.versionNo}</h3>
        <StatusPill>{statusLabel(dataset.integrityStatus)}</StatusPill></header>
      <dl className="supTaskFacts">
        <div><dt>Thời điểm nộp</dt><dd>{formatDateTime(dataset.submittedAt)}</dd></div>
        <div><dt>Mã lượt nộp</dt><dd><ShortId value={dataset.id} label="mã lượt nộp"/></dd></div>
      </dl>
      <a data-testid="dataset" className="primary supTaskLink" href={workspaceHref(project,'dataset/'+dataset.id)}>
        Xem video &amp; phân tích AI <ArrowRight size={16} aria-hidden="true"/><span className="supSrOnly"> →</span>
      </a>
    </article>)}
  </section>;
}
