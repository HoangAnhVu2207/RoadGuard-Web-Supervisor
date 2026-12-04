const listRoots: Record<string,string> = {
  survey:'surveys', surveys:'surveys', field:'surveys', plan:'surveys', dataset:'surveys', datasets:'surveys',
  repairs:'repairs', cases:'cases', geometry:'geometry', coverage:'coverage', project:'project',
  lifecycle:'lifecycle', reports:'reports', personnel:'personnel', drones:'drones', duties:'duties',
  notifications:'notifications', 'create-project':'project',
};

export function readRoute(path: string) {
  if (path === 'projects/new' || path === '/create-project') return {projectId:'', kind:'create-project'};
  if (path === 'calendar' || path === 'schedule') return {projectId:'', kind:''};
  const [projectId, rawKind = '', id, tail, runId] = path.split('/');
  const kind = rawKind === 'routes' ? 'geometry'
    : rawKind === 'schedule' || rawKind === 'calendar' ? ''
    : rawKind === 'datasets' || (rawKind === 'dataset' && id) ? 'dataset'
    : rawKind === 'surveys' && id ? 'survey' : rawKind;
  return {projectId, kind, id, workId: tail === 'runs' ? runId : tail};
}

export const navSection = (kind: string) => listRoots[kind] ?? '';
export const workspaceHref = (project: string, kind = '') => '#/'+project+(kind?'/'+kind:'');
