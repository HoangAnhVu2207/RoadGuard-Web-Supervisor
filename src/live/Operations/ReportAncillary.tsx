import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {request,writeJson} from '../core/http';
import {useCheckedCommand} from '../core/useCheckedCommand';
import {usePreviewConfig} from '../core/preview';
import {dateTime,useResource,type Resource} from '../core/resource';
import {EmptyState,ResourceState} from '../shared/ResourceState/ResourceState';
import {ShortId,StatusPill} from '../shared/RecordMeta/RecordMeta';
import {LockHint} from '../shared/LockHint/LockHint';
import {statusLabel} from '../core/labels';
import {ReportPager} from './ReportDetails';
import {exportStatus,guid,number,reportReason,type Page} from './reporting.api';
import {DefectStatisticsForm} from './DefectStatisticsForm';

type CatalogEntry = {code:string; name:string; description?:string; isActive:boolean; version:string};
type CatalogInput = {code:string; name:string; description:string; isActive:boolean; reason:string; version?:string};
type EvaluationItem = {fileId:string; eligibility:string; reasonCodes:string[]; eligibleAfter?:string; isCurrent:boolean};
type EvaluationRow = {id:string; projectId:string; status:string; createdAt:string; evaluatedAt?:string};
type Evaluation = EvaluationRow & Page<EvaluationItem>;
type FileView = {
  fileId:string;
  basisHeadId?:string;
  basisVersion:string;
  inventoryVersion:string;
  inventoryComplete:boolean;
  applicableObligations:{id:string; projectId:string; warrantyEndDate:string}[];
  inventoryReasonCodes:string[];
  activeHoldCount:number;
  evaluation:EvaluationItem;
};
type Hold = {id:string; scopeType:'PROJECT' | 'FILE'; scopeId:string; state:'ACTIVE' | 'RELEASED'; reason:string; version:string;
  createdAt:string; releasedAt?:string};
type Statistics = {statistics:{projectId:string; projectDistinctDefects:number; matchedDistinctDefects:number; sharedParts:number;
  unmappedDefects:number; missingReasons:string[]}};

const catalogPath = '/catalog/defect-types/admin';
const retentionPath = (project:string) => '/projects/'+project+'/retention';
const holdsPath = '/retention/holds';
const clean = (form:FormData,name:string) => String(form.get(name) ?? '').trim();
const eligibilityLabel = (state:string) => ({
  BLOCKED_HOLD:'Đang áp dụng lệnh giữ',
  WAITING_RETENTION_BASIS:'Chờ xác nhận căn cứ lưu giữ',
  RETAIN_UNTIL:'Còn trong thời hạn lưu giữ',
  ELIGIBLE_FOR_REVIEW:'Có thể xem xét',
}[state] ?? statusLabel(state));

function Disclosure({title,children}: {title:string; children:ReactNode}) {
  const [open,setOpen] = useState(false);
  return <details className="reportDisclosure" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>{title}</summary>
    {open && children}
  </details>;
}

export function ReportDefectStatistics({project}: {project:string}) {
  return <Disclosure title="Thống kê khiếm khuyết"><StatisticsView project={project}/></Disclosure>;
}

function StatisticsView({project}: {project:string}) {
  const path = '/projects/'+project+'/defect-statistics';
  const state = useResource(path,async signal=>{
    const result = await request<Statistics>(path,{signal});
    if (result.statistics.projectId!==project) throw Error('Thống kê không thuộc dự án đang mở.');
    return result.statistics;
  });
  const data = state.data;
  return <div className="stack reportInner">
    <ResourceState state={state} loading="Đang tải thống kê khiếm khuyết…"/>
    {data && <>
      <p className="recordFacts">Theo phạm vi hiện hành của dự án</p>
      <dl className="reportFacts">
        <div><dt>Khiếm khuyết trong dự án</dt><dd>{number.format(data.projectDistinctDefects)}</dd></div>
        <div><dt>Đã đối chiếu</dt><dd>{number.format(data.matchedDistinctDefects)}</dd></div>
        <div><dt>Chưa gắn đoạn</dt><dd>{number.format(data.unmappedDefects)}</dd></div>
        <div><dt>Phần giao nhau đã ghi nhận</dt><dd>{number.format(data.sharedParts)}</dd></div>
      </dl>
      {data.missingReasons.length>0 && <p className="recordFacts">{data.missingReasons.map(reportReason).join(' · ')}</p>}
    </>}
    <DefectStatisticsForm project={project} onSaved={() => state.retry()}/>
  </div>;
}

