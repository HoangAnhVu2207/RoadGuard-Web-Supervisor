import {expect,test} from '@playwright/test';
import {demoAccounts,openSupervisor} from '../tools/test-profile.mjs';

const project='5fa9fc6f-15a6-4701-8da5-15338c6440f2';
const pack='6f42026b-299b-4432-9f1f-8776414f1e6a';
const item='505901f2-3046-4748-85ec-aababa462a86';
const file='12345678-1000-4000-8000-123456789aaa';
const exportId='12345678-1000-4000-8000-123456789abc';
const snapshotId='12345678-1000-4000-8000-123456789abd';
const root='/api/v1/projects/'+project;
const exportRoot=root+'/exports';
const path='/#/'+project;
const metric='repairItemsByStatus';
const digest='a'.repeat(64);
const january={from:'2024-01-01',to:'2024-01-02'};
const readAt='2026-12-05T00:00:00Z';
const available={availability:'AVAILABLE',reasonCodes:[]};

test('Báo cáo dùng cùng kỳ cho tổng hợp, bảng và timeline',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const calls: URL[]=[];
  await page.route('**'+root+'/reports/*',async route=>{
    const url=new URL(route.request().url());
    calls.push(url);
    if(url.pathname.endsWith('/summary')) return route.fulfill({json:{projectId:project,readAt,warnings:[],metrics:[
      {code:metric,dimensions:{status:'CONFIRMED'},value:1,unit:'count',periodApplicable:false,reasonCodes:[],availability:'AVAILABLE'},
    ]}});
    if(url.pathname.endsWith('/items')) return route.fulfill({json:{metric,readAt,availability:available,items:url.searchParams.has('from')?[]:[
      {id:item,type:'RepairItem',metric,version:'v1',status:'CONFIRMED'},
    ]}});
    return route.fulfill({json:{items:[],readAt,availability:available}});
  });
  await openSupervisor(page,await demoAccounts());
  await page.goto(path+'/reports');
  await page.getByRole('button',{name:'Đối chiếu Hạng mục sửa chữa'}).click();
  await expect(page.getByRole('link',{name:'Mở hạng mục sửa chữa'})).toHaveAttribute('href',path.slice(1)+'/repairs/'+pack+'/'+item);
  await page.getByLabel('Từ ngày').fill(january.from);
  await page.getByRole('button',{name:'Lọc báo cáo'}).click();
  await expect(page.getByText('Chọn cả ngày bắt đầu và ngày kết thúc.')).toBeVisible();
  await page.getByLabel('Đến ngày').fill(january.to);
  await page.getByRole('button',{name:'Lọc báo cáo'}).click();
  await expect(page.getByText('Chưa có mục trong kỳ đã chọn.')).toBeVisible();
  await page.getByRole('button',{name:'Lịch sử dự án'}).click();
  await expect(page.getByText('Chưa có sự kiện trong kỳ đã chọn.')).toBeVisible();
  for(const endpoint of ['summary','items','timeline']){
    const query=calls.filter(url=>url.pathname.endsWith('/'+endpoint)).at(-1)?.searchParams;
    expect(query?.get('from')).toBe('2023-12-31T17:00:00.000Z');
    expect(query?.get('to')).toBe('2024-01-02T16:59:59.999Z');
  }
  await page.getByRole('button',{name:'Đặt lại bộ lọc'}).click();
  await expect(page.getByLabel('Từ ngày')).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});

