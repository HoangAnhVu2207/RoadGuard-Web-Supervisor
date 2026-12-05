import {useEffect, useRef, useState, type FormEvent} from 'react';
import {Plus, Search} from 'lucide-react';
import {ApiError, errorText, pages, request, writeJson} from './http';
import {useResource} from './resource';
import {EmptyState, ResourceState} from './ResourceState';
import {ShortId, StatusPill} from './RecordMeta';
import {statusLabel} from './labels';
import {usePreviewConfig} from './preview';
import {useCheckedCommand} from './useCheckedCommand';
import './Records.scss';
import './DroneRegistry.scss';

type Drone = {id:string; serialNo:string; model:string | null; status:string; checklistVersion:string | null; version:string};
const statuses: Record<string,string> = {ACTIVE:'Đang sử dụng', MAINTENANCE:'Bảo trì', RETIRED:'Ngừng sử dụng'};
const creating = 'new';
const dronePath = (id:string) => '/drones/'+encodeURIComponent(id);
const statusText = (status:string) => statuses[status] ?? statusLabel(status);

async function readDrone(id:string,signal?:AbortSignal) {
  const result = await request<Drone>(dronePath(id),{signal});
  if (result.id !== id) throw Error('Thiết bị trả về không khớp mã đã chọn.');
  return result;
}