function Catalog() {
  const {capabilities} = usePreviewConfig();
  const state = useResource(catalogPath,signal=>request<CatalogEntry[]>(catalogPath,{signal}));
  const [editing,setEditing] = useState<CatalogEntry | 'new'>();
  const [notice,setNotice] = useState('');
  return <section className="stack reportInner">
    <header className="reportSectionHeader"><h3>Loại khiếm khuyết</h3>
      {capabilities.manageAncillary && state.data && <button type="button" className="secondary"
        onClick={()=>{setEditing('new');setNotice('');}}>Thêm loại khiếm khuyết</button>}
    </header>
    <ResourceState state={state} loading="Đang tải danh mục công ty…"/>
    {notice && <p className="reportSuccess" role="status">{notice}</p>}
    {state.data?.length===0 && <EmptyState title="Danh mục chưa có loại khiếm khuyết."/>}
    {state.data?.map(row=><div className="reportTableRow" key={row.code}>
      <div><strong>{row.name}</strong><div className="recordFacts">{row.code} <StatusPill>{row.isActive?'Đang áp dụng':'Ngừng áp dụng'}</StatusPill></div>
        {row.description && <p className="recordFacts">{row.description}</p>}
      </div>
      {capabilities.manageAncillary && <button type="button" className="secondary" aria-label={'Sửa loại '+row.code}
        onClick={()=>{setEditing(row);setNotice('');}}>Sửa</button>}
    </div>)}
    {capabilities.manageAncillary && editing && <CatalogForm key={editing==='new'?editing:editing.version}
      entry={editing==='new'?undefined:editing} cancel={()=>setEditing(undefined)}
      refresh={()=>{setEditing(undefined);state.retry();}}
      saved={row=>{setEditing(undefined);state.retry();setNotice('Đã đọc lại loại khiếm khuyết '+row.code+'.');}}/>}
  </section>;
}

function CatalogForm({entry,cancel,refresh,saved}: {
  entry?:CatalogEntry; cancel:()=>void; refresh:()=>void; saved:(row:CatalogEntry)=>void;
}) {
  const command = useCheckedCommand(
    (input:CatalogInput,key)=>{
      const {code,version,...fields} = input;
      return writeJson<CatalogEntry>(version?catalogPath+'/'+encodeURIComponent(code):catalogPath,version?'PUT':'POST',
        JSON.stringify(version?fields:{...fields,code}),key,version);
    },
    async (receipt,input)=>{
      const rows = await request<CatalogEntry[]>(catalogPath);
      const current = rows.find(row=>row.code===input.code);
      if (!current || receipt.code!==input.code || current.version!==receipt.version || current.name!==input.name ||
        current.isActive!==input.isActive || (current.description ?? '')!==input.description) {
        throw Error('Danh mục đã thay đổi. Mở lại bản ghi để kiểm tra.');
      }
      return current;
    },saved,
  );
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void command.execute({
      code:entry?.code ?? clean(fields,'code').toUpperCase(),
      name:clean(fields,'name'),description:clean(fields,'description'),isActive:fields.get('active')==='on',
      reason:clean(fields,'reason'),version:entry?.version,
    });
  }
  return <form className="reportForm stack" aria-label={entry?'Sửa loại khiếm khuyết':'Thêm loại khiếm khuyết'} onSubmit={submit}>
    <h4>{entry?'Sửa '+entry.code:'Thêm loại khiếm khuyết'}</h4>
    <fieldset disabled={command.status.busy || command.status.unresolved || command.status.stale}>
      {!entry && <label>Mã loại<input autoFocus name="code" required maxLength={80} pattern="[a-zA-Z0-9_\-]+"/></label>}
      <label>Tên loại<input autoFocus={!!entry} name="name" required maxLength={150} defaultValue={entry?.name}/></label>
      <label>Mô tả<textarea name="description" maxLength={2000} defaultValue={entry?.description}/></label>
      <label>Lý do thay đổi<textarea name="reason" required maxLength={1000}/></label>
      <label className="reportCheck"><input type="checkbox" name="active" defaultChecked={entry?.isActive ?? true}/> Đang áp dụng</label>
    </fieldset>
    <CommandButtons label="Lưu loại khiếm khuyết" status={command.status} retry={()=>void command.execute()} refresh={refresh}>
      <button type="button" className="secondary" onClick={cancel}>Đóng biểu mẫu</button>
    </CommandButtons>
  </form>;
}

