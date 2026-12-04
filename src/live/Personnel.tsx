import {useEffect,useRef,useState,type RefObject} from 'react';
import {ArrowUpRight, Search, UserRound, X} from 'lucide-react';
import {gsap} from 'gsap';
import {useGSAP} from '@gsap/react';
import {pages} from './http';
import {projectRoot} from './schedule';
import {dateTime,useResource} from './resource';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {roleLabel,statusLabel} from './labels';
import {useCardEntrance} from './motion';
import './Personnel.scss';

type Person = {
  userId: string; displayName: string; role: string; status: string; email?: string; phoneNumber?: string;
  membershipId?: string; isPrimary?: boolean; validFrom?: string; validTo?: string;
};
type Directory = 'project' | 'company';
const searchText = (value: string) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();

export default function Personnel({project}: {project:string}) {
  const [directory,setDirectory] = useState<Directory>('project');
  const [query,setQuery] = useState('');
  const [role,setRole] = useState('');
  const [selected,setSelected] = useState<Person>();
  const list = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const path = directory === 'company' ? '/users' : projectRoot(project)+'/members';
  const state = useResource(path, signal => pages<Person>(path,signal));
  const roles = Array.from(new Set(state.data?.map(person => person.role) ?? []));
  const rows = state.data?.filter(person =>
    (!role || person.role === role) && searchText(person.displayName).includes(searchText(query)));
  useCardEntrance(list,state.data);
  function reset() {setQuery(''); setRole('');}
  function switchDirectory(value: Directory) {
    if (value === directory) return;
    reset();
    setDirectory(value);
  }
  return <section className="stack supPersonnel">
    <header className="supFeatureTitle"><h1>Nhân sự</h1></header>
    <div className="panel personnelTools">
      <div className="personnelTabs" role="group" aria-label="Phạm vi danh sách nhân sự">
        <button type="button" aria-pressed={directory === 'project'} onClick={() => switchDirectory('project')}>Thành viên dự án</button>
        <button type="button" aria-pressed={directory === 'company'} onClick={() => switchDirectory('company')}>Danh bạ công ty</button>
      </div>
      <div className="personnelFilters">
        <label><span>Tìm theo tên</span><span className="personnelSearch"><Search size={17} aria-hidden="true"/>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nhập tên nhân sự"/>
        </span></label>
        <label><span>Vai trò</span><select value={role} onChange={event => setRole(event.target.value)}>
          <option value="">Tất cả vai trò</option>
          {roles.map(value => <option key={value} value={value}>{roleLabel(value)}</option>)}
        </select></label>
      </div>
    </div>
    <ResourceState state={state} loading="Đang tải danh sách nhân sự…"/>
    {rows?.length === 0 && ((query || role) ? <EmptyState title="Không tìm thấy nhân sự theo bộ lọc.">
      <button type="button" className="secondary" onClick={reset}>Xóa bộ lọc</button>
    </EmptyState> : <EmptyState title={directory === 'company' ? 'Danh bạ công ty chưa có nhân sự.' : 'Dự án chưa có thành viên.'}/>)}
    <div className="personnelList" ref={list}>
      {rows?.map(person => <article className="panel personnelCard" key={person.membershipId ?? person.userId} data-card-enter>
        <header><h2><UserRound size={18} aria-hidden="true"/>{person.displayName}</h2><StatusPill>{statusLabel(person.status)}</StatusPill></header>
        <div className="personnelFacts">
          <span>{roleLabel(person.role)}{person.isPrimary && ' · Phụ trách chính'}</span>
          <ShortId value={person.userId} label="mã nhân sự"/>
        </div>
        <button type="button" className="secondary" onClick={event => {trigger.current = event.currentTarget; setSelected(person);}}>
          Xem hồ sơ <ArrowUpRight size={16} aria-hidden="true"/>
        </button>
      </article>)}
    </div>
    {selected && <PersonnelDrawer person={selected} trigger={trigger} onClose={() => setSelected(undefined)}/>}
  </section>;
}

function PersonnelDrawer({person,trigger,onClose}: {person:Person;trigger:RefObject<HTMLButtonElement|null>;onClose:()=>void}) {
  const scope = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = scope.current;
    dialog?.showModal();
    close.current?.focus({preventScroll:true});
    return () => {dialog?.close(); trigger.current?.focus({preventScroll:true});};
  },[trigger]);
  useGSAP(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.from(scope.current, {x:18, opacity:0.83, duration:0.22, ease:'power2.out'});
    }
  },{scope});
  return <dialog className="personnelDrawer" ref={scope} aria-labelledby="personnel-name"
    onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target === event.currentTarget) onClose();}}>
    <article>
      <header><h2 id="personnel-name">{person.displayName}</h2>
        <button type="button" className="supIconButton" ref={close} aria-label="Đóng hồ sơ" onClick={onClose}><X size={20}/></button>
      </header>
      <StatusPill>{statusLabel(person.status)}</StatusPill>
      <dl>
        <dt>Vai trò</dt><dd>{roleLabel(person.role)}</dd>
        <dt>Mã nhân sự</dt><dd><ShortId value={person.userId} label="mã nhân sự"/></dd>
        {person.email && <><dt>Thư điện tử</dt><dd>{person.email}</dd></>}
        {person.phoneNumber && <><dt>Điện thoại</dt><dd>{person.phoneNumber}</dd></>}
        {person.validFrom && <><dt>Bắt đầu tham gia</dt><dd>{dateTime(person.validFrom)}</dd></>}
        {person.validTo && <><dt>Kết thúc tham gia</dt><dd>{dateTime(person.validTo)}</dd></>}
      </dl>
    </article>
  </dialog>;
}
