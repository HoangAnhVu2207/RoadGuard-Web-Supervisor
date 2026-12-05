import {useState, type FormEvent, type ReactNode} from 'react';
import {ApiError, errorText, writeJson} from '../core/http';
import {dateTime, useResource} from '../core/resource';
import {ResourceState} from '../shared/ResourceState/ResourceState';
import {ShortId, StatusPill} from '../shared/RecordMeta/RecordMeta';
import {roleLabel, statusLabel} from '../core/labels';
import {projects} from '../core/schedule';
import {useCheckedCommand} from '../core/useCheckedCommand';
import {
  accountPath, accountStatus, saveProfile, saveUserOrganization, saveUserPhoneNumber,
  staffAccount, staffEntry, staffOrganization, staffProfile, staffRoles,
  type Account, type Invitation, type Person, type Profile,
} from './personnel.api';

const read = (fields:FormData,key:string) => String(fields.get(key) ?? '').trim();
const mayEdit = (status:{busy?:boolean; unresolved?:boolean; stale?:boolean}) => !status.busy && !status.unresolved && !status.stale;
const explain = (error:unknown) => error instanceof ApiError && error.code === 'email_conflict'
  ? 'Email này đã có tài khoản hoặc lời mời.' : errorText(error);

function CommandButtons({label, status, retry, refresh, children}: {
  label:string; status:{busy?:boolean; unresolved?:boolean; stale?:boolean; error?:string}; retry:()=>void; refresh?:()=>void; children?:ReactNode;
}) {
  return <>
    {status.error && <p role="alert">{status.error}</p>}
    <div className="recordActions">
      {status.unresolved ? <button type="button" className="secondary" onClick={retry}>Kiểm tra lại kết quả</button>
        : status.stale ? <button type="button" className="secondary" onClick={refresh}>Tải bản mới</button>
        : <button className="primary" disabled={status.busy}>{status.busy ? 'Đang gửi…' : label}</button>}
      {mayEdit(status) && children}
    </div>
  </>;
}

export function OwnProfile({editable}: {editable:boolean}) {
  const data = useResource('own-profile',signal=>staffProfile(signal));
  const [verified,setVerified] = useState<Profile>();
  const current = verified ?? data.data;
  function refresh() {setVerified(undefined);data.retry();}
  return <>
    <ResourceState state={data} loading="Đang tải hồ sơ cá nhân…"/>
    {current && <>
      <dl>
        <dt>Tên đăng nhập</dt><dd>{current.username}</dd>
        <dt>Vai trò</dt><dd>{roleLabel(current.roleCode)}</dd>
        <dt>Mã nhân sự</dt><dd><ShortId value={current.userId} label="mã nhân sự"/></dd>
        <dt>Trạng thái</dt><dd>{accountStatus(current.status)}</dd>
      </dl>
      {editable ? <ProfileForm key={current.rowVersion} profile={current} refresh={refresh} onSaved={setVerified}/>
        : <dl><dt>Tên hiển thị</dt><dd>{current.displayName}</dd><dt>Email</dt><dd>{current.email ?? 'Chưa có'}</dd></dl>}
      {verified && <p className="personnelNotice" role="status">Đã đọc lại hồ sơ cá nhân sau khi lưu.</p>}
    </>}
  </>;
}

function ProfileForm({profile,refresh,onSaved}: {profile:Profile; refresh:()=>void; onSaved:(profile:Profile)=>void}) {
  const command = useCheckedCommand(saveProfile, async (receipt,input)=>{
    const updated = await staffProfile();
    if (updated.userId !== profile.userId || updated.userId !== receipt.userId || updated.displayName !== input.displayName ||
      (updated.email ?? '').toLowerCase() !== (input.email ?? '').toLowerCase()) throw Error('Hồ sơ cá nhân vừa lưu chưa đọc lại được.');
    return updated;
  },onSaved,explain);
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const displayName = read(fields,'displayName');
    if (!displayName) return;
    void command.execute({displayName,email:read(fields,'email') || null,expectedRowVersion:profile.rowVersion});
  }
  return <form className="personnelForm" onSubmit={submit}>
    <fieldset disabled={!mayEdit(command.status)}>
      <label>Tên hiển thị<input name="displayName" defaultValue={profile.displayName} maxLength={200} required/></label>
      <label>Email<input name="email" type="email" defaultValue={profile.email ?? ''} maxLength={254}/></label>
    </fieldset>
    <CommandButtons label="Lưu hồ sơ cá nhân" status={command.status} retry={()=>void command.execute()} refresh={refresh}/>
  </form>;
}

