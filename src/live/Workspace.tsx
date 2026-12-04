import {lazy, Suspense, useEffect, useRef, useState} from 'react';
import {ArrowLeft, Bell, CalendarDays, ChartNoAxesColumn, ClipboardCheck, Clock3, FolderOpen, FolderPlus, Map, Menu, MessageSquare, PanelLeftClose, PanelLeftOpen, Plane, Route, Workflow} from 'lucide-react';
import {gsap} from 'gsap';
import {projects} from './schedule';
import {useResource, message} from './resource';
import Agenda from './Agenda';
import {TestSteps} from './TestSteps';
import './Workspace.scss';

const Detail = lazy(() => import('./Task'));
const Analysis = lazy(() => import('./Analysis').then(module => ({default: module.Analysis})));
const Geometry = lazy(() => import('./Geometry').then(module => ({default: module.Geometry})));
const Repairs = lazy(() => import('./Repairs').then(module => ({default: module.Repairs})));
const ProjectForm = lazy(() => import('./Project').then(module => ({default:module.ProjectForm})));
const ProjectDetails = lazy(() => import('./Project').then(module => ({default:module.ProjectDetails})));
const Cases = lazy(() => import('./Cases'));
const Inbox = lazy(() => import('./Inbox').then(module => ({default:module.Inbox})));
const Duties = lazy(() => import('./Inbox').then(module => ({default:module.Duties})));
const Lifecycle = lazy(() => import('./Operations').then(module => ({default:module.Lifecycle})));
const Drones = lazy(() => import('./DroneRegistry'));
const Reports = lazy(() => import('./Operations').then(module => ({default:module.Reports})));
const RoadCoverage = lazy(() => import('./Coverage'));

const navigation = [
  {title: 'Giám sát', items: [
    ['', 'Lịch giám sát', CalendarDays],
    ['repairs', 'Hồ sơ sửa chữa', ClipboardCheck],
    ['cases', 'Phản ánh', MessageSquare],
    ['notifications', 'Thông báo', Bell],
  ]},
  {title: 'Dự án', items: [
    ['project', 'Hồ sơ dự án', FolderOpen],
    ['geometry', 'Tuyến và đoạn', Route],
    ['coverage', 'Phạm vi tuyến', Map],
    ['duties', 'Nghĩa vụ', Clock3],
    ['lifecycle', 'Vòng đời dự án', Workflow],
  ]},
  {title: 'Vận hành', items: [
    ['reports', 'Báo cáo', ChartNoAxesColumn],
    ['drones', 'Thiết bị bay', Plane],
  ]},
] as const;
const readPath = () => location.hash.slice(2);

