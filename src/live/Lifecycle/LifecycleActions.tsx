import {useState,type FormEvent} from 'react';
import {request,writeJson} from '../core/http';
import {usePreviewConfig} from '../core/preview';
import {ResourceState} from '../shared/ResourceState/ResourceState';
import {dateTime,useResource} from '../core/resource';
import {projectRoot,projects} from '../core/schedule';
import {useCheckedCommand} from '../core/useCheckedCommand';
import {LockHint} from '../shared/LockHint/LockHint';
import {reasonLabel} from '../core/labels';
import {workspaceHref} from '../core/navigation';
import './LifecycleActions.scss';

type History = {
  id:string;kind:string;recordedAtUtc:string;reason:string;sourceDisposition?:string;
  authoritySourceReference?:string;operationalClosureId?:string;handlingScope?:string;
};
type Action = {
  id:string;kind:string;projectId:string;at:string;sourceActionId?:string;defectId?:string;
  obligationId?:string;receivingProjectId?:string;scopeHash:string;factsJson?:string;
};
type Obligation = {id:string;defectId:string;kind:string;routeLabel:string;from:number;to:number;scopeHash:string};
export type LifecycleView = {
  projectId:string;constructionCompletion:string;operationalClosure:string;warrantyRecorded:boolean;
  acceptsNewReports:boolean;obligationInventory:string;operationalClosureEligibility:string;version:string;
  outstandingMandatoryObligationIds:string[];missingReasons:string[];history:History[];actions?:Action[];
  transferableObligations?:Obligation[];
  responsibilities?:{obligationId:string;currentProjectId:string;originProjectId:string;acceptanceActionId?:string}[];
};

type BusinessCommand = 'construction-confirmations'|'defect-closures'|'operational-closures'
  |'obligation-transfers'|'obligation-transfer-acceptances'|'renewed-handling-scope';
type Intent = {
  command:BusinessCommand;body:{evidenceFileIds?:string[];sourceActionId?:string;defectId?:string;reason:string;
    obligationId?:string;receivingProjectId?:string;scopeHash?:string;operationalClosureId?:string;handlingScope?:string;basis?:string};
};
const titles:Record<BusinessCommand,string> = {
  'construction-confirmations':'Xác nhận hoàn thành thi công',
  'defect-closures':'Đóng khiếm khuyết',
  'operational-closures':'Xác nhận đóng vận hành',
  'obligation-transfers':'Chuyển nghĩa vụ',
  'obligation-transfer-acceptances':'Tiếp nhận nghĩa vụ',
  'renewed-handling-scope':'Mở phạm vi xử lý bổ sung',
};
const actionKinds:Partial<Record<BusinessCommand,string>> = {
  'construction-confirmations':'ConfirmConstruction','defect-closures':'CloseDefect','operational-closures':'OperationalClose',
  'obligation-transfers':'IssueTransfer','obligation-transfer-acceptances':'AcceptTransfer',
};
const short = (id:string) => '#'+id.slice(0,4);
const guid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function declarationFiles(action?:Action):string[] {
  try {
    const files:unknown = JSON.parse(action?.factsJson ?? '{}')?.evidenceFileIds;
    return Array.isArray(files) ? files.filter(id=>typeof id==='string' && guid.test(id)) : [];
  } catch {
    return [];
  }
}

