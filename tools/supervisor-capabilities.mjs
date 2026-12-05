const guid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const project = `projects/${guid}`;
const repair = `${project}/repair-packages/${guid}/items/${guid}`;
const route = (method, path) => [method, new RegExp(`^/api/v1/${path}$`, 'i')];
const post = path => route('POST', path);

const sessionWrite = post('auth/web/(login|logout|renew)');
const writes = {
  createProject: [post('projects(/handover-upload-intents)?'), post(`uploads/${guid}/(part-urls|complete)`)],
  decideRoadGeometry: [post(`${project}/road-geometry-drafts/${guid}/(confirm|reject)`)],
  approveRepair: [post(`${repair}/approve`)],
  confirmRepair: [post(`${repair}/final-confirmation`)],
  correctRepair: [post(`${repair}/corrections`)],
  markNotificationRead: [post(`notifications/${guid}/read`)],
  manageDrones: [post('drones'), route('PATCH', `drones/${guid}`)],
  createExport: [post(`${project}/exports`)],
  decideCase: [post(`cases/${guid}/(triage|routing-decisions)`)],
  manageProject: [route('PUT', `${project}(/locality|/primary-project-manager)?`), post(`${project}/warranties`)],
  manageRoadCoverage: [post(`${project}/(road-coverage|handover-documents)`), post('uploads'),
    post(`uploads/${guid}/(part-urls|complete)`)],
  manageLifecycle: [
    post(`${project}/lifecycle/(construction-confirmations|defect-closures|operational-closures|obligation-transfers|obligation-transfer-acceptances|renewed-handling-scope)`),
    post(`${project}/clocks/${guid}/(extensions|appointments)`),
  ],
  manageAncillary: [
    post('catalog/defect-types/admin'),
    route('PUT', 'catalog/defect-types/admin/[a-z0-9_-]{1,80}'),
    route('PUT', `${project}/retention/files/${guid}/basis`),
    post(`${project}/retention/evaluations`),
    post('retention/holds'),
    post(`retention/holds/${guid}/release`),
  ],
  managePersonnel: [
    route('PATCH', `users/${guid}`),
    post(`users/${guid}/password-reset`),
    post('invitations'),
    route('PUT', 'profile'),
  ],
  changeOwnPassword: [post('auth/change-password')],
  retryAnalysis: [post(`processing-jobs/${guid}/retry`)],
  retryVideoPreview: [post(`files/${guid}/preview/retry`)],
};
const demoWrites = new Set(['createProject', 'decideRoadGeometry', 'approveRepair', 'confirmRepair']);

export function supervisorPreviewConfig(environment, demo) {
  if ((environment !== 'docker' && environment !== 'ubuntu') || (demo && environment !== 'ubuntu')) {
    throw Error('Chọn docker, ubuntu hoặc ubuntu --demo.');
  }
  const capabilities = Object.fromEntries(Object.keys(writes).map(name => [
    name, environment === 'docker' || (demo && demoWrites.has(name)),
  ]));
  return {environment, capabilities};
}

export function allowsWrite(capabilities, method, path) {
  const matches = ([allowedMethod, pattern]) => method === allowedMethod && pattern.test(path);
  return matches(sessionWrite) || Object.entries(writes).some(([name, routes]) =>
    capabilities[name] && routes.some(matches));
}
