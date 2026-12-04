import {readFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from '@playwright/test';

export const supOrigin='http://127.0.0.1:4177';
export const studioOrigin='https://localhost:8744';
const keys={SUPERVISOR:'supervisor-a', PM:'pm-kenh-dong', OPERATOR:'operator-kenh-dong', CREW:'crew-kenh-dong-1'};
export async function demoAccounts(){
 const path=process.env.RG_LOCAL_ACCOUNTS || 'E:/RoadGuardTestsTemp/convergence-20261203/demo-accounts.json';
 return JSON.parse(await readFile(path,'utf8'));
}
export async function attachStudio(context,accounts){
 await context.exposeBinding('roadguardTestSignIn',async({page,frame},role)=>{
   if(frame!==page.mainFrame()||new URL(frame.url()).origin!==studioOrigin||!Object.hasOwn(keys,role))return;
   const account=accounts.find(a=>a.key===keys[role]);
   if(!account)throw Error('Thiếu tài khoản demo cho '+role);
   // Bind the form to the expected origin, role and document immediately before filling.
   const filled=await frame.evaluate(({origin,role,email,password})=>{
     if(location.origin!==origin || document.querySelector('[data-studio-role][aria-pressed=true]')?.dataset.studioRole!==role)return false;
     const form=document.querySelector('#login');
     if(!form || form.querySelector('button').disabled)return false;
     form.elements.email.value=email;form.elements.password.value=password;form.requestSubmit();return true;
   },{origin:studioOrigin,role,email:account.email,password:account.password});
   return filled;
 });
}
export async function openSupervisor(page,accounts){
 await page.goto(supOrigin);
 const last=await page.evaluate(()=>localStorage.getItem('rg-last-view'));
 if(last && /^[a-f0-9-]{36}(\/(geometry|survey|field|plan|dataset|repairs)(\/[a-f0-9-]{36}){0,2})?$/i.test(last))await page.goto(supOrigin+'/#/'+last);
 const login=page.getByRole('button',{name:'Đăng nhập'});
 await Promise.race([page.getByRole('button',{name:'Đăng xuất'}).waitFor(),login.waitFor()]);
 if(await login.isVisible()){
   await page.waitForFunction(()=>!document.querySelector('form button')?.disabled);
   if(await login.isVisible()){
     const account=accounts.find(a=>a.key===keys.SUPERVISOR);
     await page.getByLabel('Email').fill(account.email);
     await page.getByLabel('Mật khẩu', {exact:true}).fill(account.password);
     await login.click();
   }
 }
 await page.getByRole('button',{name:'Đăng xuất'}).waitFor();
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const accounts=await demoAccounts();
 const profile=join(process.env.LOCALAPPDATA || homedir(),'RoadGuard','SupervisorDockerProfile');
 const context=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:false,viewport:null});
 try{
 await attachStudio(context,accounts);
 const page=context.pages()[0]||await context.newPage();
 await openSupervisor(page,accounts);
 await page.bringToFront();
 console.log('Web Sup Docker đã mở. Phiên thử dùng hồ sơ Chrome riêng trên máy này.');
 }catch(error){await context.close();throw error;}
}


export async function openModule(page,name,groupName){
  const mobile=page.getByRole('button',{name:'Mở điều hướng',exact:true});
  if(await mobile.isVisible()) await mobile.click();
  const group=page.getByRole('button',{name:groupName,exact:true});
  if(await group.getAttribute('aria-expanded')!=='true') await group.click();
  await page.getByRole('link',{name,exact:true}).click();
}
