import {useEffect, useRef, useState, type RefObject} from 'react';
import {useGSAP} from '@gsap/react';
import {gsap} from 'gsap';
import {
  Bell, CalendarDays, ChartNoAxesColumn, ChevronDown, ChevronRight, ClipboardCheck, Clock3, FolderOpen,
  Map, MessageSquare, PanelLeftClose, PanelLeftOpen, Plane, Route, Users, Workflow, X,
} from 'lucide-react';
import {workspaceHref} from './navigation';
import './SupervisorNav.scss';

const navigation = [
  {title:'Giám sát & hiện trường', icon:CalendarDays, items:[
    ['', 'Lịch giám sát', CalendarDays], ['surveys', 'Nhiệm vụ khảo sát', Plane],
    ['repairs', 'Hồ sơ sửa chữa', ClipboardCheck], ['cases', 'Phản ánh', MessageSquare],
  ]},
  {title:'Kỹ thuật & hạ tầng tuyến', icon:Route, items:[
    ['geometry', 'Tuyến và đoạn', Route], ['coverage', 'Phạm vi tuyến', Map], ['duties', 'Nghĩa vụ', Clock3],
  ]},
  {title:'Quản trị dự án', icon:FolderOpen, items:[
    ['project', 'Hồ sơ dự án', FolderOpen], ['lifecycle', 'Vòng đời dự án', Workflow], ['reports', 'Báo cáo', ChartNoAxesColumn],
  ]},
  {title:'Nguồn lực & hệ thống', icon:Users, items:[
    ['personnel', 'Nhân sự', Users], ['drones', 'Thiết bị bay', Plane],
  ]},
] as const;

function NavGroups({project, section, compact = false, onExpand, onSelect, prefix}: {
  project:string; section:string; compact?:boolean; onExpand?:()=>void; onSelect?:()=>void; prefix:string;
}) {
  const currentIndex = navigation.findIndex(group => group.items.some(([key]) => key === section));
  const activeGroup = Math.max(currentIndex, 0);
  const [expanded, setExpanded] = useState<number | null>(activeGroup);
  const [previousGroup, setPreviousGroup] = useState(activeGroup);
  if (previousGroup !== activeGroup) {
    setPreviousGroup(activeGroup);
    setExpanded(activeGroup);
  }
  return <nav className="supNavGroups" aria-label="Điều hướng Supervisor">
    {navigation.map(({title, icon:Icon, items}, index) => {
      const groupId = prefix+'-'+index;
      const open = !compact && expanded === index;
      return <div className="supNavGroup" key={title}>
        <button type="button" className="supNavGroupButton" aria-expanded={open} aria-controls={groupId}
          aria-label={title} title={title} data-active={currentIndex === index}
          onClick={() => {setExpanded(compact || !open ? index : null); onExpand?.();}}>
          <Icon size={17} aria-hidden="true"/><span>{title}</span>
          {open ? <ChevronDown className="supChevron" size={15} aria-hidden="true"/> :
            <ChevronRight className="supChevron" size={15} aria-hidden="true"/>}
        </button>
        <div className="supNavLinks" id={groupId} hidden={!open}>
          {items.map(([key,label,ItemIcon]) => <a key={key} href={workspaceHref(project,key)}
            onClick={onSelect} aria-current={key === section ? 'page' : undefined}>
            <ItemIcon size={16} aria-hidden="true"/><span>{label}</span>
          </a>)}
        </div>
      </div>;
    })}
  </nav>;
}

function Wordmark({project}: {project: string}) {
  return <a href={workspaceHref(project)} className="supWordmark" aria-label="RoadGuard – Lịch giám sát">
    <span><Route size={19} aria-hidden="true"/></span><strong>RoadGuard</strong>
  </a>;
}

export function SupervisorNav({project,section,compact,toggleCompact}: {
  project:string; section:string; compact:boolean; toggleCompact:(compact:boolean)=>void;
}) {
  return <aside id="sup-rail" className="supRail">
    <Wordmark project={project}/>
    <NavGroups project={project} section={section} prefix="rail" compact={compact} onExpand={()=>toggleCompact(false)}/>
    <button type="button" className="supCollapse" onClick={()=>toggleCompact(!compact)}
      aria-label={compact ? 'Mở thanh điều hướng' : 'Thu gọn thanh điều hướng'}>
      {compact ? <PanelLeftOpen size={19} aria-hidden="true"/> : <PanelLeftClose size={19} aria-hidden="true"/>}
      <span>Thu gọn thanh điều hướng</span>
    </button>
  </aside>;
}

export function SupervisorNavDrawer({project,section,trigger,onClose}: {
  project:string; section:string; trigger:RefObject<HTMLButtonElement | null>; onClose:()=>void;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const element = drawer.current!;
    element.showModal();
    return () => {element.close(); trigger.current?.focus({preventScroll:true});};
  }, [trigger]);
  useGSAP(()=>{
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.from(drawer.current, {x:-26, opacity:.65, duration:.18, ease:'power2.out'});
    }
  }, {scope:drawer});
  return <dialog className="supRailDrawer" ref={drawer} aria-label="Điều hướng" id="sup-mobile-nav"
    onCancel={event=>{event.preventDefault(); onClose();}}
    onClick={event=>{if (event.target === event.currentTarget) onClose();}}>
    <div className="supDrawerBody">
      <div className="supDrawerHeading"><Wordmark project={project}/>
        <button type="button" className="supIconButton" aria-label="Đóng điều hướng" onClick={onClose}>
          <X size={20} aria-hidden="true"/>
        </button>
      </div>
      <NavGroups project={project} section={section} prefix="drawer" onSelect={onClose}/>
      <a className="supDrawerNotifications" href={workspaceHref(project,'notifications')} onClick={onClose}>
        <Bell size={17} aria-hidden="true"/> Thông báo
      </a>
    </div>
  </dialog>;
}
