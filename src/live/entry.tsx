import {useState,useEffect,type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {session,login,logout,type User} from './session';
import {ApiError,errorText} from './http';
import '../shell.scss';
import './live.scss';
import Workspace from './Workspace';
import {clearAgenda} from './Agenda';
import {SupervisorLogin} from './SupervisorLogin';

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
  return <Workspace displayName={user.displayName} signOut={signOut} error={error}/>;
}
createRoot(document.getElementById('root')!).render(<Supervisor/>);
