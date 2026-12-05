import {useEffect, useId, useRef, useState, type FormEvent} from 'react';
import {
  attachHandover, confirmCoverage, coverageDocuments, matchesCoverage, roadCoverage,
  type CoverageInput, type CoverageProvenance, type CoverageRead, type HandoverDocument, type HandoverTarget,
} from './coverage.api';
import {verifyPdf, type ProjectUpload} from '../Project/Project.api';
import {useCheckedCommand} from '../core/useCheckedCommand';
import {defectName} from '../core/labels';
import {dateTime} from '../core/resource';

export const sourceLabel:Record<string,string> = {
  HANDOVER:'Hồ sơ bàn giao',
  WARRANTY:'Hồ sơ bảo hành',
  MAINTENANCE_BASIS:'Căn cứ bảo trì',
  ROAD_GEOMETRY:'Tim tuyến',
};
export const provenanceLabel:Record<string,string> = {
  TEST_ONLY:'Dữ liệu kiểm thử',
  REAL_SOURCE:'Nguồn thực tế',
  SOURCE_NOT_EXTERNALLY_VERIFIED:'Chưa xác minh nguồn bên ngoài',
};

type Callbacks = {
  onRefresh:()=>void;
  onSaved:(message:string)=>void;
  pendingCommand?:string;
  beginCommand:(id:string)=>boolean;
  endCommand:(id:string)=>void;
};
type PdfTarget = {purpose:'DOCUMENT'; document?:HandoverDocument}|{purpose:'MAINTENANCE_BASIS'; document?:never};

function useCoverageSignal() {
  const controller = useRef(new AbortController());
  useEffect(() => {
    const active = new AbortController();
    controller.current = active;
    return () => active.abort();
  }, []);
  return controller;
}

function useCommandControls({pendingCommand,beginCommand,endCommand}:Callbacks,
  status:{busy?:boolean; unresolved?:boolean; stale?:boolean}) {
  const id = useId();
  const active = Boolean(status.busy || status.unresolved || status.stale);
  useEffect(()=>{
    if (pendingCommand===id && !active) endCommand(id);
  },[active,endCommand,id,pendingCommand]);
  return {
    disabled:active || Boolean(pendingCommand && pendingCommand!==id),
    begin:()=>beginCommand(id),
  };
}

