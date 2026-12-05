import {useEffect,useRef,useState,type FormEvent} from 'react';
import {FileText,FolderPlus,ArrowUpRight,Compass} from 'lucide-react';
import {loadProjectSurfaceFrames} from '../shared/RouteMap/surface-frames.api';
import {workspaceHref} from '../core/navigation';
import {RoadPhoto} from '../../components/RoadPhoto/RoadPhoto';
import {activeManagers,createProject,handovers,ProjectPdfError,type ProjectUpload} from './Project.api';
import {useResource} from '../core/resource';
import {EmptyState,ResourceState} from '../shared/ResourceState/ResourceState';
import {errorText} from '../core/http';
import {cleanProjectCode,formatDate} from '../core/labels';
import {ProjectManagement} from './ProjectManagement';
import type {Project} from '../core/schedule';
import './Project.scss';

export function ProjectForm({created}:{created:(project:string)=>void}){
  const managers=useResource('active-pm',activeManagers);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const [dateError,setDateError]=useState('');
  const [pdfError,setPdfError]=useState('');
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
    const target=event.currentTarget;
    const form=new FormData(target);
    const value=(name:string)=>String(form.get(name)??'').trim();
    const fields={name:value('name'),code:value('code'),primaryPmId:value('pm'),handoverDate:value('from'),warrantyEndDate:value('to')};
    const file=form.get('pdf');
    setError('');
    setDateError('');
    setPdfError('');
    if (fields.warrantyEndDate<=fields.handoverDate){
      setDateError('Ngày hết bảo hành phải sau ngày bàn giao.');
      const warranty = target.elements.namedItem('to');
      if (warranty instanceof HTMLInputElement) warranty.focus();
      return;
    }
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith('.pdf') || file.size<=0 || file.size>20*1024*1024){
      setPdfError('Chọn hồ sơ PDF có dung lượng tối đa 20 MiB.');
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
      if (!signal.aborted) {
        setStatus('');
        if (cause instanceof ProjectPdfError) setPdfError(cause.message);
        else setError(errorText(cause));
      }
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
        <div className="projectFields">
          <label>Ngày bàn giao<input required type="date" name="from" onChange={()=>setDateError('')}/></label>
          <div><label>Ngày hết bảo hành<input required type="date" name="to" aria-invalid={Boolean(dateError)}
            aria-describedby={dateError?'project-date-error':undefined} onChange={()=>setDateError('')}/></label>
            {dateError&&<p id="project-date-error" className="projectFieldError" role="alert">{dateError}</p>}
          </div>
        </div>
        <div>
          <label>PDF bàn giao<input required type="file" accept="application/pdf,.pdf" name="pdf" aria-invalid={Boolean(pdfError)}
            aria-describedby={pdfError?'project-pdf-limit project-pdf-error':'project-pdf-limit'}
            onChange={()=>{upload.current=undefined;creation.current=undefined;setPdfError('');}}/></label>
          <p id="project-pdf-limit" className="muted projectFieldHint">Tối đa 20 MiB.</p>
          {pdfError&&<p id="project-pdf-error" className="projectFieldError" role="alert">{pdfError}</p>}
        </div>
      </fieldset>
      {status&&<p role="status">{status}</p>}
      {error&&<p role="alert">{error}</p>}
      <div className="actions"><button className="primary" disabled={busy||!managers.data?.length}>{busy?'Đang lưu…':'Lưu dự án'}</button></div>
    </form>
  </section>;
}

export function ProjectDetails({project}:{project:Project}){
  const documents=useResource(project.projectId,signal=>handovers(project.projectId,signal));
  const framesState=useResource('surface-gallery/'+project.projectId,()=>loadProjectSurfaceFrames(project.projectId));
  const heroFrame = framesState.data?.frames?.[0];
  const heroSrc = heroFrame ? `/api/v1/files/${encodeURIComponent(heroFrame.frameFileId)}/content` : '/media/survey-surface.webp';
  const [observed,setObserved] = useState<{name?:string; manager?:string}>({});
  return <section className="stack projectDetails">
    <header className="projectHeroBanner">
      <img src={heroSrc} alt={observed.name || project.name}/>
      <div className="projectHeroScrim" aria-hidden="true"/>
      <div className="projectHeroContent">
      <div className="projectHeroMeta">
        <span className="projectCodeBadge">{cleanProjectCode(project.projectCode)}</span>
        <span>Thông tin dự án</span>
      </div>
      <h1>{observed.name || project.name}</h1>
      </div>
      <a className="projectHeroAction" href={workspaceHref(project.projectId, 'geometry')}>
        <Compass size={16} aria-hidden="true"/>Mở Tuyến &amp; Bản đồ 180°
      </a>
    </header>
    <div className="projectDetailsGrid">
      <div className="stack projectMainCol">
        <ProjectManagement project={project.projectId} documents={documents.data?.items}
          onSaved={change=>setObserved(previous=>({...previous,...change}))}/>
      </div>
      <aside className="stack projectSideCol">
        <div className="panel projectSummary">
          <div><span>Mã dự án</span><strong>{cleanProjectCode(project.projectCode)}</strong></div>
          <div><span>Quản lý dự án phụ trách</span><strong>{observed.manager || project.primaryProjectManagerName || 'Chưa phân công'}</strong></div>
        </div>
        <section className="panel stack projectHandovers">
          <h2>Hồ sơ bàn giao</h2>
          <ResourceState state={documents} loading="Đang tải hồ sơ bàn giao…"/>
          {documents.data?.items.length === 0 && <EmptyState title="Chưa có hồ sơ bàn giao."/>}
          {documents.data?.items.map(item => <article className="projectDocument" key={item.id}>
            <div className="projectDocumentInfo"><FileText size={20} aria-hidden="true"/>
              <div><h3>{cleanProjectCode(item.documentNo)}</h3><p>Ngày bàn giao {formatDate(item.handoverDate)}</p></div>
            </div>
            {item.fileId ? <a className="secondary" href={'/api/v1/files/'+item.fileId+'/content'} target="_blank" rel="noreferrer">
              Xem PDF bàn giao <ArrowUpRight size={15} aria-hidden="true"/>
            </a> : <span>Chưa đính kèm PDF</span>}
          </article>)}
        </section>
      </aside>
    </div>
  </section>;
}
