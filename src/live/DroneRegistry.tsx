import {useRef, useState, type FormEvent} from 'react';
import {errorText,pages,request,writeJson} from './http';
import {message,useResource} from './resource';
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
  return <section className="panel stack"><h1>Thiết bị bay</h1>
    <div className="recordActions">
      <label>Trạng thái<select value={status} onChange={event=>setStatus(event.target.value)}>
        <option value="">Tất cả</option>
        {Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select></label>
      {editable&&<button className="secondary" onClick={()=>{setSelected(creating);setNotice('');}}>Thêm thiết bị</button>}
    </div>
    {notice&&<p role="status">{notice}</p>}
    {selected&&message(detail)&&<p role="status">{message(detail)}</p>}
    {editable&&(selected===creating || detail.data)&&<DroneForm key={selected+'/'+revision} drone={detail.data||undefined}
      done={item=>{setNotice('Đã lưu thiết bị '+item.serialNo);setSelected(item.id);setRevision(value=>value+1);}}
      cancel={()=>setSelected('')}/>}
    {message(list)&&<p role="status">{message(list)}</p>}
    {list.data?.length===0&&<p>Chưa có thiết bị trong bộ lọc.</p>}
    <div className="recordGrid">{list.data?.map(row=><article key={row.id} className="recordCard stack">
      <h2>{row.model||row.serialNo}</h2><p>Số sê-ri {row.serialNo}</p>
      <p>{statuses[row.status]||row.status} · Checklist {row.checklistVersion||'chưa có'}</p>
      {editable&&<button className="secondary" onClick={()=>{setSelected(row.id);setNotice('');}}>Cập nhật {row.serialNo}</button>}
    </article>)}</div>
  </section>;
}

function DroneForm({drone,done,cancel}:{drone?:Drone;done:(drone:Drone)=>void;cancel:()=>void}){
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
  return <form className="recordCard stack" onSubmit={save}>
    <h2>{drone?'Cập nhật thiết bị '+drone.serialNo:'Thiết bị mới'}</h2>
    <div className="recordGrid">
      {!drone&&<label>Số sê-ri<input name="serialNo" required maxLength={120}/></label>}
      <label>Model<input name="model" defaultValue={drone?.model||''} maxLength={120}/></label>
      <label>Tình trạng<select name="status" defaultValue={drone?.status||'ACTIVE'}>{Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Phiên bản checklist<input name="checklist" defaultValue={drone?.checklistVersion||''} maxLength={50}/></label>
    </div>
    <label>Lý do thay đổi<input name="reason" required maxLength={1000}/></label>
    {error&&<p role="alert">{error}</p>}
    <div className="recordActions"><button className="primary" disabled={saving}>{saving?'Đang lưu…':'Lưu thiết bị'}</button>
      <button className="secondary" type="button" disabled={saving} onClick={cancel}>Đóng biểu mẫu</button></div>
  </form>;
}