export default function Workspace() {
  const [path, setPath] = useState(readPath);
  const [compact, setCompact] = useState(() => localStorage.getItem('rg-sup-rail') === 'compact');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [revision, setRevision] = useState(0);
  const rail = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [selected, kind, id, workId] = path.split('/');
  const state = useResource('projects/' + revision, projects);
  const project = selected ? state.data?.find(p => p.projectId === selected) : state.data?.[0];
  const home = project ? '#/' + project.projectId : '#/';
  const creating = kind === 'create-project';
  useEffect(() => {
    const changed = () => {
      setPath(readPath());
      setMobileMenu(false);
      window.scrollTo(0, 0);
    };
    const refresh = () => setRevision(value => value + 1);
    window.addEventListener('hashchange', changed);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('hashchange', changed);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  useEffect(() => {
    if (location.origin === 'http://127.0.0.1:4177') {
      window.name = 'roadguardDockerSup';
      if (path) localStorage.setItem('rg-last-view', path);
    }
    if (path) main.current?.focus({preventScroll: true});
  }, [path]);
  useEffect(() => {
    if (!mobileMenu) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenu(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener('keydown', close);
    rail.current?.querySelector('a')?.focus();
    if (rail.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const animation = gsap.fromTo(rail.current, {x: -12, opacity: 0.6}, {x: 0, opacity: 1, duration: 0.17, clearProps: 'transform,opacity'});
      return () => { animation.revert(); window.removeEventListener('keydown', close); };
    }
    return () => window.removeEventListener('keydown', close);
  }, [mobileMenu]);
  function compactRail() {
    localStorage.setItem('rg-sup-rail', compact ? 'expanded' : 'compact');
    setCompact(!compact);
  }
  return <div className={'supWorkspace' + (compact ? ' railCompact' : '')}>
    <a href="#sup-main" className="supSkip" onClick={event => { event.preventDefault(); main.current?.focus(); }}>Đến nội dung chính</a>
    <button ref={toggle} className="supMobileMenu secondary" aria-controls="sup-rail" aria-expanded={mobileMenu} onClick={() => setMobileMenu(value => !value)}><Menu size={18}/> Điều hướng</button>
    {mobileMenu && <button className="supShade" aria-label="Đóng điều hướng" onClick={() => {setMobileMenu(false);toggle.current?.focus();}}/>}
    <aside ref={rail} id="sup-rail" className={'supRail' + (mobileMenu ? ' isOpen' : '')}>
      <nav aria-label="Điều hướng Sup">
        {navigation.map(group => <div className="supNavGroup" key={group.title}>
          <p>{group.title}</p>
          {group.items.map(([key, label, Icon]) => <a key={key} aria-label={label} title={label}
            href={key ? home + '/' + key : home} aria-current={(kind || '') === key ? 'page' : undefined}>
            <Icon size={18} aria-hidden="true"/><span>{label}</span>
          </a>)}
        </div>)}
      </nav>
      <button className="supCollapse" onClick={compactRail} aria-label={compact ? 'Mở thanh điều hướng' : 'Thu gọn thanh điều hướng'}>
        {compact ? <PanelLeftOpen size={20}/> : <PanelLeftClose size={20}/>}<span>Thu gọn</span>
      </button>
    </aside>
    <main id="sup-main" tabIndex={-1} ref={main} className="page liveWork">
      <div className="heading supPageHeading">
        {kind ? <a className="supBack" href={home} aria-label="Về lịch giám sát"><ArrowLeft size={17} aria-hidden="true"/>Lịch giám sát</a> : <h1>Lịch giám sát</h1>}
        <div className="supPageActions">
        {state.data?.length ? <label>Dự án<select value={project?.projectId || ''} onChange={event => {location.hash = '/' + event.target.value;}}>
          {!project && <option value="">Chọn dự án</option>}
          {state.data.map(p => <option key={p.projectId} value={p.projectId}>{p.name} · {p.projectCode}</option>)}
        </select></label> : null}
        {!kind && location.port === '4177' && <a className="primary supCreateProject" href="#//create-project"><FolderPlus size={18} aria-hidden="true"/>Tạo dự án</a>}
        </div>
      </div>
      {message(state) && <p role="status">{message(state)}</p>}
      {state.data && !project && !creating && <p>Dự án chưa có hoặc ngoài phạm vi của bạn.</p>}
      <Suspense fallback={<p role="status">Đang mở hồ sơ…</p>}>
        {creating ? location.port==='4177' ? <ProjectForm created={id=>{setRevision(value=>value+1);location.hash='/'+id+'/project';}}/> : <p role="status">Chức năng tạo dự án chưa khả dụng.</p>
          : project && (!kind ? <Agenda key={project.projectId} project={project.projectId}/>
          : kind === 'project' ? <ProjectDetails key={project.projectId} project={project}/>
          : kind === 'repairs' ? <Repairs project={project.projectId} pack={id} id={workId}/>
          : kind === 'geometry' ? <Geometry key={project.projectId} project={project.projectId}/>
          : kind === 'coverage' ? <RoadCoverage project={project.projectId}/>
          : kind === 'cases' ? <Cases project={project.projectId} caseId={id}/>
          : kind === 'notifications' ? <Inbox project={project.projectId} id={id}/>
          : kind === 'duties' ? <Duties key={project.projectId} project={project.projectId}/>
          : kind === 'lifecycle' ? <Lifecycle project={project.projectId}/>
          : kind === 'reports' ? <Reports key={project.projectId} project={project.projectId}/>
          : kind === 'drones' ? <Drones/>
          : kind === 'dataset' && id ? <Analysis project={project.projectId} dataset={id} workId={workId}/>
          : ['plan', 'field', 'survey'].includes(kind) && id ? <Detail key={kind + id + workId} kind={kind} id={id} project={project.projectId}/>
          : <p>Không tìm thấy hồ sơ.</p>)}
      </Suspense>
      <TestSteps project={project?.projectId}/>
    </main>
  </div>;
}
