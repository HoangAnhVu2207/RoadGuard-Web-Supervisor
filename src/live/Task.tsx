import {useRef} from 'react';
import {ArrowRight, Film, Plane} from 'lucide-react';
import {request,pages} from './http';
import {useResource,dateTime} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {statusLabel} from './labels';
import {useCardEntrance} from './motion';
import {projectRoot,surveys,taskLabel,type Task,type Plan,type Dataset} from './schedule';
import {workspaceHref} from './navigation';
import './Task.scss';

export function SurveyIndex({project}: {project: string}) {
  const state = useResource(project, signal => surveys(project, signal));
  const scope = useRef<HTMLDivElement>(null);
  useCardEntrance(scope, state.data);
  return <section className="stack supTasks">
    <header className="supFeatureTitle">
      <h1>Nhiệm vụ khảo sát</h1>
      {state.data && <p>{state.data.length} nhiệm vụ</p>}
    </header>
    <ResourceState state={state} loading="Đang tải nhiệm vụ khảo sát…"/>
    {state.data?.length === 0 && <EmptyState title="Chưa có nhiệm vụ khảo sát.">
      Nhiệm vụ sẽ xuất hiện khi quản lý dự án phân công chuyến bay.
    </EmptyState>}
    <div className="supTaskList" ref={scope}>
      {state.data?.map(task => <article className="panel supTaskCard" key={task.id} data-card-enter>
        <header><h2><Plane size={18} aria-hidden="true"/>{taskLabel(task)}</h2><StatusPill>{statusLabel(task.status)}</StatusPill></header>
        <dl className="supTaskFacts">
          <div><dt>Người điều khiển</dt><dd>{task.operatorDisplayName ?? 'Chưa có thông tin'}</dd></div>
          <div><dt>Hạn hoàn thành</dt><dd>{dateTime(task.dueAt)}</dd></div>
          <div><dt>Mã nhiệm vụ</dt><dd><ShortId value={task.id} label="mã nhiệm vụ"/></dd></div>
        </dl>
        <a className="secondary supTaskLink" href={workspaceHref(project,'surveys/'+task.id)}>Mở nhiệm vụ <ArrowRight size={16} aria-hidden="true"/></a>
      </article>)}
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
        <header><h2>Thông tin {occurrence ? 'lượt bay' : plan ? 'kế hoạch' : 'nhiệm vụ'}</h2><StatusPill>{statusLabel(occurrence?.status??data.status)}</StatusPill></header>
        <dl className="supTaskFacts">
          <div><dt>{recordLabel}</dt><dd><ShortId value={id} label={recordLabel.toLowerCase()}/></dd></div>
          <div><dt>{plan ? 'Giờ bay dự kiến' : 'Hạn hoàn thành'}</dt><dd>{dateTime(occurrence?.plannedStartAt ?? (plan ? data.plannedAt : data.dueAt))}</dd></div>
          {occurrence && <div><dt>Mã lượt bay</dt><dd><ShortId value={occurrence.id} label="mã lượt bay"/></dd></div>}
          {occurrence?.plannedEndAt && <div><dt>Giờ kết thúc dự kiến</dt><dd>{dateTime(occurrence.plannedEndAt)}</dd></div>}
          {!field && !plan && <div><dt>Người điều khiển</dt><dd>{operator ?? (operators.data === undefined && !operators.error ? 'Đang tải…' : data.operatorId
            ? <ShortId value={data.operatorId} label="mã nhân sự"/> : 'Chưa có thông tin')}</dd></div>}
          {field && data.taskCode && <div><dt>Mã hiện trường</dt><dd>{data.taskCode}</dd></div>}
        </dl>
        {data.instructions && <p className="supTaskInstructions">{data.instructions}</p>}
      </article>
      {plan && data.occurrences?.length ? <section className="panel supTaskCard">
        <h2>Các lượt trong kế hoạch</h2>
        <ul className="supTaskOccurrences">{data.occurrences.map(row => <li key={row.id}>
          <a className="recordLink" aria-current={row.id===occurrenceId?'page':undefined}
            href={workspaceHref(project,'plan/'+id+'/'+row.id)}>{dateTime(row.plannedStartAt)}</a>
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
        <div><dt>Thời điểm nộp</dt><dd>{dateTime(dataset.submittedAt)}</dd></div>
        <div><dt>Mã lượt nộp</dt><dd><ShortId value={dataset.id} label="mã lượt nộp"/></dd></div>
      </dl>
      <a data-testid="dataset" className="primary supTaskLink" href={workspaceHref(project,'dataset/'+dataset.id)}>
        Xem video &amp; phân tích AI <ArrowRight size={16} aria-hidden="true"/><span className="supSrOnly"> →</span>
      </a>
    </article>)}
  </section>;
}
