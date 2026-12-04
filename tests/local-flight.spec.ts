import {test,expect} from '@playwright/test';
import {attachStudio,demoAccounts,studioOrigin,supOrigin,openSupervisor} from '../tools/test-profile.mjs';
test('Docker · Operator nộp DJI → kết quả AI thật trên Web Sup',async({context,page})=>{
 const {RG_LOCAL_PROJECT:project,RG_LOCAL_TASK:task,RG_LOCAL_DATASET:existingDataset}=process.env;
 test.skip(!project||(!task&&!existingDataset),'Cần dự án và nhiệm vụ hoặc dataset Docker được chọn');
 test.setTimeout(25*60000);
 const accounts=await demoAccounts();
 let dataset=existingDataset;
 if(!dataset){
   await attachStudio(context,accounts);
   await page.goto(studioOrigin+'/?'+new URLSearchParams({role:'OPERATOR',step:'survey-operator',project:project!}));
   await page.locator('#operator-task').selectOption(task!);
   const accept=page.locator('#accept-task');
   await expect(accept).toBeEnabled();
   await accept.click();
   const drone=page.locator('#flight-drone option').nth(1);
   await drone.waitFor({state:'attached'});
   await page.locator('#flight-drone').selectOption(await drone.getAttribute('value')||'');
   await page.locator('#recorded-at').fill(process.env.RG_LOCAL_RECORDED_AT||'2026-11-11T15:00');
   await page.locator('#video-file').setInputFiles(process.env.RG_LOCAL_VIDEO||'D:/RoadGuard-AI-LocalTest/DJI_0162-test-3-parts/DJI_0162_part1.mp4');
   const submitted=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/'+task+'/datasets'),{timeout:5*60000});
   await page.locator('#submit-flight button[type=submit]').click();
   const res=await submitted.catch(async()=>{throw Error(await page.locator('#survey-status').innerText());});
   expect(res.status(),(await res.text()).slice(0,300)).toBeLessThan(300);
   dataset=(await res.json()).id;
 }
 expect(dataset).toMatch(/^[0-9a-f-]{36}$/i);
 console.log('LOCAL_DATASET='+dataset);
 const sup=await context.newPage();await openSupervisor(sup,accounts);
 const endpoint='/api/v1/projects/'+project+'/ai-videos?datasetId='+dataset;
 let job='',work='';
 await expect(async()=>{
 const result=await sup.request.get(supOrigin+endpoint);
 expect(result.ok()).toBe(true);
 const current=(await result.json()).items[0];
 if(current?.state==='Failed')throw Error('AI '+current.failureCode);
 expect(current?.state).toBe('Ingested');job=current.jobId;work=current.workId;
 }).toPass({intervals:[3000,5000,10000],timeout:18*60000});
 await sup.goto(supOrigin+'/#/'+project+'/dataset/'+dataset);
 await sup.getByRole('link',{name:/Xem lượt phân tích/}).first().click();
 const frame=sup.getByRole('img',{name:'Ảnh phát hiện AI'});
 await expect.poll(()=>frame.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
 console.log('LOCAL_JOB='+job+' WORK='+work);
});