export function CoveragePdf({project, target, ...callbacks}:Callbacks & {project:string; target:PdfTarget}) {
  const {onRefresh,onSaved} = callbacks;
  const controller = useCoverageSignal();
  const draft = useRef<ProjectUpload | undefined>(undefined);
  const [progress,setProgress] = useState('');
  const [inputError,setInputError] = useState('');
  const handover = target.purpose==='DOCUMENT';
  const title = handover ? (target.document ? 'Gắn PDF bàn giao' : 'Thêm hồ sơ bàn giao') : 'Thêm PDF căn cứ bảo trì';
  const maximum = handover ? 2147483647 : 20*1024*1024;
  type UploadAttempt = {draft:ProjectUpload; attachment?:HandoverTarget; version?:string};
  type UploadReceipt = {fileId:string; attached?:CoverageRead};
  const command = useCheckedCommand<UploadAttempt,UploadReceipt,string>(async (input,key) => {
    const {signal} = controller.current;
    const file = await verifyPdf(input.draft,signal,setProgress,{projectId:project,purpose:target.purpose});
    if (!input.attachment) return {fileId:file.fileId};
    setProgress('PDF đã xác minh · Đang gắn hồ sơ bàn giao…');
    input.version ??= (await roadCoverage(project,signal)).version;
    return {
      fileId:file.fileId,
      attached:await attachHandover(project,{...input.attachment,fileId:file.fileId},key,signal,input.version),
    };
  },async ({fileId,attached},input) => {
    const {signal} = controller.current;
    const [coverage,inventory] = await Promise.all([
      roadCoverage(project,signal),
      input.attachment && coverageDocuments(project,signal),
    ]);
    if (!input.attachment) {
      if (!coverage.sources.some(source=>source.kind==='MAINTENANCE_BASIS' && source.id===fileId && source.fileId===fileId && source.version))
        throw Error('Chưa đọc lại được căn cứ bảo trì đã tải.');
      return 'Đã lưu PDF căn cứ bảo trì.';
    }
    const receipt = attached?.projectId===project
      ? attached.sources.find(source=>source.kind==='HANDOVER' && source.fileId===fileId) : undefined;
    const record = inventory?.items.find(document=>document.id===receipt?.id && document.fileId===fileId && !document.canAttachFile);
    const attachment = input.attachment;
    const matches = record && ('handoverDocumentId' in attachment ? record.id===attachment.handoverDocumentId
      : record.documentNo===attachment.documentNo && record.handoverDate===attachment.handoverDate);
    if (!matches || !coverage.sources.some(source=>source.kind==='HANDOVER' && source.id===record.id && source.fileId===fileId))
      throw Error('Chưa đọc lại được đúng PDF bàn giao đã gắn.');
    return 'Đã gắn và đọc lại PDF bàn giao.';
  },onSaved);

  const {status} = command;
  const controls = useCommandControls(callbacks,status);
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get('pdf');
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith('.pdf') || file.name.length>255 ||
        file.size<1 || file.size>maximum) {
      setInputError(handover ? 'Chọn tệp PDF hợp lệ, tối đa 2 GiB.' : 'Chọn tệp PDF hợp lệ, tối đa 20 MiB.');
      return;
    }
    setInputError('');
    draft.current ??= {file,keys:{},tags:[]};
    let attachment:HandoverTarget|undefined;
    if (target.document) attachment = {handoverDocumentId:target.document.id};
    else if (handover) {
      const documentNo = String(form.get('documentNo') ?? '').trim();
      if (!documentNo) {
        setInputError('Nhập số hồ sơ bàn giao.');
        return;
      }
      attachment = {documentNo,handoverDate:String(form.get('handoverDate'))};
    }
    if (controls.begin()) void command.execute({draft:draft.current,attachment});
  }

  return <details className="coverageEdit">
    <summary>{title}</summary>
    <form className="stack coverageForm" onSubmit={submit}>
      <fieldset disabled={controls.disabled}>
        {handover && !target.document && <div className="coverageFields">
          <label>Số hồ sơ<input name="documentNo" required maxLength={80}/></label>
          <label>Ngày bàn giao<input name="handoverDate" type="date" required/></label>
        </div>}
        <label>{handover ? 'PDF bàn giao' : 'PDF căn cứ bảo trì'}
          <input type="file" name="pdf" accept="application/pdf,.pdf" required
            onChange={()=>{draft.current=undefined;setInputError('');}}/>
        </label>
        <button className="primary" type="submit">{title}</button>
      </fieldset>
      {status.busy && <p role="status">{progress || 'Đang kiểm tra PDF…'}</p>}
      {(inputError || status.error) && <p role="alert">{inputError || status.error}</p>}
      {status.unresolved && <button type="button" className="secondary" onClick={()=>void command.execute()}>Kiểm tra lại PDF</button>}
      {status.stale && <button type="button" className="secondary" onClick={onRefresh}>Tải dữ liệu mới</button>}
    </form>
  </details>;
}

