import {expect, test} from '@playwright/test';
import {demoAccounts, openSupervisor} from '../tools/test-profile.mjs';

const repair = '47478dec-1975-47e6-acc7-13b9a6fd9c42';
const dji = '72f84201-c001-4000-8000-000000000001';
const dataset = '72a81588-c211-4e4e-a413-8e45c678bcae';
const repairDetail = 'ac173d0a-cd33-472e-aac4-2d758a462c8b/8074f9cc-8db5-400d-8639-e978d44931a2';

test('Đổi dự án giữ phần Hồ sơ sửa chữa và bỏ ID cũ', async ({page}) => {
  await openSupervisor(page, await demoAccounts());
  await page.goto('/#/'+repair+'/repairs/'+repairDetail);
  await expect(page.getByRole('heading', {name: 'Hạng mục sửa chữa'})).toBeVisible();
  await page.getByRole('combobox', {name: 'Dự án', exact: true}).selectOption(dji);
  await expect(page).toHaveURL(new RegExp('/'+dji+'/repairs$'));
  await expect(page.getByRole('heading', {name: 'Hồ sơ sửa chữa', exact: true})).toBeVisible();
});

test('Mở chi tiết khảo sát rồi xem lượt phân tích của đúng nhiệm vụ', async ({page}) => {
  await openSupervisor(page, await demoAccounts());
  await page.goto('/#/'+dji+'/surveys');
  await expect(page.getByRole('heading', {name: 'Nhiệm vụ khảo sát', exact: true})).toBeVisible();
  const items = page.getByRole('link', {name: 'Mở nhiệm vụ', exact: true});
  await expect(items.first()).toBeVisible();
  for (const href of await items.evaluateAll(links => links.map(link => link.getAttribute('href')!))) {
    await page.goto('/'+href);
    const videoLink = page.getByRole('link', {name: /Xem video & phân tích AI/});
    await expect(page.getByRole('heading', {name:'Các lượt nộp video'})).toBeVisible();
    await expect(videoLink.first().or(page.getByText('Chưa có lượt nộp video.', {exact:true}))).toBeVisible();
    if (!(await videoLink.count())) continue;
    await videoLink.first().click();
    await expect(page.getByRole('heading', {name: 'Lượt phân tích video'})).toBeVisible();
    const back = page.getByRole('link', {name:'Về nhiệm vụ khảo sát', exact:true});
    await expect(back).toHaveAttribute('href', href!);
    await back.click();
    await expect(page.getByRole('heading', {name:'Các lượt nộp video'})).toBeVisible();
    await page.getByRole('link', {name:'Về danh sách nhiệm vụ khảo sát'}).click();
    await expect(page.getByRole('heading', {name:'Nhiệm vụ khảo sát', exact:true})).toBeVisible();
    return;
  }
  throw Error('Bộ dữ liệu khảo sát cần có một nhiệm vụ đã nộp clip.');
});

test('Nhân sự lấy đúng phạm vi và lọc theo tên', async ({page}) => {
  await openSupervisor(page, await demoAccounts());
  const projectMembers = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/projects/'+repair+'/members'));
  await page.goto('/#/'+repair+'/personnel');
  await expect(page.getByRole('heading', {name: 'Nhân sự', exact: true})).toBeVisible();
  expect((await projectMembers).status()).toBe(200);
  const directory = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/users');
  await page.getByRole('button', {name:'Danh bạ công ty'}).click();
  expect((await directory).status()).toBe(200);
  await page.getByRole('searchbox', {name: 'Tìm theo tên'}).fill('khong-co-nhan-su-5b17');
  await expect(page.getByText('Không tìm thấy nhân sự theo bộ lọc.')).toBeVisible();
  await page.getByRole('button', {name:'Xóa bộ lọc'}).click();
  await page.getByRole('button', {name:'Xem hồ sơ', exact:true}).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', {name:'Xem hồ sơ', exact:true}).first()).toBeFocused();
});