function CommandButtons({status,label,retry,refresh,children}: {
  status:{busy?:boolean; error?:string; unresolved?:boolean; stale?:boolean};label:string;retry:()=>void;refresh?:()=>void;children?:ReactNode;
}) {
  return <>
    {status.error && <p className="reportIssue" role="alert">{status.error}</p>}
    <div className="recordActions">
      <button type="submit" className="primary" disabled={status.busy || status.unresolved || status.stale}>{status.busy?'Đang gửi…':label}</button>
      {status.unresolved && <button type="button" className="secondary" onClick={retry}>Kiểm tra yêu cầu</button>}
      {status.stale && refresh && <button type="button" className="secondary" onClick={refresh}>Tải bản mới</button>}
      {children}
    </div>
  </>;
}

function IdLookup({label,button,initial,onSelect}: {label:string; button:string; initial?:string; onSelect:(id:string)=>void}) {
  const [error,setError] = useState('');
  return <form className="recordActions reportLookup" onSubmit={event=>{
    event.preventDefault();
    const id = clean(new FormData(event.currentTarget),'id').toLowerCase();
    if (!guid.test(id)) {setError('Nhập đầy đủ mã UUID.');return;}
    setError('');onSelect(id);
  }}>
    <label>{label}<input name="id" required placeholder="UUID" autoComplete="off" defaultValue={initial}/></label>
    <button type="submit" className="secondary">{button}</button>
    {error && <p className="reportIssue" role="alert">{error}</p>}
  </form>;
}

function RetentionInfo({item}: {item:EvaluationItem}) {
  return <div className="stack reportRetentionInfo">
    <div className="recordFacts"><StatusPill>{eligibilityLabel(item.eligibility)}</StatusPill>
      {!item.isCurrent && <span>Cần đánh giá lại</span>}
      {item.eligibleAfter && <span>Xem xét sau {dateTime(item.eligibleAfter)}</span>}
    </div>
    {item.reasonCodes.length>0 && <p className="recordFacts">{item.reasonCodes.map(reportReason).join(' · ')}</p>}
  </div>;
}

async function readRetentionFile(project:string,id:string,signal?:AbortSignal) {
  const record = await request<FileView>(retentionPath(project)+'/files/'+id,{signal});
  if (record.fileId!==id) throw Error('Kết quả lưu giữ không khớp với tệp đã chọn.');
  return record;
}

function BasisForm({record,project,refresh,saved}: {record:FileView; project:string; refresh:()=>void; saved:(view:FileView)=>void}) {
  const path = retentionPath(project)+'/files/'+record.fileId+'/basis';
  const command = useCheckedCommand(
    (reason:string,key)=>writeJson<{fileId:string; id:string; version:string}>(path,'PUT',JSON.stringify({
      warrantyIds:record.applicableObligations.map(row=>row.id),expectedReferenceInventoryVersion:record.inventoryVersion,reason,
    }),key,record.basisVersion),
    async receipt=>{
      const view = await readRetentionFile(project,record.fileId);
      if (receipt.fileId!==record.fileId || view.basisHeadId!==receipt.id || view.basisVersion!==receipt.version) {
        throw Error('Căn cứ lưu giữ đã thay đổi. Tải bản mới để đối chiếu.');
      }
      return view;
    },saved,
  );
  return <form className="reportForm stack" aria-label="Xác nhận căn cứ lưu giữ" onSubmit={event=>{
    event.preventDefault();void command.execute(clean(new FormData(event.currentTarget),'reason'));
  }}>
    <label>Lý do xác nhận căn cứ<textarea name="reason" required maxLength={2000}
      disabled={command.status.busy || command.status.unresolved || command.status.stale}/></label>
    <CommandButtons label="Xác nhận căn cứ lưu giữ" status={command.status} refresh={refresh} retry={()=>void command.execute()}/>
  </form>;
}