export default function DroneRegistry() {
  const {capabilities} = usePreviewConfig();
  const editable = capabilities.manageDrones === true;
  const [status,setStatus] = useState('');
  const [query,setQuery] = useState('');
  const [selected,setSelected] = useState('');
  const [revision,setRevision] = useState(0);
  const [checked,setChecked] = useState<Drone>();
  const [updates,setUpdates] = useState<Drone[]>([]);
  const [notice,setNotice] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listPath = '/drones'+(status ? '?status='+status : '');
  const list = useResource(listPath,signal=>pages<Drone>(listPath,signal));
  const detail = useResource(selected+'/'+revision,signal=>selected && selected !== creating && selected !== checked?.id
    ? readDrone(selected,signal) : Promise.resolve(null));
  const current = checked?.id === selected ? checked : detail.data ?? undefined;
  const needle = query.trim().toLowerCase();
  const available = list.data && new Map([...list.data,...updates].map(row=>[row.id,row]));
  const filtered = available && [...available.values()].filter(row=>
    (!status || row.status === status) && (row.serialNo.toLowerCase().includes(needle) || row.model?.toLowerCase().includes(needle)));

  function open(id:string,button:HTMLButtonElement) {
    trigger.current = button;
    setSelected(id);
    setChecked(undefined);
    setNotice('');
  }
  function close() {
    setSelected('');
    setChecked(undefined);
    const button = trigger.current;
    (button?.isConnected ? button : search.current)?.focus({preventScroll:true});
  }
  function save(item:Drone) {
    setNotice('Đã lưu thiết bị '+item.serialNo);
    setChecked(item);
    setSelected(item.id);
    setUpdates(values=>[...values.filter(row=>row.id !== item.id),item]);
  }
  function refresh() {
    setChecked(undefined);
    setNotice('');
    setRevision(value=>value+1);
  }
  return <section className="stack droneRegistry">
    <header className="supFeatureTitle"><h1>Thiết bị bay</h1></header>
    <div className="panel droneTools">
      <label><span>Tìm thiết bị</span><span className="droneSearch"><Search size={17} aria-hidden="true"/>
        <input type="search" ref={search} value={query} onChange={event=>setQuery(event.target.value)} placeholder="Số sê-ri hoặc mẫu thiết bị"/>
      </span></label>
      <label>Trạng thái<select value={status} onChange={event=>setStatus(event.target.value)}>
        <option value="">Tất cả</option>
        {Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select></label>
      {editable && <button type="button" className="primary recordLink" onClick={event=>open(creating,event.currentTarget)}>
        <Plus size={17} aria-hidden="true"/>Thêm thiết bị
      </button>}
    </div>
    {notice && <p className="droneNotice" role="status">{notice}</p>}
    {selected && selected !== creating && !current && <div className="stack">
      <ResourceState state={detail} loading="Đang tải thiết bị…"/>
      {detail.error && <button type="button" className="secondary recordLink" onClick={close}>Đóng chi tiết</button>}
    </div>}
    {editable && (selected === creating || current) && <DroneForm
      key={selected+'/'+revision+'/'+(current?.version ?? '')} drone={current} done={save} cancel={close} refresh={refresh}/>}
    {!editable && current && <section className="recordCard stack droneForm">
      <h2>{current.model || 'Chi tiết thiết bị'}</h2>
      <DroneFacts drone={current}/>
      <button type="button" className="secondary recordLink" onClick={close}>Đóng chi tiết</button>
    </section>}
    <ResourceState state={list} loading="Đang tải danh sách thiết bị…"/>
    {filtered?.length === 0 && <EmptyState title={status || needle ? 'Chưa có thiết bị trong bộ lọc.' : 'Chưa có thiết bị.'}>
      {(status || needle) && <button type="button" className="secondary" onClick={()=>{setStatus('');setQuery('');search.current?.focus();}}>Xóa bộ lọc</button>}
    </EmptyState>}
    <div className="recordGrid">{filtered?.map(row=><article key={row.id} className="recordCard stack">
      <header><h2>{row.model || 'Thiết bị bay'}</h2><StatusPill tone={row.status === 'ACTIVE' ? 'ok' : 'neutral'}>{statusText(row.status)}</StatusPill></header>
      <DroneFacts drone={row}/>
      <button type="button" className="secondary droneEdit" aria-label={(editable ? 'Cập nhật ' : 'Xem thiết bị ')+row.serialNo}
        onClick={event=>open(row.id,event.currentTarget)}>{editable ? 'Cập nhật thiết bị' : 'Xem thiết bị'}</button>
    </article>)}</div>
  </section>;
}

function DroneFacts({drone}: {drone:Drone}) {
  return <>
    <div className="recordFacts"><span>Số sê-ri {drone.serialNo}</span><ShortId value={drone.id} label="mã thiết bị"/></div>
    <p className="recordFacts">{drone.checklistVersion ? 'Danh mục kiểm tra '+drone.checklistVersion : 'Chưa có danh mục kiểm tra'}</p>
  </>;
}

type DroneCommand = {id?:string; serialNo?:string; version?:string; body:string; status:string; model:string | null; checklistVersion:string | null};
function DroneForm({drone,done,cancel,refresh}: {drone?:Drone; done:(drone:Drone)=>void; cancel:()=>void; refresh:()=>void}) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(()=>{
    form.current?.scrollIntoView({block:'nearest'});
    form.current?.querySelector<HTMLInputElement>('input')?.focus({preventScroll:true});
  },[]);
  const command = useCheckedCommand(
    (input:DroneCommand,key) => writeJson<Drone>(input.id ? dronePath(input.id) : '/drones',input.id ? 'PATCH' : 'POST',input.body,key,input.version),
    async (receipt,input) => {
      const updated = await readDrone(input.id ?? receipt.id);
      if (updated.id !== receipt.id || (input.serialNo && updated.serialNo !== input.serialNo) || updated.status !== input.status ||
        updated.model !== input.model || updated.checklistVersion !== input.checklistVersion) {
        throw Error('Thiết bị vừa lưu chưa đọc lại được.');
      }
      return updated;
    },done,error=>error instanceof ApiError && error.code === 'drone_serial_conflict' ? 'Số sê-ri này đã được đăng ký.' : errorText(error),
  );
  const {status} = command;
  const locked = status.busy || status.unresolved || status.stale;
  function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    const data = new FormData(event.currentTarget);
    const read = (key:string) => String(data.get(key) ?? '').trim();
    const reason = read('reason');
    const serialNo = drone ? undefined : read('serialNo');
    if (!reason || (!drone && !serialNo)) return;
    const next = {serialNo, model:read('model') || null, status:read('status'), checklistVersion:read('checklist') || null};
    void command.execute({...next,id:drone?.id,version:drone?.version,body:JSON.stringify({...next,reason})});
  }
  return <form ref={form} className="recordCard stack droneForm" onSubmit={save}>
    <h2>{drone ? 'Cập nhật thiết bị '+drone.serialNo : 'Thiết bị mới'}</h2>
    {drone && <ShortId value={drone.id} label="mã thiết bị đang mở"/>}
    <fieldset disabled={locked}>
      <div className="recordGrid">
        {!drone && <label>Số sê-ri<input name="serialNo" required maxLength={120}/></label>}
        <label>Mẫu thiết bị<input name="model" defaultValue={drone?.model ?? ''} maxLength={120}/></label>
        <label>Tình trạng<select name="status" defaultValue={drone?.status ?? 'ACTIVE'}>
          {Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Phiên bản danh mục kiểm tra<input name="checklist" defaultValue={drone?.checklistVersion ?? ''} maxLength={50}/></label>
      </div>
      <label>Lý do thay đổi<input name="reason" required maxLength={1000}/></label>
    </fieldset>
    {status.error && <p role="alert">{status.error}</p>}
    <div className="recordActions">
      {status.unresolved ? <button className="secondary" type="button" onClick={()=>void command.execute()}>Kiểm tra lại kết quả</button>
        : status.stale ? <button className="secondary" type="button" onClick={refresh}>Tải bản mới</button>
        : <button className="primary" disabled={status.busy}>{status.busy ? 'Đang lưu…' : 'Lưu thiết bị'}</button>}
      <button className="secondary" type="button" disabled={status.busy || status.unresolved} onClick={cancel}>Đóng biểu mẫu</button>
    </div>
  </form>;
}
