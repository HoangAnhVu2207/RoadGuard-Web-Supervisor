import {useMemo, useState} from 'react';
import {
  Activity, ArrowRight, Cpu, Film, Gauge as GaugeIcon, RefreshCw, ShieldCheck, Target,
} from 'lucide-react';
import Gauge from '@/components/arc/gauge/gauge';
import {Button} from '@/components/arc/button/button';
import {pages, request} from '../core/http';
import {projectRoot} from '../core/schedule';
import {useResource} from '../core/resource';
import {EmptyState, ResourceState} from '../shared/ResourceState/ResourceState';
import {ShortId, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {LockHint} from '../shared/LockHint/LockHint';
import {PageHeader} from '../shared/PageHeader/PageHeader';
import {KpiCard, KpiStrip} from '../shared/KpiCard/KpiCard';
import {formatDateTime, statusLabel} from '../core/labels';
import {workspaceHref} from '../core/navigation';
import './ModelValidation.scss';

type ValidationMetricItem = {
  id: string;
  metric: string;
  type: string;
  version: string;
  status?: string;
  unit?: string | null;
  bias?: number | null;
  mae?: number | null;
  rmse?: number | null;
  used?: number | null;
  excluded?: number | null;
  modelVersionId?: string | null;
  splitId?: string | null;
  measurementType?: string | null;
};

type ProcessingJobSummary = {
  id: string;
  projectId?: string;
  jobType?: string;
  status: string;
  attemptNumber?: number;
  createdAt?: string;
  completedAt?: string | null;
};

type MockRunSummary = {
  id: string;
  projectId?: string;
  status: string;
  datasetId?: string;
  createdAt?: string;
  modelVersion?: string;
};

function fmtMetric(value: number | null | undefined, unit?: string | null) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const rounded = Number(value).toFixed(3).replace(/\.?0+$/, '');
  return unit ? `${rounded} ${unit}` : rounded;
}

function jobTypeLabel(raw?: string) {
  const key = (raw || '').trim().toUpperCase();
  if (!key) return 'Phân tích video AI';
  const known: Record<string, string> = {
    AI_DETECT: 'Phát hiện lỗi AI',
    AI_ANALYSIS: 'Phân tích video AI',
    VIDEO_ANALYSIS: 'Phân tích video AI',
    DEFECT_DETECTION: 'Phát hiện khiếm khuyết AI',
    DETECTION: 'Phát hiện khiếm khuyết AI',
    VALIDATION: 'Kiểm định model AI',
    PREVIEW: 'Tạo bản xem video',
  };
  return known[key] ?? (statusLabel(raw) === 'Chưa xác định' ? 'Phân tích video AI' : statusLabel(raw));
}