test('Tệp PDF chỉ hiện sau khi đọc đúng danh mục, báo lỗi nội dung và tải lại',async({page})=>{
  const result={id:exportId,projectId:project,snapshotId,snapshotHash:digest,kind:'DOSSIER',format:'PDF',
    status:'QUEUED',completeness:'COMPLETE',missingSections:[],createdAt:readAt,expiresAt:'2099-01-01T00:00:00Z'};
  let reads=0;
  let manifestReads=0;
  let contentReads=0;
  const content=exportRoot+'/'+exportId+'/content';
  await page.route('**'+exportRoot,async route=>{
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({kind:'DOSSIER',format:'PDF',repairItemIds:[item]});
    expect(route.request().headers()['idempotency-key']).toBeTruthy();
    return route.fulfill({status:202,json:result});
  });
  await page.route('**'+exportRoot+'/'+exportId,route=>route.fulfill({json:{...result,status:++reads<2?'QUEUED':'SUCCEEDED'}}));
  await page.route('**'+exportRoot+'/'+exportId+'/manifest',route=>route.fulfill({json:{
    projectId:project,snapshotId,snapshotHash:++manifestReads===1?'b'.repeat(64):digest,kind:'DOSSIER',format:'PDF',snapshotAt:readAt,
    filters:{repairItemIds:[item]},sourceRevisions:[{id:item,kind:'RepairItem',version:'v1'}],files:[],sections:[],
  }}));
  await page.route('**'+content,route=>++contentReads===1?route.fulfill({status:503,json:{code:'export_storage_unavailable'}}):
    route.fulfill({status:200,contentType:'application/pdf',body:'%PDF-1.7\n%%EOF'}));
  await openSupervisor(page,await demoAccounts());
  await page.goto(path+'/repairs/'+pack+'/'+item);
  await page.getByRole('button',{name:'Tạo bản PDF'}).click();
  await expect(page.getByText('Đang xếp hàng')).toBeVisible();
  const download=page.getByRole('link',{name:'Tải PDF'});
  await expect(page.getByText('Danh mục không khớp với tệp xuất đã chọn.')).toBeVisible();
  await expect(download).toHaveCount(0);
  await page.getByRole('button',{name:'Thử tải lại'}).click({timeout:5_000});
  await expect(download).toHaveAttribute('href',content);
  await download.click();
  await expect(page.getByRole('alert').getByText('Chưa lấy được nội dung tệp.')).toBeVisible();
  await download.focus();
  const event=page.waitForEvent('download');
  await page.keyboard.press('Enter');
  expect((await event).suggestedFilename()).toMatch(/\.pdf$/);
});

test('Lịch sử dùng trạng thái đã đọc lại và mở đúng tệp lưu giữ trong dự án',async({page})=>{
  const result={id:exportId,projectId:project,snapshotId,snapshotHash:digest,kind:'DOSSIER',format:'PDF',
    status:'QUEUED',completeness:'COMPLETE',missingSections:[],createdAt:readAt,expiresAt:'2099-01-01T00:00:00Z'};
  const failed='12355678-1000-4000-8000-123456789abe';
  await page.route('**'+exportRoot+'?*',route=>route.fulfill({json:{items:[result,{...result,id:failed,status:'FAILED'}]}}));
  await page.route('**'+exportRoot+'/'+exportId,route=>route.fulfill({json:{...result,status:'SUCCEEDED'}}));
  await page.route('**'+exportRoot+'/'+failed,route=>route.fulfill({json:{...result,id:failed,status:'FAILED',errorCode:'export_storage_unavailable'}}));
  await page.route('**'+exportRoot+'/'+exportId+'/manifest',route=>route.fulfill({json:{
    projectId:project,snapshotId,snapshotHash:digest,kind:'DOSSIER',format:'PDF',snapshotAt:readAt,
    filters:{},sourceRevisions:[],files:[{fileId:file,sha256:digest,included:true,mediaType:'image/jpeg'}],sections:[],
  }}));
  await page.route('**'+root+'/retention/files/'+file,route=>route.fulfill({json:{
    fileId:file,inventoryComplete:true,basisVersion:'none',inventoryVersion:digest,applicableObligations:[],inventoryReasonCodes:[],
    activeHoldCount:0,evaluation:{fileId:file,eligibility:'WAITING_RETENTION_BASIS',reasonCodes:[],isCurrent:true},
  }}));
  await openSupervisor(page,await demoAccounts());
  await page.goto(path+'/reports');
  await page.getByText('Tệp đã xuất',{exact:true}).click();
  await expect(page.getByText('Đang xếp hàng',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Xem tệp #'+exportId.slice(0,4),exact:true}).click();
  await expect(page.getByRole('link',{name:'Tải PDF'})).toBeVisible();
  await expect(page.getByText('Đang xếp hàng',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Xem tệp #'+failed.slice(0,4),exact:true}).click();
  await expect(page.getByText('Kho tệp đang gián đoạn',{exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Tải PDF'})).toHaveCount(0);
  await page.getByRole('button',{name:'Xem tệp #'+exportId.slice(0,4),exact:true}).click();
  await page.getByText('Hồ sơ và tệp nguồn',{exact:true}).click();
  const readback=page.waitForResponse(response=>new URL(response.url()).pathname===root+'/retention/files/'+file);
  await page.getByRole('link',{name:'Tra lưu giữ',exact:true}).click();
  expect((await readback).status()).toBe(200);
  await expect(page.getByRole('region',{name:'Tình trạng lưu giữ tệp'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Lưu giữ tệp dự án'})).toBeFocused();
  await expect(page.getByLabel('Mã tệp',{exact:true})).toHaveValue(file);
});
