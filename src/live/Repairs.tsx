import {useRef,useState} from 'react';
import {request,errorText} from './http';
import {useResource,message,dateTime} from './resource';
import {ReportExport} from './ReportDetails';
import {EvidenceDialog} from '../components/EvidenceDialog/EvidenceDialog';
import {normalRepairs, repairItemHref, repairRoot, repairStatus, supervisorDecision, type RepairItem} from './repairs.api';
import './Repairs.scss';
type Evidence={fileId:string;purpose:string;capturedAt?:string};
type History={decisions:{id:string;at:string;reason:string;role:string;result:string}[];attempts:{id:string;taskId:string;serverReceivedAt:string;evidence:Evidence[]}[];intakeSubmissions?:{taskId:string;submissionId:string;effective:boolean}[]};
type Photo={src:string;label:string};
function EvidencePhoto({photo,open}:{photo:Photo;open:(photo:Photo)=>void}){
 return <button type="button" className="repairPhoto" onClick={()=>open(photo)}>
   <img loading="lazy" alt={photo.label} src={photo.src}/><span>{photo.label}</span>
 </button>;
}
function SubmissionPhotos({path,open}:{path:string;open:(photo:Photo)=>void}){
 const state=useResource(path,signal=>request<{evidence:Evidence[]}>(path,{signal}));
 const taskPath=path.split('/submissions/')[0];
 return <div className="repairPhotos">{message(state)&&<p role="status">{message(state)}</p>}
 {state.data?.evidence.map(e=>{
   const src='/api/v1'+taskPath+'/evidence/'+e.fileId+'/content';
   return <EvidencePhoto key={e.fileId} photo={{src,label:'Minh chứng đo đạc · '+e.purpose}} open={open}/>;
 })}</div>;
}
export function Repairs({project,pack,id}:{project:string;pack?:string;id?:string}){
 if(pack&&id)return <ItemDetail key={id} project={project} path={repairRoot(project)+'/'+pack+'/items/'+id}/>;
 return <Queue project={project}/>;
}
function Queue({project}:{project:string}){
 const state=useResource(project,s=>normalRepairs(project,s));
 return <section className="panel stack"><h1>Hồ sơ sửa chữa Normal</h1>{message(state)&&<p role="status">{message(state)}</p>}
 {state.data?.length===0&&<p>Chưa có hạng mục sửa chữa Normal.</p>}
 {state.data?.map(({item,pack})=><a className="rowbtn" key={item.id} href={repairItemHref(project,pack,item.id)}>{repairStatus[item.state]||item.state}<small>Hạng mục {item.id.slice(0,8)} · Khiếm khuyết {item.defectId.slice(0,8)}</small></a>)}</section>;
}
function ItemDetail({project,path}:{project:string;path:string}){
 const [rev,setRev]=useState(0),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [photo,setPhoto]=useState<Photo|null>(null);
 const intent=useRef<{fingerprint:string;key:string}|undefined>(undefined);
 const item=useResource(path+rev,s=>request<RepairItem>(path,{signal:s}));const history=useResource(path+'/history'+rev,s=>request<History>(path+'/history',{signal:s}));
 const current=item.data,action=current?.mode.toUpperCase()==='NORMAL'&&supervisorDecision(current.state);
 const sources=history.data?.intakeSubmissions?.filter(s=>s.effective);
 async function decide(){if(!action||!current||busy)return;setBusy(true);setNotice('');
 const fingerprint=JSON.stringify([action,current.version,reason.trim()]);
 if(intent.current?.fingerprint!==fingerprint)intent.current={fingerprint,key:crypto.randomUUID()};
 try{const {requestToken}=await request<{requestToken:string}>('/auth/web/csrf');await request(path+'/'+action,{method:'POST',headers:{'Idempotency-Key':intent.current.key,'X-CSRF-TOKEN':requestToken,'Content-Type':'application/json','If-Match':'"'+current.version.replaceAll('"','')+'"'},body:JSON.stringify({reason:reason.trim()})});intent.current=undefined;setReason('');setNotice('Đã lưu quyết định.');}
 catch(e){setNotice(errorText(e));}finally{setRev(v=>v+1);setBusy(false);}}
 return <article className="panel stack"><a href={'#/'+project+'/repairs'}>← Hồ sơ sửa chữa Normal</a><h1>Hạng mục sửa chữa</h1>{message(item)&&<p role="status">{message(item)}</p>}
 {current&&<><h2>{current.repairPlan||current.id}</h2><p data-testid="repair-state">{repairStatus[current.state]||current.state}</p><p>Khiếm khuyết · {current.defectId}</p></>}
 <h3>Minh chứng</h3>{message(history)&&<p role="status">{message(history)}</p>}
 {history.data&&<div className="repairComparison">
 <section><h4>Hồ sơ đo đạc</h4>
 {sources?.map(s=><SubmissionPhotos key={s.submissionId} path={path+'/source-tasks/'+s.taskId+'/submissions/'+s.submissionId} open={setPhoto}/>)}
 {!sources?.length&&<p>Chưa có lần đo đạc được liên kết.</p>}</section>
 <section><h4>Ảnh Crew nộp khi sửa chữa</h4>
 {history.data.attempts.map(a=><div key={a.id}><p>Tiếp nhận {dateTime(a.serverReceivedAt)}</p><div className="repairPhotos">{a.evidence.map((e,i)=>{
 const src='/api/v1'+path+'/source-tasks/'+a.taskId+'/evidence/'+e.fileId+'/content';
 return <EvidencePhoto key={e.fileId+i} photo={{src,label:'Minh chứng '+e.purpose+(e.capturedAt?' · '+dateTime(e.capturedAt):'')}} open={setPhoto}/>;
 })}</div></div>)}{history.data.attempts.length===0&&<p>Chưa có lần nộp minh chứng sửa chữa.</p>}
 </section></div>}
 {history.data?.decisions.length ? <details><summary>Lịch sử quyết định</summary>{history.data.decisions.map(d=><p key={d.id}>{dateTime(d.at)} · {d.role} · {d.result} · {d.reason}</p>)}</details>:null}
 {photo&&<EvidenceDialog title={photo.label} onClose={()=>setPhoto(null)}>
   <img src={photo.src} alt={photo.label}/>
 </EvidenceDialog>}
 {action&&location.origin==='http://127.0.0.1:4177'&&<><label>Lý do quyết định<input value={reason} onChange={e=>setReason(e.target.value)}/></label><button disabled={busy||!reason.trim()} onClick={decide}>{action==='approve'?'Duyệt phương án sửa chữa':'Xác nhận hoàn tất sửa chữa'}</button></>}
 {notice&&<p role="status">{notice}</p>}
 {current?.state==='Confirmed'&&location.origin==='http://127.0.0.1:4177'&&<ReportExport project={project} repairItem={current.id}/>}
 </article>;
}
