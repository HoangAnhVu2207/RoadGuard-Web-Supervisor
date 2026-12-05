import {useState,useEffect,type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {session,login,logout,changeOwnPassword,type User} from './core/session';
import {ApiError,errorText} from './core/http';
import '@/styles/shadcn.css';
import '@/components/arc/foundation.css';
import '../shell.scss';
import {initTheme} from './core/theme';
import './live.scss';
import Workspace from './shell/Workspace/Workspace';
import {clearAgenda} from './Agenda/Agenda';
import {SupervisorLogin,SupervisorPasswordChange} from './shell/SupervisorLogin/SupervisorLogin';
import {loadPreviewConfig,PreviewConfigContext,readOnlyPreview} from './core/preview';
import {useResource} from './core/resource';

function signInMessage(error: unknown) {
  if (error instanceof ApiError) {
    return error.userMessage ?? 'Không thể đăng nhập lúc này. Vui lòng thử lại.';
  }
  return errorText(error);
}

function passwordChangeMessage(error: unknown) {
  if (!(error instanceof ApiError)) return errorText(error);
  if (error.code === 'auth_invalid_credentials') return 'Mật khẩu hiện tại chưa đúng. Vui lòng thử lại.';
  if (error.code === 'csrf_failed') return 'Biểu mẫu đã hết hiệu lực. Bấm Đổi mật khẩu để thử lại.';
  if (error.status === 400) return 'Mật khẩu mới cần khác mật khẩu hiện tại và đáp ứng yêu cầu bảo mật.';
  if (error.status === 401 || error.status === 409) return 'Phiên đã thay đổi. Hãy đăng xuất rồi đăng nhập lại.';
  return 'Không thể đổi mật khẩu lúc này. Vui lòng thử lại.';
}

function Supervisor(){
  const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [notice, setNotice] = useState('');
  const preview = useResource('preview-config',loadPreviewConfig);
  useEffect(()=>{session().then(setUser).catch(e=>{if(!(e instanceof ApiError && e.status===401))setError(signInMessage(e));}).finally(()=>setLoading(false));},[]);
  async function signIn(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const form=new FormData(event.currentTarget);setError('');setNotice('');setSigningIn(true);
    try{setUser(await login(String(form.get('email')).trim(),String(form.get('password'))));}
    catch(e){setError(signInMessage(e));}finally{setSigningIn(false);}
  }
  function clearSession() {
    clearAgenda();
    localStorage.removeItem('rg-last-view');
    setUser(null);
    setError('');
  }
  async function signOut() {
    setSigningOut(true);
    setError('');
    try {
      await logout();
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        setError(errorText(error));
        return;
      }
    } finally {
      setSigningOut(false);
    }
    clearSession();
    location.hash = '';
  }
  async function changePassword(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get('currentPassword') ?? '');
    const newPassword = String(form.get('newPassword') ?? '');
    if (newPassword !== form.get('confirmPassword')) {
      setError('Mật khẩu xác nhận chưa khớp.');
      return;
    }
    setError('');
    setChangingPassword(true);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      clearSession();
      setNotice('Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới.');
    } catch (error) {
      setError(passwordChangeMessage(error));
    } finally {
      setChangingPassword(false);
    }
  }
  const config = preview.data ?? readOnlyPreview;
  if(!user)return <SupervisorLogin loading={loading} signingIn={signingIn} error={error} notice={notice} onSubmit={signIn}/>;
  if(user.mustChangePassword)return <SupervisorPasswordChange loading={!preview.data && !preview.error}
    enabled={config.capabilities.changeOwnPassword === true} changing={changingPassword} signingOut={signingOut}
    error={error} onSubmit={changePassword} onSignOut={signOut}/>;
  return <PreviewConfigContext.Provider value={config}>
    <Workspace displayName={user.displayName} signOut={signOut} error={error}/>
  </PreviewConfigContext.Provider>;
}
initTheme();
createRoot(document.getElementById('root')!).render(<Supervisor/>);
