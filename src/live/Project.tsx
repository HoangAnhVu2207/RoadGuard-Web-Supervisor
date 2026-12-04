import {useEffect,useRef,useState,type FormEvent} from 'react';
import {FileText,FolderPlus,ArrowUpRight} from 'lucide-react';
import {RoadPhoto} from '../components/RoadPhoto/RoadPhoto';
import {activeManagers,createProject,handovers,type ProjectUpload} from './Project.api';
import {useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {errorText} from './http';
import type {Project} from './schedule';
import './Project.scss';

export function ProjectForm({created}:{created:(project:string)=>void}){
  const managers=useResource('active-pm',activeManagers);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const controller=useRef(new AbortController());
  const upload=useRef<ProjectUpload>(undefined);
  const creation=useRef<{key:string;fingerprint:string}>(undefined);
  const working=useRef(false);
  useEffect(()=>{
    const current=new AbortController();controller.current=current;
    return ()=>current.abort();
  },[]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if (working.current) return;
    const form=new FormData(event.currentTarget);
    const value=(name:string)=>String(form.get(name)??'').trim();
    const fields={name:value('name'),code:value('code'),primaryPmId:value('pm'),handoverDate:value('from'),warrantyEndDate:value('to')};
    const file=form.get('pdf');
    setError('');
    if (fields.warrantyEndDate<=fields.handoverDate){
      setError('Ngày hết bảo hành phải sau ngày bàn giao.');
      return;
    }
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith('.pdf') || file.size<=0 || file.size>20*1024*1024){
      setError('Chọn hồ sơ PDF có dung lượng tối đa 20 MiB.');
      return;
    }
    upload.current ??= {file,keys:{},tags:[]};
    const fingerprint=JSON.stringify(fields);
    if (creation.current?.fingerprint!==fingerprint) creation.current={key:crypto.randomUUID(),fingerprint};
    working.current=true;
    setBusy(true);
    const signal=controller.current.signal;
    try {
      const result=await createProject(fields,upload.current,creation.current.key,signal,setStatus);
      if (!signal.aborted) created(result.projectId);
    } catch (cause) {
      if (!signal.aborted) {setStatus('');setError(errorText(cause));}
    } finally {
      working.current=false;
      if (!signal.aborted) setBusy(false);
    }
  }
  return <section className="panel projectSheet">
    <header className="projectCover"><div><FolderPlus size={22} aria-hidden="true"/><h1>Tạo dự án</h1></div>
      <RoadPhoto image="/media/survey-surface.webp" alt="" width={640} height={360}/>
    </header>
    <form className="stack" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend>Thông tin dự án</legend>
        <div className="projectFields"><label>Tên dự án<input required name="name" maxLength={240}/></label><label>Mã dự án<input required name="code" maxLength={50}/></label></div>
        <label>Quản lý dự án phụ trách<select name="pm" required defaultValue=""><option value="">Chọn quản lý dự án</option>
          {managers.data?.map(pm=><option key={pm.userId} value={pm.userId}>{pm.displayName}</option>)}
        </select></label>
        <ResourceState state={managers} loading="Đang tải quản lý dự án…"/>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Bàn giao và bảo hành</legend>
        <div className="projectFields"><label>Ngày bàn giao<input required type="date" name="from"/></label><label>Ngày hết bảo hành<input required type="date" name="to"/></label></div>
        <label>PDF bàn giao<input required type="file" accept="application/pdf,.pdf" name="pdf" onChange={()=>{upload.current=undefined;creation.current=undefined;}}/></label>
        <p className="muted">Tối đa 20 MiB.</p>
      </fieldset>
      {status&&<p role="status">{status}</p>}
      {error&&<p role="alert">{error}</p>}
      <div className="actions"><button className="primary" disabled={busy||!managers.data?.length}>{busy?'Đang lưu…':'Lưu dự án'}</button></div>
    </form>
  </section>;
}

export function ProjectDetails({project}:{project:Project}){
  const documents=useResource(project.projectId,signal=>handovers(project.projectId,signal));
  return <section className="stack projectDetails">
    <header className="supFeatureTitle"><p>Thông tin dự án</p><h1>{project.name}</h1></header>
    <div className="panel projectSummary">
      <div><span>Mã dự án</span><strong>{project.projectCode}</strong></div>
      <div><span>Quản lý dự án phụ trách</span><strong>{project.primaryProjectManagerName || 'Chưa phân công'}</strong></div>
    </div>
    <section className="stack projectHandovers">
      <h2>Hồ sơ bàn giao</h2>
      <ResourceState state={documents} loading="Đang tải hồ sơ bàn giao…"/>
      {documents.data?.items.length === 0 && <EmptyState title="Chưa có hồ sơ bàn giao."/>}
      {documents.data?.items.map(item => <article className="panel projectDocument" key={item.id}>
        <div className="projectDocumentInfo"><FileText size={20} aria-hidden="true"/>
          <div><h3>{item.documentNo}</h3><p>Ngày bàn giao {item.handoverDate}</p></div>
        </div>
        {item.fileId ? <a className="secondary" href={'/api/v1/files/'+item.fileId+'/content'} target="_blank" rel="noreferrer">
          Xem PDF bàn giao <ArrowUpRight size={15} aria-hidden="true"/>
        </a> : <span>Chưa đính kèm PDF</span>}
      </article>)}
    </section>
  </section>;
}
