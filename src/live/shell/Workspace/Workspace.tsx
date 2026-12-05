import {lazy, Suspense, useEffect, useRef, useState} from 'react';
import {useGSAP} from '@gsap/react';
import {gsap} from 'gsap';
import {ArrowLeft, LogOut, Menu, Route, UserCircle} from 'lucide-react';
import {ToastStack, ToastStackProvider} from '@/components/arc/toast-stack/toast-stack';
import ThemeSwitch from '@/components/arc/theme-switch/theme-switch';
import Tooltip from '@/components/arc/tooltip/tooltip';
import {useTheme} from '../../core/theme';
import {projects, type Project} from '../../core/schedule';
import {useResource} from '../../core/resource';
import {EmptyState, LoadingState, ResourceState} from '../../shared/ResourceState/ResourceState';
import {navSection, readRoute, workspaceHref} from '../../core/navigation';
import {SupervisorNav, SupervisorNavDrawer} from '../SupervisorNav/SupervisorNav';
import {ProjectPicker} from '../../shared/ProjectPicker/ProjectPicker';
import {NotificationBell} from '../../shared/NotificationBell/NotificationBell';
import {AppUserGuideButton} from '../../shared/AppUserGuide/AppUserGuide';
import {QuickJump} from '../QuickJump/QuickJump';
import Agenda from '../../Agenda/Agenda';
import {usePreviewConfig} from '../../core/preview';
import './Workspace.scss';

const Dashboard = lazy(() => import('../../Dashboard/Dashboard'));
const Profile = lazy(() => import('../../Profile/Profile'));
const Approvals = lazy(() => import('../../Approvals/Approvals'));
const UrgentSafety = lazy(() => import('../../UrgentSafety/UrgentSafety'));
const OfflineCoordination = lazy(() => import('../../OfflineCoordination/OfflineCoordination'));
const AiHub = lazy(() => import('../../AiHub/AiHub'));
const ModelValidation = lazy(() => import('../../ModelValidation/ModelValidation'));
const ActivityLog = lazy(() => import('../../ActivityLog/ActivityLog'));
const Detail = lazy(() => import('../../Task/Task'));
const SurveyIndex = lazy(() => import('../../Task/Task').then(module => ({default:module.SurveyIndex})));
const Analysis = lazy(() => import('../../Analysis/Analysis').then(module => ({default:module.Analysis})));
const Geometry = lazy(() => import('../../Geometry/Geometry').then(module => ({default:module.Geometry})));
const Repairs = lazy(() => import('../../Repairs/Repairs').then(module => ({default:module.Repairs})));
const ProjectForm = lazy(() => import('../../Project/Project').then(module => ({default:module.ProjectForm})));
const ProjectDetails = lazy(() => import('../../Project/Project').then(module => ({default:module.ProjectDetails})));
const Cases = lazy(() => import('../../Cases/Cases'));
const Inbox = lazy(() => import('../../Inbox/Inbox').then(module => ({default:module.Inbox})));
const Duties = lazy(() => import('../../Inbox/Inbox').then(module => ({default:module.Duties})));
const Lifecycle = lazy(() => import('../../Operations/Operations').then(module => ({default:module.Lifecycle})));
const Reports = lazy(() => import('../../Operations/Operations').then(module => ({default:module.Reports})));
const Drones = lazy(() => import('../../DroneRegistry/DroneRegistry'));
const RoadCoverage = lazy(() => import('../../Coverage/Coverage'));
const Personnel = lazy(() => import('../../Personnel/Personnel'));
const SystemAdmin = lazy(() => import('../../SystemAdmin/SystemAdmin'));
const TestSteps = lazy(() => import('../TestSteps/TestSteps').then(module => ({default:module.TestSteps})));

const readPath = () => location.hash.slice(2);
const localTools = new URLSearchParams(location.search).get('tools') === '1';

function recordBack(project: string, kind: string, fromSurveyList: boolean, id?: string, workId?: string) {
  if (kind === 'dataset' && id && workId) return {href:workspaceHref(project,'dataset/'+id), label:'Lượt phân tích video'};
  if (kind === 'survey' && fromSurveyList) return {href:workspaceHref(project,'surveys'), label:'Nhiệm vụ khảo sát', aria:'Về danh sách nhiệm vụ khảo sát'};
  if (['survey', 'field', 'plan'].includes(kind)) return {href:workspaceHref(project), label:'Lịch giám sát', aria:'Về lịch giám sát'};
  if (kind === 'repairs' && (id || workId)) return {href:workspaceHref(project,'repairs'), label:'Hồ sơ sửa chữa'};
  if (kind === 'notifications' && id) return {href:workspaceHref(project,'notifications'), label:'Thông báo'};
  if (kind === 'cases' && id) return {href:workspaceHref(project,'cases'), label:'Phản ánh'};
  return undefined;
}

