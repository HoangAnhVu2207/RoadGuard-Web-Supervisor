import {expect,test} from '@playwright/test';
import {demoAccounts,openModule,openSupervisor} from '../tools/test-profile.mjs';

test('Phản ánh, thông báo, nghĩa vụ và công cụ Sup đọc API Web đúng phạm vi',async({page})=>{
  await openSupervisor(page,await demoAccounts());
  for(const [nav,heading,path,group] of [
    ['Tiếp nhận phản ánh','Phản ánh','/cases','Điều hành & Phê duyệt'],
    ['Thông báo','Thông báo','/notifications'],
    ['Vòng đời & Đóng dự án','Vòng đời dự án','/lifecycle','Dự án & Nguồn lực'],
    ['Phạm vi tuyến','Phạm vi tuyến','/road-coverage','Bản đồ & Hiện trường'],
    ['Báo cáo & Xuất hồ sơ','Báo cáo dự án','/reports/summary','Báo cáo & Kiểm toán'],
    ['Thiết bị bay','Thiết bị bay','/drones','Dự án & Nguồn lực'],
  ]){
    const receipt=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith(path)&&response.request().method()==='GET');
    if(group) await openModule(page,nav,group);
    else await page.getByRole('link',{name:nav,exact:true}).click();
    expect((await receipt).status()).toBe(200);
    await expect(page.getByRole('heading',{name:heading,exact:true})).toBeInViewport();
  }
  await page.getByRole('combobox',{name:'Trạng thái'}).selectOption('ACTIVE');
  await expect(page.locator('.supStatus').filter({hasText:/^Đang sử dụng$/}).first()).toBeVisible();
});

test('Sup đăng ký thiết bị rồi cập nhật phiên bản và đọc lại',async({page})=>{
  await openSupervisor(page,await demoAccounts());
  await openModule(page,'Thiết bị bay','Dự án & Nguồn lực');
  await page.getByRole('button',{name:'Thêm thiết bị'}).click();
  const serial='SUP-WEB-'+Date.now();
  await page.getByLabel('Số sê-ri').fill(serial);
  await page.getByLabel('Mẫu thiết bị').fill('DJI kiểm thử');
  await page.getByLabel('Tình trạng').selectOption('MAINTENANCE');
  await page.getByLabel('Lý do thay đổi').fill('Kiểm thử danh mục thiết bị trên Docker');
  const created=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/v1/drones'&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Lưu thiết bị'}).click();
  expect((await created).status()).toBe(201);
  await expect(page.getByRole('heading',{name:'Cập nhật thiết bị '+serial})).toBeVisible();
  await page.getByLabel('Tình trạng').selectOption('RETIRED');
  await page.getByLabel('Lý do thay đổi').fill('Kết thúc sử dụng thiết bị thử nghiệm');
  const updated=page.waitForResponse(response=>new URL(response.url()).pathname.startsWith('/api/v1/drones/')&&response.request().method()==='PATCH');
  await page.getByRole('button',{name:'Lưu thiết bị'}).click();
  const receipt=await updated;
  expect(receipt.status()).toBe(200);
  expect(receipt.request().headers()['if-match']).toMatch(/^"[a-f0-9]{64}"$/);
  await page.reload();
  await page.getByRole('combobox',{name:'Trạng thái'}).selectOption('RETIRED');
  await expect(page.getByText('Số sê-ri '+serial,{exact:true})).toBeVisible();
});

test('Báo cáo Sup mở nguồn chỉ số và dòng thời gian',async({page})=>{
  await openSupervisor(page,await demoAccounts());
  await openModule(page,'Báo cáo & Xuất hồ sơ','Báo cáo & Kiểm toán');
  const items=page.waitForResponse(res=>new URL(res.url()).pathname.endsWith('/reports/items'));
  await page.getByRole('combobox',{name:'Chỉ số'}).selectOption('surveyTasksByStatus');
  expect((await items).status()).toBe(200);
  const timeline=page.waitForResponse(res=>new URL(res.url()).pathname.endsWith('/reports/timeline'));
  await page.getByRole('button',{name:'Lịch sử dự án'}).click();
  expect((await timeline).status()).toBe(200);
  await expect(page.getByRole('heading',{name:'Dòng thời gian'})).toBeVisible();
});