test('Lịch mobile, menu và vòng đời vừa màn hình 390 px', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await openSupervisor(page, await demoAccounts());
  await page.goto('/#/'+repair+'/schedule');
  await expect(page.getByRole('button', {name:'Đến Cần duyệt'})).toBeInViewport();
  const weekStrip = page.getByRole('list',{name:'Ngày trong tuần'});
  await expect(weekStrip.getByRole('listitem')).toHaveCount(7);
  await page.getByRole('button', {name:'Lịch danh sách'}).click();
  await expect(weekStrip).toHaveCount(0);
  await page.getByRole('button', {name:'Theo tuần'}).click();
  await expect(weekStrip).toBeVisible();
  const calendarCount = page.getByTestId('agenda-week-count');
  await expect(calendarCount).toBeInViewport();
  const title = await page.locator('.agendaPageTitle').boundingBox();
  const count = await calendarCount.boundingBox();
  expect(title!.y+title!.height).toBeGreaterThanOrEqual(count!.y+count!.height);
  const menu = page.getByRole('button', {name:'Mở điều hướng', exact:true});
  await menu.click();
  await expect(page.getByRole('dialog', {name:'Điều hướng'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  expect((await menu.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.goto('/#/'+repair+'/project');
  const projectName = await page.locator('.projectDetails h1').boundingBox();
  const projectSummary = await page.locator('.projectSummary').boundingBox();
  expect(projectName!.y+projectName!.height).toBeLessThan(projectSummary!.y);
  await page.goto('/#/'+repair+'/lifecycle');
  await expect(page.getByRole('heading', {name:'Tiếp nhận phản ánh', exact:true})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

for (const width of [1440, 390]) {
  test('Bước qua các phát hiện và giữ vị trí xem tại '+width+' px', async ({page}) => {
    await page.setViewportSize({width,height:width === 390 ? 844 : 900});
    await page.emulateMedia({reducedMotion:'reduce'});
    await openSupervisor(page, await demoAccounts());
    await page.goto('/#/'+dji+'/dataset/'+dataset);
    await page.getByRole('link', {name:/Xem lượt phân tích/}).click();
    const frame = page.getByRole('img',{name:'Ảnh phát hiện AI', exact:true});
    await expect.poll(() => frame.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const fitsStage = await frame.evaluate(image => {
      const frameBounds = image.getBoundingClientRect();
      const stageBounds = image.closest('.analysisFrameStage')!.getBoundingClientRect();
      return frameBounds.left >= stageBounds.left - 1 && frameBounds.right <= stageBounds.right + 1 &&
        frameBounds.top >= stageBounds.top - 1 && frameBounds.bottom <= stageBounds.bottom + 1;
    });
    expect(fitsStage).toBe(true);
    const firstId = await frame.getAttribute('data-detection');
    const next = page.getByRole('button', {name:/Lỗi sau/});
    await next.scrollIntoViewIfNeeded();
    const position = await page.evaluate(() => window.scrollY);
    const video = page.locator('video');
    const height = await video.evaluate(element => element.getBoundingClientRect().height);
    await next.click();
    await expect(frame).not.toHaveAttribute('data-detection', firstId!);
    await expect(next).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(position);
    expect(await video.evaluate(element => element.getBoundingClientRect().height)).toBe(height);
    const before = page.getByRole('button', {name:/Lỗi trước/});
    await before.click();
    await expect(frame).toHaveAttribute('data-detection', firstId!);
    await expect(page.locator('svg[data-testid="video-detection-box"] rect')).toBeVisible();
  });
}


test('Tải trang phát hiện tiếp theo và giữ vị trí video khi đi hai chiều', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await openSupervisor(page, await demoAccounts());
  await page.goto('/#/'+dji+'/dataset/'+dataset);
  const offsetResponse = (offset: number) => page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname.endsWith('/detections') && url.searchParams.get('offset') === String(offset);
  });
  const firstPage = offsetResponse(0);
  await page.getByRole('link', {name:/Xem lượt phân tích/}).first().click();
  expect((await (await firstPage).json()).hasMore).toBe(true);
  const frame = page.getByRole('img', {name:'Ảnh phát hiện AI', exact:true});
  await page.getByRole('button', {name:/Lỗi 50$/}).click();
  await expect(page.locator('.analysisNav strong')).toHaveText('Lỗi 50');
  await expect(frame).toBeVisible();
  const next = page.getByRole('button', {name:'Lỗi sau'});
  const video = await page.locator('video').elementHandle();
  await next.evaluate(button => window.scrollTo(0,window.scrollY + button.getBoundingClientRect().top - 192));
  await expect(next).toBeInViewport();
  const scroll = await page.evaluate(() => window.scrollY);
  expect(scroll).toBeGreaterThan(0);
  let releasePage!: () => void;
  const heldPage = new Promise<void>(resolve => {releasePage = resolve;});
  await page.route('**/detections?offset=50&limit=50', async route => {
    const response = await route.fetch();
    await heldPage;
    await route.fulfill({response});
  });
  const following = offsetResponse(50);
  await next.click();
  try {
    await expect(page.getByText('Đang chọn phát hiện…',{exact:true})).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  } finally {
    releasePage();
  }
  expect((await following).status()).toBe(200);
  await expect(page.locator('.analysisNav strong')).toHaveText('Lỗi 51');
  await expect(frame).toBeVisible();
  await expect(next).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  expect(await video.evaluate(element => element.isConnected)).toBe(true);
  const prior = offsetResponse(0);
  await page.getByRole('button', {name:'Lỗi trước'}).click();
  expect((await prior).status()).toBe(200);
  await expect(page.locator('.analysisNav strong')).toHaveText('Lỗi 50');
});

test('Tách trạng thái đang tải, lỗi tạm thời, rỗng và thiếu quyền', async ({page}) => {
  await openSupervisor(page, await demoAccounts());
  let finishLoading!: () => void;
  const loading = new Promise<void>(resolve => {finishLoading = resolve;});
  let requests = 0;
  await page.route('**/api/v1/drones*', async route => {
    if (++requests === 1) {
      await loading;
      await route.fulfill({status:503,json:{title:'Tạm thời chưa kết nối được.'}});
    } else if (new URL(route.request().url()).searchParams.has('status')) {
      await route.fulfill({status:403,json:{title:'Ngoài phạm vi.'}});
    } else {
      await route.fulfill({json:{items:[]}});
    }
  });
  await page.goto('/#/'+repair+'/drones');
  await expect(page.getByRole('status').filter({hasText:'Đang tải danh sách thiết bị'})).toBeVisible();
  finishLoading();
  await expect(page.getByRole('alert')).toContainText('Chưa tải được dữ liệu');
  const retry = page.getByRole('button', {name:'Thử tải lại'});
  await retry.click();
  await expect(page.getByText('Chưa có thiết bị.', {exact:true})).toBeVisible();
  await page.getByRole('combobox', {name:'Trạng thái'}).selectOption('ACTIVE');
  await expect(page.getByRole('alert')).toContainText('Bạn chưa được cấp quyền xem hồ sơ này');
  await expect(retry).toHaveCount(0);
});
