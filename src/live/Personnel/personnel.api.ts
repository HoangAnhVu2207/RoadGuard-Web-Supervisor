import {pages, request, writeJson} from '../core/http';
import {statusLabel} from '../core/labels';

export type Person = {
  userId:string; displayName:string; role:string; status:string; email?:string; phoneNumber?:string;
  membershipId?:string; isPrimary?:boolean; validFrom?:string; validTo?:string;
};
export type Contact = {
  membershipId:string; userId:string; email?:string; phoneNumber?:string; phoneNumberConfirmed:boolean; organization?:string;
};
export type Account = {id:string; displayName:string; role:string; version:string};
export type UserOrganization = {userId?:string; organization?:string | null; version?:string};
export type Profile = {
  userId:string; username:string; displayName:string; email:string | null; roleCode:string; status:string; rowVersion:string;
};
export type Invitation = {id:string; status:string; expiresAt:string; version:string};

export const staffRoles = ['SUPERVISOR','PM','OPERATOR','CREW','REPORTER'];
export const accountStatus = (status:string) => status === 'SUSPENDED' ? 'Tạm khóa' : statusLabel(status);
export const searchText = (value:string) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();
export const directory = (path:string,signal:AbortSignal) => pages<Person>(path,signal);
export const accountPath = (id:string) => '/users/'+encodeURIComponent(id);
export const staffProfile = (signal?:AbortSignal) => request<Profile>('/profile',{signal});
export const staffAccount = async (id:string, signal?:AbortSignal) => {
  const row = await request<Account>(accountPath(id),{signal});
  if (row.id !== id) throw Error('Tài khoản trả về không khớp mã nhân sự đã chọn.');
  return row;
};
export async function staffOrganization(id:string, signal?:AbortSignal): Promise<UserOrganization | null> {
  try {
    return await request<UserOrganization>(accountPath(id) + '/organization', {signal});
  } catch {
    return null;
  }
}
export function saveUserOrganization(id:string, organization:string, reason:string, key:string, version?:string) {
  return writeJson<UserOrganization>(
    accountPath(id) + '/organization',
    'PUT',
    JSON.stringify({organization, reason}),
    key,
    version,
  );
}
export function saveUserPhoneNumber(id:string, phoneNumber:string, reason:string, key:string, version?:string) {
  return writeJson<{phoneNumber?:string}>(
    accountPath(id) + '/phone-number',
    'PATCH',
    JSON.stringify({phoneNumber, reason}),
    key,
    version,
  );
}
export async function staffEntry(id:string) {
  const rows = await directory('/users',AbortSignal.timeout(20_000));
  const match = rows.find(row=>row.userId === id);
  if (!match) throw Error('Chưa tìm được mã nhân sự trong danh bạ công ty.');
  return match;
}

export async function saveProfile(input:{displayName:string; email:string | null; expectedRowVersion:string}, operationId:string) {
  const {requestToken} = await request<{requestToken:string}>('/auth/web/csrf');
  return request<Profile>('/profile',{
    method:'PUT', headers:{'Content-Type':'application/json','X-CSRF-TOKEN':requestToken},
    body:JSON.stringify({...input,operationId}),
  });
}
