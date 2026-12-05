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

const fixtureSupervisor = {id: '78e22197-985b-4f9f-b55a-6f13b3152c22', role: 'SUPERVISOR', displayName: 'Supervisor thử nghiệm'};

test('Phiên buộc đổi mật khẩu xác nhận lệnh rồi yêu cầu đăng nhập lại', async ({page}, info) => {
  const email = 'supervisor@example.test';
  const currentPassword = 'Temporary-example-1!';
  const newPassword = 'Changed-example-1!';
  let active = false;
  let passwordChanged = false;
  let workspaceRequested = false;
  let changes = 0;
  await page.route('**/api/preview-config', route => route.fulfill({
    json: {environment: 'docker', capabilities: {changeOwnPassword: true}},
  }));
  await page.route('**/api/v1/projects**', route => {
    workspaceRequested = true;
    return route.fulfill({json: {items: []}});
  });
  await page.route('**/api/v1/auth/web/*', async route => {
    const endpoint = new URL(route.request().url()).pathname.split('/').at(-1);
    if (endpoint === 'csrf') return route.fulfill({json: {requestToken: 'auth-csrf'}});
    if (endpoint === 'login') {
      expect(route.request().postDataJSON()).toEqual({email, password: passwordChanged ? newPassword : currentPassword});
      active = true;
    }
    return active
      ? route.fulfill({json: {user: fixtureSupervisor, mustChangePassword: !passwordChanged}})
      : route.fulfill({status: 401, json: {code: 'auth_session_revoked'}});
  });
  await page.route('**/api/v1/auth/change-password', async route => {
    changes++;
    const request = route.request();
    expect(request.method()).toBe('POST');
    expect(request.headers()['x-csrf-token']).toBe('auth-csrf');
    expect(request.headers()['idempotency-key']).toMatch(/^[\da-f-]{36}$/);
    expect(request.postDataJSON()).toEqual({currentPassword, newPassword});
    active = false;
    passwordChanged = true;
    await route.fulfill({status: 204});
  });

  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', {exact: true}).fill(currentPassword);
  await page.getByRole('button', {name: 'Đăng nhập', exact: true}).click();
  const gate = page.getByRole('heading', {name: 'Đổi mật khẩu bắt buộc'});
  await expect(gate).toBeVisible();
  await expect(gate).toBeFocused();
  await page.screenshot({path: info.outputPath('doi-mat-khau-1440.png')});

  await page.setViewportSize({width: 390, height: 844});
  await page.reload();
  await expect(gate).toBeVisible();
  const submit = page.getByRole('button', {name: 'Đổi mật khẩu', exact: true});
  await expect(submit).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({path: info.outputPath('doi-mat-khau-390.png')});

  await page.getByLabel('Mật khẩu hiện tại', {exact: true}).fill(currentPassword);
  await page.getByLabel('Mật khẩu mới', {exact: true}).fill(newPassword);
  const confirmation = page.getByLabel('Xác nhận mật khẩu mới');
  await confirmation.fill('Mismatch-example-1!');
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Mật khẩu xác nhận chưa khớp');
  expect(changes).toBe(0);
  expect(workspaceRequested).toBe(false);

  await confirmation.fill(newPassword);
  await submit.click();
  const confirmationStatus = page.getByRole('status');
  await expect(confirmationStatus).toContainText('Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới.');
  await expect(confirmationStatus).toBeFocused();
  await expect(page.getByLabel('Mật khẩu', {exact: true})).toBeEmpty();
  expect(changes).toBe(1);
  expect(workspaceRequested).toBe(false);

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', {exact: true}).fill(newPassword);
  await page.getByRole('button', {name: 'Đăng nhập', exact: true}).click();
  await expect.poll(() => workspaceRequested).toBe(true);
  await expect(gate).toHaveCount(0);
});

test('Phiên buộc đổi mật khẩu có thể đăng xuất khi môi trường chưa hỗ trợ đổi', async ({page}) => {
  let active = true;
  let changes = 0;
  await page.route('**/api/preview-config', route => route.fulfill({
    json: {environment: 'ubuntu', capabilities: {changeOwnPassword: false}},
  }));
  await page.route('**/api/v1/auth/web/*', async route => {
    const endpoint = new URL(route.request().url()).pathname.split('/').at(-1);
    if (endpoint === 'csrf') return route.fulfill({json: {requestToken: 'auth-csrf'}});
    if (endpoint === 'logout') {
      active = false;
      return route.fulfill({status: 204});
    }
    return active
      ? route.fulfill({json: {user: fixtureSupervisor, mustChangePassword: true}})
      : route.fulfill({status: 401, json: {code: 'auth_session_revoked'}});
  });
  await page.route('**/api/v1/auth/change-password', route => {
    changes++;
    return route.fulfill({status: 403});
  });

  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'Đổi mật khẩu bắt buộc'})).toBeVisible();
  await expect(page.getByText(/liên hệ quản trị viên/i)).toBeVisible();
  await expect(page.getByLabel('Mật khẩu mới', {exact: true})).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Đổi mật khẩu', exact: true})).toHaveCount(0);
  await page.getByRole('button', {name: 'Đăng xuất', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Đăng nhập', exact: true})).toBeVisible();
  expect(changes).toBe(0);
});
