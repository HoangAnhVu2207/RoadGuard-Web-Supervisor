import {useMemo, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  ExternalLink,
  List,
  Plane,
  Plus,
  RefreshCw,
  Route,
  Ruler,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';
import {Separator} from '@/components/ui/separator';
import {MiniCalendar} from '@/components/ui/mini-calendar';
import {cn} from '@/lib/utils';
import {fields, plans, surveys, schedule, monday, day, weekDate, taskLabel, projectRoot} from '../core/schedule';
type ScheduleEvent = ReturnType<typeof schedule>[number];
import {useResource} from '../core/resource';
import {ApiError, request} from '../core/http';
import {normalRepairs, repairItemHref, repairStatus, supervisorDecision} from '../Repairs/repairs.api';
import {EmptyState, ResourceState} from '../shared/ResourceState/ResourceState';
import {DeadlinePill, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {SurfaceGalleryStrip} from '../shared/SurfaceGalleryStrip/SurfaceGalleryStrip';
import {deadlineMeta, formatDateTime, statusLabel} from '../core/labels';
import {workspaceHref} from '../core/navigation';
import {usePreviewConfig} from '../core/preview';

type Settings = {week: number; mode: 'week' | 'list'};
type CalendarKind = 'survey' | 'field' | 'plan';

const saved = new Map<string, Settings>();
const vnOffset = 7 * 3600000;
const dateLabel = new Intl.DateTimeFormat('vi-VN', {day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'});
const monthYearLabel = new Intl.DateTimeFormat('vi-VN', {month: 'long', year: 'numeric', timeZone: 'UTC'});

export function clearAgenda() {
  saved.clear();
}

function taskStatusView(status?: string): {text: string; tone: 'neutral' | 'ok' | 'wait' | 'issue'} {
  const code = status?.toUpperCase() ?? '';
  if (code === 'SUBMITTED') return {text: 'Đã nộp · Chờ PM', tone: 'wait'};
  if (code === 'COMPLETED' || code === 'CONFIRMED' || code === 'PASSED') return {text: statusLabel(status), tone: 'ok'};
  if (code === 'OVERDUE' || code === 'FAILED' || code === 'REJECTED') return {text: statusLabel(status), tone: 'issue'};
  if (code === 'NEEDS_SUPPLEMENT' || code === 'SUPPLEMENT_REQUIRED' || code === 'PENDING_SUPPLEMENT') {
    return {text: statusLabel(status), tone: 'wait'};
  }
  return {text: statusLabel(status), tone: 'neutral'};
}

function eventVisualTone(event: ScheduleEvent) {
  const code = event.status?.toUpperCase() ?? '';
  const meta = deadlineMeta(event.at, event.status);
  if (code === 'CANCELLED' || code === 'CANCELED') {
    return {
      pill: 'border-l-stone-400 bg-stone-100/90 text-stone-600 dark:bg-stone-800/70 dark:text-stone-400',
      dot: 'bg-stone-400',
      badge: 'secondary' as const,
      kindName: kindLabel(event.kind),
    };
  }
  if (meta?.tone === 'overdue' || code === 'OVERDUE' || code === 'FAILED' || code === 'REJECTED') {
    return {
      pill: 'border-l-red-600 bg-red-50/95 text-red-900 dark:bg-red-950/55 dark:text-red-200',
      dot: 'bg-red-600',
      badge: 'destructive' as const,
      kindName: kindLabel(event.kind),
    };
  }
  if (meta?.tone === 'done' || code === 'COMPLETED' || code === 'CONFIRMED' || code === 'PASSED') {
    return {
      pill: 'border-l-emerald-600 bg-emerald-50/90 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-200',
      dot: 'bg-emerald-600',
      badge: 'success' as const,
      kindName: kindLabel(event.kind),
    };
  }
  if (event.kind === 'field') {
    return {
      pill: 'border-l-amber-600 bg-amber-50/95 text-amber-950 dark:bg-amber-950/50 dark:text-amber-200',
      dot: 'bg-amber-600',
      badge: 'warning' as const,
      kindName: kindLabel(event.kind),
    };
  }
  if (String(event.kind) === 'plan') {
    return {
      pill: 'border-l-teal-600 bg-teal-50/90 text-teal-950 dark:bg-teal-950/45 dark:text-teal-200',
      dot: 'bg-teal-600',
      badge: 'secondary' as const,
      kindName: kindLabel(event.kind),
    };
  }
  return {
    pill: 'border-l-[#c2410c] bg-[#fff3e8] text-[#7c2d12] dark:bg-[#3a2114] dark:text-[#fed7aa]',
    dot: 'bg-primary',
    badge: 'terracotta' as const,
    kindName: kindLabel(event.kind),
  };
}

function kindLabel(kind: string): string {
  if (kind === 'survey') return 'Khảo sát Drone';
  if (kind === 'field') return 'Đo đạc hiện trường';
  return 'Kế hoạch bay';
}

function EventPeekCard({event, compact}: {event: ScheduleEvent; compact?: boolean}) {
  const tone = eventVisualTone(event);
  const fullTime = formatDateTime(event.at);
  const hhmm = fullTime.split(' ')[1] ?? '';
  const st = event.status ? taskStatusView(event.status) : null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'group w-full cursor-pointer rounded-lg border border-transparent border-l-[3px] px-2 py-1.5 text-left transition-all duration-150 hover:-translate-y-[1px] hover:border-border/80 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            tone.pill,
            compact ? 'flex items-center justify-between gap-2 px-3 py-2' : 'grid gap-0.5',
          )}
        >
          {compact ? (
            <>
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 rounded-md bg-background/80 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums">
                  {hhmm}
                </span>
                <span className="truncate text-[13px] font-semibold">{event.label}</span>
                {event.code && (
                  <span className="shrink-0 rounded bg-foreground/8 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                    #{event.code}
                  </span>
                )}
              </div>
              {st && <span className="shrink-0 text-[11.5px] font-medium opacity-85">{st.text}</span>}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-1">
                <time
                  dateTime={event.at}
                  className="rounded bg-background/75 px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums"
                >
                  {hhmm}
                </time>
                {event.code && (
                  <span className="font-mono text-[10px] font-semibold opacity-75">#{event.code}</span>
                )}
              </div>
              <span className="line-clamp-2 text-[12px] font-semibold leading-snug">{event.label}</span>
              {st && <span className="truncate text-[10.5px] opacity-80">{st.text}</span>}
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0 overflow-hidden">
        <div className="flex items-start gap-3 border-b border-border bg-muted/50 px-4 py-3.5">
          <span className={cn('mt-1.5 h-3 w-3 shrink-0 rounded-full', tone.dot)} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {tone.kindName}
              </span>
              {event.code && (
                <Badge variant="outline" className="px-1.5 py-0 font-mono text-[10.5px]">
                  #{event.code}
                </Badge>
              )}
            </div>
            <h4 className="mt-1 text-sm font-bold leading-snug text-foreground">{event.label}</h4>
          </div>
        </div>
        <div className="grid gap-3 p-4 text-xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="font-medium tabular-nums text-foreground">{fullTime}</span>
            <span>(Giờ VN)</span>
          </div>
          {st && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Trạng thái</span>
              <Badge variant={tone.badge}>{st.text}</Badge>
            </div>
          )}
          <Separator />
          <div className="flex items-center justify-end gap-2">
            <Button asChild size="sm" className="w-full">
              <a href={event.href}>
                Mở hồ sơ chi tiết
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function Agenda({project}: {project: string}) {
  const {capabilities} = usePreviewConfig();
  const [settings, setSettings] = useState<Settings>(() => saved.get(project) ?? {week: monday(), mode: 'week'});
  const [refresh, setRefresh] = useState(0);
  const [visibleKinds, setVisibleKinds] = useState<Record<CalendarKind, boolean>>({
    survey: true,
    field: true,
    plan: true,
  });
  const queue = useRef<HTMLHeadingElement>(null);
  const {week, mode} = settings;
  const key = project + '/' + refresh;

  const flightPlans = useResource('plans' + key, signal => plans(project, signal));
  const surveyTasks = useResource('surveys' + key, signal => surveys(project, signal));
  const fieldTasks = useResource('field' + key, signal => fields(project, signal));
  const repairs = useResource('pending-repair' + key, signal => normalRepairs(project, signal));
  const route = useResource('route' + key, async signal => {
    try {
      return await request<{status: string}>(projectRoot(project) + '/road-geometry-submission', {signal});
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  });

  const allEvents = useMemo(
    () => schedule(project, flightPlans.data ?? [], surveyTasks.data ?? [], fieldTasks.data ?? []),
    [project, flightPlans.data, surveyTasks.data, fieldTasks.data],
  );

  const filteredEvents = useMemo(
    () => allEvents.filter(e => visibleKinds[(e.kind as CalendarKind) ?? 'survey'] !== false),
    [allEvents, visibleKinds],
  );

  const eventDayStamps = useMemo(() => {
    const set = new Set<number>();
    for (const e of filteredEvents) {
      const ms = Date.parse(e.at);
      if (Number.isFinite(ms)) set.add(Math.floor((ms + vnOffset) / day) * day);
    }
    return set;
  }, [filteredEvents]);

  const days = Array.from({length: 7}, (_, index) => {
    const stamp = week + index * day;
    return {
      stamp,
      rows: filteredEvents.filter(event => Math.floor((Date.parse(event.at) + vnOffset) / day) === stamp / day),
    };
  });

  const eventCount = days.reduce((total, entry) => total + entry.rows.length, 0);
  const overdueCount = days.reduce(
    (total, entry) =>
      total +
      entry.rows.filter(e => {
        const m = deadlineMeta(e.at, e.status);
        return m?.tone === 'overdue' || e.status?.toUpperCase() === 'OVERDUE';
      }).length,
    0,
  );
  const allScheduleLoaded = Boolean(flightPlans.data && surveyTasks.data && fieldTasks.data);
  const waitingRepairs = repairs.data?.filter(({item}) => supervisorDecision(item.state));
  const waitingRoute = route.data?.status.toUpperCase() === 'SUBMITTED';
  const waitingCount =
    route.data !== undefined && waitingRepairs ? Number(waitingRoute) + waitingRepairs.length : undefined;
  const today = Math.floor((Date.now() + vnOffset) / day) * day;

  function update(value: Partial<Settings>) {
    const updated = {...settings, ...value};
    saved.set(project, updated);
    setSettings(updated);
  }

  function toggleKind(kind: CalendarKind) {
    setVisibleKinds(prev => ({...prev, [kind]: !prev[kind]}));
  }

  const monthHeadingRaw = monthYearLabel.format(week + 3 * day);
  const monthHeading = monthHeadingRaw.charAt(0).toUpperCase() + monthHeadingRaw.slice(1);

  const kindCounts = useMemo(() => {
    const counts: Record<CalendarKind, number> = {survey: 0, field: 0, plan: 0};
    for (const e of allEvents) {
      const k = (e.kind as CalendarKind) ?? 'survey';
      if (k in counts) counts[k] += 1;
    }
    return counts;
  }, [allEvents]);

  return (
    <div className="flex flex-col gap-5">
      {/* Google Calendar-inspired Top Action Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground shadow-xs">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="!text-xl !font-bold !tracking-tight !leading-tight">Lịch giám sát</h1>
              <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Giờ Việt Nam
                </span>
                {allScheduleLoaded && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span data-testid="agenda-week-count" className="font-semibold text-foreground">
                      {eventCount} hoạt động trong tuần
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <Separator orientation="vertical" className="hidden h-8 sm:block" />

          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => update({week: monday()})}>
              Hôm nay
            </Button>
            <div className="flex items-center">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => update({week: week - 7 * day})}
                aria-label="Tuần trước"
                title="Tuần trước"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => update({week: week + 7 * day})}
                aria-label="Tuần sau"
                title="Tuần sau"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <div className="ml-1 flex flex-col">
              <span className="text-sm font-bold leading-tight text-foreground">{monthHeading}</span>
              <span
                data-testid="agenda-week"
                aria-live="polite"
                className="text-[11.5px] font-medium tabular-nums text-muted-foreground"
              >
                {dateLabel.format(week)} – {dateLabel.format(week + 6 * day)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View mode switcher */}
          <div
            role="group"
            aria-label="Chế độ xem lịch"
            className="inline-flex items-center rounded-xl border border-border bg-muted p-0.5"
          >
            <button
              type="button"
              aria-pressed={mode === 'week'}
              onClick={() => update({mode: 'week'})}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                mode === 'week'
                  ? 'bg-card text-primary shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Tuần
            </button>
            <button
              type="button"
              aria-pressed={mode === 'list'}
              onClick={() => update({mode: 'list'})}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                mode === 'list'
                  ? 'bg-card text-primary shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <List className="h-3.5 w-3.5" />
              Danh sách
            </button>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => setRefresh(v => v + 1)}
            aria-label="Tải lại lịch"
            title="Tải lại lịch"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>

          {capabilities.createProject && (
            <Button asChild size="sm" className="h-9 px-3.5">
              <a href="#/projects/new">
                <Plus className="h-4 w-4" />
                Tạo dự án
              </a>
            </Button>
          )}
        </div>
      </header>

      {/* Mobile jump to pending approvals */}
      <div className="xl:hidden">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            queue.current?.scrollIntoView({block: 'start'});
            queue.current?.focus({preventScroll: true});
          }}
        >
          <ArrowDown className="h-4 w-4 text-primary" />
          Đến Cần duyệt
          {waitingCount !== undefined && <Badge variant="terracotta">{waitingCount}</Badge>}
        </Button>
      </div>

      {/* Main Google Calendar 3-Column Workspace */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[248px_minmax(0,1fr)_288px]">
        {/* Left Rail: Mini Month Calendar + My Calendars Filter */}
        <aside className="hidden flex-col gap-4 xl:flex">
          <Card className="p-4">
            <MiniCalendar
              activeWeekStart={week}
              todayStamp={today}
              eventDayStamps={eventDayStamps}
              onSelectWeek={mondayStamp => update({week: mondayStamp})}
            />
          </Card>

          <Card className="p-4">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Lịch của tôi
            </h2>
            <div className="grid gap-2">
              {([
                {key: 'survey', label: 'Khảo sát Drone', color: 'bg-[#c2410c] border-[#c2410c]'},
                {key: 'field', label: 'Đo đạc hiện trường', color: 'bg-amber-600 border-amber-600'},
                {key: 'plan', label: 'Kế hoạch bay', color: 'bg-teal-600 border-teal-600'},
              ] as const).map(item => {
                const active = visibleKinds[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleKind(item.key)}
                    aria-pressed={active}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          'grid h-4 w-4 place-items-center rounded border transition-colors',
                          active ? `${item.color} text-white` : 'border-border bg-card',
                        )}
                      >
                        {active && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {kindCounts[item.key]}
                    </span>
                  </button>
                );
              })}
            </div>

            <Separator className="my-3.5" />

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-muted/70 px-2.5 py-2">
                <div className="text-lg font-bold tabular-nums text-foreground">{eventCount}</div>
                <div className="text-[11px] font-medium text-muted-foreground">Tuần này</div>
              </div>
              <div className="rounded-xl bg-muted/70 px-2.5 py-2">
                <div
                  className={cn(
                    'text-lg font-bold tabular-nums',
                    overdueCount > 0 ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400',
                  )}
                >
                  {overdueCount}
                </div>
                <div className="text-[11px] font-medium text-muted-foreground">Quá hạn</div>
              </div>
            </div>
          </Card>
        </aside>

        {/* Center Main Calendar Grid / Schedule */}
        <Card className="min-w-0 overflow-hidden" aria-label="Lịch giám sát theo tuần">
          {/* Mobile 7-day strip */}
          {mode === 'week' && (
            <ol className="grid grid-cols-7 gap-1 border-b border-border bg-muted/40 p-2 sm:hidden" aria-label="Ngày trong tuần">
              {days.map(({stamp, rows}) => {
                const isToday = stamp === today;
                return (
                  <li
                    key={stamp}
                    aria-current={isToday ? 'date' : undefined}
                    className={cn(
                      'flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px]',
                      isToday ? 'bg-accent text-accent-foreground' : 'text-muted-foreground',
                    )}
                  >
                    <span className="font-semibold">{weekDate(stamp).split(',')[0]}</span>
                    <time
                      dateTime={new Date(stamp).toISOString().slice(0, 10)}
                      className={cn(
                        'grid h-7 w-7 place-items-center rounded-full text-sm font-bold tabular-nums',
                        isToday ? 'bg-primary text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {new Date(stamp).getUTCDate()}
                    </time>
                    <span
                      className={cn('h-1 w-1 rounded-full', rows.length > 0 ? 'bg-primary' : 'bg-transparent')}
                      aria-hidden="true"
                    />
                  </li>
                );
              })}
            </ol>
          )}

          {mode === 'week' ? (
            <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-7 sm:divide-x sm:divide-y-0">
              {days.map(({stamp, rows}) => {
                const isToday = stamp === today;
                const dayName = weekDate(stamp).split(',')[0];
                const dayNum = new Date(stamp).getUTCDate();
                return (
                  <article
                    key={stamp}
                    aria-current={isToday ? 'date' : undefined}
                    className={cn(
                      'flex min-w-0 flex-col sm:min-h-[440px]',
                      isToday && 'bg-accent/25',
                      rows.length === 0 && 'hidden sm:flex',
                    )}
                  >
                    <div
                      className={cn(
                        'flex items-center justify-between border-b border-border px-3 py-2.5 sm:flex-col sm:justify-center sm:gap-1 sm:px-2 sm:py-3',
                        isToday ? 'bg-accent/55' : 'bg-muted/35',
                      )}
                    >
                      <span
                        className={cn(
                          'text-[11px] font-bold uppercase tracking-wider',
                          isToday ? 'text-primary' : 'text-muted-foreground',
                        )}
                      >
                        {dayName}
                      </span>
                      <time
                        dateTime={new Date(stamp).toISOString().slice(0, 10)}
                        className={cn(
                          'grid h-9 w-9 place-items-center rounded-full text-base font-bold tabular-nums transition-colors',
                          isToday
                            ? 'bg-primary text-primary-foreground shadow-sm'
                            : 'text-foreground',
                        )}
                      >
                        {dayNum}
                      </time>
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-2 sm:max-h-[460px]">
                      {rows.map(event => (
                        <EventPeekCard key={event.id} event={event} />
                      ))}
                      {!rows.length && <span className="supSrOnly">Chưa có lịch trong ngày</span>}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {days
                .filter(d => d.rows.length > 0)
                .map(({stamp, rows}) => {
                  const isToday = stamp === today;
                  return (
                    <article
                      key={stamp}
                      aria-current={isToday ? 'date' : undefined}
                      className={cn(
                        'grid grid-cols-[76px_minmax(0,1fr)] items-start gap-3 p-3.5',
                        isToday && 'bg-accent/25',
                      )}
                    >
                      <div className="flex flex-col items-center pt-0.5">
                        <span
                          className={cn(
                            'text-[11px] font-bold uppercase',
                            isToday ? 'text-primary' : 'text-muted-foreground',
                          )}
                        >
                          {weekDate(stamp).split(',')[0]}
                        </span>
                        <time
                          dateTime={new Date(stamp).toISOString().slice(0, 10)}
                          className={cn(
                            'mt-0.5 grid h-9 w-9 place-items-center rounded-full text-base font-bold tabular-nums',
                            isToday ? 'bg-primary text-primary-foreground' : 'text-foreground',
                          )}
                        >
                          {new Date(stamp).getUTCDate()}
                        </time>
                      </div>
                      <div className="grid gap-2">
                        {rows.map(event => (
                          <EventPeekCard key={event.id} event={event} compact />
                        ))}
                      </div>
                    </article>
                  );
                })}
            </div>
          )}

          {(!allScheduleLoaded || eventCount === 0) && (
            <div className="border-t border-border p-4">
              <ResourceState state={flightPlans} loading="Đang tải kế hoạch bay…" />
              <ResourceState state={surveyTasks} loading="Đang tải lịch khảo sát…" />
              <ResourceState state={fieldTasks} loading="Đang tải lịch hiện trường…" />
              {allScheduleLoaded && eventCount === 0 && (
                <EmptyState title="Tuần này chưa có hoạt động.">
                  Chọn ngày khác trên lịch tháng bên trái hoặc dùng mũi tên chuyển tuần.
                </EmptyState>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-2.5 text-xs">
            <span className="text-muted-foreground">Bấm vào sự kiện trên lịch để xem nhanh chi tiết &amp; mở hồ sơ.</span>
            <a
              href={workspaceHref(project, 'surveys')}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              Xem tất cả nhiệm vụ khảo sát
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </Card>

        {/* Right Companion Panel (Google Calendar Side Panel style) */}
        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle
                  tabIndex={-1}
                  ref={queue}
                  className="flex items-center gap-2 text-[15px]"
                >
                  <ClipboardCheck className="h-4.5 w-4.5 text-primary" aria-hidden="true" />
                  Cần duyệt
                </CardTitle>
                {waitingCount !== undefined && (
                  <Badge variant={waitingCount > 0 ? 'default' : 'secondary'}>{waitingCount}</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="grid gap-2">
              <ResourceState state={route} loading="Đang tải bản trình tim tuyến…" />
              {waitingRoute && (
                <a
                  href={workspaceHref(project, 'geometry')}
                  className="flex items-center gap-2.5 rounded-xl border border-primary/25 bg-accent/60 p-3 text-foreground no-underline transition-all hover:border-primary/50 hover:bg-accent"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                    <Route className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold">Bản trình tim tuyến</div>
                    <div className="text-[11.5px] text-muted-foreground">Mở hồ sơ đối chiếu</div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
                </a>
              )}

              <ResourceState state={repairs} loading="Đang tải hồ sơ sửa chữa…" />
              {waitingRepairs?.slice(0, 4).map(({item, pack}) => (
                <a
                  key={item.id}
                  href={repairItemHref(project, pack, item.id)}
                  className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 p-2.5 text-foreground no-underline transition-all hover:border-primary/40 hover:bg-accent/50"
                >
                  <ClipboardCheck className="h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold">{repairStatus[item.state]}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">Hạng mục #{item.id.slice(0, 4)}</div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </a>
              ))}
              {waitingRepairs && waitingRepairs.length > 4 && (
                <Button asChild variant="outline" size="sm" className="w-full">
                  <a href={workspaceHref(project, 'repairs')}>
                    Xem tất cả {waitingRepairs.length} hồ sơ chờ
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </Button>
              )}
              {waitingCount === 0 && (
                <EmptyState title="Chưa có hồ sơ cần duyệt.">
                  Bản trình tim tuyến và hạng mục sửa chữa thuộc quyền Supervisor sẽ hiện ở đây.
                </EmptyState>
              )}

              <Separator className="my-2" />

              <div className="grid gap-1.5">
                <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Lối tắt điều hành
                </div>
                <a
                  href={workspaceHref(project, 'approvals')}
                  className="flex items-center gap-2.5 rounded-xl p-2 text-foreground no-underline transition-colors hover:bg-accent/60"
                >
                  <ClipboardCheck className="h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold">Trung tâm Nghiệm thu</div>
                    <div className="text-[11px] text-muted-foreground">5 mục PM trình duyệt</div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </a>
                <a
                  href={workspaceHref(project, 'urgent')}
                  className="flex items-center gap-2.5 rounded-xl p-2 text-foreground no-underline transition-colors hover:bg-accent/60"
                >
                  <ShieldAlert className="h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold">Xử lý cấp bách &amp; An toàn</div>
                    <div className="text-[11px] text-muted-foreground">Sửa chữa nhanh · Nghĩa vụ SLA</div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </a>
                <a
                  href={workspaceHref(project, 'ai')}
                  className="flex items-center gap-2.5 rounded-xl p-2 text-foreground no-underline transition-colors hover:bg-accent/60"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold">Phân tích &amp; Video AI</div>
                    <div className="text-[11px] text-muted-foreground">Xem lỗi theo thời gian · 180°</div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </a>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Latest AI Field Photos */}
      <SurfaceGalleryStrip project={project} max={6} />

      {/* Survey & Field Task Lists */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-[16px]">
                <Plane className="h-4.5 w-4.5 text-primary" aria-hidden="true" />
                Nhiệm vụ khảo sát
              </CardTitle>
              {surveyTasks.data && <Badge variant="terracotta">{surveyTasks.data.length}</Badge>}
            </div>
          </CardHeader>
          <CardContent className="grid gap-2.5">
            <ResourceState state={surveyTasks} loading="Đang tải nhiệm vụ khảo sát…" />
            {surveyTasks.data?.map(task => {
              const st = taskStatusView(task.status);
              return (
                <a
                  data-testid="survey-task"
                  key={task.id}
                  href={workspaceHref(project, 'survey/' + task.id)}
                  className="grid gap-2 rounded-xl border border-border bg-card p-3.5 text-foreground no-underline transition-all hover:-translate-y-[1px] hover:border-primary/40 hover:bg-accent/35 hover:shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm font-semibold">{taskLabel(task)}</strong>
                      <Badge variant="terracotta" className="rounded-md font-mono text-[11px]">
                        Mã #{task.id.slice(0, 4)}
                      </Badge>
                    </div>
                    <StatusPill tone={st.tone}>{st.text}</StatusPill>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <DeadlinePill at={task.dueAt} status={task.status} prefix="Hạn nộp" />
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <User className="h-3.5 w-3.5" aria-hidden="true" />
                      {task.operatorDisplayName || 'Chưa phân công người bay'}
                    </span>
                  </div>
                </a>
              );
            })}
            {surveyTasks.data?.length === 0 && <EmptyState title="Chưa có nhiệm vụ khảo sát." />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-[16px]">
                <Ruler className="h-4.5 w-4.5 text-primary" aria-hidden="true" />
                Nhiệm vụ hiện trường
              </CardTitle>
              {fieldTasks.data && <Badge variant="terracotta">{fieldTasks.data.length}</Badge>}
            </div>
          </CardHeader>
          <CardContent className="grid gap-2.5">
            <ResourceState state={fieldTasks} loading="Đang tải nhiệm vụ hiện trường…" />
            {fieldTasks.data?.map(task => {
              const st = taskStatusView(task.status);
              return (
                <a
                  key={task.id}
                  href={workspaceHref(project, 'field/' + task.id)}
                  className="grid gap-2 rounded-xl border border-border bg-card p-3.5 text-foreground no-underline transition-all hover:-translate-y-[1px] hover:border-primary/40 hover:bg-accent/35 hover:shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm font-semibold">Nhiệm vụ đo đạc</strong>
                      <Badge variant="terracotta" className="rounded-md font-mono text-[11px]">
                        Mã #{task.id.slice(0, 4)}
                      </Badge>
                    </div>
                    <StatusPill tone={st.tone}>{st.text}</StatusPill>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <DeadlinePill at={task.dueAt} status={task.status} prefix="Hạn nộp" />
                  </div>
                </a>
              );
            })}
            {fieldTasks.data?.length === 0 && <EmptyState title="Chưa có nhiệm vụ hiện trường." />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
