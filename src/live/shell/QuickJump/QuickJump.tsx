import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity, BrainCircuit, CalendarDays, ChartNoAxesColumn, ClipboardCheck, Film, FolderOpen,
  Gauge, LayoutDashboard, Map, MessageSquare, Plane, Route, Search, ShieldAlert, ShieldCheck,
  SlidersHorizontal, UserCircle, Users, WifiOff, Workflow,
} from 'lucide-react';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';
import {workspaceHref} from '../../core/navigation';

const QUICK_ROUTES = [
  {key: 'dashboard', label: 'Tổng quan đa dự án', group: 'Điều hành', icon: LayoutDashboard},
  {key: '', label: 'Lịch giám sát (Google Calendar)', group: 'Điều hành', icon: CalendarDays},
  {key: 'approvals', label: 'Trung tâm Nghiệm thu', group: 'Điều hành', icon: ShieldCheck},
  {key: 'urgent', label: 'Xử lý cấp bách & An toàn', group: 'Điều hành', icon: ShieldAlert},
  {key: 'cases', label: 'Tiếp nhận phản ánh', group: 'Điều hành', icon: MessageSquare},
  {key: 'geometry', label: 'Tuyến & Bản đồ 180°', group: 'Bản đồ & Hiện trường', icon: Route},
  {key: 'coverage', label: 'Phạm vi tuyến', group: 'Bản đồ & Hiện trường', icon: Map},
  {key: 'surveys', label: 'Nhiệm vụ khảo sát', group: 'Bản đồ & Hiện trường', icon: Plane},
  {key: 'repairs', label: 'Hồ sơ sửa chữa', group: 'Bản đồ & Hiện trường', icon: ClipboardCheck},
  {key: 'ai', label: 'Phân tích & Video AI', group: 'Trí tuệ nhân tạo', icon: Film},
  {key: 'ai-models', label: 'Kiểm tra Models AI', group: 'Trí tuệ nhân tạo', icon: Gauge},
  {key: 'project', label: 'Hồ sơ dự án', group: 'Dự án & Nguồn lực', icon: FolderOpen},
  {key: 'lifecycle', label: 'Vòng đời & Đóng dự án', group: 'Dự án & Nguồn lực', icon: Workflow},
  {key: 'offline', label: 'Điều phối ngoại tuyến', group: 'Dự án & Nguồn lực', icon: WifiOff},
  {key: 'personnel', label: 'Nhân sự', group: 'Dự án & Nguồn lực', icon: Users},
  {key: 'drones', label: 'Thiết bị bay', group: 'Dự án & Nguồn lực', icon: BrainCircuit},
  {key: 'reports', label: 'Báo cáo & Xuất hồ sơ', group: 'Báo cáo & Kiểm toán', icon: ChartNoAxesColumn},
  {key: 'activity', label: 'Nhật ký hoạt động', group: 'Báo cáo & Kiểm toán', icon: Activity},
  {key: 'system', label: 'Quản trị & Phong tỏa', group: 'Báo cáo & Kiểm toán', icon: SlidersHorizontal},
  {key: 'profile', label: 'Hồ sơ cá nhân', group: 'Tài khoản', icon: UserCircle},
] as const;

export function QuickJump({project}: {project: string}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(v => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_ROUTES;
    return QUICK_ROUTES.filter(
      r => r.label.toLowerCase().includes(q) || r.group.toLowerCase().includes(q),
    );
  }, [query]);

  function navigateTo(key: string) {
    setOpen(false);
    location.hash = key === 'profile' ? '#/profile' : workspaceHref(project, key);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="hidden h-9 min-w-[200px] items-center justify-between gap-2 rounded-full border border-border bg-muted/70 px-3.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-card hover:text-foreground lg:inline-flex"
          aria-label="Tìm nhanh màn hình (Ctrl+K)"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Tìm nhanh màn hình…</span>
          </span>
          <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
            Ctrl K
          </kbd>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[340px] p-0 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && items[0]) {
                e.preventDefault();
                navigateTo(items[0].key);
              }
            }}
            placeholder="Nhập tên màn hình (ví dụ: Lịch, Phản ánh, 180°)…"
            className="w-full border-0 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5">
          {items.length ? (
            items.map(item => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key || 'agenda'}
                  type="button"
                  onClick={() => navigateTo(item.key)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="shrink-0 text-[10.5px] text-muted-foreground">{item.group}</span>
                </button>
              );
            })
          ) : (
            <p className="py-6 text-center text-xs text-muted-foreground">Không tìm thấy màn hình phù hợp.</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
