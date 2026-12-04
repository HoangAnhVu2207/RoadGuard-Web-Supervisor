import {useState} from 'react';
import {Check, Copy} from 'lucide-react';
import './RecordMeta.scss';

export function ShortId({value, label = 'mã hồ sơ'}: {value: string; label?: string}) {
  const [copy, setCopy] = useState<'copied' | 'failed'>();
  return <span className="supId">
    <button type="button" title={value} aria-label={'Sao chép '+label+' #'+value.slice(0,4)}
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); setCopy('copied'); }
        catch { setCopy('failed'); }
      }}>
      #{value.slice(0,4)} {copy === 'copied' ? <Check size={12} aria-hidden="true"/> : <Copy size={12} aria-hidden="true"/>}
    </button>
    {copy && <span className="supSrOnly" role="status">{copy === 'copied' ? 'Đã sao chép mã' : 'Chưa sao chép được mã'}</span>}
  </span>;
}

export function StatusPill({children, tone = 'neutral'}: {children: string; tone?: 'neutral' | 'ok' | 'wait' | 'issue'}) {
  return <span className={'supStatus supStatus-'+tone}>{children}</span>;
}
