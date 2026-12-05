import {expect, test} from '@playwright/test';
import {openSupervisor, readSupervisor, supOrigin, testProfile, verifySupervisorProfile} from '../tools/test-profile.mjs';

test('Ubuntu · đọc phiên, phạm vi dự án, lượt bay và hộp thông báo', async ({page}) => {
  const config = await verifySupervisorProfile(page);
  const demo = testProfile.name === 'ubuntu-demo';
  const allowed = Object.keys(config.capabilities).filter(name => config.capabilities[name]).sort();
  expect(allowed).toEqual(demo ? ['approveRepair', 'confirmRepair', 'createProject', 'decideRoadGeometry'] : []);

  const anonymous = await readSupervisor(page, '/api/v1/auth/web/session');
  expect(anonymous.status).toBe(401);
  await openSupervisor(page);
  const [session, profile, projects, notifications] = await Promise.all([
    readSupervisor(page, '/api/v1/auth/web/session'),
    readSupervisor(page, '/api/v1/profile'),
    readSupervisor(page, '/api/v1/projects?limit=100'),
    readSupervisor(page, '/api/v1/notifications?limit=100'),
  ]);
  expect([session.status, profile.status, projects.status, notifications.status]).toEqual([200, 200, 200, 200]);
  expect(session.body.user.role).toBe('SUPERVISOR');
  expect(profile.body.userId).toBe(session.body.user.id);

  const preferred = process.env.RG_SUP_READ_PROJECT;
  const project = preferred ? projects.body.items.find(row => row.projectId === preferred)
    : projects.body.items.find(row => row.projectCode.startsWith('WEB-DEMO-')) ?? projects.body.items[0];
  expect(project?.projectId, 'Cần dự án thử trong phạm vi Supervisor Ubuntu.').toBeTruthy();
  await page.goto(supOrigin + '/#/' + project.projectId);
  await expect(page.getByRole('heading', {name: 'Lịch giám sát'})).toBeVisible();
  await expect(page.getByRole('link', {name: 'Tạo dự án', exact: true})).toHaveCount(demo ? 1 : 0);
  await page.reload();
  await expect(page.getByRole('combobox', {name: 'Dự án', exact: true})).toHaveValue(project.projectId);

  const plans = await readSupervisor(page, '/api/v1/projects/' + project.projectId + '/survey-plans?limit=100');
  expect(plans.status).toBe(200);
  for (const plan of plans.body.items.slice(0, 3)) {
    const details = await readSupervisor(page, '/api/v1/survey-plans/' + plan.id);
    expect(details.status).toBe(200);
    expect(details.body.projectId).toBe(project.projectId);
    const occurrence = details.body.occurrences?.[0];
    if (!occurrence) continue;
    await page.goto(supOrigin + '/#/' + project.projectId + '/plan/' + plan.id + '/' + occurrence.id);
    await expect(page.getByText('Thông tin lượt bay', {exact: true})).toBeVisible();
    break;
  }

  await page.goto(supOrigin + '/#/' + project.projectId + '/notifications');
  await expect(page.getByRole('heading', {name: 'Thông báo', exact: true})).toBeVisible();
  const notification = notifications.body.items[0];
  if (!notification) {
    await expect(page.getByText('Bạn chưa có thông báo.', {exact: true})).toBeVisible();
  } else {
    const path = '/api/v1/notifications/' + notification.id;
    const [details, scope] = await Promise.all([readSupervisor(page, path), readSupervisor(page, path + '/scope')]);
    expect(details.status).toBe(200);
    expect(details.body.id).toBe(notification.id);
    expect(scope.status).toBe(200);
    await page.goto(supOrigin + '/#/' + project.projectId + '/notifications/' + notification.id);
    await expect(page.getByRole('button', {name: 'Đánh dấu đã đọc', exact: true})).toHaveCount(0);
  }
});
