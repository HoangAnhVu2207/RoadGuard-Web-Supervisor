import {ArrowDown, ArrowUp, ArrowUpDown, Search, X} from 'lucide-react';
import {useMemo, useState, type ReactNode} from 'react';
import {EmptyState} from '../ResourceState/ResourceState';
import './DataTable.scss';

export type Column<T> = {
  key: string;
  header: string;
  width?: string;
  align?: 'left' | 'right' | 'center';
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
  mobilePrimary?: boolean;
  mobileMeta?: boolean;
};

export type FilterOption = {value: string; label: string; count?: number};

export function DataTable<T>({
  rows,
  rowKey,
  columns,
  searchPlaceholder,
  searchText,
  filterLabel,
  filterOptions,
  filterMatch,
  defaultSort,
  emptyTitle = 'Chưa có dữ liệu.',
  emptyFilteredTitle = 'Không có mục nào khớp bộ lọc hiện tại.',
  toolbarExtra,
  onRowClick,
  ariaLabel = 'Danh sách dữ liệu',
}: {
  rows: T[];
  rowKey: (row: T) => string;
  columns: Column<T>[];
  searchPlaceholder?: string;
  searchText?: (row: T) => string;
  filterLabel?: string;
  filterOptions?: FilterOption[];
  filterMatch?: (row: T, value: string) => boolean;
  defaultSort?: {key: string; dir: 'asc' | 'desc'};
  emptyTitle?: string;
  emptyFilteredTitle?: string;
  toolbarExtra?: ReactNode;
  onRowClick?: (row: T) => void;
  ariaLabel?: string;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState(defaultSort);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(row => {
      if (filter && filterMatch && !filterMatch(row, filter)) return false;
      if (q && searchText && !searchText(row).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, query, filter, filterMatch, searchText]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const col = columns.find(c => c.key === sort.key);
    if (!col?.sortValue) return filtered;
    const getVal = col.sortValue;
    return [...filtered].sort((a, b) => {
      const av = getVal(a), bv = getVal(b);
      const cmp = typeof av === 'number' && typeof bv === 'number'
        ? av - bv : String(av).localeCompare(String(bv), 'vi');
      return sort.dir === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sort, columns]);

  const hasFilters = Boolean(query.trim() || filter);
  const showToolbar = Boolean(searchText || (filterOptions && filterOptions.length) || toolbarExtra);

  function toggleSort(key: string) {
    setSort(prev => !prev || prev.key !== key ? {key, dir: 'asc'}
      : prev.dir === 'asc' ? {key, dir: 'desc'} : undefined);
  }

  return <div className="rgTableWrap">
    {showToolbar && <div className="rgTableToolbar">
      <div className="rgTableControls">
        {searchText && <label className="rgTableSearch">
          <Search size={15} aria-hidden="true"/>
          <input type="search" value={query} onChange={e => setQuery(e.target.value)}
            placeholder={searchPlaceholder || 'Tìm kiếm…'} aria-label={searchPlaceholder || 'Tìm kiếm'}/>
          {query && <button type="button" className="rgSearchClear" aria-label="Xóa từ khóa" onClick={() => setQuery('')}>
            <X size={14} aria-hidden="true"/>
          </button>}
        </label>}
        {filterOptions && filterOptions.length > 0 && <label className="rgTableFilter">
          <span>{filterLabel || 'Trạng thái'}</span>
          <select value={filter} onChange={e => setFilter(e.target.value)} aria-label={filterLabel || 'Lọc trạng thái'}>
            <option value="">Tất cả ({rows.length})</option>
            {filterOptions.map(o => <option key={o.value} value={o.value}>
              {o.label}{o.count !== undefined ? ` (${o.count})` : ''}
            </option>)}
          </select>
        </label>}
        {hasFilters && <button type="button" className="secondary rgClearBtn" onClick={() => { setQuery(''); setFilter(''); }}>
          Xóa bộ lọc
        </button>}
      </div>
      <div className="rgTableMeta">
        {toolbarExtra}
        <span className="rgTableCount">{sorted.length} / {rows.length} mục</span>
      </div>
    </div>}

    {!rows.length ? <EmptyState title={emptyTitle}/> : !sorted.length ? <EmptyState title={emptyFilteredTitle}>
      <button type="button" className="secondary" onClick={() => { setQuery(''); setFilter(''); }}>Xóa bộ lọc</button>
    </EmptyState> : <>
      <div className="rgTableScroll">
        <table className="rgTable" aria-label={ariaLabel}>
          <thead>
            <tr>
              {columns.map(col => <th key={col.key} style={col.width ? {width: col.width} : undefined}
                className={col.align ? 'rgAlign-' + col.align : undefined}>
                {col.sortValue ? <button type="button" className="rgSortBtn" onClick={() => toggleSort(col.key)}>
                  <span>{col.header}</span>
                  {sort?.key === col.key
                    ? sort.dir === 'asc' ? <ArrowUp size={13} aria-hidden="true"/> : <ArrowDown size={13} aria-hidden="true"/>
                    : <ArrowUpDown size={13} aria-hidden="true" className="rgSortIdle"/>}
                </button> : col.header}
              </th>)}
            </tr>
          </thead>
          <tbody>
            {sorted.map(row => <tr key={rowKey(row)} className={onRowClick ? 'rgRowClickable' : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}>
              {columns.map(col => <td key={col.key} className={col.align ? 'rgAlign-' + col.align : undefined}>
                {col.render(row)}
              </td>)}
            </tr>)}
          </tbody>
        </table>
      </div>

      <div className="rgMobileCards" aria-label={ariaLabel}>
        {sorted.map(row => <article key={rowKey(row)} className="rgMobileCard">
          {columns.map(col => <div key={col.key} className={'rgMobileField' + (col.mobilePrimary ? ' isPrimary' : '') + (col.mobileMeta ? ' isMeta' : '')}>
            {!col.mobilePrimary && <span className="rgMobileLabel">{col.header}</span>}
            <div className="rgMobileVal">{col.render(row)}</div>
          </div>)}
        </article>)}
      </div>
    </>}
  </div>;
}
