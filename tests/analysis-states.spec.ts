import {expect,test,type Page} from '@playwright/test';
import {openSupervisor} from '../tools/test-profile.mjs';

const dataset = '60000000-0000-4000-8000-000000000001';
const task = '60000000-0000-4000-8000-000000000002';
const work = '60000000-0000-4000-8000-000000000003';
const video = '60000000-0000-4000-8000-000000000004';
const job = '60000000-0000-4000-8000-000000000005';
const attemptOne = '60000000-0000-4000-8000-000000000006';
const attemptTwo = '60000000-0000-4000-8000-000000000007';
const detection = '60000000-0000-4000-8000-000000000008';
const frame = '60000000-0000-4000-8000-000000000009';
const unrelatedWork = '60000000-0000-4000-8000-000000000010';

async function fixture(page: Page) {
  await openSupervisor(page);
  const projectSelector = page.getByRole('combobox',{name:'Dự án',exact:true});
  await expect(projectSelector).toHaveValue(/^[a-f0-9-]{36}$/i);
  const project = await projectSelector.inputValue();
  const root = '/api/v1/projects/' + project;
  const preview = '/api/v1/files/' + video + '/preview';
  const candidate = '/api/v1/files/' + frame + '/content';
  const detectionItem = {detectionId:detection,frameFileId:frame,typeCode:'POTHOLE',timestampMs:1000};
  const view = {
    rows: [] as {workId:string;sourceVideoFileId:string;jobId:string;currentAttemptId:string;state:string;errorCode?:string}[],
    jobStatus: 'QUEUED',
    attemptNumber: 1,
    jobVersion: 'version-a',
    previewStatus: 'PROCESSING',
    previewError: 'preview_encode_failed',
    previewSourceId: video,
    detectionAttempt: attemptOne,
    detectionItems: [] as typeof detectionItem[],
    candidateWork: work,
    measuredTelemetryStatus: 'MISSING_TELEMETRY',
    jobReads: 0,
    previewReads: 0,
    detectionReads: 0,
    frameReads: 0,
    retryWrites: [] as string[],
    retryAllowed: false,
    staleJob: false,
  };
  const row = (state: string, currentAttemptId = attemptOne, errorCode?: string) => (
    {workId:work,sourceVideoFileId:video,jobId:job,currentAttemptId,state,errorCode}
  );
  await page.route(url => url.pathname === '/api/v1/datasets/' + dataset, route =>
    route.fulfill({json:{id:dataset,projectId:project,surveyTaskId:task}}));
  await page.route(url => url.pathname === '/api/v1/datasets/' + dataset + '/coverage', route =>
    route.fulfill({status:404,json:{code:'not_found'}}));
  await page.route(url => url.pathname === root + '/ai-videos' && url.searchParams.get('datasetId') === dataset,
    route => route.fulfill({json:{items:view.rows,hasMore:false}}));
  await page.route(url => url.pathname === '/api/v1/processing-jobs/' + job, route => {
    view.jobReads++;
    return route.fulfill({json:{id:job,jobType:'AI_ANALYSIS',status:view.jobStatus,attemptNumber:view.attemptNumber,
      version:view.jobVersion,error:view.rows[0]?.errorCode ?? null}});
  });
  await page.route(url => url.pathname === preview, route => {
    view.previewReads++;
    return route.fulfill({json:{status:view.previewStatus,sourceVideoFileId:view.previewSourceId,
      ...(view.previewStatus === 'FAILED' ? {errorCode:view.previewError} : {}),
      ...(view.previewStatus === 'READY' ? {contentPath:preview+'/content'} : {})}});
  });
  await page.route(url => url.pathname === root + '/ai-jobs/'+job+'/detections', route => {
    view.detectionReads++;
    return route.fulfill({json:{jobId:job,attemptId:view.detectionAttempt,items:view.detectionItems,hasMore:false}});
  });
  await page.route(url => url.pathname === root + '/ai-candidates/'+detection, route => route.fulfill({json:{
    ...detectionItem,projectId:project,runId:view.candidateWork,jobId:job,attemptId:view.detectionAttempt,
    sourceVideoFileId:video,confidence:0.8,boundingBox:{x:0.2,y:0.3,width:0.3,height:0.2},
  }}));
  await page.route(url => url.pathname === root + '/ai-videos/'+work+'/telemetry', route => route.fulfill({json:{
    workId:work,attemptId:view.detectionAttempt,sourceVideoFileId:video,positionMeaning:'DRONE_REFERENCE_NOT_GROUND_LOCATION',
    status:'OPERATOR_ESTIMATE',measuredTelemetryStatus:view.measuredTelemetryStatus,
    intervals:[{startMs:0,endMs:2000,latitude:11,longitude:106}],
  }}));
  await page.route(url => url.pathname === candidate, async route => {
    view.frameReads++;
    await route.fulfill({response:await route.fetch({url:new URL('/media/frame2.jpg',route.request().url()).href})});
  });
  await page.route(url => [preview+'/retry','/api/v1/processing-jobs/'+job+'/retry'].includes(url.pathname), route => {
    view.retryWrites.push(route.request().method());
    if (!view.retryAllowed) return route.fulfill({status:403,json:{code:'preview_operation_denied'}});
    expect(route.request().headers()['x-csrf-token']).toBeTruthy();
    if (new URL(route.request().url()).pathname === preview+'/retry') {
      view.previewStatus = 'PENDING';
      return route.fulfill({json:{sourceVideoFileId:video,status:'PENDING'}});
    }
    expect(route.request().headers()['idempotency-key']).toBeTruthy();
    expect(route.request().headers()['if-match']).toBe('"'+view.jobVersion+'"');
    expect(route.request().postDataJSON()).toEqual({reason:'Xử lý lại video khảo sát'});
    if (view.staleJob) {
      view.jobVersion = 'version-b';
      view.staleJob = false;
      return route.fulfill({status:412,json:{code:'concurrency_conflict'}});
    }
    view.rows = [row('Pending',attemptTwo)];
    view.attemptNumber = 2;
    view.jobStatus = 'QUEUED';
    return route.fulfill({json:{id:job,attemptNumber:2,status:'QUEUED',jobType:'AI_ANALYSIS'}});
  });
  const href = '/#/' + project + '/dataset/' + dataset;
  return {view,row,detectionItem,openList:() => page.goto(href),openWork:() => page.goto(href + '/' + work)};
}

