import {test,expect} from '@playwright/test';
import {attachStudio,demoAccounts,studioOrigin,openSupervisor,supOrigin} from '../tools/test-profile.mjs';
test('Docker · PM xét AI → Crew đo và sửa → Sup xác nhận Normal',async({context,page})=>{
 const project=process.env.RG_LOCAL_PROJECT!,dataset=process.env.RG_LOCAL_DATASET!;
 test.skip(!project||!dataset,'Cần dự án và dataset Docker đã phân tích');test.setTimeout(12*60000);
 await attachStudio(context,await demoAccounts());
 async function role(role:string,step:string){
 await page.goto(studioOrigin+'/?'+new URLSearchParams({role,step,project}));
 await expect(page.locator('#project')).toHaveValue(project);
 await expect(page.locator('html')).toHaveAttribute('data-studio-busy','false');
 }
 const panel=page.locator('#repair-studio');
 async function result(button:string,path:string,timeout=15000){
 const response=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith(path),{timeout});
 await page.locator(button).click();
 const res=await response.catch(async()=>{throw Error(await panel.locator('[data-status]').innerText()+' · '+await page.locator('#decision-status').innerText());});
 expect(res.status(),(await res.text()).slice(0,340)).toBeLessThan(300);
 await expect.poll(()=>page.evaluate(()=>Boolean((window as any).repairStudio.busy))).toBe(false);
 return res.json();
 }
 async function chooseCrew(selector:string){
 const field=panel.locator(selector);const row=field.locator('option').filter({hasText:/crew-kenh-dong-1/i});
 await expect(row).toHaveCount(1);const value=(await row.getAttribute('value'))!;await field.selectOption(value);
 }
 await role('PM','ai-workspace');
 async function get(path:string){return page.evaluate(async path=>{const response=await fetch(path);if(!response.ok)throw Error('GET HTTP '+response.status);return response.json();},path);}
 const works=await get('/studio/pm/api/v1/projects/'+project+'/ai-videos?datasetId='+dataset);
 const job=works.items.find((w:any)=>w.state==='Ingested').jobId;
 await page.locator('#job').selectOption(job);
 const card=page.locator('.detection-card').filter({hasNotText:'Vết vá'}).first();
 await card.click();await expect(page.locator('#candidate-decision:visible, #open-defect:visible')).toBeVisible();
 await expect(page.locator('#frame')).toBeVisible();
 const jpeg=await page.locator('#frame').evaluate((img:HTMLImageElement)=>{const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext('2d')!.drawImage(img,0,0);return canvas.toDataURL('image/jpeg').split(',')[1];});
 const file={name:'frame-test.jpg',mimeType:'image/jpeg',buffer:Buffer.from(jpeg,'base64')};
 let defect:string;
 if(await page.locator('#open-defect').isVisible()){
   defect=(await page.locator('#decision-status').innerText()).match(/[a-f0-9-]{36}/i)![0];
   await page.locator('#open-defect').click();
 }else{
   await page.locator('#candidate-severity').selectOption('MEDIUM');await page.locator('#candidate-reason').fill('Dữ liệu mô phỏng cho kiểm thử Docker');
   defect=(await result('#candidate-decision button','/candidate-decisions')).defectId;
 }
 await expect(page.locator('#detail')).not.toBeVisible();
 const crewSelector='[data-measure] [name=crew]';
 if(!await panel.locator(crewSelector+' option').filter({hasText:/crew-kenh-dong-1/i}).count()){
 await chooseCrew('[data-add] select');await result('[data-add] button','/members');
 }
 await panel.locator('[data-measure] [name=defect]').selectOption(defect);
 // The saved AI decision already supplies the real survey source for pre-measurement.
 await chooseCrew(crewSelector);await panel.locator('[data-measure] [name=due]').fill('2026-12-30T12:00');
 const measure=(await result('[data-measure] button[type=submit]','/field-inspection-tasks')).id;
 async function capture(type:string){
 const form=panel.locator('[data-crew-capture]');await expect(form).toHaveAttribute('data-capture',type);
 await form.locator('[name=photo]').setInputFiles(file);await form.locator('[name=depth]').fill(type==='AFTER'?'1':'5');
 await form.locator('[name=chainage]').fill('1');
 await result('[data-capture-submit]',type==='BEFORE'?'/assessment':type==='AFTER'?'/attempts':'/submissions',110000);
 }
 async function start(id:string){
 await role('CREW','repair-studio');await panel.locator('[data-task]').selectOption(id);
 await result('[data-start]','/start');
 }
 await start(measure);await capture('MEASUREMENT');
 await role('PM','repair-measurement');await panel.locator('[data-review] [name=task]').selectOption(measure);
 await result('[data-review] button','/reviews');
 const proposal=panel.locator('[data-propose]');await proposal.locator('[name=defect]').selectOption(defect);
 for(const [key,value] of Object.entries({plan:'Kiểm thử sửa chữa Normal',from:'0',to:'2',width:'1'}))await proposal.locator('[name='+key+']').fill(value);
 const item=await result('[data-propose] button','/items');
 const sup=await context.newPage();
 await openSupervisor(sup,await demoAccounts());
 await sup.goto(supOrigin+'/#/'+project+'/repairs');
 await sup.getByRole('link').filter({hasText:item.id.slice(0,8)}).click();
 async function decide(action:string,button:string){
   await sup.getByLabel('Lý do quyết định').fill('Kiểm thử sửa chữa Normal trên Docker');
   const receipt=sup.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/'+item.id+'/'+action));
   await sup.getByRole('button',{name:button,exact:true}).click();
   const res=await receipt;
   expect(res.status(),(await res.text()).slice(0,250)).toBeLessThan(300);
 }
 await decide('approve','Duyệt phương án sửa chữa');
 await expect(sup.getByTestId('repair-state')).toContainText('chờ PM giao Crew');
 await role('PM','repair-items');await panel.locator('[data-item]').selectOption(item.id);
 await chooseCrew('[data-assign] [name=crew]');await panel.locator('[data-assign] [name=due]').fill('2026-12-30T12:00');
 const assignment=await result('[data-assign] button','/assign');await start(assignment.taskId);
 await capture('BEFORE');await result('[data-execute]','/execution-start');await result('[data-finish]','/execution-finish');await capture('AFTER');
 await role('PM','repair-items');await panel.locator('[data-item]').selectOption(item.id);await result('[data-attempt-review] button','/attempts/reviews');
 await sup.reload();
 await decide('final-confirmation','Xác nhận hoàn tất sửa chữa');
 await sup.reload();
 await expect(sup.getByTestId('repair-state')).toHaveText('Đã xác nhận hoàn tất');
 const photo=sup.getByRole('img',{name:/Minh chứng/}).first();
 await photo.scrollIntoViewIfNeeded();
 await expect.poll(()=>photo.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
 console.log('LOCAL_DEFECT='+defect+' MEASUREMENT='+measure+' ITEM='+item.id+' STATE=Confirmed');
});