export function LifecycleActions({data,reload,onSaved}:{
  data:LifecycleView;reload:()=>void;onSaved:(data:LifecycleView,message:string)=>void;
}) {
  const {capabilities} = usePreviewConfig();
  const [selected,setSelected] = useState<BusinessCommand>();
  const [source,setSource] = useState('');
  const project = data.projectId;
  const path = projectRoot(project)+'/lifecycle';
  const actions = data.actions ?? [];
  const obligations = data.transferableObligations ?? [];
  const eligibleDefects = [...new Set(obligations.map(row=>row.defectId))].filter(id=>
    data.obligationInventory==='VERIFIED' &&
    !obligations.some(obligation=>obligation.defectId===id && data.outstandingMandatoryObligationIds.includes(obligation.id)) &&
    obligations.some(obligation=>obligation.defectId===id && !data.responsibilities?.some(row=>
      row.obligationId===obligation.id && row.originProjectId!==project)) &&
    !actions.some(action=>action.kind==='CloseDefect' && action.defectId===id));
  const awaitingConstruction = actions.filter(action=>action.projectId===project && action.kind==='DeclareConstruction' &&
    data.constructionCompletion!=='CONFIRMED' && !actions.some(row=>row.kind==='ConfirmConstruction' && row.sourceActionId===action.id));
  const offers = actions.filter(action=>action.kind==='IssueTransfer' && action.receivingProjectId===project && action.obligationId &&
    action.scopeHash && !actions.some(row=>row.kind==='AcceptTransfer' && row.sourceActionId===action.id));
  const closures = data.history.filter(row=>row.kind==='OperationalClosure' && row.sourceDisposition==='TARGET_CONFIRMED' && row.authoritySourceReference);
  const available:Record<BusinessCommand,boolean> = {
    'construction-confirmations':Boolean(awaitingConstruction.length),
    'defect-closures':Boolean(eligibleDefects.length),
    'operational-closures':data.operationalClosureEligibility==='ELIGIBLE' && data.operationalClosure!=='CONFIRMED',
    'obligation-transfers':Boolean(obligations.length),
    'obligation-transfer-acceptances':Boolean(offers.length),
    'renewed-handling-scope':Boolean(closures.length),
  };
  const targets = useResource(selected==='obligation-transfers' ? 'transfer-targets/'+project : '',
    signal=>selected==='obligation-transfers' ? projects(signal) : Promise.resolve([]));
  const command = useCheckedCommand(
    (input:Intent,key)=>writeJson<LifecycleView>(path+'/'+input.command,'POST',JSON.stringify(input.body),key,data.version),
    async (receipt,input)=>{
      const read = await request<LifecycleView>(path);
      if (input.command==='renewed-handling-scope'){
        const newRow = receipt.history.find(row=>row.kind==='RenewedHandlingScope' && row.operationalClosureId===input.body.operationalClosureId &&
          !data.history.some(previous=>previous.id===row.id));
        if (!newRow || !read.history.some(row=>row.id===newRow.id && row.handlingScope===input.body.handlingScope))
          throw Error('Phạm vi xử lý chưa xuất hiện trong lịch sử.');
      } else {
        const newAction = receipt.actions?.find(row=>row.kind===actionKinds[input.command] && !actions.some(previous=>previous.id===row.id));
        if (!newAction || !read.actions?.some(row=>row.id===newAction.id)) throw Error('Thao tác chưa xuất hiện trong lịch sử.');
      }
      return {read,action:input.command};
    },
    ({read,action})=>{
      setSelected(undefined);
      setSource('');
      onSaved(read,'Đã lưu · '+titles[action].toLocaleLowerCase('vi-VN'));
    },
  );
  const hasAvailable = Object.values(available).some(Boolean);
  if (!capabilities.manageLifecycle) {
    return <section className="panel stack lifecycleActions" aria-label="Thao tác vòng đời">
      <h2>Thao tác vòng đời &amp; Đóng dự án</h2>
      <LockHint
        title="Các thao tác đóng dự án & vòng đời đang khóa"
        reason="Phiên preview đang ở chế độ chỉ đọc nên không thể gửi lệnh xác nhận thi công, đóng vận hành hoặc chuyển giao nghĩa vụ."
        solution="Chạy môi trường cho phép ghi (không dùng cờ --read-only) để thực hiện thao tác vòng đời dự án."
      />
    </section>;
  }
  if (!hasAvailable) {
    return <section className="panel stack lifecycleActions" aria-label="Thao tác vòng đời">
      <h2>Thao tác vòng đời &amp; Đóng dự án</h2>
      <LockHint
        title="Chưa có thao tác vòng đời / đóng dự án nào đủ điều kiện mở"
        reason={data.missingReasons.length
          ? data.missingReasons.map(reasonLabel).join(' · ')
          : 'Dự án chưa có khai báo hoàn thành thi công mới từ PM, chưa đủ điều kiện đóng vận hành hoặc chưa có nghĩa vụ chuyển giao.'}
        solution="Hoàn tất xác nhận hồ sơ sửa chữa, ghi thời hạn bảo hành trong Hồ sơ dự án và xử lý hết các nghĩa vụ bắt buộc còn mở để mở nút Đóng vận hành dự án."
        actionHref={workspaceHref(project, 'approvals')}
        actionLabel="Mở Trung tâm Nghiệm thu"
      />
    </section>;
  }
  const destinationProjects = targets.data?.filter(row=>row.projectId!==project) ?? [];
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !available[selected]) return;
    const fields = new FormData(event.currentTarget);
    const field = (name:string) => String(fields.get(name) ?? '').trim();
    const reason = field('reason');
    if (!reason) return;
    if (selected==='renewed-handling-scope'){
      const operationalClosureId = field('source');
      const handlingScope = field('handlingScope');
      const basis = field('basis');
      if (handlingScope && basis && closures.some(row=>row.id===operationalClosureId))
        void command.execute({command:selected,body:{operationalClosureId,reason,handlingScope,basis}});
      return;
    }
    const body:Intent['body'] = {reason,evidenceFileIds:[]};
    switch (selected) {
      case 'construction-confirmations':
        if (!awaitingConstruction.some(row=>row.id===field('source'))) return;
        body.sourceActionId = field('source');
        break;
      case 'defect-closures':
        if (!eligibleDefects.includes(field('source'))) return;
        body.defectId = field('source');
        break;
      case 'obligation-transfers': {
        const obligation = obligations.find(row=>row.id===field('source'));
        const receivingProjectId = field('destination');
        if (!obligation || !destinationProjects.some(row=>row.projectId===receivingProjectId)) return;
        Object.assign(body,{obligationId:obligation.id,scopeHash:obligation.scopeHash,receivingProjectId});
        break;
      }
      case 'obligation-transfer-acceptances': {
        const offer = offers.find(row=>row.id===field('source'));
        if (!offer) return;
        Object.assign(body,{sourceActionId:offer.id,obligationId:offer.obligationId,scopeHash:offer.scopeHash});
        break;
      }
    }
    void command.execute({command:selected,body});
  }
  const sourceOptions = selected==='construction-confirmations' ? awaitingConstruction.map(row=>({id:row.id,label:'Trình ngày '+dateTime(row.at)+' · '+short(row.id)}))
    : selected==='defect-closures' ? eligibleDefects.map(id=>({id,label:'Khiếm khuyết '+short(id)}))
      : selected==='obligation-transfers' ? obligations.map(row=>({id:row.id,label:(row.routeLabel || 'Đoạn tuyến')+' · '+short(row.id)}))
        : selected==='obligation-transfer-acceptances' ? offers.map(row=>({id:row.id,label:'Đề nghị '+short(row.id)+' · '+dateTime(row.at)}))
          : selected==='renewed-handling-scope' ? closures.map(row=>({id:row.id,label:'Đóng ngày '+dateTime(row.recordedAtUtc)+' · '+short(row.id)})) : [];
  const files = selected==='construction-confirmations' ? declarationFiles(awaitingConstruction.find(row=>row.id===source)) : [];

  const eligibleList = (Object.keys(titles) as BusinessCommand[]).filter(action => available[action]);
  const counts: Partial<Record<BusinessCommand, number>> = {
    'construction-confirmations': awaitingConstruction.length,
    'defect-closures': eligibleDefects.length,
    'obligation-transfers': obligations.length,
    'obligation-transfer-acceptances': offers.length,
    'renewed-handling-scope': closures.length,
  };

  return <section className="panel stack lifecycleActions" aria-label="Thao tác vòng đời">
    <div className="lifecycleActionsHead">
      <div>
        <h2>Thao tác vòng đời khả dụng</h2>
        <p className="sub">Chọn trực tiếp một thao tác đủ điều kiện bên dưới để ghi nhận quyết định kèm lý do.</p>
      </div>
      <span className="lifecycleEligibleBadge">{eligibleList.length} thao tác sẵn sàng</span>
    </div>
    <div className="lifecycleActionGrid" role="group" aria-label="Danh sách thao tác vòng đời">
      {eligibleList.map(action => {
        const active = selected === action;
        const count = counts[action];
        return <button key={action} type="button"
          className={'lifecycleActionBtn' + (active ? ' isActive' : '')}
          aria-pressed={active}
          disabled={command.status.busy || command.status.unresolved}
          onClick={() => { setSelected(active ? undefined : action); setSource(''); command.reset(); }}>
          <span>{titles[action]}</span>
          {count !== undefined && count > 0 && <small>{count} hồ sơ</small>}
        </button>;
      })}
    </div>
    {selected && available[selected] && <form className="stack lifecycleActionForm" key={selected} onSubmit={submit}>
      {sourceOptions.length>0 && <label>Hồ sơ làm căn cứ<select name="source" required value={source} onChange={event=>setSource(event.target.value)}>
        <option value="">Chọn hồ sơ</option>{sourceOptions.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}
      </select></label>}
      {files.length>0 && <div className="recordActions">{files.map((file,index)=><a className="recordLink" key={file}
        href={'/api/v1/files/'+file+'/content'} target="_blank" rel="noreferrer">Xem minh chứng {index+1}</a>)}</div>}
      {selected==='obligation-transfers' && <>
        <ResourceState state={targets} loading="Đang tải dự án tiếp nhận…"/>
        <label>Dự án tiếp nhận<select name="destination" required>
          <option value="">Chọn dự án</option>{destinationProjects.map(row=><option key={row.projectId} value={row.projectId}>{row.name}</option>)}
        </select></label>
      </>}
      {selected==='operational-closures' && <p>Đã đối chiếu danh sách nghĩa vụ đủ điều kiện đóng vận hành.</p>}
      <label>Lý do<textarea name="reason" required maxLength={2000} rows={2}/></label>
      {selected==='renewed-handling-scope' && <>
        <label>Căn cứ<textarea name="basis" required maxLength={2000} rows={2}/></label>
        <label>Phạm vi xử lý<textarea name="handlingScope" required maxLength={4000} rows={2}/></label>
      </>}
      <div className="recordActions">
        <button className="primary" disabled={command.status.busy || command.status.stale || command.status.unresolved}>{titles[selected]}</button>
        {command.status.unresolved && <button type="button" className="secondary" onClick={()=>void command.execute()}>Kiểm tra lại kết quả</button>}
        {command.status.stale && <button type="button" className="secondary" onClick={()=>{setSelected(undefined);command.reset();reload();}}>Tải dữ liệu mới</button>}
      </div>
      {command.status.error && <p role="alert">{command.status.error}</p>}
    </form>}
  </section>;
}
