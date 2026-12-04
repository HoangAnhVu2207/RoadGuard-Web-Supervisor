import {request,pages} from './http';
import {useResource,message,dateTime} from './resource';
import {projectRoot,taskLabel,type Task,type Plan,type Dataset} from './schedule';
export default function Detail({project,kind,id}:{project:string,kind:string,id:string}){
 const field=kind==='field',plan=kind==='plan';
 const path=plan?'/survey-plans/'+id:field?projectRoot(project)+'/field-inspection-tasks/'+id:'/survey-tasks/'+id;
 const detail=useResource(path+project,async signal=>{
   const row=await request<Task&Plan>(path,{signal});
   if(row.projectId!==project)throw Error('Hồ sơ thuộc dự án khác');return row;
 });
 const data=detail.data;
 return <section className="stack panel"><h1>{plan?'Kế hoạch bay':field?'Nhiệm vụ hiện trường':data?taskLabel(data):'Nhiệm vụ khảo sát'}</h1>
 {message(detail)&&<p role="status">{message(detail)}</p>}{data&&<>
 <dl><dt>{plan?'Mã kế hoạch':'Mã nhiệm vụ'}</dt><dd>{id}</dd><dt>Trạng thái</dt><dd>{data.status}</dd>
 <dt>{plan?'Giờ bay dự kiến':'Hạn hoàn thành'}</dt><dd>{dateTime(plan?data.plannedAt:data.dueAt)}</dd>
 {data.instructions&&<><dt>Hướng dẫn</dt><dd>{data.instructions}</dd></>}</dl>
 {plan&&data.occurrences?.map(o=><p key={o.id}>{dateTime(o.plannedStartAt)} · {o.status}</p>)}
 {!field&&!plan&&<Datasets project={project} task={id}/>}</>}</section>;
}
function Datasets({project,task}:{project:string,task:string}){
 const state=useResource(task,signal=>pages<Dataset>('/survey-tasks/'+task+'/datasets',signal));
 return <section><h2>Các lượt nộp video</h2>{message(state)&&<p role="status">{message(state)}</p>}
 {state.data?.map(d=><a data-testid="dataset" key={d.id} className="rowbtn" href={'#/'+project+'/dataset/'+d.id}>Lượt {d.versionNo} · {dateTime(d.submittedAt)} · {d.integrityStatus}</a>)}
 {state.data?.length===0&&<p>Operator chưa nộp video.</p>}</section>;
}
