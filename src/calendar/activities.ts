export const day = 86_400_000;
export const initialWeek = Date.UTC(2026, 10, 30);
export const dossiers = ['Tim tuyến Kênh Đông', 'Sửa mặt đường · đoạn 02', 'Xác nhận hoàn tất · đoạn 04'];

export type Activity = {
  id: string; day: number; hour: number; title: string; project: string; field: boolean;
  status: string; destination?: string; evidenceSecond?: number;
};

// Fixtures of the preview. Only attach media or a review when this task has that source.
export const events: Activity[] = [
  { id: 'kd-baseline', day: 0, hour: 9, title: 'Khảo sát cơ sở', project: 'Kênh Đông', field: false, status: 'Đã nộp video', destination: 'video/kd-baseline' },
  { id: 'ds2-inspection', day: 1, hour: 13, title: 'Đo đạc hiện trường', project: 'Đường số 2', field: true, status: 'Đã giao Crew' },
  { id: 'kd-survey', day: 2, hour: 10, title: 'Bay kiểm tra', project: 'Kênh Đông', field: false, status: 'Chờ Operator nộp video' },
  { id: 'ds2-periodic', day: 3, hour: 14, title: 'Khảo sát định kỳ', project: 'Đường số 2', field: false, status: 'Chờ Operator nộp video' },
  { id: 'kd-inspection', day: 4, hour: 9, title: 'Kiểm tra hiện trường', project: 'Kênh Đông', field: true, status: 'Đã nộp minh chứng', evidenceSecond: 7 },
  { id: 'kd-flight', day: 4, hour: 13, title: 'Bay khảo sát', project: 'Kênh Đông', field: false, status: 'Đã giao Operator' }
];

