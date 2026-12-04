import {CircleAlert, Inbox, LoaderCircle, RefreshCw} from 'lucide-react';
import type {ReactNode} from 'react';
import type {Resource} from './resource';
import './ResourceState.scss';

export function EmptyState({title, children}: {title: string; children?: ReactNode}) {
  return <div className="resourceState">
    <span className="resourceIcon"><Inbox size={18} aria-hidden="true"/></span>
    <div><strong>{title}</strong>{children && <div className="resourceHelp">{children}</div>}</div>
  </div>;
}

export function LoadingState({label = 'Đang tải dữ liệu…'}: {label?: string}) {
  return <div className="resourceState resourceLoading" role="status">
    <span className="resourceIcon"><LoaderCircle size={18} aria-hidden="true"/></span>
    <span>{label}</span>
  </div>;
}

export function ResourceState({state, loading}: {state: Resource<unknown>; loading?: string}) {
  if (state.error) {
    const restricted = state.statusCode === 401 || state.statusCode === 403 || state.statusCode === 404;
    const title = state.statusCode === 401 ? 'Phiên đăng nhập đã hết hạn'
      : state.statusCode === 403 ? 'Bạn chưa được cấp quyền xem hồ sơ này'
      : state.statusCode === 404 ? 'Không tìm thấy hồ sơ' : 'Chưa tải được dữ liệu';
    return <div className="resourceState resourceError">
      <span className="resourceIcon"><CircleAlert size={18} aria-hidden="true"/></span>
      <div role="alert">
        <strong>{title}</strong>
        <div className="resourceHelp">
          {state.statusCode === 401 ? 'Tải lại trang để khôi phục phiên hoặc đăng nhập.' : state.error}
        </div>
      </div>
      {!restricted && <button type="button" className="secondary resourceRetry" onClick={state.retry}>
        <RefreshCw size={15} aria-hidden="true"/> Thử tải lại
      </button>}
    </div>;
  }
  return state.data === undefined ? <LoadingState label={loading}/> : null;
}
