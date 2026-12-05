import {useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {ArrowUpRight, Search, UserPlus, UserRound, X} from 'lucide-react';
import {gsap} from 'gsap';
import {useGSAP} from '@gsap/react';
import {pages} from './http';
import {projectRoot} from './schedule';
import {dateTime, useResource} from './resource';
import {EmptyState, ResourceState} from './ResourceState';
import {ShortId, StatusPill} from './RecordMeta';
import {roleLabel} from './labels';
import {useCardEntrance} from './motion';
import {workspaceHref} from './navigation';
import {usePreviewConfig} from './preview';
import {accountStatus, directory as loadDirectory, searchText, type Contact, type Person} from './personnel.api';
import {AccountActions, InviteStaff, OwnProfile} from './PersonnelActions';
import './Records.scss';
import './Personnel.scss';

type Directory = 'project' | 'company';
type Selection = {kind:'person'; person:Person} | {kind:'profile' | 'invite'};
const pageSize = 16;
const memberDate = (value:string) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').reverse().join('/') : dateTime(value);

export default function Personnel({project}: {project:string}) {
  const {capabilities} = usePreviewConfig();
  const editable = capabilities.managePersonnel === true;
  const [directory,setDirectory] = useState<Directory>('project');
  const [query,setQuery] = useState('');
  const [role,setRole] = useState('');
  const [page,setPage] = useState(0);
  const [selection,setSelection] = useState<Selection>();
  const [updates,setUpdates] = useState<Record<string,Person>>({});
  const list = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const path = directory === 'company' ? '/users' : projectRoot(project)+'/members';
  const state = useResource(path,signal=>loadDirectory(path,signal));
  const people = state.data?.map(person=>directory === 'company' ? updates[person.userId] ?? person : person);
  const roles = Array.from(new Set(people?.map(person=>person.role) ?? []));
  const rows = people?.filter(person=>(!role || person.role === role) && searchText(person.displayName).includes(searchText(query)));
  const pageCount = Math.ceil((rows?.length ?? 0)/pageSize);
  const currentPage = Math.min(page,Math.max(0,pageCount-1));
  const visible = rows?.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  useCardEntrance(list,state.data);

  function reset() {setQuery('');setRole('');setPage(0);}
  function switchDirectory(value:Directory) {
    if (value === directory) return;
    reset();
    setDirectory(value);
  }
  function open(value:Selection,button:HTMLButtonElement) {
    trigger.current = button;
    setSelection(value);
  }
  function close() {
    setSelection(undefined);
  }
  function restoreFocus() {
    const button = trigger.current;
    (button?.isConnected ? button : search.current)?.focus({preventScroll:true});
  }

  return <section className="stack supPersonnel">
    <header className="supFeatureTitle personnelTitle">
      <h1>Nhân sự</h1>
      <button type="button" className="secondary recordLink" onClick={event=>open({kind:'profile'},event.currentTarget)}>
        <UserRound size={17} aria-hidden="true"/>Hồ sơ của tôi
      </button>
    </header>
    <div className="panel personnelTools">
      <div className="personnelActions">
        <div className="personnelTabs" role="group" aria-label="Phạm vi danh sách nhân sự">
          <button type="button" aria-pressed={directory === 'project'} onClick={()=>switchDirectory('project')}>Thành viên dự án</button>
          <button type="button" aria-pressed={directory === 'company'} onClick={()=>switchDirectory('company')}>Danh bạ công ty</button>
        </div>
        {directory === 'company' && editable && <button type="button" className="primary recordLink" onClick={event=>open({kind:'invite'},event.currentTarget)}>
          <UserPlus size={17} aria-hidden="true"/>Mời nhân sự
        </button>}
      </div>
      <div className="personnelFilters">
        <label><span>Tìm theo tên</span><span className="personnelSearch"><Search size={17} aria-hidden="true"/>
          <input ref={search} type="search" value={query} onChange={event=>{setQuery(event.target.value);setPage(0);}} placeholder="Nhập tên nhân sự"/>
        </span></label>
        <label><span>Vai trò</span><select value={role} onChange={event=>{setRole(event.target.value);setPage(0);}}>
          <option value="">Tất cả vai trò</option>
          {roles.map(value=><option key={value} value={value}>{roleLabel(value)}</option>)}
        </select></label>
      </div>
    </div>
    <ResourceState state={state} loading="Đang tải danh sách nhân sự…"/>
    {rows?.length === 0 && ((query || role) ? <EmptyState title="Không tìm thấy nhân sự theo bộ lọc.">
      <button type="button" className="secondary" onClick={()=>{reset();search.current?.focus();}}>Xóa bộ lọc</button>
    </EmptyState> : <EmptyState title={directory === 'company' ? 'Danh bạ công ty chưa có nhân sự.' : 'Dự án chưa có thành viên.'}/>)}
    <div className="personnelList" ref={list}>
      {visible?.map(person=><article className="panel personnelCard" key={person.membershipId ?? person.userId} data-card-enter>
        <header><h2><UserRound size={18} aria-hidden="true"/>{person.displayName}</h2><StatusPill>{accountStatus(person.status)}</StatusPill></header>
        <div className="personnelFacts"><span>{roleLabel(person.role)}{person.isPrimary && ' · Phụ trách chính'}</span>
          <ShortId value={person.userId} label="mã nhân sự"/>
        </div>
        <button type="button" className="secondary" onClick={event=>open({kind:'person',person},event.currentTarget)}>
          Xem hồ sơ <ArrowUpRight size={16} aria-hidden="true"/>
        </button>
      </article>)}
    </div>
    {pageCount > 1 && <nav className="recordActions personnelPager" aria-label="Trang danh sách nhân sự">
      <button type="button" className="secondary" disabled={!currentPage} onClick={()=>setPage(currentPage-1)}>Trang trước</button>
      <span role="status">Trang {currentPage+1} / {pageCount}</span>
      <button type="button" className="secondary" disabled={currentPage+1 >= pageCount} onClick={()=>setPage(currentPage+1)}>Trang sau</button>
    </nav>}
    {selection && <PersonnelDrawer title={selection.kind === 'person' ? selection.person.displayName : selection.kind === 'profile' ? 'Hồ sơ của tôi' : 'Mời nhân sự'}
      onClose={close} restoreFocus={restoreFocus}>
      {selection.kind === 'profile' && <OwnProfile editable={editable}/>}
      {selection.kind === 'invite' && editable && <InviteStaff/>}
      {selection.kind === 'person' && <PersonDetails project={project} person={selection.person} directory={directory} editable={editable}
        onSaved={person=>{setUpdates(rows=>({...rows,[person.userId]:person}));setSelection({kind:'person',person});}}/>}
    </PersonnelDrawer>}
  </section>;
}

function PersonnelDrawer({title, children, onClose, restoreFocus}: {
  title:string; children:ReactNode; onClose:()=>void; restoreFocus:()=>void;
}) {
  const scope = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const heading = useId();
  useEffect(()=>{
    const dialog = scope.current;
    dialog?.showModal();
    close.current?.focus({preventScroll:true});
    return ()=>{dialog?.close();restoreFocus();};
  },[]);
  useGSAP(()=>{
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.from(scope.current,{x:18,opacity:0.83,duration:0.22,ease:'power2.out'});
    }
  },{scope});
  return <dialog className="personnelDrawer" ref={scope} aria-labelledby={heading}
    onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if (event.target === event.currentTarget) onClose();}}>
    <article>
      <header><h2 id={heading}>{title}</h2>
        <button type="button" className="supIconButton" ref={close} aria-label="Đóng hồ sơ" onClick={onClose}><X size={20}/></button>
      </header>
      {children}
    </article>
  </dialog>;
}

