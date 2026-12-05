import {useRef, useState} from 'react';
import {ApiError, errorText} from '../core/http';
import {ShortId} from '../shared/RecordMeta/RecordMeta';
import {correctRepair, correctionResults, isNormalRepair, type CorrectionInput, type RepairItem} from './repairs.api';

export function RepairCorrection({item, path, onChanged}: {item?: RepairItem; path: string; onChanged: () => void}) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<CorrectionInput['result'] | ''>('');
  const [reason, setReason] = useState('');
  const [basis, setBasis] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const intent = useRef<{fingerprint: string; key: string}>(undefined);
  const head = item && isNormalRepair(item) && ['Confirmed', 'CorrectionRequired'].includes(item.state)
    ? item.effectiveDecisionId : undefined;

  async function submit() {
    if (!item || !head || !result || !reason.trim() || !basis.trim() || busy) return;
    const input: CorrectionInput = {
      supersedesDecisionId: head, result, reason: reason.trim(), basis: {text: basis.trim(), evidenceReferenceIds: []},
    };
    const fingerprint = JSON.stringify([item.version, input]);
    if (intent.current?.fingerprint !== fingerprint) intent.current = {fingerprint, key: crypto.randomUUID()};
    setBusy(true);
    setNotice('');
    try {
      const receipt = await correctRepair(path, input, intent.current.key, item.version);
      if (receipt.itemId !== item.id || receipt.supersedesDecisionId !== head) {
        setNotice('Phản hồi có mã hạng mục hoặc quyết định khác. Vui lòng kiểm tra lại hồ sơ.');
      } else {
        intent.current = undefined;
        setNotice('Đã lưu yêu cầu chỉnh.');
        setResult('');
        setReason('');
        setBasis('');
        setOpen(false);
      }
      onChanged();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && ['concurrency_conflict', 'decision_head_conflict'].includes(error.code || '')) {
        setNotice('Hồ sơ đã thay đổi. Kiểm tra quyết định mới rồi gửi lại yêu cầu.');
        onChanged();
      } else {
        setNotice(errorText(error));
      }
    } finally {
      setBusy(false);
    }
  }

  return <>
    {head && <section className="panel stack repairDecision">
      <button className="secondary" type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>
        Yêu cầu chỉnh hồ sơ
      </button>
      {open && <form className="stack" onSubmit={event => {event.preventDefault(); void submit();}}>
        <p className="recordFacts">Thay thế quyết định <ShortId value={head} label="mã quyết định"/></p>
        <label>Kết quả điều chỉnh<select value={result} required
          onChange={event => setResult(event.target.value as CorrectionInput['result'] | '')}>
          <option value="" disabled>Chọn kết quả</option>
          {Object.entries(correctionResults).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select></label>
        <label>Lý do yêu cầu chỉnh<textarea value={reason} onChange={event => setReason(event.target.value)} maxLength={2000} required/></label>
        <label>Căn cứ điều chỉnh<textarea value={basis} onChange={event => setBasis(event.target.value)} maxLength={2000} required/></label>
        <div><button className="primary" disabled={busy || !result || !reason.trim() || !basis.trim()}>
          {busy ? 'Đang lưu…' : 'Gửi yêu cầu chỉnh'}
        </button></div>
      </form>}
    </section>}
    {notice && <p role="status">{notice}</p>}
  </>;
}
