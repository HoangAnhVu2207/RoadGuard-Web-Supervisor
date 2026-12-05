import {useState, type FormEvent} from 'react';
import {request, writeJson} from '../core/http';
import {useCheckedCommand} from '../core/useCheckedCommand';
import {usePreviewConfig} from '../core/preview';
import {useResource} from '../core/resource';

type StatisticsReply = {
  statistics: {
    projectId: string;
    projectDistinctDefects: number;
    matchedDistinctDefects: number;
    sharedParts: number;
    unmappedDefects: number;
    missingReasons: string[];
  };
};

type PackageSegment = {id: string; code?: string; sequence?: number};

async function loadPackageSegments(project: string, signal: AbortSignal): Promise<PackageSegment[]> {
  try {
    const pkg = await request<Record<string, unknown>>(`/projects/${encodeURIComponent(project)}/geometry-package`, {signal});
    const raw = (pkg.segments ?? (pkg.segmentSet as {segments?: unknown} | undefined)?.segments ?? []) as Record<string, unknown>[];
    if (!Array.isArray(raw)) return [];
    return raw
      .map((s, idx) => ({
        id: String(s.id ?? s.segmentId ?? ''),
        code: typeof s.code === 'string' ? s.code : typeof s.segmentCode === 'string' ? s.segmentCode : undefined,
        sequence: typeof s.sequence === 'number' ? s.sequence : idx + 1,
      }))
      .filter(s => Boolean(s.id));
  } catch {
    return [];
  }
}

export function DefectStatisticsForm({project, onSaved}: {project: string; onSaved: () => void}) {
  const {capabilities} = usePreviewConfig();
  const [selectedSegments, setSelectedSegments] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const path = '/projects/' + project + '/defect-statistics';
  const segState = useResource('stats-segments/' + project, signal => loadPackageSegments(project, signal));
  const segments = segState.data ?? [];

  const command = useCheckedCommand(
    (input: {segmentIds: string[]; reason: string}, key) => writeJson<StatisticsReply>(
      path,
      'POST',
      JSON.stringify({
        ...(input.segmentIds.length ? {segmentIds: input.segmentIds} : {}),
        reason: input.reason,
      }),
      key,
    ),
    async () => {
      const updated = await request<StatisticsReply>(path);
      if (updated.statistics.projectId !== project) throw Error('Thống kê trả về không thuộc dự án đang mở.');
      return updated.statistics;
    },
    () => {
      setNotice('Đã xác nhận và cập nhật lại số liệu thống kê khiếm khuyết.');
      onSaved();
    },
  );

  if (!capabilities.manageAncillary) return null;

  function toggleSegment(id: string) {
    setSelectedSegments(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  }

  function submitStats(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
    if (!reason) return;
    setNotice('');
    void command.execute({segmentIds: selectedSegments, reason});
  }

  return <>
    {notice && <p className="reportSuccess" role="status">{notice}</p>}
    <form className="reportForm stack" aria-label="Xác nhận thống kê khiếm khuyết" onSubmit={submitStats}>
      <h4>Xác nhận thống kê khiếm khuyết theo đoạn tuyến</h4>
      <fieldset disabled={command.status.busy || command.status.unresolved}>
        {segments.length > 0 && <div className="stack">
          <span className="recordFacts">
            Chọn đoạn tuyến cụ thể (bỏ trống để tính toàn dự án · {selectedSegments.length}/{segments.length} đoạn đã chọn)
          </span>
          <div className="recordActions">
            {segments.slice(0, 24).map(seg => (
              <label key={seg.id} className="reportCheck">
                <input type="checkbox" checked={selectedSegments.includes(seg.id)} onChange={() => toggleSegment(seg.id)}/>
                <span>{seg.code || `Đoạn #${seg.sequence}`}</span>
              </label>
            ))}
          </div>
        </div>}
        <label>
          Lý do / Ghi chú xác nhận thống kê
          <textarea name="reason" required maxLength={1000} rows={2} placeholder="Ví dụ: Đối soát thống kê kỳ tháng hiện tại…"/>
        </label>
      </fieldset>
      {command.status.error && <p className="reportIssue" role="alert">{command.status.error}</p>}
      <div className="recordActions">
        <button type="submit" className="primary" disabled={command.status.busy || command.status.unresolved}>
          {command.status.busy ? 'Đang gửi…' : 'Xác nhận thống kê khiếm khuyết'}
        </button>
        {command.status.unresolved && (
          <button type="button" className="secondary" onClick={() => void command.execute()}>Kiểm tra yêu cầu</button>
        )}
      </div>
    </form>
  </>;
}
