import {pages} from './http';

export type RepairItem = {
  id: string;
  mode: string;
  state: string;
  version: string;
  projectId: string;
  defectId: string;
  repairPlan?: string;
};

export const repairStatus: Record<string, string> = {
  AwaitingApproval: 'Chờ duyệt phương án',
  ReadyToAssign: 'Đã duyệt · chờ phân công đội sửa chữa',
  Assigned: 'Đã giao đội sửa chữa',
  InProgress: 'Đang sửa chữa',
  Submitted: 'Chờ quản lý dự án xem báo cáo',
  Reviewed: 'Chờ xác nhận hoàn tất',
  Confirmed: 'Đã xác nhận hoàn tất',
};

export function supervisorDecision(state: string) {
  if (state === 'AwaitingApproval') return 'approve';
  if (state === 'Reviewed') return 'final-confirmation';
  return null;
}

export const repairRoot = (project: string) => '/projects/' + project + '/repair-packages';

export function repairItemHref(project: string, pack: string, item: string) {
  return '#/' + project + '/repairs/' + pack + '/' + item;
}

export async function normalRepairs(project: string, signal: AbortSignal) {
  const root = repairRoot(project);
  const packs = await pages<{id: string}>(root, signal);
  const rows: {item: RepairItem; pack: string}[] = [];
  for (let i = 0; i < packs.length; i += 5) {
    const group = await Promise.all(packs.slice(i, i + 5).map(async pack => {
      const items = await pages<RepairItem>(root + '/' + pack.id + '/items', signal);
      return items.filter(item => item.mode.toUpperCase() === 'NORMAL')
        .map(item => ({pack: pack.id, item}));
    }));
    rows.push(...group.flat());
  }
  return rows.sort((a, b) => Number(Boolean(supervisorDecision(b.item.state))) - Number(Boolean(supervisorDecision(a.item.state))));
}
