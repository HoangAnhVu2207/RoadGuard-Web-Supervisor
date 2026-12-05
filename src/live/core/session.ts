import {request,ApiError,writeJson} from './http';
export type User = {id:string; role:string; displayName:string; mustChangePassword:boolean};
type WebSession = {user:Omit<User,'mustChangePassword'>; mustChangePassword?:boolean};
const root='/auth/web/';
async function csrf(){
  const {requestToken}=await request<{requestToken:string}>(root+'csrf');
  if(!requestToken)throw Error('Không mở được biểu mẫu đăng nhập. Vui lòng thử lại.');
  return requestToken;
}
async function command(action:string, body?:unknown){
  await request(root+action,{method:'POST',headers:{'X-CSRF-TOKEN':await csrf(),'Idempotency-Key':crypto.randomUUID(),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
}
export async function logout(){await command('logout');}
export async function session(renew=true):Promise<User>{
  let result:WebSession;
  try{result=await request(root+'session');}
  catch(error){
    if(!renew || !(error instanceof ApiError) || error.status!==401)throw error;
    await command('renew'); return session(false);
  }
  if(result.user?.role?.toUpperCase()!=='SUPERVISOR'){
    await logout(); throw Error('Web này dành cho tài khoản Supervisor.');
  }
  return {...result.user,mustChangePassword: result.mustChangePassword === true};
}

export async function changeOwnPassword(currentPassword:string, newPassword:string) {
  await writeJson('/auth/change-password', 'POST', JSON.stringify({currentPassword, newPassword}), crypto.randomUUID());
}
export async function requestPasswordRecovery(email:string) {
  await writeJson('/auth/password-recovery-requests', 'POST', JSON.stringify({email}), crypto.randomUUID());
}
export async function login(email:string,password:string){
  const headers = {
    'X-CSRF-TOKEN': await csrf(),
    'Idempotency-Key': crypto.randomUUID(),
    'Content-Type': 'application/json',
  };
  try {
    await request(root+'login', {method: 'POST', headers, body: JSON.stringify({email, password})});
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new ApiError(error.status, error.code, error.correlation, 'Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra và thử lại.');
    }
    if (error instanceof ApiError && error.code === 'csrf_failed') {
      throw new ApiError(error.status, error.code, error.correlation, 'Biểu mẫu đã hết hiệu lực. Bấm Đăng nhập để thử lại.');
    }
    throw error;
  }
  try {
    return await session(false);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new ApiError(error.status, error.code, error.correlation, 'Trình duyệt chưa mở được phiên. Thử tải lại trang rồi đăng nhập lại.');
    }
    throw error;
  }
}
