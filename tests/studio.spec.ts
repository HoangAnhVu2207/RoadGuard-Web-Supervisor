import {test,expect,type Page} from '@playwright/test';
import {existsSync} from 'node:fs';
function required(name:string){const value=process.env['RG_E2E_'+name];if(!value)throw Error('Thiếu RG_E2E_'+name);return value}
async function signIn(page:Page,role:'OPERATOR'|'PM',email:string,password:string){
 await page.locator('[data-studio-role="'+role+'"]').click();
 await page.locator('#email').fill(email);await page.locator('#password').fill(password);
 await page.locator('#login button[type=submit]').click();
 await expect(page.locator('#active-account')).toContainText(role,{timeout:30000});
}
test('Operator nộp clip → PM mở đúng job và kết quả AI',async({page})=>{
 const task=required('TASK'),project=required('PROJECT'),drone=required('DRONE'),recorded=required('RECORDED_AT');
 const opMail=required('OP_EMAIL'),opPwd=required('OP_PASSWORD'),pmMail=required('PM_EMAIL'),pmPwd=required('PM_PASSWORD');
 const video=process.env.RG_E2E_VIDEO||'D:/RoadGuard-AI-LocalTest/DJI_0162-test-3-parts/DJI_0162_part1.mp4';
 if(!existsSync(video))throw Error('Không tìm thấy clip thử');
 await page.goto('/');await signIn(page,'OPERATOR',opMail,opPwd);
 const taskRead=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/survey-tasks/'+task)&&r.request().method()==='GET'&&r.ok());
 await page.locator('#operator-task').selectOption(task);const facts=await (await taskRead).json();
 expect(facts.projectId).toBe(project);expect(['NEW_ASSIGNED','REASSIGNED','ACCEPTED','IN_PROGRESS']).toContain(facts.status);
 if(['NEW_ASSIGNED','REASSIGNED'].includes(facts.status))await page.locator('#accept-task').click();
 await page.locator('#flight-drone').selectOption(drone);await page.locator('#recorded-at').fill(recorded);
 await page.locator('#video-file').setInputFiles(video);
 const receipt=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/survey-tasks/'+task+'/datasets'),{timeout:30*60_000});
 await page.locator('#submit-flight button[type=submit]').click();const submitted=await receipt;expect(submitted.ok()).toBeTruthy();const dataset=await submitted.json();expect(dataset.id).toBeTruthy();
 await expect(page.locator('#survey-status')).toContainText('Đã nộp video',{timeout:30000});
 await signIn(page,'PM',pmMail,pmPwd);await page.locator('#project').selectOption(project);
 let jobId='';
 await expect(async()=>{
  const discovery=page.waitForResponse(r=>{const u=new URL(r.url());return u.pathname.endsWith('/projects/'+project+'/ai-videos')&&u.searchParams.get('datasetId')===dataset.id},{timeout:15000});
  await page.locator('#reload-jobs').click();const result=await discovery;expect(result.ok()).toBeTruthy();
  const {items}=await result.json();const work=items.find((w:{state:string})=>w.state==='Ingested');expect(work).toBeTruthy();jobId=work.jobId;
 }).toPass({timeout:14*60_000,intervals:[5000,10000,15000]});
 const detections=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/ai-jobs/'+jobId+'/detections')&&r.ok());
 await page.locator('#job').selectOption(jobId);const data=await (await detections).json();
 expect(Array.isArray(data.items)).toBe(true);await expect(page.locator('#results')).toBeVisible();
 if(data.items.length){await page.locator('.detection-card').first().click();await expect(page.getByRole('dialog').first()).toBeVisible()}
});
