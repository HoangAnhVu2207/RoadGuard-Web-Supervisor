import {expect, test, type Page, type Route} from '@playwright/test';

const projectId = '6cadc97e-2af5-4574-a645-a103b22be401';
const caseId = '681bbc9e-dfa0-48d6-b8c6-91daec39dc19';
const reportId = '11aa5f7b-74c4-4ed5-9435-bbfff54ddfdd';
const secondReportId = 'a82bd764-bcc9-44da-895a-0f99ac49aa3b';
const evidenceId = '7db1212a-6ebf-4108-9f81-64fec68ddfbe';
const secondEvidenceId = '5fe424bd-bd56-4272-aa99-ade43f996d51';
const personId = '6d0b22db-9c1f-447a-8a5f-1e0b3bf80811';
const version = 'AAAAAAAAAAE=';
const secondVersion = 'AAAAAAAAAAI=';
const timestamp = '2026-12-02T04:30:00Z';
const fixtureImage = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/hioAAAAASUVORK5CYII=', 'base64');
const evidencePath = (report: string, evidence: string) => '/api/v1/cases/'+caseId+'/reports/'+report+'/evidence/'+evidence+'/content';
const json = (route: Route, value: unknown, status = 200) => route.fulfill({status, json:value});
const rows = (route: Route, items: unknown[], nextCursor?: string) => json(route, {items, nextCursor});

async function mockWorkspace(page: Page, handlers: (route: Route, url: URL) => Promise<void>, writable = false) {
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/preview-config') {
      return json(route, {environment:writable ? 'docker' : 'ubuntu', capabilities:{
        decideCase:writable, managePersonnel:writable, manageDrones:writable,
      }});
    }
    if (url.pathname === '/api/v1/auth/web/session') {
      return json(route, {user:{id:personId, displayName:'Giám sát kiểm thử', role:'SUPERVISOR'}});
    }
    if (url.pathname === '/api/v1/auth/web/csrf') return json(route, {requestToken:'csrf-test'});
    if (url.pathname === '/api/v1/projects') {
      return rows(route, [{projectId, name:'Dự án kiểm thử', projectCode:'QA-01'}]);
    }
    await handlers(route, url);
  });
}

function open(page: Page, feature: string) {
  return page.goto((process.env.RG_CASE_TEST_ENTRY || '/')+'#/'+projectId+'/'+feature);
}

