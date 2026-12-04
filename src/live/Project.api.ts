import {pages, request} from './http';
import {projectRoot} from './schedule';

type Upload = {id:string; fileId:string; status:string; version:string; partSizeBytes:number};
type ProjectFields = {name:string; code:string; primaryPmId:string; handoverDate:string; warrantyEndDate:string};
type Handover = {id:string; documentNo:string; handoverDate:string; fileId:string|null};

export const activeManagers = (signal:AbortSignal) => pages<{userId:string; displayName:string}>('/users?role=PM&status=ACTIVE', signal);
export const handovers = (project:string, signal:AbortSignal) => request<{items:Handover[]}>(projectRoot(project)+'/handover-documents', {signal});

export type ProjectUpload = {
  file:File; keys:Record<string,string>; session?:Upload; tags:{partNumber:number; eTag:string}[];
};

export async function writeCommand<T>(path:string, body:unknown, key:string, signal:AbortSignal, version?:string, method='POST') {
  const {requestToken} = await request<{requestToken:string}>('/auth/web/csrf', {signal});
  const headers = new Headers({'Content-Type':'application/json','X-CSRF-TOKEN':requestToken,'Idempotency-Key':key});
  if (version) headers.set('If-Match', '"' + version + '"');
  return request<T>(path, {method, headers, body:JSON.stringify(body), signal});
}

export async function createProject(fields:ProjectFields, draft:ProjectUpload, key:string, signal:AbortSignal, progress:(text:string)=>void){
  const {file, tags, keys} = draft;
  const keyFor = (step:string) => (keys[step] ||= crypto.randomUUID());
  progress('Đang kiểm tra PDF…');
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  const checksumSha256 = Array.from(new Uint8Array(hash), byte=>byte.toString(16).padStart(2,'0')).join('');
  const initial = draft.session ?? await writeCommand<Upload>('/projects/handover-upload-intents', {
    purpose:'DOCUMENT',mediaType:'application/pdf',fileName:file.name,sizeBytes:file.size,checksumSha256,
  },keyFor('intent'),signal);
  draft.session = initial;
  const path = '/uploads/'+initial.id;
  let current = await request<Upload>(path,{signal});
  const uploadable = ['PENDING','UPLOADING'];
  if (uploadable.includes(current.status)){
    const size = current.partSizeBytes;
    if (!Number.isSafeInteger(size) || size <= 0) throw Error('BE thiếu kích thước phần PDF.');
    const total = Math.ceil(file.size / size);
    for (let partNumber = tags.length + 1; partNumber <= total; partNumber++){
      progress('Đang tải PDF · ' + partNumber + '/' + total);
      const grant = await writeCommand<{parts:{partNumber:number; url:string}[]}>(path+'/part-urls',{partNumbers:[partNumber]},keyFor('grant-'+partNumber),signal);
      const part = grant.parts.find(item=>item.partNumber===partNumber);
      if (!part?.url) throw Error('BE thiếu URL tải PDF.');
      let res:Response;
      try {
        res = await fetch(part.url,{method:'PUT',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal,body:file.slice((partNumber-1)*size,partNumber*size)});
      } catch {
        throw Error('Không kết nối được nơi lưu PDF. Kiểm tra kết nối và CORS của storage rồi bấm Lưu lại.');
      }
      if (!res.ok) throw Error('Storage từ chối tải PDF · HTTP '+res.status);
      const eTag = res.headers.get('etag');
      if (!eTag) throw Error('Storage đã nhận PDF nhưng trình duyệt không đọc được ETag.');
      tags.push({partNumber,eTag});
    }
    current = await request<Upload>(path,{signal});
    if (uploadable.includes(current.status)){
      current = await writeCommand<Upload>(path+'/complete',{parts:tags,checksumSha256},keyFor('complete'),signal,current.version);
    }
  }
  for (let poll=0; current.status==='VERIFYING' && poll<66; poll++){
    progress('Đang chờ BE xác minh PDF…');
    await new Promise(resolve=>setTimeout(resolve,900));
    current = await request<Upload>(path,{signal});
  }
  if (current.status!=='VERIFIED' || !current.fileId) throw Error('BE chưa xác minh PDF · '+current.status);
  progress('PDF đã xác minh · Đang lưu dự án…');
  return writeCommand<{projectId:string}>('/projects',{...fields,handoverFileIds:[current.fileId]},key,signal,current.version);
}

