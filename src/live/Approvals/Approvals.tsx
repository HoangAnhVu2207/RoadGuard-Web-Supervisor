import {lazy, Suspense, useMemo, useRef, useState} from 'react';
import {
  ArrowRight, CheckCircle2, ClipboardCheck, ExternalLink, HardHat, RefreshCw, Repeat2, Route, ShieldCheck, Wrench,
} from 'lucide-react';
import {decideRoute, geometry, validLine} from '../Geometry/geometry.api';
import {
  isNormalRepair, repairItemHref, repairItems, repairRoot, repairStatusLabel, type RepairItem,
} from '../Repairs/repairs.api';
import {LifecycleActions, type LifecycleView} from '../Lifecycle/LifecycleActions';
import {errorText, request, writeJson} from '../core/http';
import {useResource} from '../core/resource';
import {usePreviewConfig} from '../core/preview';
import {EmptyState, LoadingState, ResourceState} from '../shared/ResourceState/ResourceState';
import {ShortId, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {LockHint} from '../shared/LockHint/LockHint';
import {PageHeader} from '../shared/PageHeader/PageHeader';
import {TabBar} from '../shared/TabBar/TabBar';
import {cleanRouteName, reasonLabel, statusLabel} from '../core/labels';
import {workspaceHref} from '../core/navigation';
import './Approvals.scss';

const RouteMap = lazy(() => import('../shared/RouteMap/RouteMap'));

type ApprovalTab = 'geometry' | 'repair-plan' | 'repair-final' | 'closure' | 'transfer';

export default function Approvals({project, initialTab}: {project: string; initialTab?: string}) {
  const {capabilities} = usePreviewConfig();
  const [refresh, setRefresh] = useState(0);
  const [tab, setTab] = useState<ApprovalTab>(() => {
    if (initialTab === 'geometry' || initialTab === 'repair-plan' || initialTab === 'repair-final' ||
        initialTab === 'closure' || initialTab === 'transfer') return initialTab;
    return 'geometry';
  });
  const [notice, setNotice] = useState('');

  // Inline decision state for Geometry tab
  const [geoReason, setGeoReason] = useState('');
  const [geoDate, setGeoDate] = useState('');
  const [geoBusy, setGeoBusy] = useState(false);
  const geoCmd = useRef<{signature: string; key: string}>(undefined);

  // Inline decision state for Repair Plan & Repair Final tabs
  const [repairReason, setRepairReason] = useState<Record<string, string>>({});
  const [repairBusyId, setRepairBusyId] = useState('');

  // Batch approval state for Repair Plan tab
  const [selectedPlanIds, setSelectedPlanIds] = useState<Record<string, boolean>>({});
  const [batchReason, setBatchReason] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchResults, setBatchResults] = useState<{id: string; ok: boolean; message: string}[]>([]);

  // Lifecycle optimistic state
  const [updatedLifecycle, setUpdatedLifecycle] = useState<LifecycleView>();

  const geomState = useResource(`approvals-geom/${project}/${refresh}`, signal => geometry(project, signal));
  const repairState = useResource(`approvals-repairs/${project}/${refresh}`, signal => repairItems(project, signal));
  const lifePath = `/projects/${project}/lifecycle`;
  const lifeState = useResource(`approvals-life/${project}/${refresh}`, signal => request<LifecycleView>(lifePath, {signal}));

  const geom = geomState.data;
  const repairs = repairState.data ?? [];
  const life = updatedLifecycle ?? lifeState.data;

  const draftStatus = geom?.draft.status.toUpperCase() ?? '';
  const pendingGeometry = draftStatus === 'SUBMITTED' ? 1 : 0;

  const planQueue = useMemo(
    () => repairs.filter(r => isNormalRepair(r.item) && r.item.state === 'AwaitingApproval'),
    [repairs],
  );
  const finalQueue = useMemo(
    () => repairs.filter(r => isNormalRepair(r.item) && r.item.state === 'Reviewed'),
    [repairs],
  );
  const confirmedRepairs = useMemo(
    () => repairs.filter(r => isNormalRepair(r.item) && r.item.state === 'Confirmed'),
    [repairs],
  );

  const closureMetrics = useMemo(() => {
    if (!life) return {awaitingConstruction: 0, closureEligible: false, transferOffers: 0, transferable: 0};
    const actions = life.actions ?? [];
    const awaitingConstruction = actions.filter(a => a.projectId === project && a.kind === 'DeclareConstruction' &&
      life.constructionCompletion !== 'CONFIRMED' && !actions.some(r => r.kind === 'ConfirmConstruction' && r.sourceActionId === a.id)).length;
    const closureEligible = life.operationalClosureEligibility === 'ELIGIBLE' && life.operationalClosure !== 'CONFIRMED';
    const transferOffers = actions.filter(a => a.kind === 'IssueTransfer' && a.receivingProjectId === project && a.obligationId &&
      a.scopeHash && !actions.some(r => r.kind === 'AcceptTransfer' && r.sourceActionId === a.id)).length;
    const transferable = life.transferableObligations?.length ?? 0;
    return {awaitingConstruction, closureEligible, transferOffers, transferable};
  }, [life, project]);

  const closureBadge = closureMetrics.awaitingConstruction + (closureMetrics.closureEligible ? 1 : 0);
  const transferBadge = closureMetrics.transferOffers;
  const totalPending = pendingGeometry + planQueue.length + finalQueue.length + closureBadge + transferBadge;

  function reloadAll() {
    setUpdatedLifecycle(undefined);
    setNotice('');
    setRefresh(v => v + 1);
  }

  async function decideGeo(action: 'confirm' | 'reject') {
    if (!geom || geoBusy) return;
    if (action === 'confirm' && !geom.readiness?.ready) return;
    const note = geoReason.trim();
    const signature = JSON.stringify([geom.draft.version, action, note, geoDate]);
    if (geoCmd.current?.signature !== signature) geoCmd.current = {signature, key: crypto.randomUUID()};
    setGeoBusy(true);
    setNotice('');
    try {
      await decideRoute(project, geom.submission.draftId, geom.draft.version, action, note, geoDate, geoCmd.current.key);
      setNotice(action === 'confirm' ? 'Đã xác nhận tim tuyến thành công.' : 'Đã trả lại bản trình tim tuyến cho PM.');
      setGeoReason('');
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setGeoBusy(false);
      setRefresh(v => v + 1);
    }
  }

  async function decideRepair(row: {pack: string; item: RepairItem}, action: 'approve' | 'final-confirmation') {
    const keyId = row.item.id;
    const reason = (repairReason[keyId] ?? '').trim();
    if (!reason) {
      setNotice('Vui lòng nhập lý do xác nhận trước khi gửi quyết định.');
      return;
    }
    setRepairBusyId(keyId);
    setNotice('');
    try {
      const url = `${repairRoot(project)}/${row.pack}/items/${row.item.id}/${action}`;
      await writeJson(url, 'POST', JSON.stringify({reason}), crypto.randomUUID(), row.item.version);
      setNotice(action === 'approve'
        ? `Đã duyệt phương án sửa chữa #${row.item.id.slice(0, 4)}.`
        : `Đã xác nhận hoàn tất sửa chữa #${row.item.id.slice(0, 4)}.`);
      setRepairReason(prev => ({...prev, [keyId]: ''}));
      setRefresh(v => v + 1);
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setRepairBusyId('');
    }
  }

  const selectedPlanRows = useMemo(
    () => planQueue.filter(row => selectedPlanIds[row.item.id]),
    [planQueue, selectedPlanIds],
  );

  function toggleSelectPlan(id: string) {
    setSelectedPlanIds(prev => ({...prev, [id]: !prev[id]}));
  }

  function toggleSelectAllPlans() {
    const allSelected = planQueue.length > 0 && selectedPlanRows.length === planQueue.length;
    if (allSelected) {
      setSelectedPlanIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const row of planQueue) next[row.item.id] = true;
      setSelectedPlanIds(next);
    }
  }

  async function batchApprovePlans() {
    if (!capabilities.approveRepair || batchBusy || !selectedPlanRows.length) return;
    const reason = batchReason.trim();
    if (!reason) {
      setNotice('Vui lòng nhập lý do chung trước khi phê duyệt hàng loạt.');
      return;
    }
    setBatchBusy(true);
    setNotice('');
    const results: {id: string; ok: boolean; message: string}[] = [];
    for (const row of selectedPlanRows) {
      try {
        const url = `${repairRoot(project)}/${row.pack}/items/${row.item.id}/approve`;
        await writeJson(url, 'POST', JSON.stringify({reason}), crypto.randomUUID(), row.item.version);
        results.push({id: row.item.id, ok: true, message: 'Đã phê duyệt phương án'});
      } catch (e) {
        results.push({id: row.item.id, ok: false, message: errorText(e)});
      }
    }
    setBatchResults(results);
    const okCount = results.filter(r => r.ok).length;
    const failCount = results.length - okCount;
    setNotice(`Phê duyệt hàng loạt hoàn tất: ${okCount} thành công${failCount > 0 ? `, ${failCount} thất bại` : ''}.`);
    setSelectedPlanIds({});
    if (failCount === 0) setBatchReason('');
    setBatchBusy(false);
    setRefresh(v => v + 1);
  }

  const tabs: {id: ApprovalTab; label: string; count: number; icon: typeof Route}[] = [
    {id: 'geometry', label: 'Tim tuyến', count: pendingGeometry, icon: Route},
    {id: 'repair-plan', label: 'Phương án sửa chữa', count: planQueue.length, icon: Wrench},
    {id: 'repair-final', label: 'Nghiệm thu sửa chữa', count: finalQueue.length, icon: ClipboardCheck},
    {id: 'closure', label: 'Thi công & Đóng dự án', count: closureBadge, icon: HardHat},
    {id: 'transfer', label: 'Chuyển giao nghĩa vụ', count: transferBadge, icon: Repeat2},
  ];

  return <section className="stack approvalsPage">
    <PageHeader
      title="Trung tâm Nghiệm thu"
      subtitle="Tập trung toàn bộ hồ sơ PM trình Giám sát viên thẩm duyệt theo từng hạng mục riêng biệt."
      actions={<>
        <span className={'approvalsTotalBadge' + (totalPending > 0 ? ' hasPending' : '')}>
          <ShieldCheck size={16} aria-hidden="true"/>
          {totalPending > 0 ? `${totalPending} hồ sơ chờ duyệt` : 'Không có hồ sơ tồn đọng'}
        </span>
        <button type="button" className="secondary" onClick={reloadAll}>
          <RefreshCw size={15} aria-hidden="true"/>Làm mới
        </button>
      </>}
    />

    {notice && <p className="approvalsNotice" role="status">{notice}</p>}

    <TabBar
      ariaLabel="Phân loại nghiệm thu của Giám sát viên"
      active={tab}
      onChange={setTab}
      items={tabs.map(({id, label, count, icon: Icon}) => ({
        id, label, badge: count, hot: count > 0, icon: <Icon size={16} aria-hidden="true"/>,
      }))}
    />

    {tab === 'geometry' && <div className="panel stack approvalsPanel" role="tabpanel" aria-label="Nghiệm thu tim tuyến">
      <div className="approvalsSectionHead">
        <h2>Nghiệm thu bản trình tim tuyến</h2>
        <a className="secondary recordLink" href={workspaceHref(project, 'geometry')}>
          Mở màn Tuyến &amp; Bản đồ 180° <ExternalLink size={14} aria-hidden="true"/>
        </a>
      </div>
      <ResourceState state={geomState} loading="Đang tải bản trình tim tuyến…"/>
      {geom === null && <EmptyState title="Chưa có bản trình tim tuyến nào được PM nộp.">
        Khi PM hoàn thiện bản nháp và trình tim tuyến, hồ sơ sẽ hiện ngay tại tab này để Giám sát viên kiểm tra và xác nhận.
      </EmptyState>}
      {geom && <>
        <div className="approvalsGeoSummary">
          <div>
            <strong>{cleanRouteName(geom.draft.roadName || geom.draft.roadCode)}</strong>
            <div className="approvalsInlineMeta">
              <ShortId value={geom.submission.draftId} label="mã bản trình" compact/>
              <StatusPill tone={draftStatus === 'CONFIRMED' ? 'ok' : draftStatus === 'SUBMITTED' ? 'wait' : 'neutral'}>
                {draftStatus === 'SUBMITTED' ? 'Chờ giám sát duyệt' : statusLabel(geom.draft.status)}
              </StatusPill>
              {draftStatus === 'SUBMITTED' && <span>Sẵn sàng: <b>{geom.readiness?.ready ? 'Đủ điều kiện' : 'Chưa đủ điều kiện'}</b></span>}
            </div>
          </div>
        </div>

        {!geom.sampleOnly && !geom.routeWarning && validLine(geom.line) && <Suspense fallback={<LoadingState label="Đang tải bản đồ MapLibre 180°…"/>}>
          <RouteMap project={project} line={geom.line} widthProfile={geom.widthProfile}/>
        </Suspense>}

        {draftStatus === 'SUBMITTED' ? (
          capabilities.decideRoadGeometry ? <div className="approvalsDecisionBox">
            <h3>Ra quyết định bản trình tim tuyến</h3>
            {!geom.readiness?.ready && <LockHint
              title="Nút Xác nhận tim tuyến đang khóa"
              reason={[...(geom.readiness?.errors ?? []), ...(geom.readiness?.missingFields ?? [])].map(reasonLabel).join('; ') || 'Bản trình chưa đạt điều kiện sẵn sàng từ hệ thống.'}
              solution="Bạn có thể Trả lại bản trình kèm lý do để PM bổ sung đầy đủ tọa độ/đoạn tuyến rồi nộp lại."
            />}
            <div className="approvalsFormRow">
              <label>
                <span>Lý do duyệt / trả lại</span>
                <input value={geoReason} onChange={e => setGeoReason(e.target.value)}
                  placeholder="Nhập ghi chú thẩm định tim tuyến…"/>
              </label>
              <label>
                <span>Ngày hiệu lực (tùy chọn)</span>
                <input type="date" value={geoDate} onChange={e => setGeoDate(e.target.value)}/>
              </label>
            </div>
            <div className="approvalsBtnGroup">
              <button type="button" disabled={geoBusy || !geom.readiness?.ready} onClick={() => void decideGeo('confirm')}>
                <CheckCircle2 size={15} aria-hidden="true"/>Xác nhận tim tuyến
              </button>
              <button type="button" className="secondary" disabled={geoBusy || !geoReason.trim()} onClick={() => void decideGeo('reject')}>
                Trả lại cho PM
              </button>
            </div>
          </div> : <LockHint
            title="Xác nhận / Trả lại tim tuyến đang khóa"
            reason="Phiên hiện tại đang chạy chế độ chỉ đọc nên không gửi lệnh ghi."
            solution="Chuyển sang môi trường có quyền ghi để thực hiện xác nhận tim tuyến."
          />
        ) : <LockHint compact
          title="Chưa có bản trình tim tuyến ở trạng thái chờ duyệt"
          reason={`Bản trình hiện tại đang ở trạng thái "${statusLabel(geom.draft.status)}".`}
          solution="Chỉ khi PM nộp bản trình mới (chờ duyệt), nút Xác nhận / Trả lại mới mở để Giám sát viên phê duyệt."
          actionHref={workspaceHref(project, 'geometry')}
          actionLabel="Xem chi tiết tuyến & đoạn"
        />}
      </>}
    </div>}

    {tab === 'repair-plan' && <div className="panel stack approvalsPanel" role="tabpanel" aria-label="Duyệt phương án sửa chữa">
      <div className="approvalsSectionHead">
        <h2>Phương án sửa chữa tiêu chuẩn chờ duyệt ({planQueue.length})</h2>
        <a className="secondary recordLink" href={workspaceHref(project, 'repairs')}>
          Mở toàn bộ Hồ sơ sửa chữa <ExternalLink size={14} aria-hidden="true"/>
        </a>
      </div>
      <ResourceState state={repairState} loading="Đang tải danh sách hạng mục chờ duyệt phương án…"/>
      {repairState.data && !planQueue.length && <EmptyState title="Không có phương án sửa chữa nào đang chờ duyệt.">
        Các hạng mục sửa chữa luồng Normal sau khi PM lập phương án và gửi duyệt (<code>AwaitingApproval</code>) sẽ hiện tại đây.
      </EmptyState>}
      {planQueue.length > 0 && capabilities.approveRepair && <div className="approvalsBatchBar">
        <label className="approvalsBatchCheck">
          <input
            type="checkbox"
            checked={selectedPlanRows.length === planQueue.length && planQueue.length > 0}
            onChange={toggleSelectAllPlans}
            disabled={batchBusy}
          />
          <span>Chọn tất cả ({selectedPlanRows.length}/{planQueue.length})</span>
        </label>
        <input
          value={batchReason}
          onChange={e => setBatchReason(e.target.value)}
          placeholder="Nhập lý do phê duyệt chung cho các hạng mục đã chọn…"
          aria-label="Lý do phê duyệt hàng loạt"
          disabled={batchBusy}
        />
        <button
          type="button"
          className="primary"
          disabled={batchBusy || selectedPlanRows.length === 0 || !batchReason.trim()}
          onClick={() => void batchApprovePlans()}
        >
          <CheckCircle2 size={15} aria-hidden="true"/>
          {batchBusy ? 'Đang phê duyệt…' : `Duyệt hàng loạt (${selectedPlanRows.length})`}
        </button>
      </div>}
      {batchResults.length > 0 && <div className="approvalsBatchReport" aria-live="polite">
        <div className="approvalsBatchReportHead">
          <strong>Kết quả phê duyệt hàng loạt ({batchResults.filter(r => r.ok).length}/{batchResults.length} thành công)</strong>
          <button type="button" className="secondary" onClick={() => setBatchResults([])}>Ẩn bảng kết quả</button>
        </div>
        <ul className="approvalsBatchList">
          {batchResults.map(res => (
            <li key={res.id} className={res.ok ? 'isOk' : 'isFail'}>
              <ShortId value={res.id} label="mã hạng mục" compact/>
              <StatusPill tone={res.ok ? 'ok' : 'issue'}>{res.ok ? 'Thành công' : 'Thất bại'}</StatusPill>
              <span>{res.message}</span>
            </li>
          ))}
        </ul>
      </div>}
      {planQueue.length > 0 && <div className="approvalsCardList">
        {planQueue.map(row => <article key={row.item.id} className={'approvalsItemCard' + (selectedPlanIds[row.item.id] ? ' isSelected' : '')}>
          <div className="approvalsItemTop">
            <div className="approvalsInlineMeta">
              {capabilities.approveRepair && (
                <input
                  type="checkbox"
                  className="approvalsItemCheck"
                  checked={Boolean(selectedPlanIds[row.item.id])}
                  onChange={() => toggleSelectPlan(row.item.id)}
                  disabled={batchBusy}
                  aria-label={`Chọn hạng mục ${row.item.id.slice(0, 4)} để duyệt hàng loạt`}
                />
              )}
              <strong>Hạng mục sửa chữa</strong>
              <ShortId value={row.item.id} label="mã hạng mục" compact/>
              <StatusPill tone="wait">{repairStatusLabel(row.item)}</StatusPill>
            </div>
            <a className="secondary recordLink" href={repairItemHref(project, row.pack, row.item.id)}>
              Xem chi tiết &amp; số đo <ArrowRight size={14} aria-hidden="true"/>
            </a>
          </div>
          {row.item.repairPlan && <p className="approvalsPlanText">{row.item.repairPlan}</p>}
          {capabilities.approveRepair ? <div className="approvalsInlineAction">
            <input
              value={repairReason[row.item.id] ?? ''}
              onChange={e => setRepairReason(prev => ({...prev, [row.item.id]: e.target.value}))}
              placeholder="Nhập lý do phê duyệt phương án…"
              aria-label={`Lý do duyệt phương án ${row.item.id.slice(0, 4)}`}
            />
            <button type="button" className="primary" disabled={repairBusyId === row.item.id}
              onClick={() => void decideRepair(row, 'approve')}>
              <CheckCircle2 size={15} aria-hidden="true"/>Duyệt phương án
            </button>
          </div> : <LockHint compact
            title="Duyệt phương án sửa chữa đang khóa"
            reason="Phiên preview đang ở chế độ chỉ đọc."
            solution="Mở môi trường cho phép ghi để ký duyệt phương án sửa chữa."
          />}
        </article>)}
      </div>}
    </div>}

    {tab === 'repair-final' && <div className="panel stack approvalsPanel" role="tabpanel" aria-label="Nghiệm thu hoàn tất sửa chữa">
      <div className="approvalsSectionHead">
        <h2>Nghiệm thu hoàn tất sửa chữa Normal ({finalQueue.length} chờ xác nhận · {confirmedRepairs.length} đã xác nhận)</h2>
        <a className="secondary recordLink" href={workspaceHref(project, 'repairs')}>
          Mở toàn bộ Hồ sơ sửa chữa <ExternalLink size={14} aria-hidden="true"/>
        </a>
      </div>
      <ResourceState state={repairState} loading="Đang tải danh sách hạng mục chờ nghiệm thu…"/>
      {repairState.data && !finalQueue.length && <EmptyState title="Chưa có hạng mục nào chờ xác nhận hoàn tất.">
        Sau khi Đội sửa chữa nộp ảnh Trước/Sau và PM duyệt bước rà soát (<code>Reviewed</code>), hạng mục sẽ hiện tại đây để Giám sát viên nghiệm thu cuối.
      </EmptyState>}
      {finalQueue.length > 0 && <div className="approvalsCardList">
        {finalQueue.map(row => <article key={row.item.id} className="approvalsItemCard">
          <div className="approvalsItemTop">
            <div className="approvalsInlineMeta">
              <strong>Hạng mục chờ nghiệm thu cuối</strong>
              <ShortId value={row.item.id} label="mã hạng mục" compact/>
              <StatusPill tone="wait">{repairStatusLabel(row.item)}</StatusPill>
            </div>
            <a className="secondary recordLink" href={repairItemHref(project, row.pack, row.item.id)}>
              So sánh ảnh Trước / Sau <ArrowRight size={14} aria-hidden="true"/>
            </a>
          </div>
          {capabilities.confirmRepair ? <div className="approvalsInlineAction">
            <input
              value={repairReason[row.item.id] ?? ''}
              onChange={e => setRepairReason(prev => ({...prev, [row.item.id]: e.target.value}))}
              placeholder="Nhập kết luận nghiệm thu hoàn tất…"
              aria-label={`Kết luận nghiệm thu ${row.item.id.slice(0, 4)}`}
            />
            <button type="button" disabled={repairBusyId === row.item.id}
              onClick={() => void decideRepair(row, 'final-confirmation')}>
              <ShieldCheck size={15} aria-hidden="true"/>Xác nhận hoàn tất
            </button>
          </div> : <LockHint compact
            title="Xác nhận hoàn tất sửa chữa đang khóa"
            reason="Phiên preview đang ở chế độ chỉ đọc."
            solution="Mở môi trường cho phép ghi để ký nghiệm thu hoàn tất."
          />}
        </article>)}
      </div>}

      {confirmedRepairs.length > 0 && <div className="approvalsSubList">
        <h3>Đã xác nhận hoàn tất gần đây ({confirmedRepairs.length}) — có thể mở đính chính nếu cần</h3>
        <div className="approvalsMiniRows">
          {confirmedRepairs.slice(0, 8).map(row => <a key={row.item.id} className="approvalsMiniRow"
            href={repairItemHref(project, row.pack, row.item.id)}>
            <ShortId value={row.item.id} label="mã hạng mục" compact/>
            <StatusPill tone="ok">Đã xác nhận hoàn tất</StatusPill>
            <span>Mở hồ sơ / Đính chính <ArrowRight size={13}/></span>
          </a>)}
        </div>
      </div>}
    </div>}

    {tab === 'closure' && <div className="panel stack approvalsPanel" role="tabpanel" aria-label="Nghiệm thu thi công và Đóng dự án">
      <div className="approvalsSectionHead">
        <h2>Hoàn thành thi công &amp; Đóng dự án</h2>
        <a className="secondary recordLink" href={workspaceHref(project, 'lifecycle')}>
          Mở toàn màn Vòng đời dự án <ExternalLink size={14} aria-hidden="true"/>
        </a>
      </div>
      <ResourceState state={lifeState} loading="Đang tải điều kiện đóng dự án…"/>
      {life && <>
        <div className="closureChecklist">
          <h3>Checklist điều kiện đóng vận hành dự án</h3>
          <div className="closureGrid">
            <div className={'closureCheckItem is-' + (life.constructionCompletion === 'CONFIRMED' ? 'ok' : 'warn')}>
              <strong>1. Xác nhận hoàn thành thi công</strong>
              <StatusPill tone={life.constructionCompletion === 'CONFIRMED' ? 'ok' : 'wait'}>
                {statusLabel(life.constructionCompletion)}
              </StatusPill>
            </div>
            <div className={'closureCheckItem is-' + (life.warrantyRecorded ? 'ok' : 'warn')}>
              <strong>2. Ghi nhận thời hạn bảo hành</strong>
              <StatusPill tone={life.warrantyRecorded ? 'ok' : 'wait'}>
                {life.warrantyRecorded ? 'Đã ghi nhận' : 'Chưa ghi nhận'}
              </StatusPill>
            </div>
            <div className={'closureCheckItem is-' + (life.outstandingMandatoryObligationIds.length === 0 ? 'ok' : 'warn')}>
              <strong>3. Nghĩa vụ bắt buộc còn mở</strong>
              <StatusPill tone={life.outstandingMandatoryObligationIds.length === 0 ? 'ok' : 'issue'}>
                {`${life.outstandingMandatoryObligationIds.length} nghĩa vụ mở`}
              </StatusPill>
            </div>
            <div className={'closureCheckItem is-' + (life.operationalClosureEligibility === 'ELIGIBLE' ? 'ok' : 'warn')}>
              <strong>4. Trạng thái đủ điều kiện đóng</strong>
              <StatusPill tone={life.operationalClosureEligibility === 'ELIGIBLE' ? 'ok' : 'wait'}>
                {statusLabel(life.operationalClosureEligibility)}
              </StatusPill>
            </div>
          </div>
          {life.missingReasons.length > 0 && <LockHint
            title="Chưa thể đóng vận hành dự án"
            reason={life.missingReasons.map(reasonLabel).join(' · ')}
            solution="Hoàn tất xác nhận thi công, ghi thời hạn bảo hành trong Hồ sơ dự án và xử lý hết các hạng mục sửa chữa / nghĩa vụ còn mở rồi tải lại."
            actionHref={workspaceHref(project, 'project')}
            actionLabel="Kiểm tra Hồ sơ & Bảo hành dự án"
          />}
        </div>

        <LifecycleActions key={project + '-approvals-closure'} data={life}
          onSaved={(saved, message) => { setUpdatedLifecycle(saved); setNotice(message); }}
          reload={reloadAll}/>
      </>}
    </div>}

    {tab === 'transfer' && <div className="panel stack approvalsPanel" role="tabpanel" aria-label="Chuyển giao nghĩa vụ">
      <div className="approvalsSectionHead">
        <h2>Chuyển giao &amp; Tiếp nhận nghĩa vụ bảo hành</h2>
        <a className="secondary recordLink" href={workspaceHref(project, 'lifecycle')}>
          Mở màn Vòng đời dự án <ExternalLink size={14} aria-hidden="true"/>
        </a>
      </div>
      <ResourceState state={lifeState} loading="Đang tải danh sách nghĩa vụ chuyển giao…"/>
      {life && <>
        <div className="transferStats">
          <div><span>Đề nghị tiếp nhận chờ duyệt</span><strong>{closureMetrics.transferOffers}</strong></div>
          <div><span>Nghĩa vụ có thể chuyển sang dự án khác</span><strong>{closureMetrics.transferable}</strong></div>
          <div><span>Nghĩa vụ dự án đang phụ trách</span><strong>{life.responsibilities?.filter(r => r.currentProjectId === project).length ?? 0}</strong></div>
        </div>
        {closureMetrics.transferOffers === 0 && closureMetrics.transferable === 0 && <LockHint compact
          title="Chưa có nghĩa vụ đủ điều kiện chuyển giao"
          reason="Dự án hiện chưa có đề nghị tiếp nhận nghĩa vụ đến và chưa phát sinh nghĩa vụ có thể chuyển giao."
          solution="Khi dự án có nghĩa vụ bảo hành/khiếm khuyết đủ điều kiện bàn giao sang dự án kế nhiệm, nút Chuyển nghĩa vụ / Tiếp nhận nghĩa vụ sẽ tự mở tại đây."
        />}
        <LifecycleActions key={project + '-approvals-transfer'} data={life}
          onSaved={(saved, message) => { setUpdatedLifecycle(saved); setNotice(message); }}
          reload={reloadAll}/>
      </>}
    </div>}
  </section>;
}
