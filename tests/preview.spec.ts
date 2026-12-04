import {test,expect} from '@playwright/test';
test('Lịch → hồ sơ → kết quả mẫu',async({page})=>{
 await page.goto('/'); await expect(page.getByRole('heading',{name:'Lịch giám sát'})).toBeVisible();
 await page.getByRole('button',{name:'Tuần sau'}).click(); await page.getByRole('button',{name:'Danh sách',exact:true}).click();
 await expect(page.getByText('Chưa có lịch trong tuần này.').first()).toBeVisible();
 await page.getByRole('button',{name:/Tim tuyến Kênh Đông/}).click();
 await page.getByRole('button',{name:'Trả lại PM',exact:true}).click(); await page.getByRole('textbox',{name:'Ghi chú quyết định'}).fill('Bổ sung điểm nối đầu tuyến.');
 await page.getByRole('button',{name:'Ghi nhận · Trả lại PM'}).click(); await expect(page.getByRole('status')).toHaveText('Đã ghi nhận quyết định mẫu');
 await page.getByRole('button',{name:'Hồ sơ sau'}).click(); await expect(page.getByRole('heading',{name:'Sửa mặt đường · đoạn 02'})).toBeVisible();
});
test('MapLibre và chọn đoạn từ danh sách',async({page})=>{await page.goto('/');await page.getByRole('button',{name:'Tuyến và đoạn'}).click();await page.getByRole('button',{name:'Đoạn 2 · Km 0+600 – 1+200'}).click();await expect(page.locator('[aria-live=polite]')).toContainText('Đoạn 2');await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible()});
test('Tua đúng frame và đọc được video',async({page})=>{await page.goto('/');await page.getByRole('button',{name:'Video khảo sát',exact:true}).click();await page.getByRole('button',{name:/Khung hình 0:07/}).click();await expect.poll(()=>page.locator('video').evaluate(v=>(v as HTMLVideoElement).currentTime)).toBeCloseTo(7);await expect.poll(()=>page.locator('video').evaluate(v=>(v as HTMLVideoElement).readyState)).toBeGreaterThan(1)});
test('Mobile mở lịch danh sách và đổi màn',async({page})=>{await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.getByRole('button',{name:/9:00 Khảo sát cơ sở · Kênh Đông/})).toBeVisible();await page.getByRole('button',{name:'Menu'}).click();await page.getByRole('button',{name:'Video khảo sát',exact:true}).click();await expect(page.locator('video')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)});

test('Lọc lịch theo dự án và đọc chi tiết sự kiện', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', {name: 'Lọc lịch theo dự án'}).selectOption('Đường số 2');
  await expect(page.getByText('2 hoạt động trong tuần', {exact: false})).toBeVisible();
  await expect(page.getByRole('button', {name: /Bay kiểm tra/})).toHaveCount(0);
  await page.getByRole('button', {name: /Đo đạc hiện trường/}).click();
  await expect(page).toHaveURL(/activities\/ds2-inspection/);
  await expect(page.getByRole('heading', {name: 'Đo đạc hiện trường'})).toBeInViewport();
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Đo đạc hiện trường'})).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('combobox')).toHaveValue('Đường số 2');
});

test('Lỗi trước và lỗi sau tua đến đúng khung và dừng ở hai đầu', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', {name: 'Video khảo sát', exact: true}).click();
  const previous = page.getByRole('button', {name: 'Lỗi trước', exact: true});
  const next = page.getByRole('button', {name: 'Lỗi sau', exact: true});
  const video = page.locator('video');
  async function checkFrame(second: number) {
    await expect.poll(() => video.evaluate(element => element.currentTime)).toBeCloseTo(second);
    await expect.poll(() => video.evaluate(element => element.paused)).toBe(true);
    await expect(page.getByRole('button', {name: new RegExp('Khung hình 0:' + String(second).padStart(2,'0'))})).toHaveAttribute('aria-pressed','true');
  }
  await expect(previous).toBeDisabled();
  await checkFrame(2);
  await next.click();
  await checkFrame(7);
  await next.click();
  await checkFrame(13);
  await expect(next).toBeDisabled();
  await previous.click();
  await checkFrame(7);
  await page.getByRole('button', {name: /Khung hình 0:02/}).click();
  await expect(previous).toBeDisabled();
});

test('Từ lịch mở clip đúng tuyến, thu gọn menu và quay lại', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', {name:'Thu gọn thanh điều hướng'}).click();
  await expect(page.getByRole('button', {name:'Mở rộng thanh điều hướng'})).toBeVisible();
  await page.getByRole('button', {name:/9:00 Khảo sát cơ sở/}).click();
  await expect(page.getByRole('heading', {name:'DJI_0162 · Kênh Đông'})).toBeVisible();
  await expect(page.getByRole('heading', {name:'Video khảo sát'})).toBeInViewport();
  await page.getByRole('button', {name:'Lỗi sau'}).click();
  await expect(page.getByRole('status')).toContainText('2/3');
  await page.getByRole('button', {name:'Quay lại'}).click();
  await expect(page.getByRole('heading', {name:'Lịch giám sát'})).toBeVisible();
});

test('Điện thoại mở nhiệm vụ từ danh sách và đóng menu bằng Escape', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  const menu = page.getByRole('button', {name:'Menu', exact:true});
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded','false');
  await page.getByRole('button', {name:/Khảo sát định kỳ/}).click();
  await expect(page.getByRole('heading', {name:'Khảo sát định kỳ'})).toBeInViewport();
  await expect(page.getByText('Chưa có video được nộp.')).toBeVisible();
});

test('Xem ảnh hồ sơ và đóng ảnh trước khi duyệt', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', {name:/Sửa mặt đường · đoạn 02/}).click();
  const zoom = page.getByRole('button', {name:'Phóng to ảnh minh chứng'});
  await zoom.click();
  const photo = page.getByRole('dialog', {name:'Ảnh minh chứng'});
  await expect(photo.getByRole('img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(photo).toBeHidden();
  await expect(zoom).toBeFocused();
  await expect(page.getByRole('button',{name:'Phê duyệt đề xuất'})).toBeEnabled();
});
