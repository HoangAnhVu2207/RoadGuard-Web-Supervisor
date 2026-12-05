import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {test,expect,type Page} from '@playwright/test';
import {attachStudio,demoAccounts,openStudioRole,openSupervisor,readSupervisor,studioOrigin,supOrigin,testProfile} from '../tools/test-profile.mjs';
const demoVideo = 'E:/RoadGuardTestsTemp/studio-sup-fixtures/1123-doan-02-01.mp4';
const docker = testProfile.environment === 'docker';
const environmentLabel = docker ? 'Docker' : 'Ubuntu demo';

async function uploadFromAllowedOrigin(studio:Page, sup:Page) {
 const tags = new Map<number,string>();
 await studio.route(studioOrigin+'/local/upload-part',async route=>{
   const request=route.request();
   const signed=await request.headerValue('x-roadguard-part-url');
   const bytes=request.postDataBuffer();
   let url:URL;
   try { url=new URL(signed ?? ''); }
   catch { return route.fulfill({status:400}); }
   const partNumber=Number(url.searchParams.get('partNumber'));
   if(request.method()!=='PUT' || !bytes?.length || url.origin!=='https://roadguardsystem.tail79aea8.ts.net:8443' ||
      url.username || url.password || url.hash || !Number.isSafeInteger(partNumber) || partNumber<1 ||
      !url.searchParams.has('uploadId') || url.searchParams.get('X-Amz-SignedHeaders')!=='host' ||
      !url.searchParams.has('X-Amz-Signature')){
     return route.fulfill({status:400});
   }
   // Studio obtains the grant as Operator. Chrome sends its bytes from the storage CORS origin.
   const result=await sup.evaluate(async ({signed,body})=>{
     try {
       const response=await fetch(signed,{
         method:'PUT',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
         headers:{'Content-Type':'application/octet-stream'},body:Uint8Array.from(atob(body),character=>character.charCodeAt(0)),
         signal:AbortSignal.timeout(90_000),
       });
       return {status:response.status,etag:response.headers.get('ETag')};
     } catch {
       return {status:502,etag:null};
     }
   },{signed:url.href,body:bytes.toString('base64')}).catch(()=>({status:502,etag:null}));
   if(result.status!==200 || !result.etag){
     console.log('UBUNTU_CLIP_PART='+partNumber+' STORAGE_STATUS='+result.status+' BROWSER_ETAG=missing');
     return route.fulfill({status:result.status===403?403:502});
   }
   tags.set(partNumber,result.etag);
   return route.fulfill({status:200,headers:{ETag:result.etag}});
 });
 return tags;
}

function milliseconds(value:string) {
 const [hours,minutes,seconds] = value.replace(',','.').split(':').map(Number);
 return Math.round((3600*hours+60*minutes+seconds)*1000);
}