export function InviteStaff() {
  const available = useResource('invitation-projects',projects);
  const [invitation,setInvitation] = useState<Invitation>();
  const command = useCheckedCommand(
    (body:string,key) => writeJson<Invitation>('/invitations','POST',body,key),
    async receipt => {
      if (!receipt.id || !receipt.status || !receipt.expiresAt) throw Error('Máy chủ chưa trả thông tin lời mời.');
      return receipt;
    },setInvitation,explain,
  );
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void command.execute(JSON.stringify({email:read(fields,'email'),role:read(fields,'role'),projectIds:fields.getAll('project')}));
  }
  if (invitation) return <div className="personnelForm">
    <p role="status">Đã ghi nhận lời mời.</p>
    <div className="recordFacts"><StatusPill>{statusLabel(invitation.status)}</StatusPill>
      <ShortId value={invitation.id} label="mã lời mời"/><span>Hết hạn {dateTime(invitation.expiresAt)}</span>
    </div>
    <p>Danh bạ hiển thị tài khoản sau khi người nhận chấp nhận lời mời.</p>
  </div>;
  return <form className="personnelForm" onSubmit={submit}>
    <fieldset disabled={!mayEdit(command.status)}>
      <label>Email người nhận<input name="email" type="email" maxLength={254} required/></label>
      <label>Vai trò<select name="role" defaultValue="" required>
        <option value="" disabled>Chọn vai trò</option>
        {staffRoles.filter(role=>role !== 'REPORTER').map(role=><option key={role} value={role}>{roleLabel(role)}</option>)}
      </select></label>
      <fieldset className="personnelInviteProjects">
        <legend>Dự án được mời tham gia</legend>
        <ResourceState state={available} loading="Đang tải dự án…"/>
        {available.data?.map(project=><label key={project.projectId}>
          <input type="checkbox" name="project" value={project.projectId}/><span>{project.name}</span>
        </label>)}
      </fieldset>
    </fieldset>
    {available.data && <CommandButtons label="Gửi lời mời" status={command.status} retry={()=>void command.execute()}/>}
  </form>;
}

type AccountChoice = 'update' | 'reset' | 'organization' | 'phone';
type AccountCommand = {
  action: AccountChoice;
  body: string;
  version?: string;
  role?: string;
  status?: string;
  organization?: string;
  phoneNumber?: string;
  reason?: string;
};