test('Mock T11 giữ đúng ảnh và GPS theo phản ánh, đọc lý do và phục hồi focus', async ({page}) => {
  await page.setViewportSize({width:390, height:844});
  const candidateRequests: URL[] = [];
  await mockWorkspace(page, async (route, url) => {
    if (url.pathname === '/api/v1/cases/'+caseId) {
      return json(route, {id:caseId, projectId, status:'ASSIGNED', version, createdAt:timestamp, reportIds:[reportId,secondReportId], defectIds:[]});
    }
    if (url.pathname.endsWith('/reports')) {
      return rows(route, [reportId, secondReportId].map((id, index) => {
        const photoId = index ? secondEvidenceId : evidenceId;
        return {caseId, reportId:id, reporterDisplayName:'Người phản ánh '+(index+1), receivedAt:timestamp,
          description:index ? 'Ghi nhận thiếu GPS' : 'Ghi nhận có GPS', supplements:[],
          originalEvidence:[{evidenceId:photoId, contentPath:evidencePath(id,photoId), capturedAt:timestamp, locationSource:index?'UNKNOWN':'EXIF',
            location:index ? null : {latitude:10.123456, longitude:106.789012, accuracyMeters:9}}]};
      }));
    }
    if (url.pathname === evidencePath(reportId,evidenceId)) {
      return route.fulfill({status:200, body:fixtureImage, contentType:'image/png'});
    }
    if (url.pathname === evidencePath(secondReportId,secondEvidenceId)) return route.fulfill({status:503});
    if (url.pathname.endsWith('/routing-decisions')) return rows(route, []);
    if (url.pathname.endsWith('/routing-candidates')) {
      candidateRequests.push(url);
      const hasGps = url.searchParams.get('evidenceId') === evidenceId;
      const candidate = {
        route:{projectId, projectName:'Dự án kiểm thử', roadSectionId:projectId, roadSectionName:'Đường kiểm thử', routeVersionId:caseId, versionNo:1},
        distanceMeters:24.5, distanceMethod:'CENTERLINE', responsibility:'UNKNOWN', missingReasons:['SPATIAL_DISTANCE_IS_NOT_RESPONSIBILITY'],
      };
      return json(route, {source:{caseId, caseVersion:version, reportId:url.searchParams.get('reportId'), evidenceId:url.searchParams.get('evidenceId')},
        evaluationVersion:'mock-evaluation', candidates:hasGps?[candidate]:[], missingReasons:hasGps?[]:['GPS_MISSING']});
    }
    await route.fulfill({status:404});
  });
  await open(page, 'cases/'+caseId);
  const one = page.getByRole('article').filter({hasText:'Ghi nhận có GPS'});
  const two = page.getByRole('article').filter({hasText:'Ghi nhận thiếu GPS'});
  await expect(one.getByText(/10\.123456.*106\.789012/)).toBeVisible();
  const photo = one.getByRole('button', {name:'Mở ảnh gốc'});
  await photo.focus();
  await page.keyboard.press('Enter');
  const enlarged = page.getByRole('dialog');
  await expect.poll(()=>enlarged.getByRole('img').evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(enlarged).toHaveCount(0);
  await expect(photo).toBeFocused();
  await expect(two.getByText('Chưa tải được ảnh')).toBeVisible();
  await one.getByRole('button', {name:'Đối chiếu theo ảnh'}).click();
  await expect(page.getByRole('heading',{name:'Ứng viên định tuyến'})).toBeFocused();
  await expect(page.getByText('Đường kiểm thử')).toBeVisible();
  await expect(page.getByText(/24,5 m/)).toBeVisible();
  await two.getByRole('button', {name:'Đối chiếu theo ảnh'}).click();
  await expect(page.getByText('Ảnh được chọn chưa có tọa độ GPS.')).toBeVisible();
  expect(candidateRequests.map(url=>[url.searchParams.get('reportId'),url.searchParams.get('evidenceId')])).toEqual([
    [reportId,evidenceId], [secondReportId,secondEvidenceId],
  ]);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('Mock T11 giới hạn hồ sơ theo dự án và hiện hàng chờ công ty', async ({page}) => {
  const requests: string[] = [];
  await mockWorkspace(page, async (route, url) => {
    requests.push(url.pathname+url.search);
    if (url.pathname === '/api/v1/cases') return rows(route, []);
    if (url.pathname === '/api/v1/cases/'+caseId) {
      return json(route, {id:caseId, projectId:'outside', status:'ASSIGNED', version, createdAt:timestamp, reportIds:[reportId], defectIds:[]});
    }
    await route.fulfill({status:404});
  });
  await open(page, 'cases');
  await expect(page.getByText('Chưa có hồ sơ phản ánh trong dự án.')).toBeVisible();
  await page.getByRole('button', {name:'Chưa gán dự án'}).click();
  await expect(page.getByText('Chưa có hồ sơ chờ gán dự án.')).toBeVisible();
  expect(requests.some(url=>url.includes('status=UNASSIGNED')&&!url.includes('projectId='))).toBe(true);
  await open(page, 'cases/'+caseId);
  await expect(page.getByText('Hồ sơ này thuộc dự án khác.')).toBeVisible();
  expect(requests.filter(url=>url.includes(caseId+'/'))).toEqual([]);
});

test('Mock T16 đọc liên hệ dự án đúng thành viên, lọc và trả focus ở 390 px', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  const membershipId='fad8a21d-f6fd-4a69-88ed-df82a803c8bf';
  const person={userId:personId,membershipId,displayName:'Đặng Thị Ánh',role:'PM',status:'ACTIVE',isPrimary:true,validFrom:'2026-01-01'};
  await mockWorkspace(page, async (route,url)=>{
    if (url.pathname.endsWith('/members')) return rows(route,url.searchParams.has('cursor')?[person]:[],url.searchParams.has('cursor')?undefined:'second-page');
    if (url.pathname.endsWith('/member-contacts')) {
      return rows(route,[{...person,membershipId:projectId,email:'other@example.test'},{...person,email:'fixture@example.test',phoneNumberConfirmed:true}]);
    }
    if (url.pathname.endsWith('/users')) return rows(route,[{...person,displayName:'Người dùng công ty'}]);
    await route.fulfill({status:404});
  });
  await open(page,'personnel');
  await page.getByRole('searchbox',{name:'Tìm theo tên'}).fill('dang thi anh');
  const trigger=page.getByRole('button',{name:'Xem hồ sơ'});
  await trigger.click();
  const drawer=page.getByRole('dialog',{name:'Đặng Thị Ánh'});
  await expect(drawer.getByText('fixture@example.test')).toBeVisible();
  await expect(drawer.getByText('other@example.test')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.getByRole('searchbox',{name:'Tìm theo tên'}).fill('không khớp');
  await page.getByRole('button',{name:'Xóa bộ lọc'}).click();
  await expect(page.getByRole('searchbox',{name:'Tìm theo tên'})).toBeFocused();
  await page.getByRole('button',{name:'Danh bạ công ty'}).click();
  await expect(page.getByRole('heading',{name:'Người dùng công ty'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Mời nhân sự'})).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('Mock T16 tải lại phiên bản drone cũ, đọc đúng ID và trả focus sau biểu mẫu', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  let drone={id:caseId,serialNo:'DEMO-DRONE-27',model:'Mẫu kiểm thử',status:'ACTIVE',checklistVersion:null,version:'a'.repeat(64)};
  let patchCount=0;
  let reads=0;
  await mockWorkspace(page,async (route,url)=>{
    if (url.pathname === '/api/v1/drones') return route.request().method() === 'POST'
      ? json(route,{code:'drone_serial_conflict'},409) : rows(route,[drone]);
    if (url.pathname === '/api/v1/drones/'+caseId) {
      if (route.request().method() === 'GET') {reads++;return json(route,drone);}
      patchCount++;
      expect(route.request().headers()['x-csrf-token']).toBe('csrf-test');
      expect(route.request().headers()['if-match']).toBe('"'+drone.version+'"');
      if (patchCount === 1) {
        drone={...drone,version:'b'.repeat(64)};
        return json(route,{code:'concurrency_conflict'},409);
      }
      drone={...drone,status:'RETIRED',version:'c'.repeat(64)};
      return json(route,drone);
    }
    await route.fulfill({status:404});
  },true);
  await open(page,'drones');
  await page.getByRole('searchbox',{name:'Tìm thiết bị'}).fill('demo-drone-27');
  const trigger=page.getByRole('button',{name:'Cập nhật DEMO-DRONE-27'});
  await trigger.click();
  const save=page.getByRole('button',{name:'Lưu thiết bị'});
  await page.getByLabel('Lý do thay đổi').fill('Kiểm tra phiên bản cũ');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Dữ liệu đã thay đổi');
  await page.getByRole('button',{name:'Tải bản mới'}).click();
  await page.getByLabel('Tình trạng').selectOption('RETIRED');
  await page.getByLabel('Lý do thay đổi').fill('Đã đối chiếu bản mới');
  await save.click();
  await expect(page.getByRole('status').filter({hasText:'Đã lưu thiết bị DEMO-DRONE-27'})).toBeVisible();
  expect([patchCount,reads]).toEqual([2,3]);
  await page.getByRole('button',{name:'Đóng biểu mẫu'}).click();
  await expect(trigger).toBeFocused();
  await page.getByRole('button',{name:'Thêm thiết bị'}).click();
  await page.getByLabel('Số sê-ri',{exact:true}).fill(drone.serialNo);
  await page.getByLabel('Lý do thay đổi').fill('Kiểm tra số sê-ri trùng');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Số sê-ri này đã được đăng ký.');
});
