import {useEffect, useState} from 'react';
import {ApiError, errorText} from './http';

export type Resource<T> = {data?: T; error?: string; statusCode?: number; retry: () => void};

export function useResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>): Resource<T> {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{key: string; attempt: number; data?: T; error?: string; statusCode?: number}>();
  useEffect(() => {
    const control = new AbortController();
    load(control.signal).then(data => {
      if (!control.signal.aborted) setState({key, attempt, data});
    }).catch(error => {
      if (!control.signal.aborted) setState({
        key, attempt, error: errorText(error),
        statusCode: error instanceof ApiError ? error.status : undefined,
      });
    });
    return () => control.abort();
  }, [key, attempt]);
  return {
    ...(state?.key === key && state.attempt === attempt ? state : undefined),
    retry: () => setAttempt(value => value + 1),
  };
}

export function message(state: {error?: string; data?: unknown}) {
  return state.error || (state.data === undefined ? 'Đang tải…' : '');
}

const vietnamDate = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});
export const dateTime = (value?: string) => value && Number.isFinite(Date.parse(value))
  ? vietnamDate.format(new Date(value)) : 'Chưa có';
