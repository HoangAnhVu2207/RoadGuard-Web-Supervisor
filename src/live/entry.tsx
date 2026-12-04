import {useState,useEffect,type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {session,login,logout,type User} from './session';
import {ApiError,errorText} from './http';
import '../shell.scss';
import './live.scss';
import Workspace from './Workspace';
import {clearAgenda} from './Agenda';
import {SupervisorLogin} from './SupervisorLogin';
import {LogOut, Route} from 'lucide-react';

function signInMessage(error: unknown) {
  if (error instanceof ApiError) {
    return error.userMessage ?? 'Không thể đăng nhập lúc này. Vui lòng thử lại.';
  }
  return errorText(error);
}

function Supervisor(){
  const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [signingIn, setSigningIn] = useState(false);
  useEffect(()=>{session().then(setUser).catch(e=>{if(!(e instanceof ApiError && e.status===401))setError(signInMessage(e));}).finally(()=>setLoading(false));},[]);
  async function signIn(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const form=new FormData(event.currentTarget);setError('');setSigningIn(true);
    try{setUser(await login(String(form.get('email')).trim(),String(form.get('password'))));}
    catch(e){setError(signInMessage(e));}finally{setSigningIn(false);}
  }
  async function signOut(){try{await logout();clearAgenda();localStorage.removeItem('rg-last-view');setUser(null);setError('');location.hash='';}catch(e){setError(errorText(e));}}
  if(!user)return <SupervisorLogin loading={loading} signingIn={signingIn} error={error} onSubmit={signIn}/>;
  return <>
    <header className="supAccountBar">
      <a href="#/" className="supWordmark"><Route size={21} aria-hidden="true"/><strong>RoadGuard</strong></a>
      <div className="supAccount">
        <div className="supAccountName"><strong>{user.displayName}</strong></div>
        <button type="button" aria-label="Đăng xuất" title="Đăng xuất" onClick={signOut}><LogOut size={18} aria-hidden="true"/></button>
      </div>
    </header>
    {error && <p className="supShellError" role="alert">{error}</p>}<Workspace/>
  </>;
}
createRoot(document.getElementById('root')!).render(<Supervisor/>);