test('Ảnh minh chứng sửa chữa mở bằng bàn phím và trả focus khi đóng',async({page})=>{
  await openSupervisor(page,await demoAccounts());
  await page.goto('/#/47478dec-1975-47e6-acc7-13b9a6fd9c42/repairs/ac173d0a-cd33-472e-aac4-2d758a462c8b/8074f9cc-8db5-400d-8639-e978d44931a2');
  const open = page.locator('.repairPhoto').first();
  await open.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  const image = dialog.getByRole('img');
  await expect(dialog.getByRole('heading')).toBeVisible();
  await expect.poll(()=>image.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
});

test('Sup xuất PDF từ hạng mục sửa chữa đã xác nhận',async({page})=>{
  test.setTimeout(90000);
  await openSupervisor(page,await demoAccounts());
  await page.goto('/#/47478dec-1975-47e6-acc7-13b9a6fd9c42/repairs/ac173d0a-cd33-472e-aac4-2d758a462c8b/8074f9cc-8db5-400d-8639-e978d44931a2');
  const exportResponse=page.waitForResponse(res=>new URL(res.url()).pathname.endsWith('/exports')&&res.request().method()==='POST');
  await page.getByRole('button',{name:'Tạo bản PDF'}).click();
  const exportJob=await exportResponse;
  expect(exportJob.status()).toBe(202);
  expect(exportJob.request().postDataJSON().repairItemIds).toEqual(['8074f9cc-8db5-400d-8639-e978d44931a2']);
  const download=page.getByRole('link',{name:'Tải PDF'});
  await expect(download).toBeVisible({timeout:70000});
  const file=await page.request.get((await download.getAttribute('href'))!);
  expect(file.status()).toBe(200);
  expect((await file.body()).subarray(0,5).toString()).toBe('%PDF-');
  const manifest=await page.request.get((await page.getByRole('link',{name:'Xem danh mục tệp'}).getAttribute('href'))!);
  expect(manifest.status()).toBe(200);
});

test('Lịch Sup có hàng duyệt, thanh điều hướng thu gọn và khôi phục bộ lọc khi quay lại',async({page})=>{
  await openSupervisor(page,await demoAccounts());
  await expect(page.getByRole('heading',{name:/^Cần duyệt/})).toBeVisible();
  const menu=page.getByRole('button',{name:'Thu gọn thanh điều hướng'});
  await menu.click();
  await expect(page.getByRole('button',{name:'Mở thanh điều hướng'})).toBeVisible();
  await page.getByRole('button',{name:'Lịch danh sách'}).click();
  await page.getByRole('button',{name:'Tuần trước'}).click();
  const week=await page.getByTestId('agenda-week').innerText();
  await page.getByTestId('survey-task').first().click();
  await expect(page.getByText('Mã nhiệm vụ',{exact:true})).toBeInViewport();
  await page.getByRole('link',{name:'Về lịch giám sát'}).click();
  await expect(page.getByRole('button',{name:'Lịch danh sách'})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByTestId('agenda-week')).toHaveText(week);
});

for(const width of [390,768,1440]){
  test('Không tràn ngang lịch tại '+width+' px',async({page},info)=>{
    await page.setViewportSize({width,height:890});
    await openSupervisor(page,await demoAccounts());
    await expect(page.getByRole('heading',{name:/^Cần duyệt/})).toBeVisible();
    const overflows=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    expect(overflows).toBe(false);
    await page.screenshot({path:info.outputPath('lich-'+width+'.png'),fullPage:true});
  });
}

const gpsProject = '72f84201-c001-4000-8000-000000000001';
const djiDatasets = [
  {id:'d45a3a8a-9dfc-44d6-9010-108293e6058c', name:'lượt cũ thiếu telemetry', measured:false},
  {id:'72a81588-c211-4e4e-a413-8e45c678bcae', name:'lượt có SRT nhúng f0b83895', measured:true},
  {id:'0ad983dd-5491-4661-a1c9-22950e906c13', name:'lượt có SRT nhúng 80e51b15', measured:true},
];

for (const dataset of djiDatasets) {
  test('DJI '+dataset.name+' mở đúng ảnh, GPS và khung khoanh vùng', async ({page}) => {
    await openSupervisor(page, await demoAccounts());
    await page.goto('/#/'+gpsProject+'/dataset/'+dataset.id);
    const seenCandidates = new Map<string, any>();
    page.on('response', async response => {
      if (response.url().includes('/ai-candidates/') && response.ok()) {
        const body = await response.json().catch(() => null);
        if (body?.detectionId) seenCandidates.set(body.detectionId, body);
      }
    });
    const candidateResponse = page.waitForResponse(response => response.url().includes('/ai-candidates/'));
    const trackResponse = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/telemetry'));
    await page.locator('.analysisRun').filter({hasText:'Đã phân tích'}).getByRole('link',{name:'Xem lượt phân tích'}).first().click();

    const candidateResult = await candidateResponse;
    const trackResult = await trackResponse;
    expect(candidateResult.ok()).toBe(true);
    expect(trackResult.ok()).toBe(true);
    const track = await trackResult.json();
    const photo = page.getByRole('img',{name:'Ảnh phát hiện AI',exact:true});
    await expect.poll(()=>photo.evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
    // Đợi danh sách hoàn tất sắp xếp tăng dần theo timestampMs trước khi đối chiếu phát hiện đang chọn
    await expect(page.getByText('Đã sắp tăng dần theo thời gian video')).toBeVisible({timeout:10000});
    const activeId = await photo.getAttribute('data-detection');
    expect(activeId).toBeTruthy();
    const candidate = seenCandidates.get(activeId!) ?? await candidateResult.json();
    expect(track.workId).toBe(candidate.runId);
    expect(track.attemptId).toBe(candidate.attemptId);
    expect(track.sourceVideoFileId).toBe(candidate.sourceVideoFileId);
    expect(track.positionMeaning).toBe('DRONE_REFERENCE_NOT_GROUND_LOCATION');
    const gps = page.getByTestId('detection-gps');
    if (dataset.measured) {
      expect(track.measuredTelemetryStatus).toBe('EMBEDDED_SRT');
      const cue = track.intervals.find((row:{startMs:number;endMs:number}) =>
        row.startMs <= candidate.timestampMs && candidate.timestampMs < row.endMs);
      expect(cue).toBeDefined();
      await expect(gps).toHaveText(''+cue.latitude.toFixed(6)+', '+cue.longitude.toFixed(6));
    } else {
      expect(track.measuredTelemetryStatus).toBe('MISSING_TELEMETRY');
      expect(track.intervals).toHaveLength(0);
      await expect(gps).toHaveText('Chưa có GPS đo được cho lượt này');
    }
    await expect(photo).toHaveAttribute('data-detection',candidate.detectionId);

    const overlay = page.getByTestId('frame-detection-box').locator('rect');
    await expect(overlay).toBeVisible();
    const box = candidate.boundingBox;
    const position = await overlay.evaluate(rect => {
      const image = rect.closest('.sourceFrame')!.querySelector('img')!;
      const imageRect = image.getBoundingClientRect();
      const boxRect = rect.getBoundingClientRect();
      const scale = Math.min(imageRect.width/image.naturalWidth,imageRect.height/image.naturalHeight);
      const width = image.naturalWidth*scale;
      const height = image.naturalHeight*scale;
      return {
        x:(boxRect.left-imageRect.left-(imageRect.width-width)/2)/width,
        y:(boxRect.top-imageRect.top-(imageRect.height-height)/2)/height,
      };
    });
    expect(position.x).toBeCloseTo(box.x,3);
    expect(position.y).toBeCloseTo(box.y,3);
    const open = page.getByRole('button',{name:'Mở ảnh lớn'});
    await open.click();
    const dialog = page.getByRole('dialog',{name:'Ảnh phát hiện AI'});
    await expect(dialog.getByTestId('frame-detection-box').locator('rect')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(open).toBeFocused();
  });
}
