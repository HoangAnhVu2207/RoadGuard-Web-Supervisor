import {useRef, useState} from 'react';
import {ApiError, errorText} from './http';

type CommandStatus = {busy?: boolean; error?: string; unresolved?: boolean; stale?: boolean};
type Attempt<Input, Receipt> = {input: Input; key: string; receipt?: {value: Receipt}};

export function useCheckedCommand<Input, Receipt, Result>(
  send: (input: Input, key: string) => Promise<Receipt>,
  verify: (receipt: Receipt, input: Input) => Promise<Result>,
  onSaved: (result: Result) => void,
  describeError = errorText,
) {
  const active = useRef<Attempt<Input, Receipt> | undefined>(undefined);
  const busy = useRef(false);
  const [status, setStatus] = useState<CommandStatus>({});

  async function execute(input?: Input) {
    if (busy.current || status.stale) return;
    const attempt = active.current ?? (input === undefined ? undefined : {input, key: crypto.randomUUID()});
    if (!attempt) return;
    active.current = attempt;
    busy.current = true;
    setStatus({busy:true});
    try {
      attempt.receipt ??= {value:await send(attempt.input, attempt.key)};
      const result = await verify(attempt.receipt.value, attempt.input);
      active.current = undefined;
      setStatus({});
      onSaved(result);
    } catch (error) {
      const rejected = !attempt.receipt && error instanceof ApiError && error.status >= 400 && error.status < 500
        && error.status !== 408 && error.status !== 429;
      if (rejected) {
        active.current = undefined;
        const stale = error.status === 412 || [
          'concurrency_conflict','project_concurrency_conflict','routing_evaluation_stale','case_already_assigned',
          'retention_inventory_stale','retention_inventory_incomplete',
        ].includes(error.code ?? '');
        setStatus({stale, error:stale ? 'Dữ liệu đã thay đổi. Tải bản mới và xác nhận lại.' : describeError(error)});
      } else {
        setStatus({unresolved:true, error:attempt.receipt ? 'Máy chủ đã nhận lệnh. Chưa đọc lại được kết quả.' : describeError(error)});
      }
    } finally {
      busy.current = false;
    }
  }

  return {status, execute, reset:()=>setStatus({})};
}
