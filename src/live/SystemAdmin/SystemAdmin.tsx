import {useState} from 'react';
import {Archive, BookOpenCheck, ShieldAlert} from 'lucide-react';
import {DefectCatalogPanel, LegalHoldPanel, RetentionPanel} from '../Operations/ReportAncillary';
import {PageHeader} from '../shared/PageHeader/PageHeader';
import {TabBar} from '../shared/TabBar/TabBar';
import './SystemAdmin.scss';

export default function SystemAdmin({project, retentionFile}: {project: string; retentionFile?: string}) {
  const [tab, setTab] = useState<'hold' | 'retention' | 'catalog'>(retentionFile ? 'retention' : 'hold');
  return <section className="stack systemAdminPage">
    <PageHeader
      title="Quản trị hệ thống"
      subtitle="Thiết lập phong tỏa pháp lý (Legal Hold), căn cứ lưu giữ tệp dự án và danh mục khiếm khuyết TCVN."
    />
    <TabBar
      ariaLabel="Phân mục quản trị hệ thống"
      active={tab}
      onChange={setTab}
      items={[
        {id: 'hold', label: 'Phong tỏa pháp lý', icon: <ShieldAlert size={16} aria-hidden="true"/>},
        {id: 'retention', label: 'Lưu giữ & Đánh giá tệp', icon: <Archive size={16} aria-hidden="true"/>},
        {id: 'catalog', label: 'Danh mục khiếm khuyết TCVN', icon: <BookOpenCheck size={16} aria-hidden="true"/>},
      ]}
    />
    <div className="panel systemAdminPanel">
      {tab === 'hold'
        ? <LegalHoldPanel project={project} file={retentionFile}/>
        : tab === 'retention'
          ? <RetentionPanel project={project} initialFile={retentionFile}/>
          : <DefectCatalogPanel/>}
    </div>
  </section>;
}
