import {useEffect, useRef, useState, type RefObject} from 'react';
import {useGSAP} from '@gsap/react';
import {gsap} from 'gsap';
import {
  Activity, Bell, BrainCircuit, CalendarDays, ChartNoAxesColumn, ChevronDown, ChevronRight, ClipboardCheck,
  Film, FolderOpen, Gauge, LayoutDashboard, Map, MessageSquare, PanelLeftClose, PanelLeftOpen, Plane, Route, ShieldAlert,
  ShieldCheck, SlidersHorizontal, Users, WifiOff, Workflow, X,
} from 'lucide-react';
import {workspaceHref} from '../../core/navigation';
import Tooltip from '@/components/arc/tooltip/tooltip';
import './SupervisorNav.scss';

const navigation = [
  {title:'Điều hành & Phê duyệt', icon:ShieldCheck, items:[
    ['dashboard', 'Tổng quan đa dự án', LayoutDashboard],
    ['approvals', 'Trung tâm Nghiệm thu', ShieldCheck],
    ['urgent', 'Xử lý cấp bách & An toàn', ShieldAlert],
    ['', 'Lịch giám sát', CalendarDays],
    ['cases', 'Tiếp nhận phản ánh', MessageSquare],
  ]},
  {title:'Bản đồ & Hiện trường', icon:Route, items:[
    ['geometry', 'Tuyến & Bản đồ 180°', Route],
    ['coverage', 'Phạm vi tuyến', Map],
    ['surveys', 'Nhiệm vụ khảo sát', Plane],
    ['repairs', 'Hồ sơ sửa chữa', ClipboardCheck],
  ]},
  {title:'Trí tuệ nhân tạo (AI)', icon:BrainCircuit, items:[
    ['ai', 'Phân tích & Video AI', Film],
    ['ai-models', 'Kiểm tra Models AI', Gauge],
  ]},
  {title:'Dự án & Nguồn lực', icon:FolderOpen, items:[
    ['project', 'Hồ sơ dự án', FolderOpen],
    ['lifecycle', 'Vòng đời & Đóng dự án', Workflow],
    ['offline', 'Điều phối ngoại tuyến', WifiOff],
    ['personnel', 'Nhân sự', Users],
    ['drones', 'Thiết bị bay', Plane],
  ]},
  {title:'Báo cáo & Kiểm toán', icon:ChartNoAxesColumn, items:[
    ['reports', 'Báo cáo & Xuất hồ sơ', ChartNoAxesColumn],
    ['activity', 'Nhật ký hoạt động', Activity],
    ['system', 'Quản trị & Phong tỏa', SlidersHorizontal],
  ]},
] as const;

function NavGroups({project, section, compact = false, onSelect, prefix}: {
  project:string; section:string; compact?:boolean; onSelect?:()=>void; prefix:string;
}) {
  const currentIndex = navigation.findIndex(group => group.items.some(([key]) => key === section));
  const activeGroup = Math.max(currentIndex, 0);
  const [expanded, setExpanded] = useState<number | null>(activeGroup);
  const [flyout, setFlyout] = useState<number | null>(null);
  const [previousGroup, setPreviousGroup] = useState(activeGroup);
  const navRef = useRef<HTMLElement>(null);

  if (previousGroup !== activeGroup) {
    setPreviousGroup(activeGroup);
    setExpanded(activeGroup);
  }

  useEffect(() => {
    if (!compact || flyout === null) return;
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !navRef.current?.contains(e.target)) setFlyout(null);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFlyout(null); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [compact, flyout]);

  return <nav ref={navRef} className="supNavGroups" aria-label="Điều hướng Supervisor">
    {navigation.map(({title, icon:Icon, items}, index) => {
      const groupId = prefix+'-'+index;
      const open = compact ? flyout === index : expanded === index;
      const groupButton = <button type="button" className="supNavGroupButton" aria-expanded={open} aria-controls={groupId}
          aria-label={title} title={compact ? undefined : title} data-active={currentIndex === index}
          onClick={() => {
            if (compact) setFlyout(v => v === index ? null : index);
            else setExpanded(!open ? index : null);
          }}>
          <Icon size={18} aria-hidden="true"/><span>{title}</span>
          {open ? <ChevronDown className="supChevron" size={15} aria-hidden="true"/> :
            <ChevronRight className="supChevron" size={15} aria-hidden="true"/>}
        </button>;
      return <div className={'supNavGroup' + (compact && open ? ' hasFlyout' : '')} key={title}>
        {compact && !open ? <Tooltip content={title} side="right">{groupButton}</Tooltip> : groupButton}
        <div className={'supNavLinks' + (compact ? ' isFlyout' : '')} id={groupId} hidden={!open}>
          {compact && <div className="supFlyoutTitle">{title}</div>}
          {items.map(([key,label,ItemIcon]) => <a key={key} href={workspaceHref(project,key)}
            title={label} aria-label={label}
            onClick={() => { setFlyout(null); onSelect?.(); }}
            aria-current={key === section ? 'page' : undefined}>
            <ItemIcon size={16} aria-hidden="true"/><span>{label}</span>
          </a>)}
        </div>
      </div>;
    })}
  </nav>;
}

function Wordmark({project}: {project: string}) {
  return <a href={workspaceHref(project, 'dashboard')} className="supWordmark" aria-label="RoadGuard – Tổng quan đa dự án" title="RoadGuard – Tổng quan đa dự án">
    <span><Route size={19} aria-hidden="true"/></span><strong>RoadGuard</strong>
  </a>;
}

export function SupervisorNav({project,section,compact,toggleCompact}: {
  project:string; section:string; compact:boolean; toggleCompact:(compact:boolean)=>void;
}) {
  return <aside id="sup-rail" className="supRail">
    <Wordmark project={project}/>
    <NavGroups project={project} section={section} prefix="rail" compact={compact}/>
    <button type="button" className="supCollapse" onClick={()=>toggleCompact(!compact)}
      aria-label={compact ? 'Mở thanh điều hướng' : 'Thu gọn thanh điều hướng'}
      title={compact ? 'Mở thanh điều hướng' : 'Thu gọn thanh điều hướng'}>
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
