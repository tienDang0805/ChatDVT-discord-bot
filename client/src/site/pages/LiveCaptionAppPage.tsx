import { Link } from 'react-router-dom';
import { LIVE_CAPTION_APP as app } from '../../../../src/shared/browserApps';
import { usePageMeta } from '../../shared/hooks/usePageMeta';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { SiteLayout } from '../components/SiteLayout';

export function LiveCaptionAppPage() {
  const { locale, pathFor } = useLanguage();
  const en = locale === 'en';
  usePageMeta(app.name, { description: app.description[locale], image: app.previewImage });

  const steps = en ? [
    'Play a podcast or video and click the Chrome extension icon to show two floating lines of captions.',
    'If Chrome asks for the English speech pack, select Tải tiếng Anh in the floating window.',
    'Select a word or phrase and click Dịch to see its meaning and word class. Press Esc for live captions, or close the window to stop.',
  ] : [
    'Phát podcast hoặc video rồi bấm icon extension để hiện hai dòng phụ đề nổi.',
    'Nếu Chrome yêu cầu gói nhận dạng, bấm Tải tiếng Anh ngay trong khung nổi.',
    'Bôi đen chữ và bấm Dịch để xem nghĩa, từ loại. Nhấn Esc để về trực tiếp hoặc đóng khung để dừng.',
  ];

  return <SiteLayout><article className="site-container apps-page wallpaper-page">
    <Link className="apps-back" to={pathFor('/apps')}>← {en ? 'Apps & software' : 'Ứng dụng & phần mềm'}</Link>
    <header className="apps-opening">
      <p className="site-kicker">{en ? 'CHROME EXTENSION' : 'TIỆN ÍCH CHROME'}</p>
      <h1>{app.name}</h1>
      <p>{app.description[locale]}</p>
    </header>
    <figure className="wallpaper-preview">
      <img src={app.previewImage} width={1280} height={800} decoding="async" alt={en ? 'English captions and a Vietnamese translation in a window over VS Code' : 'Phụ đề tiếng Anh và bản dịch tiếng Việt trong khung nổi trên VS Code'} />
      <figcaption>{en ? 'The floating caption window on macOS.' : 'Khung phụ đề nổi trên macOS.'}</figcaption>
    </figure>
    <section className="wallpaper-section wallpaper-start" aria-labelledby="caption-start">
      <h2 id="caption-start">{en ? 'How it works' : 'Cách sử dụng'}</h2>
      <div>
        <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p>{en ? 'The extension keeps a 90-second caption history in memory. Speech recognition and translation use Chrome’s on-device language packs.' : 'Extension giữ lịch sử phụ đề 90 giây trong bộ nhớ. Nhận dạng và dịch dùng gói ngôn ngữ cục bộ của Chrome.'}</p>
        <Link className="apps-text-link" to={pathFor(app.privacyPath)}>{en ? 'Extension privacy policy' : 'Chính sách riêng tư của extension'} ↗</Link>
      </div>
    </section>
  </article></SiteLayout>;
}

export function LiveCaptionPrivacyPage() {
  const { locale, pathFor } = useLanguage();
  const en = locale === 'en';
  const title = app.privacyTitle[locale];
  usePageMeta(title, { description: app.privacyDescription[locale], noIndex: true });

  const sections = en ? [
    {
      title: 'Data used in a session',
      text: 'When you click its icon, the extension accesses audio from the selected tab to play it back and generate captions. To suggest alternate sources, it reads the names and audio status of tabs that may be playing. When you request a translation, it passes the selected caption text to Chrome’s on-device Translator API.',
    },
    {
      title: 'On-device processing',
      text: 'The extension uses Chrome’s on-device recognition and translation. Chrome may connect to download the language packs. The extension does not send tab audio, captions, translations or browsing history to the developer or an external service. It has no analytics or account requirement.',
    },
    {
      title: 'Retention and deletion',
      text: 'The session keeps approximately 90 seconds of caption history in memory. The visible transcript remains in place while you review a selection. Close the floating window or select Dừng phụ đề in the extension menu to release capture and clear session data. The extension saves no recordings, captions or translations to disk.',
    },
  ] : [
    {
      title: 'Dữ liệu dùng trong phiên',
      text: 'Khi bạn bấm icon, extension truy cập âm thanh của tab được chọn để phát lại và tạo phụ đề. Để gợi ý đổi nguồn, extension đọc tên và trạng thái đang phát của các tab phù hợp. Khi bạn yêu cầu dịch, extension chuyển phần phụ đề được bôi đen cho Translator API cục bộ của Chrome.',
    },
    {
      title: 'Xử lý trên thiết bị',
      text: 'Extension dùng nhận dạng và dịch trên thiết bị của Chrome. Chrome có thể kết nối mạng để tải gói ngôn ngữ. Extension không gửi âm thanh của tab, phụ đề, bản dịch hoặc lịch sử duyệt web cho nhà phát triển hay dịch vụ bên ngoài. Extension không dùng analytics và không yêu cầu tài khoản.',
    },
    {
      title: 'Lưu giữ và xóa dữ liệu',
      text: 'Phiên giữ khoảng 90 giây lịch sử phụ đề trong bộ nhớ. Phụ đề đang hiển thị giữ nguyên trong lúc bạn xem lại vùng chọn. Đóng khung nổi hoặc chọn Dừng phụ đề trong menu extension để giải phóng capture và xóa dữ liệu phiên. Extension không lưu file ghi âm, phụ đề hoặc bản dịch vào đĩa.',
    },
  ];

  return <SiteLayout><article className="site-container apps-page">
    <Link className="apps-back" to={pathFor(app.path)}>← {app.name}</Link>
    <header className="apps-opening"><h1>{title}</h1><p>{app.privacyDescription[locale]}</p></header>
    <div className="max-w-3xl space-y-8">
      {sections.map(section => <section className="space-y-3" key={section.title}>
        <h2 className="text-xl font-semibold">{section.title}</h2>
        <p>{section.text}</p>
      </section>)}
      <Link className="apps-text-link" to={pathFor('/me')}>{en ? 'Contact Đặng Văn Tiến' : 'Liên hệ Đặng Văn Tiến'} ↗</Link>
    </div>
  </article></SiteLayout>;
}