function RetentionFile({project,id,state,refreshed}: {project:string; id:string; state:Resource<FileView | null>; refreshed:number}) {
  const {capabilities} = usePreviewConfig();
  const [verified,setVerified] = useState<{revision:FileView; refreshed:number}>();
  const revision = verified?.refreshed===refreshed ? verified.revision : undefined;
  const record = state.data && (revision ?? state.data);
  return <section className="reportInset stack" aria-label="Tình trạng lưu giữ tệp">
    <ResourceState state={state} loading="Đang đối chiếu tệp với dự án…"/>
    {record && <>
      <div className="recordFacts"><ShortId value={id} label="mã tệp"/>
        <StatusPill>{record.inventoryComplete?'Đã đối chiếu nguồn':'Chưa đủ nguồn'}</StatusPill>
        <span>{record.activeHoldCount} lệnh giữ đang áp dụng</span>
      </div>
      <RetentionInfo item={record.evaluation}/>
      {record.inventoryReasonCodes.length>0 && <p className="recordFacts">{record.inventoryReasonCodes.map(reportReason).join(' · ')}</p>}
      {record.applicableObligations.length>0 && <div><strong>Nghĩa vụ bảo hành</strong><ul className="reportList">
        {record.applicableObligations.map(row=><li key={row.id}><ShortId value={row.id} label="mã kỳ bảo hành"/>
          <span>Đến {row.warrantyEndDate.split('-').reverse().join('/')}</span>
        </li>)}
      </ul></div>}
      {revision?.basisHeadId===record.basisHeadId && revision && <p className="reportSuccess" role="status">
        Đã đọc lại căn cứ lưu giữ. {revision.basisHeadId && <ShortId value={revision.basisHeadId} label="mã căn cứ"/>}
      </p>}
      {capabilities.manageAncillary && record.inventoryComplete && <BasisForm key={record.basisVersion} project={project} record={record}
        refresh={()=>{setVerified(undefined);state.retry();}} saved={saved=>setVerified({revision:saved,refreshed})}/>}
    </>}
  </section>;
}

async function readEvaluation(project:string,id:string,signal?:AbortSignal,cursor?:string) {
  const query = new URLSearchParams({pageSize:'20'});
  if (cursor) query.set('cursor',cursor);
  const result = await request<Evaluation>(retentionPath(project)+'/evaluations/'+id+'?'+query,{signal});
  if (result.id!==id || result.projectId!==project) throw Error('Lượt đánh giá không thuộc dự án đang mở.');
  return result;
}

