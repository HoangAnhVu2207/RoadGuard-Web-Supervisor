import {expect, test} from '@playwright/test';
import {createHash} from 'node:crypto';
import {openSupervisor, readSupervisor} from '../tools/test-profile.mjs';

const project = '72f84201-c001-4000-8000-000000000001';
const base = '/api/v1/projects/'+project;
const path = '/#/'+project+'/coverage';
const documentId = '51f983c7-8055-4fd5-92de-dfd8cf57a95d';
const fileId = '8b864629-a7a8-4dc1-ac62-f41ffb18cd25';
const uploadId = '0dfa646a-1601-4fa4-8d41-eeecd653b2e8';
const pdf = Buffer.from('%PDF-1.4\n% Playwright\n');
const checksumSha256 = createHash('sha256').update(pdf).digest('hex');

for (const inventoryEmpty of [false,true]) {
  test('Phạm vi tuyến · '+(inventoryEmpty ? 'thêm hồ sơ đầu tiên' : 'gắn PDF vào hồ sơ đủ điều kiện')+' · mock', async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.route('**/api/v1/auth/web/session',route=>route.fulfill({json:{
      user:{id:'coverage-supervisor',role:'SUPERVISOR',displayName:'Giám sát kiểm thử'},
    }}));
    await page.route('**/api/v1/auth/web/csrf',route=>route.fulfill({json:{requestToken:'coverage-test'}}));
    await page.route('**/api/v1/projects?*',route=>route.fulfill({json:{
      items:[{projectId:project,name:'Phạm vi kiểm thử',projectCode:'COVERAGE-TEST'}],
    }}));
    const title = inventoryEmpty ? 'Thêm hồ sơ bàn giao' : 'Gắn PDF bàn giao';
    const version = '1'.repeat(64);
    const readinessVersion = '2'.repeat(64);
    const nextVersion = '3'.repeat(64);
    const document = {id:documentId, documentNo:'T12-DOCKER', handoverDate:'2026-01-01', fileId:null,
      version:'bm90LXRoZS1hZ2dyZWdhdGU=', isMapped:false, canAttachFile:true};
    let completed = false;
    let attached = false;
    let readAfter = false;
    let uploadCreateCount = 0;
    const sent: {key:string; input:unknown}[] = [];
    const upload = '/api/v1/uploads/'+uploadId;
    const storedObject = 'https://coverage-storage.test/part';
    await page.route('**/api/v1/uploads',async route=>{
      expect(route.request().method()).toBe('POST');
      expect(route.request().postDataJSON()).toEqual({
        purpose:'DOCUMENT', projectId:project, targetId:project, mediaType:'application/pdf',
        fileName:'handover.pdf', sizeBytes:pdf.length, checksumSha256,
      });
      uploadCreateCount += 1;
      await route.fulfill({status:201,json:{id:uploadId,fileId}});
    });
    await page.route('**'+upload+'**',async route=>{
      const {pathname} = new URL(route.request().url());
      if (pathname.endsWith('/part-urls')) {
        expect(route.request().postDataJSON()).toEqual({partNumbers:[1]});
        return route.fulfill({json:{parts:[{partNumber:1,url:storedObject}]}});
      }
      if (pathname.endsWith('/complete')) {
        expect(route.request().headers()['if-match']).toBe('"upload-version"');
        expect(route.request().postDataJSON()).toEqual({checksumSha256, parts:[{partNumber:1,eTag:'"storage-tag"'}]});
        completed = true;
        return route.fulfill({json:{id:uploadId,fileId,status:'VERIFYING'}});
      }
      return route.fulfill({json:{id:uploadId,fileId,status:completed?'VERIFIED':'PENDING',
        partSizeBytes:1024,version:'upload-version'}});
    });
    await page.route(storedObject,async route=>{
      expect(route.request().method()).toBe('PUT');
      expect(route.request().postDataBuffer()).toEqual(pdf);
      await route.fulfill({status:200,headers:{etag:'"storage-tag"','access-control-allow-origin':'*',
        'access-control-expose-headers':'etag'}});
    });
    const source = {id:documentId,fileId,kind:'HANDOVER',version:'4'.repeat(64),from:document.handoverDate,
      provenance:'SOURCE_NOT_EXTERNALLY_VERIFIED'};
    const coverage = () => ({projectId:project,scopes:[],sources:attached?[source]:[],history:[],
      version:attached?nextVersion:completed?readinessVersion:version});
    await page.route('**'+base+'/road-coverage',route=>route.fulfill({json:coverage()}));
    await page.route('**'+base+'/handover-documents',async route=>{
      const request = route.request();
      if (request.method()==='GET') {
        readAfter ||= attached;
        return route.fulfill({json:{projectId:project,items:attached?[{...document,fileId,canAttachFile:false}]
          :inventoryEmpty?[]:[document]}});
      }
      const input = request.postDataJSON();
      expect(input).toEqual(inventoryEmpty ? {fileId,documentNo:document.documentNo,handoverDate:document.handoverDate}
        : {fileId,handoverDocumentId:documentId});
      expect(completed).toBe(true);
      expect(request.headers()['if-match']).toBe('"'+readinessVersion+'"');
      expect(request.headers()['x-csrf-token']).toBeTruthy();
      const key = request.headers()['idempotency-key'];
      expect(key).toBeTruthy();
      sent.push({key,input});
      attached = true;
      if (sent.length===1) return route.abort('connectionreset');
      return route.fulfill({json:coverage()});
    });

    await page.goto(path);
    const maintenanceTitle = 'Thêm PDF căn cứ bảo trì';
    const maintenanceSummary = page.locator('summary').filter({hasText:maintenanceTitle});
    const maintenanceSubmit = page.getByRole('button',{name:maintenanceTitle,exact:true});
    await maintenanceSummary.click();
    await expect(maintenanceSubmit).toBeEnabled();
    await page.locator('summary').filter({hasText:new RegExp('^'+title+'$')}).click();
    if (inventoryEmpty) {
      await page.getByLabel('Số hồ sơ').fill(document.documentNo);
      await page.getByLabel('Ngày bàn giao').fill(document.handoverDate);
    }
    await page.getByLabel('PDF bàn giao').setInputFiles({name:'handover.pdf',mimeType:'application/pdf',buffer:pdf});
    await page.getByRole('button',{name:title,exact:true}).click();
    const retry = page.getByRole('button',{name:'Kiểm tra lại PDF'});
    await expect(retry).toBeVisible();
    await expect(maintenanceSubmit).toBeDisabled();
    await retry.click();
    await expect.poll(()=>sent.length).toBe(2);
    expect(sent[1]).toEqual(sent[0]);
    expect(uploadCreateCount).toBe(1);
    await expect(page.getByText('Đã gắn và đọc lại PDF bàn giao.')).toBeVisible();
    expect(readAfter).toBe(true);
    await expect(page.getByRole('link',{name:'Xem PDF bàn giao'})).toHaveAttribute('href','/api/v1/files/'+fileId+'/content');
    await expect(page.locator('summary').filter({hasText:new RegExp('^'+title+'$')})).toHaveCount(0);
    await maintenanceSummary.click();
    await expect(maintenanceSubmit).toBeEnabled();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}

test('Phạm vi tuyến · đọc nghĩa vụ và hồ sơ PDF liên kết trong Docker',async ({page})=>{
  const fixture = process.env.RG_T12_COVERAGE_PROJECT;
  const obligation = process.env.RG_T12_COVERAGE_OBLIGATION;
  test.skip(!fixture || !obligation,'Cần dự án Docker có nghĩa vụ và hồ sơ PDF đã liên kết.');
  const fixturePath = '/api/v1/projects/'+fixture;
  await openSupervisor(page);
  const [coverage,inventory] = await Promise.all([
    readSupervisor(page,fixturePath+'/road-coverage'), readSupervisor(page,fixturePath+'/handover-documents'),
  ]);
  expect(coverage.status).toBe(200);
  expect(coverage.headers.etag).toBe('"'+coverage.body.version+'"');
  expect(inventory.status).toBe(200);
  expect(coverage.body.scopes).toContainEqual(expect.objectContaining({
    obligationId:obligation,
  }));
  const linked = inventory.body.items.find((item:{fileId:string})=>item.fileId);
  expect(linked.canAttachFile).toBe(false);
  await page.goto('/#/'+fixture+'/coverage');
  await expect(page.getByRole('heading',{name:'Phạm vi tuyến',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Nghĩa vụ theo đoạn'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Xem PDF bàn giao'})).toHaveAttribute('href','/api/v1/files/'+linked.fileId+'/content');
  await expect(page.locator('summary').filter({hasText:'Gắn PDF bàn giao'})).toHaveCount(0);
});
