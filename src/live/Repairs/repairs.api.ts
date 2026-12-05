import {ApiError, pages, request, writeJson} from '../core/http';

export type RepairItem = {
  id: string;
  mode: string;
  state: string;
  version: string;
  projectId: string;
  defectId: string;
  repairPlan?: string;
  effectiveDecisionId?: string | null;
  currentBinding?: {id: string} | null;
};

export type RepairEligibility = {
  itemId: string;
  bindingId: string;
  eligible: boolean;
  sourceMapping: string;
  policyState: string;
  originalVerifiedStart?: string | null;
  executionExpiresAt?: string | null;
  missingReasons: string[];
};

export const correctionResults = {
  UNREPAIRED: 'Chưa sửa chữa',
  REPORTED_AWAITING_REVIEW: 'Đã báo cáo, chờ xét lại',
  CONFIRMED: 'Xác nhận hoàn tất',
};

export type CorrectionInput = {
  supersedesDecisionId: string;
  result: keyof typeof correctionResults;
  reason: string;
  basis: {text: string; evidenceReferenceIds: string[]};
};

export function isNormalRepair(item: RepairItem) {
  return item.mode.toUpperCase() === 'NORMAL';
}

export function isFastTrack(item: RepairItem) {
  return item.mode.toUpperCase() === 'FASTTRACK';
}

export const repairStatus: Record<string, string> = {
  AwaitingApproval: 'Chờ duyệt phương án',
  ReadyToAssign: 'Đã duyệt · chờ phân công đội sửa chữa',
  Assigned: 'Đã giao đội sửa chữa',
  InProgress: 'Đang sửa chữa',
  Submitted: 'Chờ quản lý dự án xem báo cáo',
  Reviewed: 'Chờ xác nhận hoàn tất',
  Confirmed: 'Đã xác nhận hoàn tất',
  Cancelled: 'Đã hủy',
  CorrectionRequired: 'Cần chỉnh hồ sơ',
};

export function repairStatusLabel(item: RepairItem) {
  if (isFastTrack(item) && item.state === 'ReadyToAssign') return 'Chờ phân công đội sửa chữa';
  if (isFastTrack(item) && item.state === 'Reviewed') return 'Chờ quản lý dự án xác nhận hoàn tất';
  return repairStatus[item.state] || 'Chưa xác định trạng thái';
}

export function supervisorDecision(state: string) {
  if (state === 'AwaitingApproval') return 'approve';
  if (state === 'Reviewed') return 'final-confirmation';
  return null;
}

export const repairRoot = (project: string) => '/projects/' + project + '/repair-packages';

export function repairItemHref(project: string, pack: string, item: string) {
  return '#/' + project + '/repairs/' + pack + '/' + item;
}

export async function repairItems(project: string, signal: AbortSignal) {
  const root = repairRoot(project);
  const packs = await pages<{id: string}>(root, signal);
  const rows: {item: RepairItem; pack: string}[] = [];
  for (let i = 0; i < packs.length; i += 5) {
    const group = await Promise.all(packs.slice(i, i + 5).map(async pack => {
      const items = await pages<RepairItem>(root + '/' + pack.id + '/items', signal);
      return items.map(item => ({pack: pack.id, item}));
    }));
    rows.push(...group.flat());
  }
  const needsDecision = (item: RepairItem) => Number(isNormalRepair(item) && !!supervisorDecision(item.state));
  return rows.sort((a, b) => needsDecision(b.item) - needsDecision(a.item));
}

export async function normalRepairs(project: string, signal: AbortSignal) {
  return (await repairItems(project, signal)).filter(({item}) => isNormalRepair(item));
}

export async function readRepairEligibility(path: string, item: RepairItem, signal: AbortSignal) {
  try {
    const data = await request<RepairEligibility>(path + '/eligibility', {signal});
    if (data.itemId !== item.id || (item.currentBinding && data.bindingId !== item.currentBinding.id)) {
      throw Error('Phân công đã thay đổi. Vui lòng tải lại hạng mục.');
    }
    return data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 409 && error.code === 'repair_binding_not_current') return null;
    throw error;
  }
}

export function correctRepair(path: string, input: CorrectionInput, key: string, version: string) {
  return writeJson<{id: string; itemId: string; supersedesDecisionId: string; itemState: string}>(
    path + '/corrections', 'POST', JSON.stringify(input), key, version,
  );
}
