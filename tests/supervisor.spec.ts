import {test,expect} from '@playwright/test';
import {openModule} from '../tools/test-profile.mjs';

async function openWorkspace(page:import('@playwright/test').Page, projectId?:string){
  await page.goto('/');
  await page.getByLabel('Email').fill(process.env.RG_SUP_EMAIL!);
  await page.getByLabel('Mật khẩu', {exact:true}).fill(process.env.RG_SUP_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập'}).click();
  await expect(page.getByRole('heading',{name:'Lịch giám sát'})).toBeVisible();
  const project=page.getByRole('combobox',{name:'Dự án'});
  if(projectId){await project.selectOption(projectId);return;}
  if(process.env.RG_SUP_ENV==='ubuntu'){await expect(project).not.toHaveValue('');return;}
  const fixture=project.locator('option').filter({hasText:'Duong Kenh Dong · DKD'});
  await project.selectOption(await fixture.getAttribute('value')||'');
}
test('Dự án → lịch tuần → nhiệm vụ thật → tải lại → quay về',async({page})=>{
  await openWorkspace(page,process.env.RG_SUP_SCHEDULE_PROJECT);
  const entry=page.getByTestId('survey-task').first();
  await expect(entry).toBeVisible({timeout:12000});const link=await entry.getAttribute('href');
  await entry.click();await expect(page).toHaveURL(new RegExp(link!.slice(1)+'$'));
  await expect(page.getByText('Mã nhiệm vụ',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button',{name:'Sao chép mã nhiệm vụ #'+link!.split('/').pop()!.slice(0,4)})).toBeVisible();
  await page.goBack();await expect(page.getByRole('combobox',{name:'Dự án'})).toBeVisible();
  await page.getByRole('button',{name:'Đăng xuất'}).click();
});
test('Từ nhiệm vụ đến dataset, ảnh lỗi AI và chuyển phát hiện',async({page})=>{
  await openWorkspace(page,process.env.RG_SUP_AI_PROJECT);
  if(process.env.RG_SUP_AI_DATASET){
    const project=await page.getByRole('combobox',{name:'Dự án'}).inputValue();
    await page.goto('/#/'+project+'/dataset/'+process.env.RG_SUP_AI_DATASET);
  }else{
    await page.getByTestId('survey-task').first().click();await page.getByTestId('dataset').first().click();
  }
  await page.getByRole('link',{name:/Xem lượt phân tích/}).first().click();
  await expect(page.getByTestId('detection-gps')).toBeVisible();
  const openMap=page.getByRole('button',{name:'Xem vị trí thiết bị bay trên bản đồ'});
  if(await openMap.isVisible()){
    await openMap.click();
    const map=page.getByRole('region',{name:'Bản đồ vị trí thiết bị bay'});
    await expect(map).toHaveAttribute('data-ready','true',{timeout:20000});
    await expect(map.locator('.maplibregl-marker')).toBeVisible();
    await page.getByRole('button',{name:'Đóng bản đồ'}).click();
  }else{
    await expect(page.getByText(/Chưa có GPS|Không đọc được dữ liệu/)).toBeVisible();
  }
  const imageDialog=page.getByRole('dialog',{name:'Ảnh phát hiện AI'});
  const zoom=page.getByRole('button',{name:'Mở ảnh lớn'});
  await zoom.click();
  await expect(imageDialog).toBeVisible();
  const photo=imageDialog.getByRole('img',{name:'Ảnh phát hiện AI phóng lớn'});
  await expect.poll(()=>photo.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  const previousSource=await photo.getAttribute('data-detection');
  await page.keyboard.press('Escape');
  await expect(imageDialog).not.toBeVisible();
  await expect(zoom).toBeFocused();
  await expect(page.getByRole('button',{name:'Lỗi trước'})).toBeDisabled();
  const next=page.getByRole('button',{name:'Lỗi sau'});
  if(await next.isEnabled()){
    await next.click();
    await zoom.click();
    await expect(photo).not.toHaveAttribute('data-detection',previousSource!);
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button',{name:'Đăng xuất'}).click();
});
test('Đọc bản trình và chọn đoạn tuyến',async({page})=>{
 await openWorkspace(page,process.env.RG_SUP_GEOMETRY_PROJECT);
 await openModule(page,'Tuyến và đoạn','Kỹ thuật & hạ tầng tuyến');
 await expect(page.getByRole('heading',{name:'Tuyến và đoạn'})).toBeVisible();
 const map = page.getByRole('region',{name:'Bản đồ tim tuyến và đoạn đường'});
 const missingMap = page.getByText('Chưa có tọa độ WGS84.',{exact:true})
   .or(page.getByText('Tuyến đang dùng hình học minh họa.',{exact:true}));
 const first=page.getByRole('button',{name:/^Đoạn 1 ·/});await first.click();
 await expect(missingMap.or(map)).toBeVisible();
 if(await map.isVisible()){
   await expect(map).toHaveAttribute('data-ready','true',{timeout:20000});
   await expect(map).not.toHaveAttribute('data-segment','');
   await expect(page.getByRole('button',{name:'Toàn tuyến'})).toBeVisible();
 }
 await expect(first).toHaveAttribute('aria-pressed','true');
 await expect(page.getByRole('button',{name:'Chọn đoạn 1 trên thước'})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Đăng xuất'}).click();
});
for(const width of [1440,390]){
test('MapLibre vẽ tuyến và đánh dấu đoạn có tọa độ WGS84 ở '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:900});
  const spans=[[[106.700,10.740],[106.701,10.7408],[106.702,10.7408]],[[106.702,10.7408],[106.703,10.7405],[106.704,10.7399]]];
  const line={type:'LineString',coordinates:[...spans[0],...spans[1].slice(1)]};
  await page.route('**/api/v1/projects/**/versions/**/geometry',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,json:{...await response.json(),sampleOnly:false,wgs84Centerline:line}});
  });
  await page.route('**/api/v1/projects/**/geometry-package?*',async route=>{
    const response=await route.fetch();
    const data=await response.json();
    const segments=data.segmentSet.segments.map((segment:{sequence:number})=>
      ({...segment,wgs84Geometry:spans[segment.sequence-1]?{...line,coordinates:spans[segment.sequence-1]}:undefined}));
    await route.fulfill({response,json:{...data,route:{...data.route,sampleOnly:false,wgs84Centerline:line},segmentSet:{...data.segmentSet,segments}}});
  });
  await openWorkspace(page,process.env.RG_SUP_GEOMETRY_PROJECT);
  await openModule(page,'Tuyến và đoạn','Kỹ thuật & hạ tầng tuyến');
  const map=page.getByRole('region',{name:'Bản đồ tim tuyến và đoạn đường'});
  await expect(map).toHaveAttribute('data-ready','true',{timeout:20000});
  await expect(map.locator('canvas')).toBeVisible();
  await expect(map.getByRole('button',{name:'Phóng to bản đồ'})).toBeVisible();
  await expect(map).toHaveAttribute('data-outline-count','2');
  await expect(page.getByRole('button',{name:/^Đoạn 1 ·/})).toContainText(/Km \d+\+\d{3}/);
  await page.getByRole('button',{name:/^Đoạn 1 ·/}).click();
  await expect(map).not.toHaveAttribute('data-segment','');
  await map.evaluate(element=>window.scrollBy(0,element.getBoundingClientRect().top-110));
  await map.screenshot({path:test.info().outputPath('map.png'),animations:'disabled'});
  await page.getByRole('button',{name:'Toàn tuyến'}).click();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});
}
const email = process.env.RG_SUP_EMAIL;
const password = process.env.RG_SUP_PASSWORD;
test('Phiên Web Supervisor khôi phục được và đăng xuất', async ({page}) => {
  if (!email || !password) throw Error('Cần tài khoản Sup cho môi trường thử');
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', {exact:true}).fill(password);
  await page.getByRole('button', {name:'Đăng nhập'}).click();
  await expect(page.getByRole('heading',{name:'Lịch giám sát'})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading',{name:'Lịch giám sát'})).toBeVisible();
  await page.getByRole('button',{name:'Đăng xuất'}).click();
  await expect(page.getByLabel('Email')).toBeVisible();
});

for (const width of [1440, 390]) {
  test('Video xác nhận và khoanh đúng khung khi chuyển phát hiện ở '+width+'px', async ({page}) => {
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.route('**/api/v1/files/*/preview', async route => {
      const path=new URL(route.request().url()).pathname;
      await route.fulfill({json:{status:'READY',contentPath:path+'/content'}});
    });
    await page.route('**/api/v1/files/*/preview/content', async route => {
      const response=await route.fetch({url:new URL('/media/road.mp4',route.request().url()).href});
      await route.fulfill({response});
    });
    await page.route('**/api/v1/projects/**/ai-jobs/**/detections?*',async route=>{
      const response=await route.fetch();
      const data=await response.json();
      await route.fulfill({response,json:{...data,items:data.items.slice(0,2).map((item:object)=>({...item,typeCode:'POTHOLE'})),hasMore:false}});
    });
    const ordered: string[]=[];
    await page.route('**/api/v1/projects/**/ai-candidates/*',async route=>{
      const response=await route.fetch();
      const data=await response.json();
      if(!ordered.includes(data.detectionId))ordered.push(data.detectionId);
      await route.fulfill({response,json:{...data,typeCode:'POTHOLE',timestampMs:ordered.indexOf(data.detectionId)===0?0:959,
        boundingBox:{x:.2,y:.25,width:.3,height:.25}}});
    });
    await openWorkspace(page,process.env.RG_SUP_AI_PROJECT);
    if(process.env.RG_SUP_AI_DATASET){
      const project=await page.getByRole('combobox',{name:'Dự án'}).inputValue();
      await page.goto('/#/'+project+'/dataset/'+process.env.RG_SUP_AI_DATASET);
    }else{
      await page.getByTestId('survey-task').first().click();await page.getByTestId('dataset').first().click();
    }
    await page.getByRole('link',{name:/Xem lượt phân tích/}).first().click();
    const box=page.getByTestId('video-detection-box').locator('rect');
    const video=page.locator('video');
    await expect(box).toBeVisible({timeout:15000});
    await expect(page.getByRole('img',{name:'Ảnh phát hiện AI',exact:true})).toBeVisible();
    await expect(page.getByText('Ổ gà', {exact:true}).first()).toBeVisible();
    await expect(page.getByTestId('video-detection-label')).toContainText('Ổ gà');
    const drawing=await video.evaluate((element:HTMLVideoElement)=>{
      const bounds=element.getBoundingClientRect();
      const scale=Math.min(bounds.width/element.videoWidth,bounds.height/element.videoHeight);
      const width=scale*element.videoWidth,height=scale*element.videoHeight;
      return {x:bounds.left+(bounds.width-width)/2+width*.2,y:bounds.top+(bounds.height-height)/2+height*.25,
        width:width*.3,height:height*.25};
    });
    const actual=(await box.boundingBox())!;
    for(const key of ['x','y','width','height'] as const) expect(Math.abs(actual[key]-drawing[key])).toBeLessThan(2);
    const next=page.getByRole('button',{name:'Lỗi sau'});
    await next.click();
    await expect(box).toBeVisible();
    await expect.poll(()=>video.evaluate((element:HTMLVideoElement)=>element.currentTime)).toBeCloseTo(.9595,4);
    await video.evaluate((element:HTMLVideoElement)=>{element.currentTime=2;});
    await expect(box).toHaveCount(0);
    await page.getByRole('button',{name:'Về khung hình lỗi'}).click();
    await expect(box).toBeVisible();
    await video.evaluate((element:HTMLVideoElement)=>element.play());
    await expect(box).toHaveCount(0);
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
