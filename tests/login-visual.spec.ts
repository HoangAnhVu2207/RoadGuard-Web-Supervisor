import {expect,test} from '@playwright/test';

for(const width of [390,768,1440]) {
  test(`Màn đăng nhập tải ảnh và giữ nút chính trong tầm nhìn tại ${width} px`, async({page}, info) => {
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:'reduce'});
    const media: string[] = [];
    page.on('request', request => {
      if(request.resourceType()==='media') media.push(request.url());
    });
    await page.goto('/');
    const photo=page.locator('main picture img');
    await expect.poll(()=>photo.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
    const selected=await photo.evaluate((img:HTMLImageElement)=>new URL(img.currentSrc).pathname);
    expect(selected).toBe(width===390?'/media/survey-hero-compact.webp':'/media/survey-hero.webp');
    const submit=page.getByRole('button',{name:'Đăng nhập'});
    const photoBox = await photo.boundingBox();
    const formBox = await page.getByRole('form').boundingBox();
    expect(photoBox).not.toBeNull();
    expect(formBox).not.toBeNull();
    if (width === 1440) {
      expect(photoBox!.x + photoBox!.width).toBeLessThan(formBox!.x);
    } else {
      expect(formBox!.y + formBox!.height).toBeLessThan(photoBox!.y);
    }
    await expect(page.getByText('Dùng tài khoản Supervisor của hệ thống.')).toHaveCount(0);
    await expect(page.getByText('Máy chủ Ubuntu')).toHaveCount(0);
    await expect(submit).toBeInViewport();
    await expect(submit).toBeEnabled();
    const email=page.getByLabel('Email');
    await email.focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Mật khẩu', {exact:true})).toBeFocused();
    await page.keyboard.press('Tab');
    const visibility = page.getByRole('button', {name: 'Hiện mật khẩu'});
    await expect(visibility).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(submit).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(media).toEqual([]);
    await email.blur();
    await submit.blur();
    await page.screenshot({path:info.outputPath(`dang-nhap-${width}.png`)});
  });
}

for (const stage of ['login', 'session'] as const) {
  test('Hiển thị đúng bước xảy ra 401 khi ' + stage, async ({page}) => {
    const correlationId = '12345678-1234-4123-8123-123456789abc';
    await page.route('**/api/v1/auth/web/*', async route => {
      const endpoint = new URL(route.request().url()).pathname.split('/').at(-1);
      if (endpoint === 'csrf') {
        await route.fulfill({json: {requestToken: 'test-token'}});
      } else if (endpoint === 'login' && stage === 'session') {
        await route.fulfill({json: {}});
      } else {
        await route.fulfill({status: 401, json: {code: 'auth_unauthorized', correlationId}});
      }
    });

    await page.goto('/');
    await page.getByLabel('Email').fill('supervisor@example.test');
    await page.getByLabel('Mật khẩu', {exact: true}).fill('example password');
    await page.getByRole('button', {name: 'Đăng nhập', exact: true}).click();

    const alert = page.getByRole('alert');
    await expect(alert).toContainText(stage === 'login'
      ? 'Email hoặc mật khẩu chưa đúng'
      : 'Trình duyệt chưa mở được phiên');
    await expect(alert).not.toContainText('HTTP 401');
    await expect(alert).not.toContainText(correlationId);
  });
}

test('Có thể kiểm tra mật khẩu bằng bàn phím trước khi gửi', async ({page}) => {
  await page.goto('/');
  const password = page.getByLabel('Mật khẩu', {exact: true});
  await password.fill('example password');
  await page.getByRole('button', {name: 'Hiện mật khẩu'}).focus();
  await page.keyboard.press('Space');
  await expect(password).toHaveAttribute('type', 'text');
  await page.keyboard.press('Space');
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toHaveValue('example password');
});
