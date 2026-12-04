import {useEffect,useState} from 'react';
import {errorText} from './http';
export function useResource<T>(key:string,load:(signal:AbortSignal)=>Promise<T>){
  const [state,setState]=useState<{key:string,data?:T,error?:string}>({key:''});
  useEffect(()=>{
    const control=new AbortController();setState({key});
    load(control.signal).then(data=>{if(!control.signal.aborted)setState({key,data});})
      .catch(error=>{if(!control.signal.aborted)setState({key,error:errorText(error)});});
    return ()=>control.abort();
  },[key]);
  return state.key===key?state:{key};
}
export function message(state:{error?:string,data?:unknown}){
  return state.error || (state.data===undefined?'Đang tải…':'');
}
export const dateTime=(value?:string)=>value ? new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(value)):'Chưa có';
