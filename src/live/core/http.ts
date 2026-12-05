export class ApiError extends Error {
  constructor(readonly status:number, readonly code?:string, readonly correlation?:string, readonly userMessage?:string,
    readonly renewalAllowed=false) {
    super([userMessage ?? (status===403?'Bạn không có quyền thực hiện thao tác này':status===401?'Phiên hoặc thông tin đăng nhập không hợp lệ':'Không đọc được dữ liệu'), 'HTTP '+status, code, correlation].filter(Boolean).join(' · '));
  }
}
export async function request<T>(path:string, options:RequestInit = {}):Promise<T> {
  const deadline = AbortSignal.timeout(20_000);
  const signal = options.signal ? AbortSignal.any([options.signal, deadline]) : deadline;
  let res: Response;
  try {
    res = await fetch('/api/v1'+path,{credentials:'same-origin',cache:'no-store',...options,signal});
  } catch (error) {
    if (deadline.aborted && !options.signal?.aborted) throw Error('Máy chủ phản hồi quá lâu. Vui lòng thử lại.');
    if (error instanceof TypeError) throw Error('Không kết nối được máy chủ. Vui lòng thử lại.');
    throw error;
  }
  if(!res.ok){
    const problem=await res.json().catch(()=>({}));
    throw new ApiError(res.status, problem.code, problem.correlationId ?? res.headers.get('x-correlation-id') ?? undefined,
      undefined, problem.renewalAllowed === true);
  }
  return res.status===204 ? undefined as T : res.json();
}
export async function pages<T>(path:string,signal:AbortSignal,cursorKey='cursor'):Promise<T[]>{
  const items:T[]=[]; const seen=new Set<string>(); let cursor:string|null=null;
  do{
    const query=new URLSearchParams({limit:'100'});
    if(cursor) query.set(cursorKey,cursor);
    const page:{items:T[],nextCursor?:string}=await request(path+(path.includes('?')?'&':'?')+query,{signal});
    if(!Array.isArray(page.items))throw Error('API thiếu danh sách kết quả');
    items.push(...page.items); cursor=page.nextCursor || null;
    if(cursor && seen.has(cursor))throw Error('API trả lại cùng trang dữ liệu');
    if(cursor)seen.add(cursor);
  }while(cursor);
  return items;
}
export const errorText=(error:unknown)=>error instanceof Error ? error.message : 'Không kết nối được API';

export async function writeJson<T>(path:string,method:'POST'|'PATCH'|'PUT',body:string,key:string,version?:string):Promise<T>{
  const {requestToken}=await request<{requestToken:string}>('/auth/web/csrf');
  return request<T>(path,{method,body,headers:{
    'Content-Type':'application/json',
    'X-CSRF-TOKEN':requestToken,
    'Idempotency-Key':key,
    ...(version ? {'If-Match': '"'+version.replaceAll('"','')+'"'} : {}),
  }});
}