function PersonDetails({project, person, directory, editable, onSaved}: {
  project:string; person:Person; directory:Directory; editable:boolean; onSaved:(person:Person)=>void;
}) {
  const path = projectRoot(project)+'/member-contacts';
  const contacts = useResource(person.membershipId ? path+'/'+person.membershipId : '',async signal=>{
    if (!person.membershipId) return null;
    return (await pages<Contact>(path,signal)).find(row=>row.membershipId === person.membershipId && row.userId === person.userId) ?? null;
  });
  const contact = contacts.data;
  return <>
    <StatusPill>{accountStatus(person.status)}</StatusPill>
    <dl>
      <dt>Vai trò</dt><dd>{roleLabel(person.role)}{person.isPrimary && ' · Phụ trách chính'}</dd>
      <dt>Mã nhân sự</dt><dd><ShortId value={person.userId} label="mã nhân sự"/></dd>
      {person.membershipId && <><dt>Mã thành viên</dt><dd><ShortId value={person.membershipId} label="mã thành viên"/></dd></>}
      {(contact?.email || person.email) && <><dt>Email</dt><dd>{contact?.email ?? person.email}</dd></>}
      {(contact?.phoneNumber || person.phoneNumber) && <><dt>Điện thoại</dt><dd>{contact?.phoneNumber ?? person.phoneNumber}
        {contact?.phoneNumber && contact.phoneNumberConfirmed && <span className="recordFacts">Đã xác nhận</span>}</dd></>}
      {contact?.organization && <><dt>Đơn vị</dt><dd>{contact.organization}</dd></>}
      {person.validFrom && <><dt>Bắt đầu tham gia</dt><dd>{memberDate(person.validFrom)}</dd></>}
      {person.validTo && <><dt>Kết thúc tham gia</dt><dd>{memberDate(person.validTo)}</dd></>}
    </dl>
    {person.membershipId && <ResourceState state={contacts} loading="Đang tải liên hệ dự án…"/>}
    {directory === 'project' && person.role === 'PM' && <a className="secondary recordLink" href={workspaceHref(project,'project')}>Quản lý PM ở thông tin dự án <ArrowUpRight size={16} aria-hidden="true"/></a>}
    {directory === 'company' && editable && <AccountActions person={person} onSaved={onSaved}/>}
  </>;
}
