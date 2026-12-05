import {useMemo, useState} from 'react';
import {
  AlertTriangle, ArrowRight, BellRing, CheckCircle2, Clock3, RefreshCw, ShieldAlert, ShieldCheck, UserCheck, Zap,
} from 'lucide-react';
import {errorText, request, writeJson} from '../core/http';
import {
  isFastTrack, isNormalRepair, repairItemHref, repairItems, repairRoot, repairStatusLabel,
  type RepairEligibility, type RepairItem,
} from '../Repairs/repairs.api';
import {projectRoot} from '../core/schedule';
import {useResource} from '../core/resource';
import {usePreviewConfig} from '../core/preview';
import {EmptyState, ResourceState} from '../shared/ResourceState/ResourceState';
import {ShortId, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {LockHint} from '../shared/LockHint/LockHint';
import {PageHeader} from '../shared/PageHeader/PageHeader';
import {KpiCard, KpiStrip} from '../shared/KpiCard/KpiCard';
import {TabBar} from '../shared/TabBar/TabBar';
import {Duties} from '../Inbox/Inbox';
import {formatDateTime, reasonLabel, statusLabel} from '../core/labels';
import {workspaceHref} from '../core/navigation';
import './UrgentSafety.scss';

type TempSafetyObligation = {
  id?: string;
  obligationId?: string;
  safetyObligationId?: string;
  measureId?: string;
  status?: string;
  kind?: string;
  dueAtUtc?: string;
  createdAtUtc?: string;
  summary?: string;
  reason?: string;
};

type ReceivingRequest = {
  id: string;
  projectId: string;
  kind?: string;
  sourceKind?: string;
  status?: string;
  responsibleActorId?: string;
  acknowledgmentId?: string | null;
  acknowledgedAtUtc?: string | null;
  dueAtUtc?: string | null;
  version: string;
};

type NotificationSupervisorInfo = {
  assignmentId?: string;
  supervisorId?: string;
  status?: string;
  assignedAt?: string;
  revokedAt?: string | null;
  version?: string;
};

type SupervisorUser = {id: string; displayName?: string; fullName?: string; email?: string; role?: string};

type UrgentTab = 'fast-track' | 'safety' | 'duties';

export default function UrgentSafety({project, initialTab}: {project: string; initialTab?: UrgentTab}) {
  const {capabilities} = usePreviewConfig();
  const [tab, setTab] = useState<UrgentTab>(initialTab ?? 'fast-track');
  const [refresh, setRefresh] = useState(0);
  const [notice, setNotice] = useState('');

  // Eligibility & Notification Supervisor lookup per item
  const [eligibilityByItem, setEligibilityByItem] = useState<Record<string, RepairEligibility | string>>({});
  const [notifSupByItem, setNotifSupByItem] = useState<Record<string, NotificationSupervisorInfo | string>>({});
  const [selectedSupId, setSelectedSupId] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');

  // Receiving request appointment inputs
  const [appointAssignee, setAppointAssignee] = useState<Record<string, string>>({});
  const [appointReason, setAppointReason] = useState<Record<string, string>>({});

  const repairsState = useResource(`urgent-repairs/${project}/${refresh}`, signal => repairItems(project, signal));
  const receivingState = useResource(`urgent-receiving/${project}/${refresh}`, async signal => {
    try {
      const res = await request<{items?: ReceivingRequest[]} | ReceivingRequest[]>(`${projectRoot(project)}/receiving-requests?limit=50`, {signal});
      return Array.isArray(res) ? res : res.items ?? [];
    } catch {
      return [] as ReceivingRequest[];
    }
  });
  const supervisorsState = useResource(`urgent-sups/${project}`, async signal => {
    try {
      const res = await request<{items?: SupervisorUser[]} | SupervisorUser[]>('/users?role=SUPERVISOR&status=ACTIVE', {signal});
      return Array.isArray(res) ? res : res.items ?? [];
    } catch {
      return [] as SupervisorUser[];
    }
  });

  const allRepairs = repairsState.data ?? [];
  const fastTrackRows = useMemo(() => allRepairs.filter(r => isFastTrack(r.item)), [allRepairs]);
  const normalRows = useMemo(() => allRepairs.filter(r => isNormalRepair(r.item)), [allRepairs]);

  // Temporary safety obligations across active Normal items (bounded to first 12 items)
  const safetyState = useResource(
    tab === 'safety' ? `urgent-safety/${project}/${normalRows.length}/${refresh}` : '',
    async signal => {
      const out: {pack: string; item: RepairItem; obligations: TempSafetyObligation[]}[] = [];
      for (const row of normalRows.slice(0, 12)) {
        try {
          const url = `${repairRoot(project)}/${row.pack}/items/${row.item.id}/temporary-safety-obligations`;
          const res = await request<{items?: TempSafetyObligation[]} | TempSafetyObligation[]>(url, {signal});
          const list = Array.isArray(res) ? res : res.items ?? [];
          if (list.length) out.push({pack: row.pack, item: row.item, obligations: list});
        } catch {
          // Bỏ qua hạng mục không có nghĩa vụ an toàn tạm thời
        }
      }
      return out;
    },
  );

  const receivingList = receivingState.data ?? [];
  const supervisors = supervisorsState.data ?? [];

  async function inspectEligibility(row: {pack: string; item: RepairItem}) {
    setBusyId(row.item.id);
    try {
      const url = `${repairRoot(project)}/${row.pack}/items/${row.item.id}/eligibility`;
      const data = await request<RepairEligibility>(url);
      setEligibilityByItem(prev => ({...prev, [row.item.id]: data}));
    } catch (e) {
      setEligibilityByItem(prev => ({...prev, [row.item.id]: errorText(e)}));
    } finally {
      setBusyId('');
    }
  }

  async function loadNotifSupervisor(row: {pack: string; item: RepairItem}) {
    setBusyId('ns-' + row.item.id);
    try {
      const url = `${repairRoot(project)}/${row.pack}/items/${row.item.id}/notification-supervisor`;
      const data = await request<NotificationSupervisorInfo>(url);
      setNotifSupByItem(prev => ({...prev, [row.item.id]: data}));
    } catch (e) {
      setNotifSupByItem(prev => ({...prev, [row.item.id]: errorText(e)}));
    } finally {
      setBusyId('');
    }
  }

  async function assignNotifSupervisor(row: {pack: string; item: RepairItem}) {
    const supId = (selectedSupId[row.item.id] ?? '').trim();
    if (!supId) {
      setNotice('Vui lòng chọn Giám sát viên nhận thông báo cho hạng mục này.');
      return;
    }
    setBusyId('ns-put-' + row.item.id);
    setNotice('');
    try {
      const existing = notifSupByItem[row.item.id];
      const version = typeof existing === 'object' ? existing?.version : undefined;
      const url = `${repairRoot(project)}/${row.pack}/items/${row.item.id}/notification-supervisor`;
      const saved = await writeJson<NotificationSupervisorInfo>(url, 'PUT', JSON.stringify({supervisorId: supId}), crypto.randomUUID(), version);
      setNotifSupByItem(prev => ({...prev, [row.item.id]: saved}));
      setNotice(`Đã gán Giám sát viên nhận thông báo cho hạng mục #${row.item.id.slice(0, 4)}.`);
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusyId('');
    }
  }

  async function ackReceiving(req: ReceivingRequest) {
    setBusyId('ack-' + req.id);
    setNotice('');
    try {
      const url = `${projectRoot(project)}/receiving-requests/${req.id}/ack`;
      await writeJson(url, 'POST', JSON.stringify({claimedDeviceAt: new Date().toISOString()}), crypto.randomUUID(), req.version);
      setNotice(`Đã xác nhận tiếp nhận yêu cầu #${req.id.slice(0, 4)}.`);
      setRefresh(v => v + 1);
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusyId('');
    }
  }

  async function appointReceiving(req: ReceivingRequest) {
    const assigneeId = (appointAssignee[req.id] ?? '').trim();
    const reason = (appointReason[req.id] ?? '').trim();
    if (!assigneeId || !reason) {
      setNotice('Vui lòng chọn người được chỉ định và nhập lý do chỉ định.');
      return;
    }
    setBusyId('app-' + req.id);
    setNotice('');
    try {
      const url = `${projectRoot(project)}/receiving-requests/${req.id}/appointment`;
      await writeJson(url, 'POST', JSON.stringify({assigneeId, reason}), crypto.randomUUID(), req.version);
      setNotice(`Đã chỉ định xử lý cho yêu cầu #${req.id.slice(0, 4)}.`);
      setRefresh(v => v + 1);
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusyId('');
    }
  }

  return <section className="stack urgentPage">
    <PageHeader
      title="Xử lý cấp bách & An toàn"
      subtitle="Giám sát sửa chữa cấp bách (Fast Track), nghĩa vụ an toàn tạm thời, yêu cầu tiếp nhận và cảnh báo quá hạn SLA."
      actions={<button type="button" className="secondary" onClick={() => setRefresh(v => v + 1)}>
        <RefreshCw size={15} aria-hidden="true"/>Làm mới
      </button>}
    />

    {notice && <p className="urgentNotice" role="status">{notice}</p>}

    <KpiStrip>
      <KpiCard label="Sửa chữa cấp bách (Fast Track)" value={fastTrackRows.length} hint="Hạng mục ưu tiên cao"
        tone={fastTrackRows.length > 0 ? 'wait' : 'default'} icon={<Zap size={18}/>}/>
      <KpiCard label="Nghĩa vụ an toàn tạm thời" value={safetyState.data?.length ?? 0} hint="Hạng mục tiêu chuẩn cần giám sát"
        tone={(safetyState.data?.length ?? 0) > 0 ? 'issue' : 'ok'} icon={<AlertTriangle size={18}/>}/>
      <KpiCard label="Yêu cầu tiếp nhận xử lý" value={receivingList.length}
        hint={`${receivingList.filter(r => !r.acknowledgmentId).length} chờ xác nhận tiếp nhận`}
        tone={receivingList.filter(r => !r.acknowledgmentId).length > 0 ? 'issue' : 'ok'} icon={<Clock3 size={18}/>}/>
    </KpiStrip>

    <TabBar
      ariaLabel="Phân mục xử lý cấp bách và an toàn"
      active={tab}
      onChange={setTab}
      items={[
        {id: 'fast-track', label: `Sửa chữa cấp bách (Fast Track · ${fastTrackRows.length})`, icon: <Zap size={15} aria-hidden="true"/>},
        {id: 'safety', label: 'An toàn tạm thời', icon: <AlertTriangle size={15} aria-hidden="true"/>},
        {id: 'duties', label: `Tiếp nhận & Quá hạn SLA (${receivingList.length})`, icon: <Clock3 size={15} aria-hidden="true"/>},
      ]}
    />

    {tab === 'fast-track' && <section className="panel stack">
      <div className="urgentSectionHead">
        <h2>Hạng mục sửa chữa cấp bách (Fast Track)</h2>
        <a className="secondary recordLink" href={workspaceHref(project, 'repairs')}>
          Mở toàn bộ Hồ sơ sửa chữa <ArrowRight size={14}/>
        </a>
      </div>
      <LockHint compact
        title="Phạm vi thẩm quyền của Giám sát viên ở luồng Fast Track"
        reason="Theo quy định BE, Fast Track là luồng xử lý khẩn cấp nên PM chịu trách nhiệm xác nhận hoàn tất cuối cùng."
        solution="Giám sát viên kiểm tra điều kiện áp dụng (Eligibility), phân công Giám sát nhận cảnh báo và theo dõi tiến độ thực tế tại đây."
      />
      <ResourceState state={repairsState} loading="Đang tải danh sách hạng mục Fast Track…"/>
      {repairsState.data && !fastTrackRows.length && <EmptyState title="Hiện không có hạng mục sửa chữa cấp bách (Fast Track).">
        Khi phát sinh lỗi nguy hiểm đủ chính sách Fast Track, hạng mục sẽ xuất hiện tại đây để Giám sát viên theo dõi sát tiến độ.
      </EmptyState>}
      {fastTrackRows.length > 0 && <div className="urgentCardList">
        {fastTrackRows.map(row => {
          const elig = eligibilityByItem[row.item.id];
          const ns = notifSupByItem[row.item.id];
          return <article key={row.item.id} className="urgentItemCard">
            <div className="urgentItemTop">
              <div className="urgentMeta">
                <strong><Zap size={15} aria-hidden="true"/>Fast Track</strong>
                <ShortId value={row.item.id} label="mã hạng mục" compact/>
                <StatusPill tone={row.item.state === 'Confirmed' ? 'ok' : 'wait'}>{repairStatusLabel(row.item)}</StatusPill>
              </div>
              <div className="urgentActions">
                <button type="button" className="secondary" disabled={busyId === row.item.id}
                  onClick={() => void inspectEligibility(row)}>Kiểm tra điều kiện</button>
                <button type="button" className="secondary" disabled={busyId === 'ns-' + row.item.id}
                  onClick={() => void loadNotifSupervisor(row)}>
                  <BellRing size={14} aria-hidden="true"/>Giám sát cảnh báo
                </button>
                <a className="secondary recordLink" href={repairItemHref(project, row.pack, row.item.id)}>
                  Mở hồ sơ <ArrowRight size={14}/>
                </a>
              </div>
            </div>

            {elig && <div className="urgentSubBox">
              {typeof elig === 'string' ? <p>{elig}</p> : <>
                <div className="urgentMeta">
                  <StatusPill tone={elig.eligible ? 'ok' : 'issue'}>
                    {elig.eligible ? 'Đủ điều kiện Fast Track' : 'Không đủ điều kiện'}
                  </StatusPill>
                  <span>Chính sách: <b>{statusLabel(elig.policyState)}</b></span>
                  {elig.executionExpiresAt && <span>Hạn thi công: <b>{formatDateTime(elig.executionExpiresAt)}</b></span>}
                </div>
                {elig.missingReasons.length > 0 && <p>Lý do thiếu điều kiện: {elig.missingReasons.map(reasonLabel).join(' · ')}</p>}
              </>}
            </div>}

            {ns !== undefined && <div className="urgentSubBox">
              {typeof ns === 'string' ? <p>{ns}</p> : <div className="urgentMeta">
                <span>Giám sát nhận thông báo hiện tại:</span>
                {ns.supervisorId ? <ShortId value={ns.supervisorId} label="mã giám sát" compact/> : <b>Chưa phân công</b>}
                {ns.status && <StatusPill tone="ok">{statusLabel(ns.status)}</StatusPill>}
              </div>}
              {capabilities.manageNotificationSupervisor && supervisors.length > 0 && <div className="urgentInlineForm">
                <select value={selectedSupId[row.item.id] ?? ''}
                  onChange={e => setSelectedSupId(prev => ({...prev, [row.item.id]: e.target.value}))}>
                  <option value="">— Chọn Giám sát viên nhận thông báo —</option>
                  {supervisors.map(u => <option key={u.id} value={u.id}>{u.displayName || u.fullName || u.email || u.id.slice(0, 8)}</option>)}
                </select>
                <button type="button" disabled={busyId === 'ns-put-' + row.item.id}
                  onClick={() => void assignNotifSupervisor(row)}>Cập nhật phân công</button>
              </div>}
            </div>}
          </article>;
        })}
      </div>}
    </section>}

    {tab === 'safety' && <section className="panel stack">
      <h2>Nghĩa vụ &amp; Biện pháp an toàn tạm thời</h2>
      <LockHint compact
        title="Quyền thiết lập biện pháp & xác nhận cảnh báo hiện trường"
        reason="Theo quy trình an toàn BE, PM lập biện pháp an toàn tạm thời và Đội sửa chữa (Repair Crew) xác nhận lắp đặt / cảnh báo tại hiện trường."
        solution="Giám sát viên theo dõi toàn bộ nghĩa vụ an toàn tạm thời của các hạng mục sửa chữa tiêu chuẩn tại bảng này và đôn đốc qua mục Tiếp nhận & Quá hạn SLA."
      />
      <ResourceState state={safetyState} loading="Đang rà soát nghĩa vụ an toàn tạm thời của các hạng mục…"/>
      {safetyState.data && !safetyState.data.length && <EmptyState title="Không có nghĩa vụ an toàn tạm thời nào đang mở.">
        Tất cả hạng mục sửa chữa tiêu chuẩn hiện hành chưa ghi nhận nghĩa vụ an toàn tạm thời tồn đọng.
      </EmptyState>}
      {Boolean(safetyState.data?.length) && <div className="urgentCardList">
        {safetyState.data!.map(({pack, item, obligations}) => <article key={item.id} className="urgentItemCard">
          <div className="urgentItemTop">
            <div className="urgentMeta">
              <strong><ShieldAlert size={15} aria-hidden="true"/>Hạng mục sửa chữa tiêu chuẩn</strong>
              <ShortId value={item.id} label="mã hạng mục" compact/>
              <StatusPill tone="wait">{`${obligations.length} nghĩa vụ an toàn`}</StatusPill>
            </div>
            <a className="secondary recordLink" href={repairItemHref(project, pack, item.id)}>
              Mở hồ sơ sửa chữa <ArrowRight size={14}/>
            </a>
          </div>
          <ul className="urgentSafetyList">
            {obligations.map((ob, idx) => {
              const obId = ob.id ?? ob.obligationId ?? ob.safetyObligationId ?? '';
              return <li key={obId || `${item.id}-ob-${idx}`}>
                {obId && <ShortId value={obId} label="mã nghĩa vụ" compact/>}
                <span>{ob.summary || ob.reason || statusLabel(ob.kind || 'SAFETY_OBLIGATION')}</span>
                {ob.status && <StatusPill tone={ob.status === 'RESOLVED' ? 'ok' : 'wait'}>{statusLabel(ob.status)}</StatusPill>}
                {ob.dueAtUtc && <span>Hạn: {formatDateTime(ob.dueAtUtc)}</span>}
              </li>;
            })}
          </ul>
        </article>)}
      </div>}
    </section>}

    {tab === 'duties' && <div className="stack">
      <section className="panel stack">
        <h2><UserCheck size={17} aria-hidden="true"/>Yêu cầu tiếp nhận xử lý (Business Duty)</h2>
        <ResourceState state={receivingState} loading="Đang tải danh sách yêu cầu tiếp nhận…"/>
        {receivingState.data && !receivingList.length && <EmptyState title="Không có yêu cầu tiếp nhận xử lý nào đang chờ.">
          Các yêu cầu leo thang (ReviewBreach / SupervisorEscalation) sẽ xuất hiện tại đây để Giám sát viên xác nhận tiếp nhận hoặc chỉ định người xử lý.
        </EmptyState>}
        {receivingList.length > 0 && <div className="urgentCardList">
          {receivingList.map(req => <article key={req.id} className="urgentItemCard">
            <div className="urgentItemTop">
              <div className="urgentMeta">
                <strong>Yêu cầu tiếp nhận</strong>
                <ShortId value={req.id} label="mã yêu cầu" compact/>
                {req.kind && <StatusPill tone="wait">{statusLabel(req.kind)}</StatusPill>}
                {req.acknowledgmentId ? <StatusPill tone="ok">Đã xác nhận tiếp nhận</StatusPill> : <StatusPill tone="issue">Chờ tiếp nhận</StatusPill>}
                {req.dueAtUtc && <span>Hạn: <b>{formatDateTime(req.dueAtUtc)}</b></span>}
              </div>
              {!req.acknowledgmentId && (capabilities.manageUrgentDuties ? <button type="button"
                disabled={busyId === 'ack-' + req.id} onClick={() => void ackReceiving(req)}>
                <CheckCircle2 size={14} aria-hidden="true"/>Xác nhận tiếp nhận
              </button> : <LockHint compact
                title="Xác nhận tiếp nhận đang khóa"
                reason="Phiên hiện tại ở chế độ chỉ đọc."
                solution="Mở chế độ cho phép ghi để xác nhận tiếp nhận."
              />)}
            </div>
            {capabilities.manageUrgentDuties && <div className="urgentInlineForm">
              <select value={appointAssignee[req.id] ?? ''}
                onChange={e => setAppointAssignee(prev => ({...prev, [req.id]: e.target.value}))}>
                <option value="">— Chỉ định Giám sát / người phụ trách —</option>
                {supervisors.map(u => <option key={u.id} value={u.id}>{u.displayName || u.fullName || u.email || u.id.slice(0, 8)}</option>)}
              </select>
              <input value={appointReason[req.id] ?? ''}
                onChange={e => setAppointReason(prev => ({...prev, [req.id]: e.target.value}))}
                placeholder="Lý do chỉ định phụ trách…"/>
              <button type="button" className="secondary" disabled={busyId === 'app-' + req.id}
                onClick={() => void appointReceiving(req)}>
                <ShieldCheck size={14} aria-hidden="true"/>Chỉ định xử lý
              </button>
            </div>}
          </article>)}
        </div>}
      </section>

      <Duties project={project}/>
    </div>}
  </section>;
}