export function AccountActions({person,onSaved}: {person:Person; onSaved:(person:Person)=>void}) {
  const [choice,setChoice] = useState<AccountChoice>();
  const [revision,setRevision] = useState(0);
  const [notice,setNotice] = useState('');
  const data = useResource(person.userId+'/'+revision, async signal=>{
    const [account, entry, currentUser, org] = await Promise.all([
      staffAccount(person.userId,signal),
      staffEntry(person.userId),
      staffProfile(signal),
      staffOrganization(person.userId,signal),
    ]);
    return {account,entry,org,isSelf:currentUser.userId === person.userId};
  });
  const command = useCheckedCommand(
    async (input:AccountCommand,key): Promise<unknown> => {
      if (input.action === 'organization') {
        return saveUserOrganization(person.userId, input.organization ?? '', input.reason ?? '', key, input.version);
      }
      if (input.action === 'phone') {
        return saveUserPhoneNumber(person.userId, input.phoneNumber ?? '', input.reason ?? '', key, input.version);
      }
      return writeJson<Account | undefined>(
        accountPath(person.userId)+(input.action === 'reset' ? '/password-reset' : ''),
        input.action === 'reset' ? 'POST' : 'PATCH',
        input.body,
        key,
        input.version,
      );
    },
    async (receipt,input) => {
      const [account,entry] = await Promise.all([staffAccount(person.userId),staffEntry(person.userId)]);
      if (input.action === 'update') {
        const accReceipt = receipt as Account | undefined;
        if (accReceipt?.id !== account.id || account.role !== input.role || entry.status !== input.status) {
          throw Error('Chưa đọc lại được trạng thái vừa lưu.');
        }
      }
      return {entry, action:input.action};
    },
    ({entry,action}) => {
      setChoice(undefined);
      onSaved(entry);
      setRevision(value=>value+1);
      const messages: Record<AccountChoice, string> = {
        update: 'Đã đọc lại tài khoản sau khi lưu.',
        reset: 'Đã đặt lại mật khẩu và tìm thấy tài khoản trong danh bạ.',
        organization: 'Đã cập nhật đơn vị công tác của nhân sự.',
        phone: 'Đã cập nhật số điện thoại của nhân sự.',
      };
      setNotice(messages[action]);
    },
  );
  function refresh() {
    setRevision(value=>value+1);
    setNotice('');
    command.reset();
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choice || !data.data || !mayEdit(command.status)) return;
    const fields = new FormData(event.currentTarget);
    const reason = read(fields,'reason');
    if (!reason) return;
    if (choice === 'update') {
      const role = read(fields,'role');
      const status = read(fields,'status');
      void command.execute({action:choice, body:JSON.stringify({role,status,reason}), version:data.data.account.version, role,status});
    } else if (choice === 'organization') {
      const organization = read(fields,'organization');
      void command.execute({action:choice, body:'', organization, reason, version:data.data.org?.version ?? data.data.account.version});
    } else if (choice === 'phone') {
      const phoneNumber = read(fields,'phoneNumber');
      if (!phoneNumber) return;
      void command.execute({action:choice, body:'', phoneNumber, reason, version:data.data.account.version});
    } else {
      void command.execute({action:choice, body:JSON.stringify({temporaryPassword:String(fields.get('temporaryPassword') ?? ''),reason})});
    }
  }
  return <section className="personnelAccount stack">
    <h3>Quản trị tài khoản</h3>
    <ResourceState state={data} loading="Đang đọc phiên bản tài khoản…"/>
    {data.data?.org?.organization && <p className="recordFacts">Đơn vị hiện hành: <strong>{data.data.org.organization}</strong></p>}
    {notice && <p className="personnelNotice" role="status">{notice}</p>}
    {data.data?.isSelf && <p>Mở Hồ sơ của tôi để cập nhật thông tin cá nhân.</p>}
    {data.data && !data.data.isSelf && !choice && <div className="recordActions">
      <button type="button" className="secondary" onClick={()=>{setNotice('');setChoice('update');}}>Cập nhật vai trò / trạng thái</button>
      <button type="button" className="secondary" onClick={()=>{setNotice('');setChoice('organization');}}>Sửa đơn vị công tác</button>
      <button type="button" className="secondary" onClick={()=>{setNotice('');setChoice('phone');}}>Sửa số điện thoại</button>
      {data.data.entry.status === 'ACTIVE' && <button type="button" className="secondary" onClick={()=>{setNotice('');setChoice('reset');}}>Đặt lại mật khẩu</button>}
    </div>}
    {data.data && choice && <form key={data.data.account.version + choice} className="personnelForm" onSubmit={submit}>
      {choice === 'update' && <p>Thay đổi tài khoản sẽ kết thúc các phiên đang đăng nhập.</p>}
      {choice === 'reset' && <p>Người dùng phải đổi mật khẩu tạm thời trong lần đăng nhập tiếp theo.</p>}
      <fieldset disabled={!mayEdit(command.status)}>
        {choice === 'update' && <>
          <label>Vai trò mới<select name="role" defaultValue={data.data.account.role}>{staffRoles.map(role=><option key={role} value={role}>{roleLabel(role)}</option>)}</select></label>
          <label>Trạng thái tài khoản<select name="status" defaultValue={data.data.entry.status}>
            <option value="ACTIVE">Đang hoạt động</option><option value="SUSPENDED">Tạm khóa</option>
          </select></label>
        </>}
        {choice === 'organization' && (
          <label>Đơn vị công tác<input name="organization" defaultValue={data.data.org?.organization ?? ''} maxLength={200} required placeholder="Ví dụ: Đội bảo trì khu vực 2…"/></label>
        )}
        {choice === 'phone' && (
          <label>Số điện thoại mới<input name="phoneNumber" type="tel" defaultValue={data.data.entry.phoneNumber ?? ''} maxLength={32} required placeholder="Ví dụ: 0912345678"/></label>
        )}
        {choice === 'reset' && (
          <label>Mật khẩu tạm thời<input name="temporaryPassword" type="password" autoComplete="new-password" required/></label>
        )}
        <label>Lý do thay đổi<textarea name="reason" rows={3} required/></label>
      </fieldset>
      <CommandButtons
        label={choice === 'update' ? 'Lưu tài khoản' : choice === 'organization' ? 'Lưu đơn vị' : choice === 'phone' ? 'Lưu số điện thoại' : 'Xác nhận đặt lại mật khẩu'}
        status={command.status} retry={()=>void command.execute()} refresh={refresh}>
        <button type="button" className="secondary" onClick={()=>{command.reset();setChoice(undefined);}}>Hủy</button>
      </CommandButtons>
    </form>}
  </section>;
}
