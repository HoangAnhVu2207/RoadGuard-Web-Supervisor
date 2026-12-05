const guid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const project = `projects/${guid}`;
const repair = `${project}/repair-packages/${guid}/items/${guid}`;
const route = (method, path) => [method, new RegExp(`^/api/v1/${path}$`, 'i')];
const post = path => route('POST', path);

const sessionWrites = [
  post('auth/web/(login|logout|renew)'),
  post('auth/password-recovery-requests'),
];
const writes = {
  createProject: [post('projects(/handover-upload-intents)?'), post(`uploads/${guid}/(part-urls|complete)`)],
  decideRoadGeometry: [
    post(`${project}/road-geometry-drafts/${guid}/(preview|confirm|reject)`),
    post(`${project}/road-sections/${guid}/geometry-drafts/${guid}/(preview|confirm|reject)`),
  ],
  approveRepair: [post(`${repair}/approve`)],
  confirmRepair: [post(`${repair}/final-confirmation`)],
  correctRepair: [post(`${repair}/corrections`)],
  markNotificationRead: [post(`notifications/${guid}/read`), post('notifications/read-batch')],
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
    post(`${project}/defect-statistics`),
  ],
  managePersonnel: [
    route('PATCH', `users/${guid}`),
    route('PUT', `users/${guid}/organization`),
    route('PATCH', `users/${guid}/phone-number`),
    post(`users/${guid}/password-reset`),
    post('invitations'),
    route('PUT', 'profile'),
    route('PATCH', 'me/phone-number'),
  ],
  changeOwnPassword: [post('auth/change-password')],
  retryAnalysis: [post(`processing-jobs/${guid}/retry`)],
  retryVideoPreview: [post(`files/${guid}/preview/retry`)],
  manageOffline: [
    post(`${project}/offline/grants`),
    post(`${project}/offline/grants/${guid}/revoke`),
    post(`${project}/offline/packages/prepare`),
    post(`${project}/offline/artifacts`),
  ],
  manageUrgentDuties: [
    post(`${project}/receiving-requests/${guid}/ack`),
    post(`${project}/receiving-requests/${guid}/appointment`),
  ],
  manageNotificationSupervisor: [
    route('PUT', `${repair}/notification-supervisor`),
    route('DELETE', `${repair}/notification-supervisor`),
  ],
};

export function supervisorPreviewConfig(environment, demo = false, readOnly = false) {
  if ((environment !== 'docker' && environment !== 'ubuntu') || (demo && environment !== 'ubuntu')) {
    throw Error('Chọn docker, ubuntu hoặc ubuntu --demo.');
  }
  const capabilities = Object.fromEntries(Object.keys(writes).map(name => [
    name, !readOnly,
  ]));
  return {environment, capabilities};
}

export function allowsWrite(capabilities, method, path) {
  const matches = ([allowedMethod, pattern]) => method === allowedMethod && pattern.test(path);
  return sessionWrites.some(matches) || Object.entries(writes).some(([name, routes]) =>
    capabilities[name] && routes.some(matches));
}