test(environmentLabel+' · Operator nộp DJI → kết quả AI thật trên Web Sup',async({context,page},info)=>{
 const {RG_LOCAL_PROJECT:project,RG_LOCAL_TASK:task,RG_LOCAL_DATASET:existingDataset}=process.env;
 test.skip(testProfile.name==='ubuntu'||!project||(!task&&!existingDataset),'Cần môi trường thử có quyền ghi và dự án, nhiệm vụ hoặc dataset được chọn');
 test.setTimeout(25*60000);
 page.setDefaultTimeout(15000);
 const accounts=await demoAccounts();
 const videoPath=process.env.RG_LOCAL_VIDEO || demoVideo;
 const srt=await readFile(process.env.RG_LOCAL_SRT || videoPath.replace(/\.[^.]+$/,'.srt'),'utf8');
 const expectedCues=[...srt.matchAll(/(\d\d:\d\d:\d\d,\d{3}) --> (\d\d:\d\d:\d\d,\d{3})[^\r\n]*\r?\n[^\r\n]*GPS\s*\(\s*([\d.-]+),\s*([\d.-]+)/g)].map(match=>({
   startMs:milliseconds(match[1]),endMs:milliseconds(match[2]),longitude:Number(match[3]),latitude:Number(match[4]),
 }));
 expect(expectedCues.length).toBeGreaterThan(0);
 const sup=await context.newPage();sup.setDefaultTimeout(15000);await openSupervisor(sup,accounts);
 let dataset=existingDataset;
 const verifiedUploads:Promise<{status:string;fileId:string}>[]=[];
 let clipTags:Map<number,string>|undefined;
 if(!dataset){
   if(docker){
     await attachStudio(context,accounts);
     await page.goto(studioOrigin+'/?'+new URLSearchParams({role:'OPERATOR',step:'survey-operator',project:project!}));
   }else{
     await openStudioRole(page,accounts,'OPERATOR',{step:'survey-operator'});
     clipTags=await uploadFromAllowedOrigin(page,sup);
     const completed=new Set<string>();
     page.on('response',response=>{
       if(!response.ok())return;
       const path=new URL(response.url()).pathname;
       const match=/^\/api\/v1\/uploads\/([a-f0-9-]{36})(\/complete)?$/i.exec(path);
       if(!match)return;
       if(match[2]&&response.request().method()==='POST')completed.add(match[1]);
       if(!match[2]&&response.request().method()==='GET'&&completed.has(match[1]))verifiedUploads.push(response.json());
     });
   }
   await page.locator('#operator-task').selectOption(task!);
   const accept=page.locator('#accept-task');
   await expect(accept).toBeEnabled();
   await accept.click();
   const drone=page.locator('#flight-drone option').nth(1);
   await drone.waitFor({state:'attached'});
   await page.locator('#flight-drone').selectOption(await drone.getAttribute('value')||'');
   await page.locator('#recorded-at').fill(process.env.RG_LOCAL_RECORDED_AT||'2026-11-11T15:00');
   await page.locator('#video-file').setInputFiles(videoPath);
   const submitted=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/'+task+'/datasets'),{timeout:5*60000});
   await page.locator('#submit-flight button[type=submit]').click();
   const res=await submitted.catch(async()=>{throw Error(await page.locator('#survey-status').innerText());});
   expect(res.status(),(await res.text()).slice(0,300)).toBeLessThan(300);
   dataset=(await res.json()).id;
   if(clipTags)expect(clipTags.size,'Số phần đã nhận ETag trong Chrome').toBeGreaterThan(0);
 }
 expect(dataset).toMatch(/^[0-9a-f-]{36}$/i);
 console.log('LOCAL_DATASET='+dataset);
 const root='/projects/'+project;
 const read=async(path:string)=>{
   const response=await readSupervisor(sup,'/api/v1'+path);
   expect(response.status,path).toBe(200);
   return response.body;
 };
 const submission=await read('/datasets/'+dataset);
 expect(submission).toMatchObject({id:dataset,projectId:project,integrityStatus:'PASSED'});
 if(task)expect(submission.surveyTaskId).toBe(task);
 const video=submission.sourceFiles.find((file:{purpose:string})=>file.purpose==='SURVEY_VIDEO');
 expect(video?.checksumSha256).toBe(createHash('sha256').update(await readFile(videoPath)).digest('hex'));
 if(clipTags){
   expect(await Promise.all(verifiedUploads)).toContainEqual(expect.objectContaining({status:'VERIFIED',fileId:video.fileId}));
   console.log('UBUNTU_CLIP='+video.fileId+' STATE=VERIFIED BROWSER_ETAG=read PART_COUNT='+clipTags.size+' ORIGIN='+supOrigin);
 }
 const deadline=Date.now()+18*60000;
 let work;
 do {
   work=(await read(root+'/ai-videos?datasetId='+dataset)).items.find((row:{sourceVideoFileId:string})=>row.sourceVideoFileId===video.fileId);
   if(work?.errorCode || work?.state==='Failed')throw Error('AI '+(work.errorCode||work.state));
   if(work?.state==='Ingested')break;
   await new Promise(resolve=>setTimeout(resolve,5000));
 } while(Date.now()<deadline);
 expect(work?.state).toBe('Ingested');
 const [job,detections,track]=await Promise.all([
   read('/processing-jobs/'+work.jobId),read(root+'/ai-jobs/'+work.jobId+'/detections?offset=0&limit=50'),
   read(root+'/ai-videos/'+work.workId+'/telemetry'),
 ]);
 expect(job).toMatchObject({id:work.jobId,status:'SUCCEEDED'});
 expect(detections).toMatchObject({jobId:work.jobId,attemptId:work.currentAttemptId});
 expect(track).toMatchObject({workId:work.workId,attemptId:work.currentAttemptId,sourceVideoFileId:video.fileId,
   measuredTelemetryStatus:'EMBEDDED_SRT',positionMeaning:'DRONE_REFERENCE_NOT_GROUND_LOCATION'});
 expect(track.intervals).toHaveLength(expectedCues.length);
 for(const [index,cue] of expectedCues.entries()){
   expect(track.intervals[index]).toMatchObject(cue);
   if(index>0) expect(track.intervals[index-1].endMs).toBe(cue.startMs);
 }
 const source=await read(root+'/ai-candidates/'+detections.items[0].detectionId);
 expect(source).toMatchObject({mode:'REAL',datasetVersionId:dataset,projectId:project,attemptId:work.currentAttemptId});
 const cue=expectedCues.find(c=>c.startMs<=source.timestampMs&&source.timestampMs<c.endMs);
 expect(cue,'Cue bao phủ đúng mốc thời gian của phát hiện').toBeDefined();
 const frameResult=await readSupervisor(sup,'/api/v1/files/'+source.frameFileId+'/content',{binary:true});
 expect(frameResult.status).toBe(200);
 expect(frameResult.body.sha256).toBe(source.frameSha256);
 await expect.poll(async()=>(await read('/files/'+video.fileId+'/preview')).status,{timeout:90000}).toBe('READY');
 const preview=await read('/files/'+video.fileId+'/preview');
 const range=await readSupervisor(sup,'/api/v1/files/'+video.fileId+'/preview/content',{binary:true,headers:{Range:'bytes=0-31'}});
 expect(range.status).toBe(206);
 expect(range.headers['content-range']).toBe('bytes 0-31/'+preview.sizeBytes);
 expect(range.body.size).toBe(32);
 await sup.goto(supOrigin+'/#/'+project+'/surveys/'+submission.surveyTaskId);
 await sup.locator('a[href="#/'+project+'/dataset/'+dataset+'"]').click();
 await sup.locator('a[href="#/'+project+'/dataset/'+dataset+'/'+work.workId+'"]').click();
 const frame=sup.getByRole('img',{name:'Ảnh phát hiện AI',exact:true});
 await frame.scrollIntoViewIfNeeded();
 await expect.poll(()=>frame.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
 await expect(sup.getByTestId('frame-detection-box')).toBeVisible();
 await expect(sup.getByTestId('detection-gps')).toHaveText(cue!.latitude.toFixed(6)+', '+cue!.longitude.toFixed(6));
 const player=sup.getByLabel('Video khảo sát',{exact:true});
 await expect.poll(()=>player.evaluate((video:HTMLVideoElement)=>[video.videoWidth,video.videoHeight])).toEqual([1920,1080]);
 await sup.screenshot({path:info.outputPath('ai-gps.png'),fullPage:true});
 await writeFile(info.outputPath('ai-gps.json'),JSON.stringify({project,dataset,task:submission.surveyTaskId,
   submittedAt:submission.submittedAt,work,job,preview,cue,frame:{detectionId:source.detectionId,timestampMs:source.timestampMs,
   fileId:source.frameFileId,sha256:source.frameSha256,boundingBox:source.boundingBox},cueCount:expectedCues.length},null,2));
 console.log('LOCAL_JOB='+work.jobId+' WORK='+work.workId+' ATTEMPT='+work.currentAttemptId+' DETECTION='+source.detectionId+' GPS='+cue!.latitude+','+cue!.longitude);
});
