const listRoots: Record<string,string> = {
  dashboard:'dashboard', profile:'profile',
  approvals:'approvals', urgent:'urgent', duties:'urgent',
  survey:'surveys', surveys:'surveys', field:'', plan:'',
  ai:'ai', dataset:'ai', datasets:'ai', 'ai-models':'ai-models',
  repairs:'repairs', cases:'cases', geometry:'geometry', coverage:'coverage',
  project:'project', lifecycle:'lifecycle', offline:'offline',
  reports:'reports', activity:'activity', personnel:'personnel', drones:'drones',
  system:'system', notifications:'notifications', 'create-project':'project',
};

export function readRoute(path: string) {
  if (!path || path === 'dashboard') return {projectId:'', kind:'dashboard'};
  if (path === 'profile') return {projectId:'', kind:'profile'};
  if (path === 'projects/new' || path === '/create-project') return {projectId:'', kind:'create-project'};
  if (path === 'calendar' || path === 'schedule') return {projectId:'', kind:''};
  const [projectId, rawKind = '', id, tail, runId] = path.split('/');
  const kind = rawKind === 'routes' ? 'geometry'
    : rawKind === 'schedule' || rawKind === 'calendar' ? ''
    : rawKind === 'reports' && id === 'retention' ? 'system'
    : rawKind === 'datasets' || (rawKind === 'dataset' && id) ? 'dataset'
    : rawKind === 'videos' || rawKind === 'analysis' ? 'ai'
    : rawKind === 'surveys' && id ? 'survey' : rawKind;
  return {
    projectId,
    kind,
    id: rawKind === 'reports' && id === 'retention' ? 'retention' : id,
    workId: tail === 'runs' ? runId : tail,
  };
}

export const navSection = (kind: string) => listRoots[kind] ?? '';
export const workspaceHref = (project: string, kind = '') => {
  if (kind === 'dashboard') return '#/dashboard';
  if (kind === 'profile') return '#/profile';
  return '#/' + project + (kind ? '/' + kind : '');
};