export default function ModelValidation({project}: {project: string}) {
  const [refresh, setRefresh] = useState(0);
  const root = projectRoot(project);

  // 100% real BE validationMetrics (MAE, RMSE, Bias, Used, Excluded, ModelVersionId, SplitId, MeasurementType)
  const valState = useResource(`model-val/${project}/${refresh}`, async signal => {
    const res = await request<{items?: ValidationMetricItem[]; availability?: {availability: string; reasonCodes: string[]}}>(
      `${root}/reports/items?metric=validationMetrics&pageSize=50`,
      {signal},
    );
    return res;
  });

  const jobsState = useResource(`model-jobs/${project}/${refresh}`, async signal => {
    try { return await pages<ProcessingJobSummary>(`${root}/processing-jobs`, signal); }
    catch { return [] as ProcessingJobSummary[]; }
  });

  const mockRunsState = useResource(`model-mockruns/${project}/${refresh}`, async signal => {
    try { return await pages<MockRunSummary>(`${root}/ai-mock-runs`, signal); }
    catch { return [] as MockRunSummary[]; }
  });

  const runs = valState.data?.items ?? [];
  const jobs = jobsState.data ?? [];
  const mockRuns = mockRunsState.data ?? [];

  const stats = useMemo(() => {
    const validMae = runs.map(r => r.mae).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const validRmse = runs.map(r => r.rmse).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const avgMae = validMae.length ? validMae.reduce((a, b) => a + b, 0) / validMae.length : null;
    const avgRmse = validRmse.length ? validRmse.reduce((a, b) => a + b, 0) / validRmse.length : null;
    const succeededJobs = jobs.filter(j => ['SUCCEEDED', 'COMPLETED', 'INGESTED'].includes((j.status || '').toUpperCase())).length;
    const successRate = jobs.length ? Math.round((succeededJobs / jobs.length) * 100) : null;
    return {avgMae, avgRmse, succeededJobs, successRate};
  }, [runs, jobs]);

  return <section className="stack modelValPage">
    <PageHeader
      title="Kiểm tra Models AI"
      subtitle="Giám sát độ chính xác mô hình đo đạc AI (MAE, RMSE, Bias thật từ hệ thống báo cáo BE) và độ ổn định các lượt xử lý AI."
      actions={<>
        <a className="secondary recordLink" href={workspaceHref(project, 'ai')}>
          <Film size={15} aria-hidden="true"/>Phân tích &amp; Video AI <ArrowRight size={14}/>
        </a>
        <Button type="button" variant="secondary" size="sm" onClick={() => setRefresh(v => v + 1)}>
          <RefreshCw size={15} aria-hidden="true"/>Tải lại
        </Button>
      </>}
    />

    <KpiStrip>
      <KpiCard label="Lượt kiểm định model" value={runs.length} hint="Validation runs từ BE" icon={<GaugeIcon size={18}/>}/>
      <KpiCard label="MAE trung bình" value={fmtMetric(stats.avgMae)} hint="Sai số tuyệt đối trung bình" icon={<Target size={18}/>}/>
      <KpiCard label="RMSE trung bình" value={fmtMetric(stats.avgRmse)} hint="Sai số toàn phương trung bình" icon={<Activity size={18}/>}/>
      <KpiCard label="Tỉ lệ job AI thành công" value={stats.successRate === null ? '—' : `${stats.successRate}%`}
        hint={`${stats.succeededJobs} / ${jobs.length} lượt xử lý`}
        tone={stats.successRate === 100 ? 'ok' : stats.successRate !== null && stats.successRate < 80 ? 'issue' : 'default'}
        icon={<Cpu size={18}/>}/>
    </KpiStrip>

    {stats.successRate !== null && <div className="panel modelValGaugeBar">
      <Gauge
        value={stats.successRate}
        min={0}
        max={100}
        label="Độ ổn định lượt xử lý AI"
        detail={`${stats.succeededJobs} / ${jobs.length} job hoàn tất thành công`}
        thresholds={[
          {from: 0, tone: 'danger', label: 'Cần kiểm tra'},
          {from: 70, tone: 'warning', label: 'Trung bình'},
          {from: 90, tone: 'success', label: 'Ổn định'},
        ]}
      />
    </div>}

    <div className="modelValLocks">
      <LockHint compact
        title="Khởi tạo lượt kiểm định Model mới (POST /validation-runs)"
        reason="BE phân quyền tạo lượt đánh giá model mới và quản lý tập nhãn huấn luyện (/labels) cho vai trò Quản lý dự án (PM)."
        solution="Khi PM chạy lượt kiểm định model mới trên luồng PM, toàn bộ chỉ số MAE / RMSE / Bias thật sẽ tự hiển thị trong bảng bên dưới để Giám sát viên nghiệm thu độ tin cậy."
      />
    </div>

    <section className="panel stack">
      <div className="modelValSectionHead">
        <h2><GaugeIcon size={17} aria-hidden="true"/>Kết quả kiểm định mô hình (MAE · RMSE · Bias thật từ BE)</h2>
        {valState.data?.availability && <StatusPill tone={valState.data.availability.availability === 'AVAILABLE' ? 'ok' : 'wait'}>
          {statusLabel(valState.data.availability.availability)}
        </StatusPill>}
      </div>
      <ResourceState state={valState} loading="Đang đọc chỉ số validationMetrics từ BE…"/>
      {valState.data && !runs.length && <EmptyState title="Dự án chưa có lượt kiểm định model (Validation Run) nào.">
        Hệ thống chỉ hiển thị số liệu kiểm định thật từ BE (không dựng số liệu giả). Khi PM chạy đánh giá đối chiếu Ground Truth và AI Derived Measurement, bảng MAE/RMSE/Bias sẽ tự cập nhật.
      </EmptyState>}
      {runs.length > 0 && <div className="modelValTableWrap">
        <table className="modelValTable">
          <thead>
            <tr>
              <th>Lượt kiểm định</th>
              <th>Phiên bản Model</th>
              <th>Tập dữ liệu (Split)</th>
              <th>Loại phép đo</th>
              <th>MAE</th>
              <th>RMSE</th>
              <th>Bias</th>
              <th>Mẫu đạt / Mẫu loại</th>
            </tr>
          </thead>
          <tbody>
            {runs.map(run => <tr key={run.id}>
              <td><ShortId value={run.id} label="mã lượt kiểm định" compact/></td>
              <td>{run.modelVersionId ? <ShortId value={run.modelVersionId} label="mã phiên bản model" compact/> : '—'}</td>
              <td>{run.splitId || '—'}</td>
              <td>{run.measurementType ? statusLabel(run.measurementType) : '—'}</td>
              <td className="isNum"><b>{fmtMetric(run.mae, run.unit)}</b></td>
              <td className="isNum"><b>{fmtMetric(run.rmse, run.unit)}</b></td>
              <td className="isNum">{fmtMetric(run.bias, run.unit)}</td>
              <td className="isNum">
                <span className="modelValSamples">
                  <b>{run.used ?? 0}</b> đạt · {run.excluded ?? 0} loại
                </span>
              </td>
            </tr>)}
          </tbody>
        </table>
      </div>}
    </section>

    <div className="modelValTwoCol">
      <section className="panel stack">
        <h2><Cpu size={17} aria-hidden="true"/>Lịch sử Processing Jobs AI ({jobs.length})</h2>
        <ResourceState state={jobsState} loading="Đang tải danh sách job xử lý AI…"/>
        {jobsState.data && !jobs.length && <EmptyState title="Chưa có job xử lý AI nào trong dự án."/>}
        {jobs.length > 0 && <div className="modelValTableWrap">
          <table className="modelValTable">
            <thead>
              <tr>
                <th>Mã job</th>
                <th>Loại</th>
                <th>Lần thử</th>
                <th>Trạng thái</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {jobs.slice(0, 20).map(job => <tr key={job.id}>
                <td><ShortId value={job.id} label="mã job" compact/></td>
                <td>{jobTypeLabel(job.jobType)}</td>
                <td className="isNum">{job.attemptNumber ?? 1}</td>
                <td>
                  <StatusPill tone={
                    ['SUCCEEDED', 'COMPLETED', 'INGESTED'].includes((job.status || '').toUpperCase()) ? 'ok'
                      : (job.status || '').toUpperCase().includes('FAIL') ? 'issue' : 'wait'
                  }>{statusLabel(job.status)}</StatusPill>
                </td>
                <td>{job.createdAt ? formatDateTime(job.createdAt) : '—'}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      </section>

      <section className="panel stack">
        <h2><ShieldCheck size={17} aria-hidden="true"/>Lượt chạy đối chiếu AI (AI Runs · {mockRuns.length})</h2>
        <ResourceState state={mockRunsState} loading="Đang tải lượt chạy đối chiếu AI…"/>
        {mockRunsState.data && !mockRuns.length && <EmptyState title="Chưa có lượt chạy đối chiếu AI nào.">
          Các lượt chạy benchmark / đối chiếu AI được lưu trong dự án sẽ hiển thị tại đây.
        </EmptyState>}
        {mockRuns.length > 0 && <div className="modelValTableWrap">
          <table className="modelValTable">
            <thead>
              <tr>
                <th>Mã lượt</th>
                <th>Trạng thái</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {mockRuns.slice(0, 20).map(r => <tr key={r.id}>
                <td><ShortId value={r.id} label="mã lượt chạy AI" compact/></td>
                <td><StatusPill tone={r.status.toUpperCase().includes('FAIL') ? 'issue' : 'ok'}>{statusLabel(r.status)}</StatusPill></td>
                <td>{r.createdAt ? formatDateTime(r.createdAt) : '—'}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      </section>
    </div>
  </section>;
}
