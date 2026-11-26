import { scanSdk, scanDetails } from '../content/scanSdk';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { Reveal } from './Reveal';
import { WorkVisual } from './WorkVisual';
import { WorkTechTags } from './WorkTechTags';

const work = [
  scanSdk,
  {
    visual: 'systems',
    category: 'REACT NATIVE · MOBILE SYSTEMS',
    title: ['React Native, từ nghiệp vụ đến hạ tầng mobile.', 'React Native, from business workflows to mobile infrastructure.'],
    intro: ['Phát triển ứng dụng B2B, xử lý luồng nghiệp vụ, xây SDK analytics hỗ trợ offline và nâng cấp các ứng dụng React Native đang vận hành.', 'Built B2B apps and business workflows, developed an offline-capable analytics SDK, and upgraded React Native applications in production.'],
    contribution: ['Mình phát triển CRM, ticket và chat cùng đội BE và BA, sửa lỗi và bảo trì app production. Mình cũng xây SDK analytics và nâng cấp React Native từ 0.62.2 lên 0.77.3.', 'I built CRM, ticketing and chat with backend engineers and business analysts, fixed production bugs and maintained the app. I also built the analytics SDK and upgraded React Native from 0.62.2 to 0.77.3.'],
    tech: ['React Native', 'TypeScript', 'Redux', 'MMKV', 'REST API', 'Android', 'Gradle'],
  },
  {
    visual: 'robot',
    category: 'REACT NATIVE · ANDROID · FIELD DELIVERY',
    title: ['Tablet điều khiển robot Woni.', 'The tablet that runs Woni.'],
    intro: ['Khách chọn dịch vụ trên tablet. Woni in phiếu và dẫn khách đến đúng quầy giao dịch.', 'Customers select a service on the tablet. Woni prints a ticket and guides them to the right counter.'],
    contribution: ['Mình phát triển app React Native trên tablet Android 6.0 (API 23) và tích hợp SDK hãng qua Java bridge. Làm việc với khách hàng từ lúc nhận yêu cầu đến triển khai tại địa điểm khách hàng và bàn giao cho đội FSE.', 'I built the React Native app for the Android 6.0 (API 23) tablet and integrated the vendor SDK through a Java bridge. I worked with customers from requirements through onsite deployment and handover to the field service team.'],
    tech: ['React Native', 'Java', 'Android Tablet', 'Native Bridge', 'Vendor SDK'],
  },
] as const;

export function SelectedWork() {
  const { locale } = useLanguage();
  const en = locale === 'en', language = en ? 1 : 0;
  return <div className="lh-work-grid">{work.map((item, index) => (
    <Reveal key={item.category}>
      <article className={'lh-work-card lh-work-card--' + index}>
        <div className="work-case-copy">
          <p className="lh-kicker work-case-kicker"><span className="lh-section-number">0{index + 1}</span>{item.category}</p>
          <h3>{item.title[language]}</h3>
          <p>{item.intro[language]}</p>
          <h4>{en ? 'My contribution' : 'Phần mình phụ trách'}</h4>
          <p>{item.contribution[language]}</p>
          {index === 0 && <details className="work-case-details">
            <summary>{en ? 'Technical details' : 'Chi tiết kỹ thuật'}</summary>
            <ul>{scanDetails.map(detail => <li key={detail[0]}>{detail[language]}</li>)}</ul>
          </details>}
          <WorkTechTags items={item.tech} en={en} />
        </div>
        <WorkVisual kind={item.visual} />
      </article>
    </Reveal>
  ))}</div>;
}