test('Lượt nộp chưa có job, kiểm tra lại thấy job vừa vào hàng đợi', async ({page}) => {
  const {view,row,openList} = await fixture(page);
  await openList();
  await expect(page.getByText('Chưa có lượt phân tích cho video đã nộp.')).toBeVisible();
  view.rows = [row('Pending')];
  await page.getByRole('button',{name:'Kiểm tra lại phân tích'}).click();
  await page.getByRole('link',{name:'Xem lượt phân tích'}).click();
  await expect(page.getByText('Đang chờ phân tích',{exact:true})).toBeVisible();
  await expect(page.getByText('Lần xử lý 1')).toBeVisible();
  await expect(page.getByText('Bản xem video đang được tạo.')).toBeVisible();
  expect(view.jobReads).toBe(1);
  expect(view.detectionReads).toBe(0);
});

test('Lỗi công việc và lỗi tạo bản xem có trạng thái riêng', async ({page}) => {
  const {view,row,openWork} = await fixture(page);
  view.rows = [row('RetryableFailed',attemptOne,'MISSING_TELEMETRY')];
  view.jobStatus = 'FAILED';
  view.previewStatus = 'FAILED';
  await openWork();
  await expect(page.getByText('Phân tích thất bại',{exact:true})).toBeVisible();
  await expect(page.getByText('Thiếu dữ liệu GPS',{exact:true})).toBeVisible();
  await expect(page.getByText('Tạo bản xem video thất bại.')).toBeVisible();
  await expect(page.getByText('Chưa chuyển đổi được video để xem.')).toBeVisible();
  view.previewStatus = 'PENDING';
  await page.getByRole('button',{name:'Kiểm tra lại video'}).click();
  await expect(page.getByText('Đang chuẩn bị bản xem video.')).toBeVisible();
  await expect(page.getByText('Phân tích thất bại',{exact:true})).toBeVisible();
  expect(view.previewReads).toBe(2);
  expect(view.retryWrites).toEqual([]);
});

test('Lượt thành công rỗng khác lượt đang xử lý và không nhận nhầm bản xem', async ({page}) => {
  const {view,row,openWork} = await fixture(page);
  view.rows = [row('Ingested')];
  view.jobStatus = 'SUCCEEDED';
  view.previewStatus = 'READY';
  view.previewSourceId = unrelatedWork;
  await openWork();
  await expect(page.getByText('Đã phân tích',{exact:true})).toBeVisible();
  await expect(page.getByText('Không có phát hiện.',{exact:true})).toBeVisible();
  await expect(page.getByText('Nguồn bản xem video không khớp.')).toBeVisible();
  await expect(page.locator('video')).toHaveCount(0);
});

