import {useRef, useState, type FormEventHandler} from 'react';
import {useGSAP} from '@gsap/react';
import {gsap} from 'gsap';
import {ArrowRight, CircleAlert, Eye, EyeOff, Route} from 'lucide-react';
import {RoadPhoto} from '../components/RoadPhoto/RoadPhoto';
import styles from './SupervisorLogin.module.scss';

gsap.registerPlugin(useGSAP);

type Props = {
  loading: boolean;
  signingIn: boolean;
  error: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export function SupervisorLogin({loading, signingIn, error, onSubmit}: Props) {
  const scene = useRef<HTMLElement>(null);
  const photo = useRef<HTMLDivElement>(null);
  const [showPassword, setShowPassword] = useState(false);
  const visibilityLabel = showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';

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
          <form className={styles.form} onSubmit={onSubmit} aria-labelledby="signin-title" aria-busy={signingIn}>
            <div className={styles.formHeading}>
              <h1 id="signin-title">Đăng nhập</h1>
            </div>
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
            {error && <div className={styles.error} role="alert"><CircleAlert size={18} aria-hidden="true"/><span>{error}</span></div>}
            {loading && <p className={styles.loading} role="status">Đang kiểm tra phiên làm việc…</p>}
            <button type="submit" disabled={loading || signingIn} className={'primary ' + styles.submit}>
              {signingIn ? 'Đang đăng nhập…' : 'Đăng nhập'}<ArrowRight size={18} aria-hidden="true"/>
            </button>
          </form>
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