export default function Workspace({displayName,signOut,error}: {displayName:string; signOut:()=>void; error:string}) {
  const {environment,capabilities} = usePreviewConfig();
  const {theme, changeTheme} = useTheme();
  const [path, setPath] = useState(readPath);
  const [compact, setCompact] = useState(() => localStorage.getItem('rg-sup-rail') === 'compact');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [revision, setRevision] = useState(0);
  const [lastProjects, setLastProjects] = useState<Project[]>();
  const main = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const navigating = useRef(false);
  const {projectId, kind, id, workId} = readRoute(path);
  const state = useResource('projects/'+revision, projects);
  const available = state.error ? undefined : state.data ?? lastProjects;
  const project = projectId ? available?.find(row => row.projectId === projectId) : available?.[0];
  const projectKey = project?.projectId ?? '';
  const section = navSection(kind);
  const creating = kind === 'create-project';
  const back = recordBack(projectKey, kind, path.split('/')[1] === 'surveys', id, workId);
  useEffect(() => {if (state.data) setLastProjects(state.data);}, [state.data]);

  useEffect(() => {
    const changed = () => {
      navigating.current = true;
      setPath(readPath());
      setMobileMenu(false);
      window.scrollTo(0,0);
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
    if (environment === 'docker') {
      window.name = 'roadguardDockerSup';
      if (path) localStorage.setItem('rg-last-view', path);
    }
    const content = main.current;
    if (!navigating.current || !content) return;
    function focusTitle() {
      const heading = [...content!.querySelectorAll<HTMLElement>('h1')].find(node=>node.getClientRects().length);
      if (!heading) return false;
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      return document.activeElement===heading;
    }
    navigating.current = false;
    if (focusTitle()) return;
    const observer = new MutationObserver(() => {if (focusTitle()) observer.disconnect();});
    observer.observe(content, {childList:true, subtree:true, attributes:true, attributeFilter:['style','hidden']});
    return () => observer.disconnect();
  }, [path,environment]);

  useGSAP(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !main.current) return;
    const targets = main.current.querySelectorAll('.rgKpiCard, .rgMediaCard, .rgGalleryCard');
    if (targets.length) {
      gsap.from(targets, {
        y: 12,
        opacity: 0,
        duration: 0.34,
        stagger: 0.04,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    } else {
      const top = main.current.firstElementChild;
      if (top) {
        gsap.from(top, {
          y: 10,
          opacity: 0,
          duration: 0.28,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });
      }
    }
  }, {scope: main, dependencies: [path, projectKey]});

  function toggleRail(value: boolean) {
    localStorage.setItem('rg-sup-rail', value ? 'compact' : 'expanded');
    setCompact(value);
  }

  return <ToastStackProvider><div className={'supWorkspace'+(compact ? ' railCompact' : '')}>
    <a href="#sup-main" className="supSkip" onClick={event=>{event.preventDefault(); main.current?.focus();}}>Đến nội dung chính</a>
    <SupervisorNav project={projectKey} section={section} compact={compact} toggleCompact={toggleRail}/>
    <div className="supWorkspaceBody">
      <header className="supAccountBar">
        <div className="supHeaderStart">
          <button ref={toggle} type="button" className="supMobileMenu supIconButton"
            aria-controls="sup-mobile-nav" aria-expanded={mobileMenu} aria-label="Mở điều hướng" onClick={()=>setMobileMenu(true)}>
            <Menu size={21} aria-hidden="true"/>
          </button>
          <a className="supMobileBrand" href={workspaceHref(projectKey, 'dashboard')}><Route size={20} aria-hidden="true"/>RoadGuard</a>
          {available?.length ? <ProjectPicker projects={available} value={projectKey}
            onChange={nextId => {
              const targetSection = section === 'dashboard' || section === 'profile' ? 'project' : section;
              location.hash = workspaceHref(nextId, targetSection);
            }}/> : null}
          <QuickJump project={projectKey}/>
        </div>
        <div className="supAccount">
          <AppUserGuideButton project={projectKey}/>
          <Tooltip content={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}>
            <span><ThemeSwitch theme={theme} variant="rise" iconOnly label="Đổi giao diện Sáng / Tối" onThemeChange={changeTheme}/></span>
          </Tooltip>
          <NotificationBell project={projectKey} active={kind === 'notifications'}/>
          <span className="supAccountDivider" aria-hidden="true"/>
          <Tooltip content="Hồ sơ cá nhân">
            <a className="supAccountName" href="#/profile" aria-current={kind === 'profile' ? 'page' : undefined}
              style={{display:'inline-flex',alignItems:'center',gap:6,textDecoration:'none',color:'inherit'}}>
              <UserCircle size={17} aria-hidden="true"/><span>{displayName}</span>
            </a>
          </Tooltip>
          <Tooltip content="Đăng xuất">
            <button type="button" className="supIconButton supSignOut" aria-label="Đăng xuất" onClick={signOut}>
              <LogOut size={18} aria-hidden="true"/>
            </button>
          </Tooltip>
        </div>
      </header>
      {error && <p className="supShellError" role="alert">{error}</p>}
      {mobileMenu && <SupervisorNavDrawer project={projectKey} section={section} trigger={toggle} onClose={()=>setMobileMenu(false)}/>}
      <main id="sup-main" tabIndex={-1} ref={main} className="page liveWork">
        {back && <a className="supBack" href={back.href} aria-label={back.aria}>
          <ArrowLeft size={17} aria-hidden="true"/>{back.label}
        </a>}
        {!available && <ResourceState state={state} loading="Đang tải dự án…"/>}
        {available && !project && !creating && kind!=='notifications' && kind!=='dashboard' && kind!=='profile' &&
          <EmptyState title={available.length ? 'Dự án này ngoài phạm vi của bạn.' : 'Chưa có dự án trong phạm vi của bạn.'}>
            {available.length ? 'Chọn một dự án trong danh sách ở đầu trang.'
              : capabilities.createProject ? <a href="#/projects/new">Tạo dự án</a> : undefined}
          </EmptyState>}
        <Suspense fallback={<LoadingState label="Đang mở hồ sơ…"/>}>
          {creating ? capabilities.createProject
            ? <ProjectForm created={id=>{setRevision(value=>value+1);location.hash=workspaceHref(id,'project');}}/>
            : <EmptyState title="Chức năng tạo dự án chưa khả dụng."/>
          : kind === 'dashboard' ? <Dashboard projects={available ?? []} onRefresh={() => setRevision(v => v + 1)}/>
          : kind === 'profile' ? <Profile displayName={displayName}/>
          : kind === 'notifications' ? <Inbox project={projectKey} id={id}/>
          : project && (!kind ? <Agenda key={projectKey} project={projectKey}/>
          : kind === 'approvals' ? <Approvals key={projectKey} project={projectKey} initialTab={id}/>
          : kind === 'urgent' ? <UrgentSafety key={projectKey} project={projectKey}/>
          : kind === 'offline' ? <OfflineCoordination key={projectKey} project={projectKey}/>
          : kind === 'ai' ? <AiHub key={projectKey} project={projectKey}/>
          : kind === 'ai-models' ? <ModelValidation key={projectKey} project={projectKey}/>
          : kind === 'activity' ? <ActivityLog key={projectKey} project={projectKey}/>
          : kind === 'project' ? <ProjectDetails key={projectKey} project={project}/>
          : kind === 'repairs' ? <Repairs key={projectKey} project={projectKey} pack={id} id={workId}/>
          : kind === 'geometry' ? <Geometry key={projectKey} project={projectKey}/>
          : kind === 'coverage' ? <RoadCoverage key={projectKey} project={projectKey}/>
          : kind === 'cases' ? <Cases key={projectKey} project={projectKey} caseId={id}/>
          : kind === 'duties' ? <Duties key={projectKey} project={projectKey}/>
          : kind === 'lifecycle' ? <Lifecycle key={projectKey} project={projectKey}/>
          : kind === 'reports' ? <Reports key={projectKey} project={projectKey}/>
          : kind === 'system' ? <SystemAdmin key={projectKey} project={projectKey} retentionFile={id==='retention'?workId:undefined}/>
          : kind === 'drones' ? <Drones/>
          : kind === 'personnel' ? <Personnel key={projectKey} project={projectKey}/>
          : kind === 'surveys' ? <SurveyIndex key={projectKey} project={projectKey}/>
          : kind === 'dataset' && id ? <Analysis project={projectKey} dataset={id} workId={workId}/>
          : ['plan','field','survey'].includes(kind) && id ? <Detail key={kind+id} kind={kind} id={id} project={projectKey} occurrenceId={kind==='plan'?workId:undefined}/>
          : <EmptyState title="Không tìm thấy hồ sơ.">Chọn một chức năng từ thanh điều hướng.</EmptyState>)}
        </Suspense>
        {localTools && environment==='docker' && <Suspense><TestSteps project={project?.projectId}/></Suspense>}
      </main>
    </div>
  </div><ToastStack/></ToastStackProvider>;
}
