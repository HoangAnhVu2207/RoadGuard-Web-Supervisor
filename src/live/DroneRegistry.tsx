import {useEffect,useRef, useState, type FormEvent} from 'react';
import {errorText,pages,request,writeJson} from './http';
import {useResource} from './resource';
import {Plus} from 'lucide-react';
import {EmptyState,ResourceState} from './ResourceState';
import {ShortId,StatusPill} from './RecordMeta';
import {statusLabel} from './labels';
import './DroneRegistry.scss';
import './Records.scss';

type Drone = {id:string;serialNo:string;model:string|null;status:string;checklistVersion:string|null;version:string};
const statuses:Record<string,string>={ACTIVE:'Đang sử dụng',MAINTENANCE:'Bảo trì',RETIRED:'Ngừng sử dụng'};
const creating='new';

export default function DroneRegistry(){
  const [status,setStatus]=useState('');
  const [selected,setSelected]=useState('');
  const [revision,setRevision]=useState(0);
  const [notice,setNotice]=useState('');
  const editable=location.port==='4177';
  const list=useResource('drones/'+status+'/'+revision,signal=>pages<Drone>('/drones'+(status?'?status='+status:''),signal));
  const detail=useResource(selected+'/'+revision,signal=>selected&&selected!==creating?request<Drone>('/drones/'+selected,{signal}):Promise.resolve(null));
  return <section className="stack droneRegistry"><header className="supFeatureTitle"><h1>Thiết bị bay</h1></header>
    <div className="panel recordActions">
      <label>Trạng thái<select value={status} onChange={event=>setStatus(event.target.value)}>
        <option value="">Tất cả</option>
        {Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select></label>
      {editable&&<button className="primary recordLink" onClick={()=>{setSelected(creating);setNotice('');}}><Plus size={17} aria-hidden="true"/>Thêm thiết bị</button>}
    </div>
    {notice&&<p role="status">{notice}</p>}
    {selected&&selected!==creating&&<ResourceState state={detail} loading="Đang tải thiết bị…"/>}
    {editable&&(selected===creating || detail.data)&&<DroneForm key={selected+'/'+revision} drone={detail.data||undefined}
      done={item=>{setNotice('Đã lưu thiết bị '+item.serialNo);setSelected(item.id);setRevision(value=>value+1);}}
      cancel={()=>setSelected('')}/>}
    <ResourceState state={list} loading="Đang tải danh sách thiết bị…"/>
    {list.data?.length===0&&<EmptyState title={status ? "Chưa có thiết bị trong bộ lọc." : "Chưa có thiết bị."}>
      {status && <button type="button" className="secondary" onClick={()=>setStatus('')}>Xóa bộ lọc</button>}
    </EmptyState>}
    <div className="recordGrid">{list.data?.map(row=><article key={row.id} className="recordCard stack">
      <header><h2>{row.model || 'Thiết bị bay'}</h2><StatusPill tone={row.status==='ACTIVE' ? 'ok' : 'neutral'}>{statuses[row.status] ?? statusLabel(row.status)}</StatusPill></header>
      <div className="recordFacts"><span>Số sê-ri {row.serialNo}</span><ShortId value={row.id} label="mã thiết bị"/></div>
      <p className="recordFacts">{row.checklistVersion ? 'Danh mục kiểm tra '+row.checklistVersion : 'Chưa có danh mục kiểm tra'}</p>
      {editable&&<button className="secondary droneEdit" aria-label={'Cập nhật '+row.serialNo} onClick={()=>{setSelected(row.id);setNotice('');}}>Cập nhật thiết bị</button>}
    </article>)}</div>
  </section>;
}

function DroneForm({drone,done,cancel}:{drone?:Drone;done:(drone:Drone)=>void;cancel:()=>void}){
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.scrollIntoView({block:'nearest'});
    form.current?.querySelector<HTMLInputElement>('input')?.focus({preventScroll:true});
  }, []);
  const pending=useRef<{body:string;key:string}|undefined>(undefined);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(saving)return;
    const data=new FormData(event.currentTarget);
    const read=(key:string)=>String(data.get(key)||'').trim();
    if(!read('reason') || (!drone&&!read('serialNo'))){setError('Điền số sê-ri và lý do để lưu.');return;}
    const body=JSON.stringify({
      ...(!drone?{serialNo:read('serialNo')}:{}),
      model:read('model')||null,
      status:read('status'),
      checklistVersion:read('checklist')||null,
      reason:read('reason'),
    });
    if(pending.current?.body!==body)pending.current={body,key:crypto.randomUUID()};
    setSaving(true);setError('');
    try{
      const updated=await writeJson<Drone>(drone?'/drones/'+drone.id:'/drones',drone?'PATCH':'POST',body,pending.current.key,drone?.version);
      done(updated);
    }catch(error){setError(errorText(error));}
    finally{setSaving(false);}
  }
  return <form ref={form} className="recordCard stack droneForm" onSubmit={save}>
    <h2>{drone?'Cập nhật thiết bị '+drone.serialNo:'Thiết bị mới'}</h2>
    <div className="recordGrid">
      {!drone&&<label>Số sê-ri<input name="serialNo" required maxLength={120}/></label>}
      <label>Mẫu thiết bị<input name="model" defaultValue={drone?.model||''} maxLength={120}/></label>
      <label>Tình trạng<select name="status" defaultValue={drone?.status||'ACTIVE'}>{Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Phiên bản danh mục kiểm tra<input name="checklist" defaultValue={drone?.checklistVersion||''} maxLength={50}/></label>
    </div>
    <label>Lý do thay đổi<input name="reason" required maxLength={1000}/></label>
    {error&&<p role="alert">{error}</p>}
    <div className="recordActions"><button className="primary" disabled={saving}>{saving?'Đang lưu…':'Lưu thiết bị'}</button>
      <button className="secondary" type="button" disabled={saving} onClick={cancel}>Đóng biểu mẫu</button></div>
  </form>;
}
