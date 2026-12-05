import {SearchField} from '@/components/arc/search-field/search-field';
import './SearchInput.scss';

export function SearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
}) {
  return <div className="rgArcSearchWrap">
    <SearchField
      label={ariaLabel}
      value={value}
      onValueChange={onChange}
      placeholder={placeholder}
      aria-label={ariaLabel}
    />
  </div>;
}
