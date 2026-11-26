import { scanSdk } from './scanSdk';
import { MOBILE_ENGINEER_TITLE } from '../../../../src/shared/siteIdentity';

export const profile = {
  name: 'Đặng Văn Tiến',
  role: MOBILE_ENGINEER_TITLE,
  company: 'South Telecom',
  period: '04/2023',
  email: 'dvtien0805@gmail.com',
  github: 'https://github.com/tienDang0805',
  linkedin: 'https://www.linkedin.com/in/%C4%91%E1%BA%B7ng-v%C4%83n-ti%E1%BA%BFn-41623529b/',
  facebook: 'https://www.facebook.com/dvtien8599',
  education: {
    shortSchool: 'PTIT HCM',
    degree: 'Software Engineering',
    period: '2017–2022',
  },
};
export const contributions = [
  {
    title: ['Multi-barcode & Multi-box SDK', 'Multi-barcode & Multi-box SDK'], category: scanSdk.category, visual: scanSdk.visual,
    summary: scanSdk.intro, description: scanSdk.contribution, tags: scanSdk.tech,
  },
  {
    title: ['React Native & Mobile Systems', 'React Native & Mobile Systems'], category: 'Mobile · Systems', visual: 'systems',
    summary: ['Xây CRM B2B, SDK analytics hỗ trợ offline và nâng cấp app production.', 'Built B2B CRM features, offline analytics and upgraded a production app.'],
    description: [
      'Phụ trách phát triển CRM, ticket và chat, phối hợp với BE và BA từ yêu cầu đến release. Mình sửa lỗi, bảo trì app, xây SDK analytics hỗ trợ offline và nâng React Native từ 0.62.2 lên 0.77.3, xử lý tương thích trang nhớ 16 KB trên Android.',
      'Owned CRM, ticketing and chat features, working with backend engineers and business analysts from requirements to release. Fixed bugs, maintained the app, built the offline-capable analytics SDK and upgraded React Native from 0.62.2 to 0.77.3 with Android 16 KB page-size support.',
    ], tags: ['React Native', 'TypeScript', 'Redux', 'MMKV'],
  },
  {
    title: ['Tích hợp SDK robot Woni', 'Woni Robot SDK Integration'], category: 'Android Tablet · Robot', visual: 'robot',
    summary: ['Tích hợp SDK hãng trên tablet Android 6.0 (API 23) để Woni in phiếu và dẫn khách đến quầy.', 'Integrated the vendor SDK on Android 6.0 (API 23) tablets so Woni could print tickets and guide customers.'],
    description: [
      'Phát triển app trên tablet Android 6.0 (API 23) gắn trước ngực Woni. Tích hợp SDK hãng qua Java bridge để robot in phiếu và dẫn khách đến đúng quầy. Triển khai tại địa điểm khách hàng, hỗ trợ vận hành và sự kiện, bàn giao và hướng dẫn đội FSE.',
      'Developed the app for Woni’s chest-mounted Android 6.0 (API 23) tablet. Integrated the vendor SDK through a Java bridge so the robots could print tickets and guide customers to their counters. Deployed at the client site, supported operations and events, and trained the field service team.',
    ], tags: ['Android Tablet', 'React Native', 'Java Bridge', 'Vendor SDK'],
  },
] as const;
