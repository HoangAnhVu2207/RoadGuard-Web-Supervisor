import {test,expect,type Page} from '@playwright/test';
import {attachStudio,demoAccounts,openSupervisor,studioOrigin,supOrigin} from '../tools/test-profile.mjs';
test('Docker · Sup tạo dự án, PM trình tuyến, Sup duyệt rồi PM giao Operator',async({context,page})=>{
 test.setTimeout(120000);
 const accounts=await demoAccounts();await attachStudio(context,accounts);await openSupervisor(page,accounts);
 const actor=await context.newPage();
 async function role(role:string,step:string,project=''){
   await actor.goto(studioOrigin+'/?'+new URLSearchParams({role,step,project}));
   await expect(actor.locator('#role-workflow')).toBeVisible({timeout:15000});
   await expect(actor.locator('#active-account')).toContainText(role);
   if(project&&role!=='OPERATOR')await expect(actor.locator('#project')).toHaveValue(project);
 }
 async function submit(form:string,match:string){
  const receipt=actor.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith(match),{timeout:75000});
  await actor.locator('#'+form+' button[type=submit]').click();
  const response=await receipt.catch(async()=>{throw Error(await actor.locator('#survey-status').innerText());});
  expect(response.status(),(await response.text()).slice(0,300)).toBeLessThan(300);
  return response.json();
 }
 await page.getByRole('link',{name:'Tạo dự án',exact:true}).click();
 const code='WEB-'+Date.now().toString(36).toUpperCase();
 await page.getByLabel('Tên dự án').fill('Kiểm thử tuyến '+code);
 await page.getByLabel('Mã dự án').fill(code);
 const pm=page.getByRole('option',{name:/pm-kenh-dong/i});await expect(pm).toHaveCount(1);
 await page.getByLabel('Quản lý dự án phụ trách').selectOption(await pm.getAttribute('value')||'');
 await page.getByLabel('Ngày bàn giao').fill('2026-01-01');
 await page.getByLabel('Ngày hết bảo hành').fill('2025-12-31');
 await page.getByLabel('PDF bàn giao').setInputFiles(process.env.RG_LOCAL_PDF || 'E:/RoadGuardTestsTemp/convergence-20261203/roadguard-anh02-unicode-sample.pdf');
 const received=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/v1/projects',{timeout:65000});
 void received.catch(()=>{});
 await page.getByRole('button',{name:'Lưu dự án'}).click();
 await expect(page.getByRole('alert')).toContainText('Ngày hết bảo hành');
 await page.getByLabel('Ngày hết bảo hành').fill('2028-01-01');
 await page.getByRole('button',{name:'Lưu dự án'}).click();
 const creation=await received.catch(async()=>{throw Error(await page.getByRole('alert').innerText({timeout:3000}));});
 expect(creation.status(),(await creation.text()).slice(0,300)).toBe(201);
 const {projectId}=await creation.json();
 await expect(page.getByRole('heading',{name:'Kiểm thử tuyến '+code})).toBeVisible();
 await page.reload();
 const pdf=page.getByRole('link',{name:'Xem PDF bàn giao'});
 await expect(pdf).toBeVisible();
 const stored=await page.request.get((await pdf.getAttribute('href'))!);
 expect(stored.status()).toBe(200);
 expect((await stored.body()).subarray(0,5).toString()).toBe('%PDF-');
 await role('PM','draft-route',projectId);
 await actor.locator('#route-code').fill('R-'+code);
 await actor.locator('#route-file').setInputFiles({name:'road.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify({type:'LineString',coordinates:[[106.1,10.1],[106.101,10.101],[106.102,10.1015]]}))});
 const {draftId}=await submit('draft-route','/submit');await expect(actor.locator('#survey-status')).toContainText('Đã gửi');
 await page.goto(supOrigin+'/#/'+projectId+'/geometry');await expect(page.getByText('Chờ giám sát duyệt',{exact:true})).toBeVisible();
 if(process.env.RG_PREPARE_ROUTE==='1'){
   console.log('LOCAL_PROJECT='+projectId+' DRAFT='+draftId+' SUP_REVIEW='+page.url());
   return;
 }
 await page.getByLabel('Ngày hiệu lực').fill('2026-12-05');await page.getByLabel('Lý do quyết định').fill('Kiểm thử luồng trình tuyến trên Docker');
 const approved=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/'+draftId+'/confirm'));
 await page.getByRole('button',{name:'Xác nhận tim tuyến'}).click();const res=await approved;
 expect(res.status(),(await res.text()).slice(0,350)).toBeLessThan(300);
 await page.reload();await expect(page.getByText('Đã xác nhận',{exact:true})).toBeVisible();
 await role('PM','publish-segments',projectId);await submit('publish-segments','/publish');
 await expect(actor.locator('#survey-status')).toContainText('Đã công bố');
 const operator=actor.locator('#eligible-operator option').filter({hasText:/operator-kenh-dong/i});await expect(operator).toHaveCount(1);
 await actor.locator('#eligible-operator').selectOption(await operator.getAttribute('value')||'');
 await submit('add-operator','/members');
 const member=actor.locator('#assigned-operator option').filter({hasText:/operator-kenh-dong/i});
 await expect(member).toHaveCount(1);await actor.locator('#assigned-operator').selectOption(await member.getAttribute('value')||'');
 const {id:task}=await submit('assign-survey','/survey-tasks');
 await role('OPERATOR','survey-operator',projectId);await actor.locator('#operator-task').selectOption(task);
 await expect(actor.locator('#operator-task')).toHaveValue(task);
 console.log('LOCAL_PROJECT='+projectId+' DRAFT='+draftId+' TASK='+task);
 await role('CREW','repair-studio');await actor.reload();await expect(actor.locator('#active-account')).toContainText('CREW');
 await page.reload();await expect(page.getByRole('heading',{name:'Tuyến và đoạn'})).toBeVisible();
});
