import {useMemo, useState} from 'react';
import {
  Activity, ArrowUpRight, RefreshCw,
} from 'lucide-react';
import SegmentedControl from '@/components/arc/segmented-control/segmented-control';
import {Button} from '@/components/arc/button/button';
import {request} from '../core/http';
import {useResource} from '../core/resource';
import {EmptyState, ResourceState} from '../shared/ResourceState/ResourceState';
import {ShortId, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {PageHeader} from '../shared/PageHeader/PageHeader';
import {SearchInput} from '../shared/SearchInput/SearchInput';
import {formatDateTime, statusLabel} from '../core/labels';
import {workspaceHref} from '../core/navigation';
import {guid, type Availability, type Page, type ReportEvent, type SourceRef} from '../Operations/reporting.api';
import './ActivityLog.scss';

type TimelineResponse = Page<ReportEvent> & {availability?: Availability};
type RangePreset = 'all' | '24h' | '7d' | '30d';

const sourceTypes: Record<string, string> = {
  RepairItem: 'Hạng mục sửa chữa',
  Case: 'Hồ sơ phản ánh',
  IncidentCase: 'Hồ sơ phản ánh',
  Report: 'Phản ánh',
  Defect: 'Khiếm khuyết',
  SurveyTask: 'Nhiệm vụ khảo sát',
  SurveyRequest: 'Nhiệm vụ khảo sát',
  FieldInspectionTask: 'Nhiệm vụ hiện trường',
  SurveyDataVersion: 'Lượt nộp khảo sát',
  RoadSegment: 'Đoạn tuyến',
  DatasetAssessment: 'Đánh giá dữ liệu',
  RepairDecision: 'Quyết định sửa chữa',
  AiVideoAttemptOutcome: 'Kết quả phân tích video AI',
  ProcessingJob: 'Tiến trình xử lý AI',
  Project: 'Dự án',
};

const actionLabels: Record<string, string> = {
  survey_task_created: 'Tạo nhiệm vụ khảo sát',
  survey_task_accept: 'Nhận nhiệm vụ khảo sát',
  survey_dataset_submitted: 'Nộp dữ liệu khảo sát',
  'AI_ATTEMPT.Ingested': 'Ghi kết quả phân tích AI',
  'AI_ATTEMPT.Running': 'Đang chạy phân tích AI',
  'AI_ATTEMPT.ArtifactsReady': 'Đã tạo kết quả ảnh AI',
  'AI_ATTEMPT.RetryableFailed': 'Phân tích AI lỗi (có thể thử lại)',
  'AI_ATTEMPT.TerminalFailed': 'Phân tích AI thất bại',
  'PROCESSING_JOB.CREATED': 'Khởi tạo tiến trình AI',
  'PROCESSING_JOB.SUCCEEDED': 'Hoàn tất tiến trình AI',
  'PROCESSING_JOB.FAILED': 'Tiến trình AI thất bại',
  'REPAIR.PROPOSED': 'Lập phương án sửa chữa',
  'REPAIR.APPROVED': 'Duyệt phương án sửa chữa',
  'REPAIR.ASSIGNED': 'Giao đội sửa chữa',
  'REPAIR.PM_REVIEWED': 'PM xem báo cáo sửa chữa',
  'REPAIR.SUBMITTED': 'Nộp báo cáo sửa chữa',
  repair_attempt_intake: 'Tiếp nhận minh chứng sửa chữa',
  repair_attempt_reviewed: 'Xem xét minh chứng sửa chữa',
  repair_final_confirmed: 'Xác nhận hoàn tất sửa chữa',
  repair_execution_start: 'Bắt đầu sửa chữa',
  repair_execution_finish: 'Hoàn thành thi công sửa chữa',
  'FIELD.ASSIGNED': 'Giao nhiệm vụ hiện trường',
  'FIELD.ACCEPTED': 'Nhận nhiệm vụ hiện trường',
  'FIELD.STARTED': 'Bắt đầu hiện trường',
  'FIELD.SUBMITTED': 'Nộp kết quả hiện trường',
  'FIELD.REVIEWED': 'Xem xét kết quả hiện trường',
};

function translateAction(action: string, sourceType?: string): string {
  if (actionLabels[action]) return actionLabels[action];
  const lower = action.toLowerCase();
  if (lower.includes('ingest') || lower.includes('outcome') || sourceType === 'AiVideoAttemptOutcome') return 'Cập nhật kết quả phân tích AI';
  if (lower.includes('processing') || sourceType === 'ProcessingJob') return 'Cập nhật tiến trình xử lý AI';
  if (lower.includes('dataset')) return 'Cập nhật bộ dữ liệu khảo sát';
  if (lower.includes('survey')) return 'Cập nhật nhiệm vụ khảo sát';
  const mapped = statusLabel(action);
  return mapped !== 'Chưa xác định' ? mapped : 'Cập nhật nghiệp vụ hệ thống';
}

function actionTone(action: string): 'ok' | 'wait' | 'issue' | 'neutral' {
  const lower = action.toLowerCase();
  if (lower.includes('fail') || lower.includes('reject')) return 'issue';
  if (lower.includes('ingested') || lower.includes('succeed') || lower.includes('confirm') || lower.includes('approved')) return 'ok';
  if (lower.includes('running') || lower.includes('pending') || lower.includes('submitted')) return 'wait';
  return 'neutral';
}

function translateSummary(summary?: string, action?: string): string {
  if (!summary) return '—';
  const trimmed = summary.trim();
  if (trimmed === 'Persisted worker terminal outcome; no human executor is recorded.') {
    if (action?.toLowerCase().includes('fail')) return 'Tiến trình AI ghi nhận lỗi khi xử lý và đã lưu kết quả tự động.';
    return 'Hệ thống AI đã tự động lưu kết quả phân tích hoàn tất.';
  }
  const map: Record<string, string> = {
    'Survey task workflow recorded.': 'Đã ghi nhận cập nhật luồng nhiệm vụ khảo sát.',
    'Dataset submitted.': 'Kỹ thuật bay đã nộp bộ dữ liệu khảo sát.',
    'AI processing workflow event recorded.': 'Đã ghi nhận bước xử lý của tiến trình AI.',
  };
  return map[trimmed] ?? summary;
}

function sourceHref(project: string, source?: SourceRef): string | undefined {
  if (!source || !guid.test(source.id)) return undefined;
  if (source.type === 'Case' || source.type === 'IncidentCase') return workspaceHref(project, 'cases/' + source.id);
  if (source.type === 'SurveyTask' || source.type === 'SurveyRequest') return workspaceHref(project, 'surveys/' + source.id);
  if (source.type === 'FieldInspectionTask') return workspaceHref(project, 'field/' + source.id);
  if (source.type === 'SurveyDataVersion') return workspaceHref(project, 'dataset/' + source.id);
  if (source.type === 'RepairItem') return workspaceHref(project, 'repairs');
  if (source.type === 'RoadSegment') return workspaceHref(project, 'geometry');
  if (source.type === 'Project') return workspaceHref(project, 'lifecycle');
  return undefined;
}

function buildRangeQuery(preset: RangePreset): URLSearchParams {
  const args = new URLSearchParams();
  if (preset === 'all') return args;
  const now = new Date();
  const ms = preset === '24h' ? 86400_000 : preset === '7d' ? 7 * 86400_000 : 30 * 86400_000;
  args.set('from', new Date(now.getTime() - ms).toISOString());
  args.set('to', now.toISOString());
  return args;
}

export default function ActivityLog({project}: {project: string}) {
  const [preset, setPreset] = useState<RangePreset>('all');
  const [cursors, setCursors] = useState<string[]>([]);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [refresh, setRefresh] = useState(0);

  const cursor = cursors.at(-1);
  const path = useMemo(() => {
    const args = buildRangeQuery(preset);
    args.set('aggregateType', 'Project');
    args.set('aggregateId', project);
    args.set('pageSize', '40');
    if (cursor) args.set('cursor', cursor);
    return `/projects/${project}/reports/timeline?${args.toString()}`;
  }, [project, preset, cursor]);

  const state = useResource(`${path}&r=${refresh}`, signal => request<TimelineResponse>(path, {signal}));
  const items = state.data?.items ?? [];

  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) if (item.source?.type) set.add(item.source.type);
    return [...set].sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(item => {
      if (typeFilter !== 'ALL' && item.source?.type !== typeFilter) return false;
      if (!q) return true;
      const text = [
        item.action, actionLabels[item.action] ?? '', item.summary, item.actorDisplay ?? '',
        item.source?.type ?? '', item.source?.id ?? '',
      ].join(' ').toLowerCase();
      return text.includes(q);
    });
  }, [items, typeFilter, query]);

  function changePreset(next: RangePreset) {
    setPreset(next);
    setCursors([]);
  }

  return <section className="stack activityPage">
    <PageHeader
      title="Nhật ký hoạt động"
      subtitle="Truy vết toàn bộ sự kiện nghiệp vụ, quyết định duyệt, khảo sát và cập nhật hồ sơ của dự án theo thời gian thực."
      actions={<Button type="button" variant="secondary" size="sm" onClick={() => setRefresh(v => v + 1)}>
        <RefreshCw size={15} aria-hidden="true"/>Làm mới
      </Button>}
    />

    <div className="panel stack">
      <div className="activityToolbar">
        <SegmentedControl
          value={preset}
          onValueChange={v => changePreset(v as RangePreset)}
          options={[
            {value: 'all', label: 'Toàn kỳ'},
            {value: '24h', label: '24 giờ qua'},
            {value: '7d', label: '7 ngày'},
            {value: '30d', label: '30 ngày'},
          ]}
        />

        <div className="activityRightFilters">
          <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} aria-label="Lọc theo loại đối tượng">
            <option value="ALL">Tất cả đối tượng ({items.length})</option>
            {availableTypes.map(t => <option key={t} value={t}>{sourceTypes[t] ?? t}</option>)}
          </select>
          <SearchInput value={query} onChange={setQuery}
            placeholder="Tìm sự kiện, người thực hiện hoặc mã…" ariaLabel="Tìm trong nhật ký hoạt động"/>
        </div>
      </div>

      <ResourceState state={state} loading="Đang tải nhật ký hoạt động từ BE…"/>

      {state.data && !items.length && <EmptyState title="Chưa có bản ghi nhật ký trong khoảng thời gian đã chọn.">
        Thử chọn khoảng thời gian "Toàn kỳ" hoặc thực hiện một thao tác trên dự án để xem nhật ký cập nhật.
      </EmptyState>}

      {filtered.length > 0 && <div className="activityTableWrap">
        <table className="activityTable">
          <thead>
            <tr>
              <th>Thời gian</th>
              <th>Sự kiện</th>
              <th>Đối tượng</th>
              <th>Người thực hiện</th>
              <th>Tóm tắt</th>
              <th>Hồ sơ nguồn</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(item => {
              const href = sourceHref(project, item.source);
              return <tr key={item.eventId}>
                <td className="isTime">{formatDateTime(item.occurredAt)}</td>
                <td>
                  <StatusPill tone={actionTone(item.action)}>{translateAction(item.action, item.source?.type)}</StatusPill>
                </td>
                <td>{sourceTypes[item.source?.type] ?? item.source?.type ?? '—'}</td>
                <td>{item.actorDisplay || 'Hệ thống'}</td>
                <td className="isSummary">{translateSummary(item.summary, item.action)}</td>
                <td>
                  <div className="activitySourceCell">
                    {item.source?.id && <ShortId value={item.source.id} label="mã hồ sơ nguồn" compact/>}
                    {href && <a className="activityJump" href={href}>
                      Mở <ArrowUpRight size={14} aria-hidden="true"/>
                    </a>}
                  </div>
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>}

      {items.length > 0 && !filtered.length && <EmptyState title="Không có dòng nhật ký nào khớp bộ lọc."/>}

      {(cursors.length > 0 || Boolean(state.data?.nextCursor)) && <nav className="activityPager" aria-label="Phân trang nhật ký hoạt động">
        <button type="button" className="secondary" disabled={!cursors.length}
          onClick={() => setCursors(prev => prev.slice(0, -1))}>Trang trước</button>
        <button type="button" className="secondary" disabled={!state.data?.nextCursor}
          onClick={() => state.data?.nextCursor && setCursors(prev => [...prev, state.data!.nextCursor!])}>Trang sau</button>
      </nav>}
    </div>

    <div className="activityFooterNote">
      <Activity size={14} aria-hidden="true"/>
      <span>Dữ liệu nhật ký được đọc trực tiếp từ <code>GET /projects/…/reports/timeline</code> theo phiên WebSession của Giám sát viên.</span>
    </div>
  </section>;
}
