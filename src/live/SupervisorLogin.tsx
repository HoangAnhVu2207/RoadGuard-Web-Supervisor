import {useEffect, useRef, useState, type FormEventHandler, type ReactNode} from 'react';
import {useGSAP} from '@gsap/react';
import {gsap} from 'gsap';
import {ArrowRight, CircleAlert, Eye, EyeOff, Route} from 'lucide-react';
import {RoadPhoto} from '../components/RoadPhoto/RoadPhoto';
import styles from './SupervisorLogin.module.scss';

gsap.registerPlugin(useGSAP);

function AccessScene({children}: {children: ReactNode}) {
  const scene = useRef<HTMLElement>(null);
  const photo = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const motion = gsap.matchMedia();
    motion.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.from(photo.current, {scale: 1.015, duration: .26, ease: 'power2.out', clearProps: 'transform'});
    });
    return () => motion.revert();
  }, {scope: scene});

  return <main className={styles.scene} ref={scene}>
    <section className={styles.panel} aria-labelledby="signin-title">
      <div className={'wrap ' + styles.layout}>
        <div className={styles.access}>
          <div className={styles.brand}><span><Route size={21} aria-hidden="true"/></span>RoadGuard</div>
          {children}
        </div>
        <div className={styles.visual}>
          <div className={styles.photo} ref={photo}>
            <RoadPhoto image="/media/survey-hero.webp" compactImage="/media/survey-hero-compact.webp"
              alt="" width={1440} height={880} priority/>
          </div>
        </div>
      </div>
    </section>
  </main>;
}

function AccessError({error}: {error: string}) {
  return error && <div className={styles.error} role="alert"><CircleAlert size={18} aria-hidden="true"/><span>{error}</span></div>;
}

type LoginProps = {
  loading: boolean;
  signingIn: boolean;
  error: string;
  notice: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export function SupervisorLogin({loading, signingIn, error, notice, onSubmit}: LoginProps) {
  const [showPassword, setShowPassword] = useState(false);
  const status = useRef<HTMLParagraphElement>(null);
  const visibilityLabel = showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';
  useEffect(() => {
    if (notice) status.current?.focus();
  }, [notice]);

  return <AccessScene>
    <form className={styles.form} onSubmit={onSubmit} aria-labelledby="signin-title" aria-busy={signingIn}>
      <div className={styles.formHeading}>
        <h1 id="signin-title">Đăng nhập</h1>
      </div>
      {notice && <p className={styles.notice} ref={status} role="status" tabIndex={-1}>{notice}</p>}
      <div className={styles.field}>
        <label htmlFor="sup-email">Email</label>
        <input id="sup-email" name="email" type="email" autoComplete="username" required/>
      </div>
      <div className={styles.field}>
        <label htmlFor="sup-password">Mật khẩu</label>
        <div className={styles.password}>
          <input id="sup-password" name="password" type={showPassword ? 'text' : 'password'}
            autoComplete="current-password" required/>
          <button type="button" aria-label={visibilityLabel} title={visibilityLabel} onClick={() => setShowPassword(value => !value)}>
            {showPassword ? <EyeOff size={19} aria-hidden="true"/> : <Eye size={19} aria-hidden="true"/>}
          </button>
        </div>
      </div>
      <AccessError error={error}/>
      {loading && <p className={styles.loading} role="status">Đang kiểm tra phiên làm việc…</p>}
      <button type="submit" disabled={loading || signingIn} className={'primary ' + styles.submit}>
        {signingIn ? 'Đang đăng nhập…' : 'Đăng nhập'}<ArrowRight size={18} aria-hidden="true"/>
      </button>
    </form>
  </AccessScene>;
}

type PasswordChangeProps = {
  loading: boolean;
  enabled: boolean;
  changing: boolean;
  signingOut: boolean;
  error: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onSignOut: () => void;
};

export function SupervisorPasswordChange({loading, enabled, changing, signingOut, error, onSubmit, onSignOut}: PasswordChangeProps) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const busy = changing || signingOut;

  return <AccessScene>
    <div className={styles.form}>
      <div className={styles.formHeading}>
        <h1 id="signin-title" ref={title} tabIndex={-1}>Đổi mật khẩu bắt buộc</h1>
        {enabled && <p className={styles.description}>Đặt mật khẩu mới để tiếp tục sử dụng RoadGuard.</p>}
      </div>
      {loading && <p className={styles.loading} role="status">Đang kiểm tra quyền đổi mật khẩu…</p>}
      {!loading && !enabled && <p className={styles.description}>Môi trường này chưa hỗ trợ đổi mật khẩu. Hãy liên hệ quản trị viên để được hỗ trợ.</p>}
      {enabled && <form className={styles.form} onSubmit={onSubmit} aria-labelledby="signin-title" aria-busy={busy}>
        <div className={styles.field}>
          <label htmlFor="sup-current-password">Mật khẩu hiện tại</label>
          <input id="sup-current-password" name="currentPassword" type="password" autoComplete="current-password"
            maxLength={1024} required/>
        </div>
        <div className={styles.field}>
          <label htmlFor="sup-new-password">Mật khẩu mới</label>
          <input id="sup-new-password" name="newPassword" type="password" autoComplete="new-password"
            maxLength={1024} required/>
        </div>
        <div className={styles.field}>
          <label htmlFor="sup-confirm-password">Xác nhận mật khẩu mới</label>
          <input id="sup-confirm-password" name="confirmPassword" type="password" autoComplete="new-password"
            maxLength={1024} required/>
        </div>
        <AccessError error={error}/>
        <button type="submit" disabled={busy} className={'primary ' + styles.submit}>
          {changing ? 'Đang đổi mật khẩu…' : 'Đổi mật khẩu'}<ArrowRight size={18} aria-hidden="true"/>
        </button>
      </form>}
      {!enabled && <AccessError error={error}/>}
      <button type="button" className={styles.leave} disabled={busy} onClick={onSignOut}>
        {signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
      </button>
    </div>
  </AccessScene>;
}
