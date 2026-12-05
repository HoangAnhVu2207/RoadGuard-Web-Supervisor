import {expect, test} from '@playwright/test';
import {openSupervisor, readSupervisor} from '../tools/test-profile.mjs';

const projectId = process.env.RG_T15_PROJECT || '0a4be7fb-5854-4a28-add3-ef56936f535f';
const projectRoot = '/api/v1/projects/'+projectId;
const hash = '/#/'+projectId;
const clockId = '6f900044-e56a-4216-abe2-19614f8f2156';
const assignee = '72f84201-a001-4000-8000-000000000103';

test('Dự án và vòng đời đọc đúng phạm vi ở 390 px', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await openSupervisor(page);
  const [project,lifecycle,clocks] = await Promise.all([
    readSupervisor(page,projectRoot+'/work-package'),
    readSupervisor(page,projectRoot+'/lifecycle'),
    readSupervisor(page,projectRoot+'/clocks'),
  ]);
  for (const receipt of [project,lifecycle,clocks]) expect(receipt.status).toBe(200);
  await page.goto(hash+'/project');
  await expect(page.getByRole('heading',{name:project.body.name})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Kỳ bảo hành'})).toBeVisible();
  const facts = page.getByRole('region',{name:'Thông tin công trình'}).locator('dl > div');
  await expect(facts.first()).toBeVisible();
  await expect.poll(()=>facts.evaluateAll(items=>
    Math.min(...items.map(item=>item.getBoundingClientRect().width))
  )).toBeGreaterThanOrEqual(140);
  await page.goto(hash+'/lifecycle');
  for (const name of ['Hoàn thành thi công','Bảo hành','Tiếp nhận phản ánh','Đóng vận hành'])
    await expect(page.getByRole('heading',{name,exact:true})).toBeVisible();
  if (lifecycle.body.operationalClosureEligibility!=='ELIGIBLE') {
    await expect(page.getByRole('option',{name:'Xác nhận đóng vận hành'})).toHaveCount(0);
  }
  await page.getByRole('link',{name:'Xem nghĩa vụ và thời hạn'}).click();
  await expect(page.getByRole('heading',{name:'Nghĩa vụ và thời hạn'})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});

test('Thông tin dự án kiểm ngày, version và GET sau khi lưu', async ({page})=>{
  test.skip(process.env.RG_T15_WRITE!=='1','Cần chọn dự án thử có thể chỉnh qua RG_T15_PROJECT.');
  await page.setViewportSize({width:390,height:844});
  await openSupervisor(page);
  await page.goto(hash+'/project');
  await page.getByText('Chỉnh thông tin công trình',{exact:true}).click();
  const edit = page.locator('details[open]').filter({hasText:'Chỉnh thông tin công trình'});
  await edit.getByLabel('Bắt đầu',{exact:true}).fill('2026-01-01');
  await edit.getByLabel('Kết thúc',{exact:true}).fill('2025-12-31');
  await edit.getByRole('button',{name:'Lưu thông tin'}).click();
  await expect(edit.getByRole('alert')).toHaveText('Ngày kết thúc phải từ ngày bắt đầu trở đi.');
  await edit.getByLabel('Kết thúc',{exact:true}).fill('2027-12-31');
  const description = 'Kiểm thử lưu thông tin Supervisor '+Date.now();
  await edit.getByLabel('Mô tả').fill(description);
  await page.route('**'+projectRoot,async route=>{
    if (route.request().method()!=='PUT') return route.continue();
    const body = route.request().postDataJSON();
    await route.continue({postData:JSON.stringify({...body,expectedRowVersion:'AAAAAAAAAAA='})});
  },{times:1});
  const rejected = page.waitForResponse(response=>response.url().endsWith(projectRoot) && response.request().method()==='PUT');
  await edit.getByRole('button',{name:'Lưu thông tin'}).click();
  expect((await rejected).status()).toBe(409);
  await expect(edit.getByRole('alert')).toContainText('Dữ liệu đã thay đổi');
  await edit.getByRole('button',{name:'Tải dữ liệu mới'}).click();
  await expect(page.getByText('Chỉnh thông tin công trình',{exact:true})).toHaveCount(1);
  await page.getByText('Chỉnh thông tin công trình',{exact:true}).click();
  await edit.getByLabel('Mô tả').fill(description);
  await edit.getByRole('button',{name:'Lưu thông tin'}).click();
  await expect(page.getByText('Đã lưu thông tin công trình.')).toBeVisible();
  expect((await readSupervisor(page,projectRoot+'/work-package')).body.description).toBe(description);

  await page.getByText('Cập nhật địa bàn',{exact:true}).click();
  const locality = 'Bình Dương · kiểm thử Supervisor '+Date.now();
  const editLocality = page.locator('details[open]').filter({hasText:'Cập nhật địa bàn'});
  await editLocality.getByLabel('Địa bàn').fill(locality);
  await editLocality.getByLabel('Lý do').fill('Kiểm thử cập nhật địa bàn');
  await editLocality.getByRole('button',{name:'Lưu địa bàn'}).click();
  await expect(page.getByText('Đã cập nhật địa bàn.')).toBeVisible();
  const overview = await readSupervisor(page,'/api/v1/projects/overviews?ids='+projectId);
  expect(overview.body[0].locality).toBe(locality);

  await page.getByText('Thêm kỳ bảo hành',{exact:true}).click();
  const warranty = page.locator('details[open]').filter({hasText:'Thêm kỳ bảo hành'});
  await warranty.getByLabel('Ngày bàn giao',{exact:true}).fill('2028-01-02');
  await warranty.getByLabel('Bắt đầu bảo hành').fill('2028-01-02');
  await warranty.getByLabel('Kết thúc bảo hành').fill('2029-01-02');
  await warranty.getByRole('button',{name:'Lưu kỳ bảo hành'}).click();
  await expect(page.getByText('Đã ghi nhận kỳ bảo hành.')).toBeVisible();
  const updatedOverview = await readSupervisor(page,'/api/v1/projects/overviews?ids='+projectId);
  expect(updatedOverview.body[0].warranties).toContainEqual(expect.objectContaining({
    startDate:'2028-01-02',endDate:'2029-01-02',status:'PLANNED',
  }));
});

test('Supervisor đối chiếu minh chứng PM và xác nhận hoàn thành thi công', async ({page})=>{
  const declaration = process.env.RG_T15_DECLARATION;
  const evidenceFile = process.env.RG_T15_EVIDENCE_FILE;
  test.skip(!declaration || !evidenceFile,'Cần hồ sơ đã trình trên dự án Docker thử nghiệm.');
  await page.setViewportSize({width:390,height:844});
  await openSupervisor(page);
  await page.goto(hash+'/lifecycle');
  const previous = await readSupervisor(page,projectRoot+'/lifecycle');
  expect(previous.body.actions).toContainEqual(expect.objectContaining({id:declaration,kind:'DeclareConstruction'}));
  if (!previous.body.actions.some(action=>action.kind==='ConfirmConstruction' && action.sourceActionId===declaration)) {
    await page.getByRole('combobox',{name:'Thao tác',exact:true}).selectOption('construction-confirmations');
    await page.getByRole('combobox',{name:'Hồ sơ làm căn cứ',exact:true}).selectOption(declaration!);
    await expect(page.getByRole('link',{name:'Xem minh chứng 1'})).toHaveAttribute('href','/api/v1/files/'+evidenceFile+'/content');
    const proof = await page.request.get('/api/v1/files/'+evidenceFile+'/content');
    expect(proof.status()).toBe(200);
    expect((await proof.body()).subarray(0,5).toString()).toBe('%PDF-');
    const submitted = page.waitForResponse(response=>response.url().endsWith('/lifecycle/construction-confirmations'));
    await page.getByLabel('Lý do').fill('Đã đọc hồ sơ hoàn thành thi công của dự án demo.');
    await page.getByRole('button',{name:'Xác nhận hoàn thành thi công',exact:true}).click();
    expect((await submitted).status()).toBe(201);
    await expect(page.getByRole('status')).toHaveText('Đã lưu · xác nhận hoàn thành thi công');
  }
  const confirmed = await readSupervisor(page,projectRoot+'/lifecycle');
  expect(confirmed.status).toBe(200);
  expect(confirmed.body.actions).toContainEqual(expect.objectContaining({kind:'ConfirmConstruction',sourceActionId:declaration}));
  await expect(page.getByRole('heading',{name:'Lịch sử vòng đời'})).toBeVisible();
  await expect(page.getByText('Xác nhận hoàn thành thi công',{exact:true})).toBeVisible();
});

test('Đổi quản lý dự án dùng ngày UTC khi ngày Việt Nam đã sang hôm sau', async ({page})=>{
  await openSupervisor(page);
  await page.clock.setFixedTime(new Date('2026-12-04T20:00:00Z'));
  const path = projectRoot+'/primary-project-manager';
  const replacementId = '72f84201-a001-4000-8000-000000000104';
  const previous = await readSupervisor(page,path);
  expect(previous.status).toBe(200);
  const original = {...previous.body.primaryProjectManager,userId:assignee,validFrom:'2026-01-01'};
  let receivedDate: string|undefined;
  await page.route('**'+path, async route=>{
    if (route.request().method()==='PUT') {
      const input = route.request().postDataJSON();
      receivedDate = input.effectiveFrom;
      expect(input.primaryProjectManagerUserId).toBe(replacementId);
      expect(input.expectedCurrentMembershipRowVersion).toBe(original.membershipVersion);
      return route.fulfill({json:{}});
    }
    return route.fulfill({json:{primaryProjectManager:receivedDate ? {
      ...original,userId:replacementId,displayName:'Quản lý mới',validFrom:receivedDate,membershipVersion:'bmV3',
    } : original}});
  });
  await page.goto(hash+'/project');
  await page.getByText('Đổi quản lý dự án chính',{exact:true}).click();
  const form = page.locator('details[open]').filter({hasText:'Đổi quản lý dự án chính'});
  await form.getByLabel('Quản lý dự án mới').selectOption(replacementId);
  await form.getByLabel('Lý do').fill('Kiểm thử mốc ngày hiệu lực phân công.');
  await form.getByRole('button',{name:'Lưu phân công'}).click();
  await expect(page.getByText('Đã đổi quản lý dự án chính.')).toBeVisible();
  expect(receivedDate).toBe('2026-12-04');
});

test('Thời hạn có thể gia hạn hoặc chỉ định lại theo đúng phiên bản', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await openSupervisor(page);
  const clock = {
    id:clockId,kind:'ProjectManagerReview',projectId,overdue:false,version:'b25l',
    currentDueAt:'2027-01-02T00:00:00Z',originalDueAt:'2027-01-02T00:00:00Z',
    extensions:[] as {id:string;at:string;newDueAt:string;reason:string}[],appointments:[],
    appointedActorId:null as string|null,appointedRole:null as string|null,
  };
  let rejected = false;
  await page.route('**'+projectRoot+'/clocks**',async route=>{
    const {pathname} = new URL(route.request().url());
    if (route.request().method()==='GET') return route.fulfill({
      json:{status:'READY',items:[clock,{...clock,id:assignee,completedAt:'2026-12-01T00:00:00Z'}]},
    });
    expect(route.request().headers()['if-match']).toBe('"'+clock.version+'"');
    expect(route.request().headers()['idempotency-key']).toBeTruthy();
    const input = route.request().postDataJSON();
    if (pathname.endsWith('/extensions')) {
      if (!rejected) {
        rejected = true;
        return route.fulfill({status:409,json:{code:'concurrency_conflict'}});
      }
      expect(input).toEqual({newDueAt:'2027-01-03T08:30:00+07:00',reason:'Đợi số liệu khảo sát'});
      clock.currentDueAt = '2027-01-03T01:30:00Z';
      clock.extensions.push({id:clockId,at:'2026-12-05T12:00:00Z',newDueAt:clock.currentDueAt,reason:input.reason});
      clock.version = 'dHdv';
    } else {
      expect(pathname).toMatch(/\/appointments$/);
      expect(input).toEqual({assigneeId:assignee,reason:'Tiếp nhận hồ sơ'});
      clock.appointedActorId = assignee;
      clock.appointedRole = 'ProjectManager';
      clock.version = 'dGhyZWU=';
    }
    await route.fulfill({status:201,json:clock});
  });
  await page.route('**'+projectRoot+'/members?*',route=>route.fulfill({json:{items:[
    {userId:assignee,displayName:'Quản lý dự án thử',role:'PM',status:'ACTIVE',validFrom:'2026-01-01'},
    {userId:clockId,displayName:'Quản lý dự án cũ',role:'PM',status:'ACTIVE',validFrom:'2026-01-01',validTo:'2026-01-02'},
  ]}}));
  await page.goto(hash+'/duties');
  const card = page.getByRole('article').filter({hasText:'Đang theo dõi'});
  await expect(page.getByRole('article').filter({hasText:'Đã hoàn tất'}).getByText('Gia hạn',{exact:true})).toHaveCount(0);
  const extension = card.locator('details').filter({hasText:'Gia hạn'});
  for (const attempt of [1,2]) {
    await card.getByText('Gia hạn',{exact:true}).click();
    await extension.getByLabel('Hạn mới, giờ Việt Nam').fill('2027-01-03T08:30');
    await extension.getByLabel('Lý do').fill('Đợi số liệu khảo sát');
    await extension.getByRole('button',{name:'Lưu gia hạn'}).click();
    if (attempt===1) {
      await expect(extension.getByRole('alert')).toContainText('Dữ liệu đã thay đổi');
      await extension.getByRole('button',{name:'Tải dữ liệu mới'}).click();
    }
  }
  await expect(page.getByRole('status')).toHaveText('Đã lưu gia hạn.');
  await expect(card.locator('.recordFacts').getByText(/08:30/)).toBeVisible();
  const appointment = card.locator('details').filter({hasText:'Chỉ định người phụ trách'});
  await card.getByText('Chỉ định người phụ trách',{exact:true}).click();
  await expect(appointment.getByRole('option',{name:'Quản lý dự án cũ'})).toHaveCount(0);
  await appointment.getByLabel('Người phụ trách').selectOption(assignee);
  await appointment.getByLabel('Lý do').fill('Tiếp nhận hồ sơ');
  await appointment.getByRole('button',{name:'Lưu chỉ định'}).click();
  await expect(page.getByRole('status')).toHaveText('Đã lưu chỉ định.');
});