function EvaluationDetail({id,project,onFile}: {id:string; project:string; onFile:(file:string)=>void}) {
  const [cursors,setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const state = useResource(project+'/'+id+'/evaluation/'+(cursor ?? ''),signal=>readEvaluation(project,id,signal,cursor));
  const queued = state.data?.status==='QUEUED';
  useEffect(()=>{
    if (!queued) return;
    const timer = window.setTimeout(state.retry,1800);
    return ()=>window.clearTimeout(timer);
  },[queued,state.retry]);
  return <section className="reportInset stack" aria-label="Kết quả đánh giá lưu giữ">
    <ResourceState state={state} loading="Đang tải lượt đánh giá…"/>
    {state.data && <>
      <div className="recordFacts"><ShortId value={id} label="mã lượt đánh giá"/>
        <strong role="status">{state.data.status==='COMPLETE'?'Đã đánh giá':exportStatus(state.data.status)}</strong>
        {state.data.evaluatedAt && <span>{dateTime(state.data.evaluatedAt)}</span>}
      </div>
      {!queued && state.data.items.length===0 && <EmptyState title="Lượt đánh giá chưa có tệp trong phạm vi."/>}
      {state.data.items.map(item=><div className="reportTableRow" key={item.fileId}>
        <button className="secondary" type="button" onClick={()=>onFile(item.fileId)}>Tra tệp #{item.fileId.slice(0,4)}</button>
        <RetentionInfo item={item}/>
      </div>)}
    </>}
    <ReportPager previous={!!cursor} next={!!state.data?.nextCursor}
      onPrevious={()=>setCursors(values=>values.slice(0,-1))}
      onNext={()=>{if (state.data?.nextCursor) setCursors(values=>[...values,state.data!.nextCursor!]);}}/>
  </section>;
}

function Evaluations({project,file,onFile}: {project:string; file?:string; onFile:(file:string)=>void}) {
  const {capabilities} = usePreviewConfig();
  const [selected,setSelected] = useState<string>();
  const [cursors,setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const root = retentionPath(project)+'/evaluations';
  const query = new URLSearchParams({limit:'10'});
  if (cursor) query.set('cursor',cursor);
  const path = root+'?'+query;
  const state = useResource(path,async signal=>{
    const rows = await request<Page<EvaluationRow>>(path,{signal});
    return {...rows,items:rows.items.filter(row=>row.projectId===project && guid.test(row.id))};
  });
  const command = useCheckedCommand(
    (fileId:string,key)=>writeJson<EvaluationRow>(root,'POST',JSON.stringify({fileIds:[fileId]}),key),
    receipt=>{
      if (receipt.projectId!==project || !guid.test(receipt.id)) throw Error('Lượt đánh giá không thuộc dự án đang mở.');
      return readEvaluation(project,receipt.id);
    },
    result=>{setSelected(result.id);setCursors([]);state.retry();},
  );
  return <div className="stack reportInner">
    {capabilities.manageAncillary && file && <form className="recordActions" onSubmit={event=>{
      event.preventDefault();void command.execute(file);
    }}>
      <CommandButtons label="Đánh giá tệp đã chọn" status={command.status} retry={()=>void command.execute()}/>
    </form>}
    <ResourceState state={state} loading="Đang tải các lượt đánh giá lưu giữ…"/>
    {state.data?.items.length===0 && <EmptyState title="Dự án chưa có lượt đánh giá lưu giữ."/>}
    {state.data?.items.map(row=><div className="reportTableRow" key={row.id}>
      <span className="recordFacts"><ShortId value={row.id} label="mã lượt đánh giá"/>{dateTime(row.createdAt)}</span>
      <button type="button" className="secondary" aria-expanded={selected===row.id}
        onClick={()=>setSelected(selected===row.id?undefined:row.id)}>Mở lượt #{row.id.slice(0,4)}</button>
    </div>)}
    <ReportPager previous={!!cursor} next={!!state.data?.nextCursor}
      onPrevious={()=>setCursors(values=>values.slice(0,-1))}
      onNext={()=>{if (state.data?.nextCursor) setCursors(values=>[...values,state.data!.nextCursor!]);}}/>
    {selected && <EvaluationDetail key={selected} id={selected} project={project} onFile={onFile}/>}
  </div>;
}

async function readHold(project:string,id:string,signal?:AbortSignal) {
  const hold = await request<Hold>(holdsPath+'/'+id,{signal});
  if (hold.id!==id || !guid.test(hold.scopeId) || (hold.scopeType==='PROJECT' && hold.scopeId!==project)) {
    throw Error('Lệnh giữ không thuộc dự án đang mở.');
  }
  if (hold.scopeType==='FILE') await readRetentionFile(project,hold.scopeId,signal);
  return hold;
}

function HoldDetails({hold,project,refresh,saved}: {hold:Hold; project:string; refresh:()=>void; saved:(hold:Hold)=>void}) {
  const {capabilities} = usePreviewConfig();
  const command = useCheckedCommand(
    (reason:string,key)=>writeJson<Hold>(holdsPath+'/'+hold.id+'/release','POST',JSON.stringify({reason}),key,hold.version),
    async receipt=>{
      const current = await readHold(project,hold.id);
      if (receipt.id!==current.id || current.version!==receipt.version || current.state!=='RELEASED') {
        throw Error('Chưa đọc lại được trạng thái hủy lệnh giữ.');
      }
      return current;
    },saved,
  );
  return <section className="reportInset stack" aria-label="Chi tiết lệnh giữ">
    <div className="recordFacts"><ShortId value={hold.id} label="mã lệnh giữ"/>
      <StatusPill tone={hold.state==='ACTIVE'?'wait':'ok'}>{hold.state==='ACTIVE'?'Lệnh giữ đang áp dụng':'Đã gỡ lệnh giữ'}</StatusPill>
      <span>{hold.scopeType==='FILE'?'Tệp':'Dự án'}</span><ShortId value={hold.scopeId} label="mã phạm vi"/>
    </div>
    <p>{hold.reason}</p><p className="recordFacts">Lập ngày {dateTime(hold.createdAt)}
      {hold.releasedAt && ' · Gỡ ngày '+dateTime(hold.releasedAt)}</p>
    {capabilities.manageAncillary && hold.state==='ACTIVE' && <form className="reportForm stack" aria-label="Gỡ lệnh giữ" onSubmit={event=>{
      event.preventDefault();void command.execute(clean(new FormData(event.currentTarget),'reason'));
    }}>
      <label>Lý do gỡ lệnh giữ<textarea name="reason" required maxLength={2000}
        disabled={command.status.busy || command.status.unresolved || command.status.stale}/></label>
      <CommandButtons label="Gỡ lệnh giữ" status={command.status} refresh={refresh} retry={()=>void command.execute()}/>
    </form>}
  </section>;
}

function Holds({project,file,synced}: {project:string; file?:string; synced:()=>void}) {
  const {capabilities} = usePreviewConfig();
  const [creating,setCreating] = useState(false);
  const [selected,setSelected] = useState<string>();
  const [changed,setChanged] = useState<Hold>();
  const [notice,setNotice] = useState('');
  const state = useResource(selected ? project+'/hold/'+selected : '',signal=>selected?readHold(project,selected,signal):Promise.resolve(null));
  const hold = changed?.id===selected ? changed : state.data;
  const command = useCheckedCommand(
    (input:{scopeType:'FILE' | 'PROJECT';scopeId:string;reason:string},key)=>writeJson<Hold>(holdsPath,'POST',JSON.stringify(input),key),
    async (receipt,input)=>{
      if (!guid.test(receipt.id)) throw Error('Chưa xác định được mã lệnh giữ.');
      const current = await readHold(project,receipt.id);
      if (current.scopeId!==input.scopeId || current.scopeType!==input.scopeType || current.version!==receipt.version || current.state!=='ACTIVE') {
        throw Error('Lệnh giữ không khớp với phạm vi đã chọn.');
      }
      return current;
    },
    result=>{setCreating(false);setChanged(result);setSelected(result.id);setNotice('Đã đọc lại lệnh giữ đang áp dụng.');synced();},
  );
  return <section className="reportInner stack">
    <IdLookup label="Mã lệnh giữ" button="Tra lệnh giữ" onSelect={id=>{setChanged(undefined);setSelected(id);setNotice('');if (id===selected) state.retry();}}/>
    {selected && !changed && <ResourceState state={state} loading="Đang đối chiếu lệnh giữ…"/>}
    {notice && <p className="reportSuccess" role="status">{notice}</p>}
    {hold && <HoldDetails key={hold.id+'/'+hold.version} hold={hold} project={project}
      refresh={()=>{setChanged(undefined);state.retry();}}
      saved={result=>{setChanged(result);setNotice('Đã đọc lại lệnh giữ sau khi gỡ.');synced();}}/>}
    {capabilities.manageAncillary ? (creating
      ? <form className="reportForm stack" aria-label="Tạo lệnh giữ" onSubmit={event=>{
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const scopeType = clean(fields,'scope')==='FILE'?'FILE':'PROJECT';
        const scopeId = scopeType==='FILE'?file:project;
        if (scopeId) void command.execute({scopeType,scopeId,reason:clean(fields,'reason')});
      }}>
        <fieldset disabled={command.status.busy || command.status.unresolved}>
          <label>Phạm vi lệnh giữ<select name="scope" defaultValue={file?'FILE':'PROJECT'}>
            <option value="PROJECT">Dự án đang mở</option>{file && <option value="FILE">Tệp #{file.slice(0,4)}</option>}
          </select></label>
          <label>Lý do tạo lệnh giữ<textarea name="reason" required maxLength={2000}/></label>
        </fieldset>
        <CommandButtons label="Áp dụng lệnh giữ" status={command.status} retry={()=>void command.execute()}>
          <button type="button" className="secondary" onClick={()=>setCreating(false)} disabled={command.status.busy}>Đóng biểu mẫu</button>
        </CommandButtons>
      </form>
      : <button type="button" className="primary recordLink" onClick={()=>setCreating(true)}>Thiết lập lệnh phong tỏa mới</button>)
      : <LockHint compact
          title="Thiết lập / Gỡ lệnh phong tỏa pháp lý đang khóa"
          reason="Phiên hiện tại đang chạy chế độ chỉ đọc nên không gửi lệnh ghi lên hệ thống lưu giữ."
          solution="Mở môi trường cho phép ghi (không dùng cờ --read-only) để tạo hoặc gỡ lệnh phong tỏa pháp lý."
        />}
  </section>;
}

export function LegalHoldPanel({project,file}: {project:string; file?:string}) {
  const [tick,setTick] = useState(0);
  return <div className="stack reportInner" key={tick}>
    <div className="legalHoldIntro">
      <h3>Phong tỏa pháp lý (Legal Hold)</h3>
      <p className="recordFacts">Thiết lập lệnh giữ để khóa hủy/xóa tệp hoặc toàn bộ hồ sơ dự án khi có thanh tra, tranh chấp hoặc yêu cầu bảo toàn chứng cứ.</p>
    </div>
    <Holds project={project} file={file} synced={()=>setTick(v=>v+1)}/>
  </div>;
}

export function DefectCatalogPanel() {
  return <Catalog/>;
}

export function RetentionPanel({project,initialFile}: {project:string; initialFile?:string}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [file,setFile] = useState<string|undefined>(initialFile && guid.test(initialFile) ? initialFile : undefined);
  const [refresh,setRefresh] = useState(0);
  const state = useResource(file ? project+'/'+file+'/retention/'+refresh : '',signal=>file?readRetentionFile(project,file,signal):Promise.resolve(null));
  const scopedFile = state.data?.fileId;
  const change = () => setRefresh(value=>value+1);
  const choose = (id:string) => {setFile(id);change();};
  useEffect(()=>{
    if (!initialFile) return;
    const frame = requestAnimationFrame(()=>{
      heading.current?.focus({preventScroll:true});
      heading.current?.scrollIntoView({block:'start'});
    });
    return ()=>cancelAnimationFrame(frame);
  },[initialFile]);
  return <div className="stack reportInner">
    <section className="stack reportInset" aria-labelledby="report-retention-title">
      <h3 ref={heading} id="report-retention-title" tabIndex={-1}>Lưu giữ tệp dự án</h3>
      <IdLookup key={file} label="Mã tệp" button="Tra lưu giữ" initial={file} onSelect={choose}/>
      {file && <RetentionFile key={file} project={project} id={file} state={state} refreshed={refresh}/>}
    </section>
    <Disclosure title="Các lượt đánh giá lưu giữ"><Evaluations project={project} file={scopedFile} onFile={choose}/></Disclosure>
    <Disclosure title="Lệnh giữ hồ sơ"><Holds project={project} file={scopedFile} synced={change}/></Disclosure>
  </div>;
}

export function ReportAncillary({project,initialFile}: {project:string; initialFile?:string}) {
  return <div className="stack reportInner">
    <Disclosure title="Danh mục khiếm khuyết của công ty"><Catalog/></Disclosure>
    <RetentionPanel project={project} initialFile={initialFile}/>
  </div>;
}
