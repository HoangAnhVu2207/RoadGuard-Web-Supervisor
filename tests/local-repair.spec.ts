import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {attachStudio,demoAccounts,openStudioRole,openSupervisor,readSupervisor,studioOrigin,supOrigin,testProfile} from '../tools/test-profile.mjs';

const docker = testProfile.environment === 'docker';
const environmentLabel = docker ? 'Docker' : 'Ubuntu demo';

test(environmentLabel+' · PM xét AI → Crew đo và sửa → Sup xác nhận Normal',async({context,page},info)=>{
 const project=process.env.RG_LOCAL_PROJECT!,dataset=process.env.RG_LOCAL_DATASET!;
 test.skip(testProfile.name==='ubuntu'||!project||!dataset,'Cần môi trường thử có quyền ghi, dự án và dataset đã phân tích');
 test.setTimeout(12*60000);
 page.setDefaultTimeout(20000);
 const accounts=await demoAccounts();
 if(docker)await attachStudio(context,accounts);
 async function role(role:string,step:string){
 if(docker)await page.goto(studioOrigin+'/?'+new URLSearchParams({role,step,project}));
 else await openStudioRole(page,accounts,role,{step,project});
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
 const body=await res.json();
 const packageId=new URL(res.url()).pathname.match(/\/repair-packages\/([^/]+)\/items$/)?.[1];
 return packageId ? {...body,packageId} : body;
 }
 async function chooseCrew(selector:string){
 const field=panel.locator(selector);const row=field.locator('option').filter({hasText:/crew-kenh-dong-1/i});
 await expect(row).toHaveCount(1);const value=(await row.getAttribute('value'))!;await field.selectOption(value);
 }
 const resumeItem=process.env.RG_LOCAL_REPAIR_ITEM;
 const resumePack=process.env.RG_LOCAL_REPAIR_PACKAGE;
 expect(Boolean(resumePack)).toBe(Boolean(resumeItem));
 let file:{name:string;mimeType:string;buffer:Buffer},defect:string,measure:string,item:{id:string;packageId:string};
 async function get(path:string){return page.evaluate(async path=>{const response=await fetch(path);if(!response.ok)throw Error('GET HTTP '+response.status);return response.json();},path);}
 if(resumeItem && resumePack){
   await role('PM','repair-items');
   const current=await get('/studio/pm/api/v1/projects/'+project+'/repair-packages/'+resumePack+'/items/'+resumeItem);
   expect(current).toMatchObject({id:resumeItem,projectId:project,mode:'Normal'});
   defect=current.defectId;
   const tasks=await get('/studio/pm/api/v1/projects/'+project+'/field-inspection-tasks');
   const measurement=tasks.items.find((row:{defectId:string;purpose:string;status:string})=>row.defectId===defect&&row.purpose==='PreMeasurement'&&row.status==='Completed');
   expect(measurement?.latestSubmissionId).toBeTruthy();
   measure=measurement.id;
   file={name:'frame-test.jpg',mimeType:'image/jpeg',buffer:await readFile(process.env.RG_LOCAL_PHOTO||'E:/RoadGuardTestsTemp/studio-sup-fixtures/demo-ai-before.jpeg')};
   item={id:resumeItem,packageId:resumePack};
 }else{
 await role('PM','ai-workspace');
 const works=await get('/studio/pm/api/v1/projects/'+project+'/ai-videos?datasetId='+dataset);
 const job=works.items.find((w:any)=>w.state==='Ingested').jobId;
 await page.locator('#job').selectOption(job);
 const detection=process.env.RG_LOCAL_REPAIR_DETECTION;
 if(detection){
   expect(docker && /^[a-f0-9-]{36}$/i.test(detection)).toBe(true);
   const root='/studio/pm/api/v1/projects/'+project;
   const candidates=await get(root+'/ai-jobs/'+job+'/detections?offset=0&limit=12');
   const index=candidates.items.findIndex((row:{detectionId:string})=>row.detectionId===detection);
   expect(index,'Phát hiện cần có ở trang đầu của Studio').toBeGreaterThanOrEqual(0);
   const candidate=await get(root+'/ai-candidates/'+detection);
   expect(candidate).toMatchObject({projectId:project,detectionId:detection,mode:'REAL'});
   expect(candidate.disposition,'Phát hiện chưa được xử lý').toBeFalsy();
   expect(candidate.typeCode).not.toBe('REPAIR_PATCH');
   const selected=page.waitForResponse(response=>new URL(response.url()).pathname===root+'/ai-candidates/'+detection);
   void selected.catch(()=>{});
   await page.locator('.detection-card').nth(index).click();
   expect((await selected).ok()).toBe(true);
   await expect(page.locator('#candidate-decision')).toBeVisible();
 }else{
   await page.locator('.detection-card').filter({hasNotText:'Vết vá'}).first().click();
   await expect(page.locator('#candidate-decision:visible, #open-defect:visible')).toBeVisible();
 }
 const frame=page.locator('#frame');
 await expect(frame).toBeVisible();
 await expect.poll(()=>frame.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
 const jpeg=await page.locator('#frame').evaluate((img:HTMLImageElement)=>{const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext('2d')!.drawImage(img,0,0);return canvas.toDataURL('image/jpeg').split(',')[1];});
 file={name:'frame-test.jpg',mimeType:'image/jpeg',buffer:Buffer.from(jpeg,'base64')};
 if(await page.locator('#open-defect').isVisible()){
   defect=(await page.locator('#decision-status').innerText()).match(/[a-f0-9-]{36}/i)![0];
   await page.locator('#open-defect').click();
 }else{
   await page.locator('#candidate-severity').selectOption('MEDIUM');
   await page.locator('#candidate-reason').fill('Dữ liệu mô phỏng cho kiểm thử '+environmentLabel);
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
 measure=(await result('[data-measure] button[type=submit]','/field-inspection-tasks')).id;
 await start(measure);await capture('MEASUREMENT');
 await role('PM','repair-measurement');await panel.locator('[data-review] [name=task]').selectOption(measure);
 await result('[data-review] button','/reviews');
 const proposal=panel.locator('[data-propose]');await proposal.locator('[name=defect]').selectOption(defect);
 for(const [key,value] of Object.entries({plan:'Kiểm thử sửa chữa Normal',from:'0',to:'2',width:'1'}))await proposal.locator('[name='+key+']').fill(value);
 item=await result('[data-propose] button','/items');
 }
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
 console.log('LOCAL_DEFECT='+defect+' MEASUREMENT='+measure+' PACKAGE='+item.packageId+' ITEM='+item.id);
 const sup=await context.newPage();
 sup.setDefaultTimeout(20000);
 await openSupervisor(sup,accounts);
 await sup.goto(supOrigin+'/#/'+project+'/repairs');
 const itemPath='/api/v1/projects/'+project+'/repair-packages/'+item.packageId+'/items/'+item.id;
 const itemHref='#/'+project+'/repairs/'+item.packageId+'/'+item.id;
 await sup.locator('a[href="'+itemHref+'"]').click();
 async function savedState(state:string){
   const response=await readSupervisor(sup,itemPath);
   expect(response.status).toBe(200);
   const body=response.body;
   expect(body.id).toBe(item.id);
   if(state) expect(body.state).toBe(state);
   return body;
 }
 const entry=await savedState('');
 const checkBeforePhoto=process.env.RG_REQUIRE_BEFORE_REPAIR_PHOTO==='1' ||
   docker && ['AwaitingApproval','ReadyToAssign'].includes(entry.state);
 async function decide(action:string,button:string){
   await sup.getByLabel('Lý do quyết định').fill('Kiểm thử sửa chữa Normal trên '+environmentLabel);
   const receipt=sup.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/'+item.id+'/'+action),{timeout:20000});
   await sup.getByRole('button',{name:button,exact:true}).click();
   const res=await receipt;
   expect(res.status(),(await res.text()).slice(0,250)).toBeLessThan(300);
 }
 if(entry.state==='AwaitingApproval'){
   const preview=sup.getByRole('button',{name:/Minh chứng đo đạc/}).first();
   await preview.scrollIntoViewIfNeeded();
   await expect.poll(()=>preview.locator('img').evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
   await expect(sup.getByText('Số đo 5 mm')).toBeVisible();
   await sup.screenshot({path:info.outputPath('awaiting-approval.png'),fullPage:true});
   await decide('approve','Duyệt phương án sửa chữa');
 }
 if(['AwaitingApproval','ReadyToAssign'].includes(entry.state)){
 await savedState('ReadyToAssign');
 await expect(sup.getByTestId('repair-state')).toContainText('chờ phân công đội sửa chữa');
 await role('PM','repair-items');await panel.locator('[data-item]').selectOption(item.id);
 await chooseCrew('[data-assign] [name=crew]');await panel.locator('[data-assign] [name=due]').fill('2026-12-30T12:00');
 const assignment=await result('[data-assign] button','/assign');
 console.log('LOCAL_CREW_TASK='+assignment.taskId);
 await start(assignment.taskId);
 await capture('BEFORE');await result('[data-execute]','/execution-start');await result('[data-finish]','/execution-finish');await capture('AFTER');
 }
 if(entry.state!=='Confirmed'){
 if(entry.state!=='Reviewed'){
 await role('PM','repair-items');await panel.locator('[data-item]').selectOption(item.id);await result('[data-attempt-review] button','/attempts/reviews');
 }
 await savedState('Reviewed');
 await sup.reload();
 await expect(sup.getByRole('button',{name:/Minh chứng đo đạc trước sửa chữa/i})).toBeVisible();
 await expect(sup.getByRole('button',{name:/Sau sửa chữa/})).toBeVisible();
 await sup.screenshot({path:info.outputPath('reviewed.png'),fullPage:true});
 await decide('final-confirmation','Xác nhận hoàn tất sửa chữa');
 }
 await sup.reload();
 await expect(sup.getByTestId('repair-state')).toHaveText('Đã xác nhận hoàn tất');
 await savedState('Confirmed');
 const history=await readSupervisor(sup,itemPath+'/history');
 expect(history.status).toBe(200);
 const current=history.body;
 expect(current.item).toMatchObject({id:item.id,state:'Confirmed'});
 expect(current.decisions).toEqual(expect.arrayContaining([expect.objectContaining({result:'CONFIRMED'})]));
 expect(current.attemptReviews?.some((review:{current:boolean})=>review.current)).toBe(true);
 const intake=current.intakeSubmissions?.find((source:{effective:boolean})=>source.effective);
 expect(intake).toBeTruthy();
 const repaired=await readSupervisor(sup,itemPath+'/source-tasks/'+intake.taskId+'/submissions/'+intake.submissionId);
 expect(repaired.status).toBe(200);
 expect(repaired.body.evidence).toEqual(expect.arrayContaining([expect.objectContaining({purpose:'AFTER'})]));
 if(checkBeforePhoto){
   const before=repaired.body.evidence.find((photo:{purpose:string})=>photo.purpose==='BEFORE');
   const after=repaired.body.evidence.find((photo:{purpose:string})=>photo.purpose==='AFTER');
   expect(before,'Hồ sơ nộp phải liên kết ảnh Crew chụp trước sửa').toEqual(expect.objectContaining({fileId:expect.any(String)}));
   expect(before.fileId).not.toBe(after.fileId);
   expect(Date.parse(before.capturedAt)).toBeLessThanOrEqual(Date.parse(after.capturedAt));
   const beforeButton=sup.getByRole('button',{name:/^Trước sửa chữa/});
   await beforeButton.click();
   await expect.poll(()=>sup.getByRole('dialog').locator('img').evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
   await sup.keyboard.press('Escape');
   await expect(beforeButton).toBeFocused();
 }
 const after=sup.getByRole('button',{name:/Sau sửa chữa/});
 await after.click();
 await expect.poll(()=>sup.getByRole('dialog').locator('img').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
 await sup.keyboard.press('Escape');
 await expect(after).toBeFocused();
 await sup.screenshot({path:info.outputPath('confirmed.png'),fullPage:true});
 console.log('LOCAL_DEFECT='+defect+' MEASUREMENT='+measure+' PACKAGE='+item.packageId+' ITEM='+item.id+' STATE=Confirmed');
});