export function CoverageConfirmation({coverage, documents, ...callbacks}:Callbacks & {coverage:CoverageRead; documents:HandoverDocument[]}) {
  const {onRefresh,onSaved} = callbacks;
  const controller = useCoverageSignal();
  const [scopeId,setScopeId] = useState('');
  const [handoverId,setHandoverId] = useState('');
  const [basisId,setBasisId] = useState('');
  const [provenance,setProvenance] = useState<CoverageProvenance|''>('');
  const [error,setError] = useState('');
  const scopes = coverage.scopes.filter(row=>row.scopeHash?.length===64);
  const handovers = coverage.sources.filter(row=>row.kind==='HANDOVER' && row.version?.length===64 &&
    documents.some(doc=>doc.id===row.id && doc.fileId===row.fileId));
  const scope = scopes.find(row=>row.obligationId===scopeId);
  const handover = handovers.find(row=>row.id===handoverId);
  const bases = coverage.sources.filter(row=>row.version?.length===64 && (row.kind==='MAINTENANCE_BASIS' ||
    (row.kind==='WARRANTY' && row.warranty?.status==='ACTIVE' &&
      (!row.warranty.roadSectionId || row.warranty.roadSectionId===scope?.roadSectionId) &&
      (!row.warranty.handoverDocumentId || row.warranty.handoverDocumentId===handoverId))));
  const basis = bases.find(row=>row.kind+'/'+row.id===basisId);
  const firstDay = [handover?.from,basis?.from].filter(Boolean).sort().at(-1) || undefined;
  const synthetic = handover?.provenance==='TEST_ONLY' || basis?.provenance==='TEST_ONLY' ||
    coverage.history.some(row=>row.provenance==='TEST_ONLY' &&
      (row.handoverDocumentId===handoverId || row.sourceKind+'/'+row.sourceId===basisId));
  const previous = coverage.history.filter(row=>row.scopeObligationId===scopeId && row.provenance===provenance &&
    !coverage.history.some(next=>next.supersedesId===row.id));

  const command = useCheckedCommand<CoverageInput,CoverageRead,string>((input,key) =>
    confirmCoverage(coverage.projectId,input,key,controller.current.signal,coverage.version),
  async (receipt,input) => {
    const saved = receipt.projectId===coverage.projectId && receipt.history.find(row=>
      matchesCoverage(row,input,coverage.projectId) && !coverage.history.some(previous=>previous.id===row.id));
    if (!saved) throw Error('Chưa nhận được xác nhận phạm vi đúng yêu cầu.');
    const fresh = await roadCoverage(coverage.projectId,controller.current.signal);
    if (!fresh.history.some(row=>row.id===saved.id && matchesCoverage(row,input,coverage.projectId)))
      throw Error('Chưa đọc lại được xác nhận phạm vi.');
    return 'Đã lưu và đọc lại xác nhận phạm vi.';
  },onSaved);
  const {status} = command;
  const controls = useCommandControls(callbacks,status);

  if (!scopes.length) return null;
  if (!handovers.length || !coverage.sources.some(row=>row.kind==='WARRANTY' || row.kind==='MAINTENANCE_BASIS')) {
    return <p className="coverageNote">Cần hồ sơ bàn giao có PDF và căn cứ bảo hành hoặc bảo trì để xác nhận.</p>;
  }

  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const start = String(form.get('start') ?? '');
    const end = String(form.get('end') ?? '');
    const reason = String(form.get('reason') ?? '').trim();
    const supersedesId = String(form.get('supersedes') ?? '') || undefined;
    if (!scope || !handover || !basis || (basis.kind!=='WARRANTY' && basis.kind!=='MAINTENANCE_BASIS') ||
        !provenance || (provenance==='REAL_SOURCE' && synthetic) || !reason) {
      setError('Chọn đủ phạm vi, nguồn, loại xác nhận và nhập lý do.');
      return;
    }
    const startUtc = Date.parse(start+'T00:00:00+07:00');
    const endUtc = Date.parse(end+'T00:00:00+07:00');
    if (!Number.isFinite(startUtc) || !Number.isFinite(endUtc) || start>end ||
        (firstDay && start<firstDay) || (basis.to && end>basis.to)) {
      setError('Kiểm tra các ngày áp dụng theo hồ sơ đã chọn.');
      return;
    }
    setError('');
    if (controls.begin()) void command.execute({
      scopeObligationId:scope.obligationId,expectedScopeHash:scope.scopeHash,
      handoverDocumentId:handover.id,handoverVersion:handover.version,
      sourceKind:basis.kind,sourceId:basis.id,sourceVersion:basis.version,
      applicableFromUtc:new Date(startUtc).toISOString(),applicableToUtc:new Date(endUtc+86_400_000).toISOString(),
      provenance,reason,supersedesId,
    });
  }

  return <details className="coverageEdit">
    <summary>Xác nhận phạm vi</summary>
    <form className="stack coverageForm" onSubmit={submit}>
      <fieldset disabled={controls.disabled}>
        <label>Nghĩa vụ theo đoạn<select required value={scopeId}
          onChange={event=>{setScopeId(event.target.value);setBasisId('');setProvenance('');}}>
          <option value="">Chọn nghĩa vụ</option>
          {scopes.map(row=><option key={row.obligationId} value={row.obligationId}>
            {row.packageName || (row.defectTypeCode ? defectName(row.defectTypeCode) : 'Nghĩa vụ kiểm tra')}
            {' · '}{row.from.toLocaleString('vi-VN')}–{row.to.toLocaleString('vi-VN')}{' · #'}{row.obligationId.slice(0,4)}
          </option>)}
        </select></label>
        <div className="coverageFields">
          <label>Hồ sơ bàn giao<select required value={handoverId} onChange={event=>{
            setHandoverId(event.target.value);setBasisId('');setProvenance('');
          }}>
            <option value="">Chọn hồ sơ</option>
            {handovers.map(row=><option key={row.id} value={row.id}>{documents.find(doc=>doc.id===row.id)?.documentNo}</option>)}
          </select></label>
          <label>Căn cứ đối chiếu<select required disabled={!scope || !handover} value={basisId}
            onChange={event=>{setBasisId(event.target.value);setProvenance('');}}>
            <option value="">Chọn căn cứ</option>
            {bases.map(row=><option key={row.kind+'/'+row.id} value={row.kind+'/'+row.id}>
              {sourceLabel[row.kind]}{' · #'}{row.id.slice(0,4)}
            </option>)}
          </select></label>
        </div>
        <div className="coverageFields">
          <label>Từ ngày<input type="date" name="start" min={firstDay} max={basis?.to ?? undefined} required/></label>
          <label>Đến hết ngày<input type="date" name="end" min={firstDay} max={basis?.to ?? undefined} required/></label>
        </div>
        <label>Loại xác nhận<select required disabled={!basis} value={provenance}
          onChange={event=>setProvenance(event.target.value as CoverageProvenance|'')}>
          <option value="">Chọn loại xác nhận</option>
          <option value="TEST_ONLY">Dữ liệu kiểm thử</option>
          {!synthetic && <option value="REAL_SOURCE">Nguồn thực tế đã đối chiếu</option>}
        </select></label>
        {previous.length>0 && <label>Xác nhận được thay thế<select name="supersedes">
          <option value="">Chọn nếu thay thế xác nhận đã lưu</option>
          {previous.map(row=><option key={row.id} value={row.id}>{dateTime(row.confirmedAtUtc)}{' · #'}{row.id.slice(0,4)}</option>)}
        </select></label>}
        <label>Lý do<textarea name="reason" required maxLength={2000} rows={3}/></label>
        <button className="primary" type="submit" disabled={!scope || !handover || !basis || !provenance}>
          {status.busy ? 'Đang xác nhận…' : 'Xác nhận phạm vi'}
        </button>
      </fieldset>
      {(error || status.error) && <p role="alert">{error || status.error}</p>}
      {status.unresolved && <button type="button" className="secondary" onClick={()=>void command.execute()}>Kiểm tra lại xác nhận</button>}
      {status.stale && <button type="button" className="secondary" onClick={onRefresh}>Tải dữ liệu mới</button>}
    </form>
  </details>;
}