test('Chạy lại bản xem riêng và yêu cầu xác nhận lại khi phiên bản job đã đổi', async ({page}) => {
  const {view,row,openWork} = await fixture(page);
  view.rows = [row('RetryableFailed',attemptOne,'MISSING_TELEMETRY')];
  view.jobStatus = 'FAILED';
  view.previewStatus = 'FAILED';
  view.retryAllowed = true;
  view.staleJob = true;
  await openWork();
  await page.getByRole('button',{name:'Tạo lại bản xem'}).click({timeout:2500});
  await expect(page.getByText('Đang chuẩn bị bản xem video.')).toBeVisible();
  await expect(page.getByText('Phân tích thất bại',{exact:true})).toBeVisible();
  expect(view.previewReads).toBeGreaterThan(1);
  const reason = page.getByLabel('Lý do phân tích lại');
  await reason.fill('Xử lý lại video khảo sát');
  await page.getByRole('button',{name:'Phân tích lại'}).click();
  await expect(page.getByText('Dữ liệu đã thay đổi. Tải bản mới và xác nhận lại.')).toBeVisible();
  await page.getByRole('button',{name:'Tải lại phiên bản công việc'}).click();
  await expect(page.getByRole('button',{name:'Phân tích lại'})).toBeEnabled();
  expect(view.retryWrites).toEqual(['POST','POST']);
  await page.getByRole('button',{name:'Phân tích lại'}).click();
  await expect(page.getByText('Lần xử lý 2')).toBeVisible();
  await expect(page.getByText('Đang chờ phân tích',{exact:true})).toBeVisible();
  expect(view.retryWrites).toEqual(['POST','POST','POST']);
  expect(view.detectionReads).toBe(0);
});

test('Danh sách từ lần cũ được chặn trước khi mở minh chứng', async ({page}) => {
  const {view,row,detectionItem,openWork} = await fixture(page);
  view.rows = [row('Ingested',attemptTwo)];
  view.jobStatus = 'SUCCEEDED';
  view.attemptNumber = 2;
  view.detectionItems = [detectionItem];
  await openWork();
  await expect(page.getByText('Lượt phân tích đã thay đổi. Hãy kiểm tra lại phân tích.')).toBeVisible();
  await expect(page.getByRole('img',{name:'Ảnh phát hiện AI',exact:true})).toHaveCount(0);
  view.detectionAttempt = attemptTwo;
  await page.getByRole('button',{name:'Kiểm tra lại phân tích'}).click();
  await expect(page.getByText('Lần xử lý 2')).toBeVisible();
  await expect(page.getByRole('img',{name:'Ảnh phát hiện AI',exact:true})).toBeVisible();
  expect(view.frameReads).toBe(1);
});

test('Minh chứng cần đúng lượt, và ảnh thiếu SRT vẫn mở khi bản xem lỗi', async ({page}) => {
  const {view,row,detectionItem,openWork} = await fixture(page);
  view.rows = [row('Ingested')];
  view.jobStatus = 'SUCCEEDED';
  view.detectionItems = [detectionItem];
  view.candidateWork = unrelatedWork;
  view.previewStatus = 'FAILED';
  view.previewError = 'preview_audio_policy_unset';
  await openWork();
  await expect(page.getByText('Nguồn ảnh và lượt phân tích không khớp.')).toBeVisible();
  expect(view.frameReads).toBe(0);
  view.candidateWork = work;
  await page.getByRole('button',{name:'Kiểm tra lại phân tích'}).click();
  const evidence = page.getByRole('img',{name:'Ảnh phát hiện AI',exact:true});
  await expect(evidence).toBeVisible();
  await expect.poll(() => evidence.evaluate((img:HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText('Tạo bản xem video thất bại.')).toBeVisible();
  await expect(page.getByText('Bản xem của video có âm thanh chưa được hỗ trợ.')).toBeVisible();
  await expect(page.getByTestId('detection-gps')).toHaveText('Chưa có GPS đo được cho lượt này');
  await expect(page.getByRole('button',{name:'Xem vị trí thiết bị bay trên bản đồ'})).toHaveCount(0);
  await page.getByRole('button',{name:'Mở ảnh lớn'}).click();
  await expect(page.getByRole('dialog').getByRole('img',{name:'Ảnh phát hiện AI phóng lớn'})).toBeVisible();
  expect(view.retryWrites).toEqual([]);
});
