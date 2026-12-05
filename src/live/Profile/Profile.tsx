import {useEffect, useState, type FormEvent} from 'react';
import {KeyRound, Phone, Save, UserCircle} from 'lucide-react';
import {useResource} from '../core/resource';
import {errorText} from '../core/http';
import {changeOwnPassword} from '../core/session';
import {PageHeader} from '../shared/PageHeader/PageHeader';
import {ResourceState} from '../shared/ResourceState/ResourceState';
import {StatusPill} from '../shared/RecordMeta/RecordMeta';
import {loadProfile, savePhoneNumber, saveProfile} from './profile.api';
import './Profile.scss';

export default function Profile({displayName}: {displayName: string}) {
  const state = useResource('me/profile', loadProfile);
  const [name, setName] = useState(displayName);
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPhone, setSavingPhone] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [phoneNotice, setPhoneNotice] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwNotice, setPwNotice] = useState('');

  useEffect(() => {
    if (!state.data) return;
    setName(state.data.profile.displayName ?? state.data.profile.fullName ?? displayName);
    setTitle(state.data.profile.title ?? '');
    setPhone(state.data.phone.phoneNumber ?? '');
  }, [state.data, displayName]);

  async function onSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingProfile(true);
    setProfileNotice('');
    try {
      await saveProfile({displayName: name.trim(), ...(title.trim() ? {title: title.trim()} : {})}, state.data?.profile.version);
      state.retry();
      setProfileNotice('Đã lưu thông tin hồ sơ cá nhân.');
    } catch (err) {
      setProfileNotice(errorText(err));
    } finally {
      setSavingProfile(false);
    }
  }

  async function onSavePhone(e: FormEvent) {
    e.preventDefault();
    setSavingPhone(true);
    setPhoneNotice('');
    try {
      await savePhoneNumber(phone.trim(), state.data?.phone.version);
      state.retry();
      setPhoneNotice('Đã cập nhật số điện thoại.');
    } catch (err) {
      setPhoneNotice(errorText(err));
    } finally {
      setSavingPhone(false);
    }
  }

  async function onChangePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPwNotice('Mật khẩu xác nhận chưa khớp.');
      return;
    }
    setPwBusy(true);
    setPwNotice('');
    try {
      await changeOwnPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwNotice('Đã đổi mật khẩu thành công.');
    } catch (err) {
      setPwNotice(errorText(err));
    } finally {
      setPwBusy(false);
    }
  }

  return <section className="stack supProfile">
    <PageHeader
      title="Hồ sơ cá nhân"
      subtitle="Quản lý thông tin hiển thị, số điện thoại liên hệ và bảo mật tài khoản Giám sát."
    />
    <ResourceState state={state} loading="Đang tải hồ sơ cá nhân…"/>

    {state.data && <div className="supProfileGrid">
      <form className="panel supProfileCard" onSubmit={e => void onSaveProfile(e)}>
        <header className="supProfileCardHead">
          <h2><UserCircle size={18} aria-hidden="true"/>Thông tin tài khoản</h2>
          <StatusPill tone="ok">Giám sát (SUPERVISOR)</StatusPill>
        </header>
        {state.data.profile.email && <p className="supProfileEmail">Email đăng nhập: <strong>{state.data.profile.email}</strong></p>}
        {state.data.profile.organizationName && <p className="supProfileEmail">Đơn vị công tác: <strong>{state.data.profile.organizationName}</strong></p>}
        <label>Tên hiển thị
          <input value={name} onChange={e => setName(e.target.value)} required maxLength={160}/>
        </label>
        <label>Chức danh (tuỳ chọn)
          <input value={title} onChange={e => setTitle(e.target.value)} maxLength={160} placeholder="Ví dụ: Kỹ sư Giám sát trưởng"/>
        </label>
        {profileNotice && <p role="status" className="supProfileNotice">{profileNotice}</p>}
        <div className="actions">
          <button type="submit" className="primary" disabled={savingProfile || !name.trim()}>
            <Save size={15} aria-hidden="true"/>{savingProfile ? 'Đang lưu…' : 'Lưu hồ sơ'}
          </button>
        </div>
      </form>

      <div className="stack">
        <form className="panel supProfileCard" onSubmit={e => void onSavePhone(e)}>
          <header className="supProfileCardHead">
            <h2><Phone size={18} aria-hidden="true"/>Số điện thoại liên hệ</h2>
          </header>
          <label>Số điện thoại
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Ví dụ: 0912345678" maxLength={32}/>
          </label>
          {phoneNotice && <p role="status" className="supProfileNotice">{phoneNotice}</p>}
          <div className="actions">
            <button type="submit" className="secondary" disabled={savingPhone}>
              <Save size={15} aria-hidden="true"/>{savingPhone ? 'Đang cập nhật…' : 'Cập nhật SĐT'}
            </button>
          </div>
        </form>

        <form className="panel supProfileCard" onSubmit={e => void onChangePassword(e)}>
          <header className="supProfileCardHead">
            <h2><KeyRound size={18} aria-hidden="true"/>Đổi mật khẩu</h2>
          </header>
          <label>Mật khẩu hiện tại
            <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} autoComplete="current-password" required/>
          </label>
          <label>Mật khẩu mới
            <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} autoComplete="new-password" required/>
          </label>
          <label>Xác nhận mật khẩu mới
            <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} autoComplete="new-password" required/>
          </label>
          {pwNotice && <p role="status" className="supProfileNotice">{pwNotice}</p>}
          <div className="actions">
            <button type="submit" className="secondary" disabled={pwBusy || !currentPassword || !newPassword || !confirmPassword}>
              <KeyRound size={15} aria-hidden="true"/>{pwBusy ? 'Đang đổi…' : 'Đổi mật khẩu'}
            </button>
          </div>
        </form>
      </div>
    </div>}
  </section>;
}
