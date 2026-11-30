import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Download, Github, Mail, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../../shared/hooks/usePageMeta';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { SiteLayout } from '../components/SiteLayout';
import { AnimatedHeadline } from '../components/AnimatedHeadline';
import { Mascot } from '../components/Mascot';
import { WorkVisual } from '../components/WorkVisual';
import { WorkTechTags } from '../components/WorkTechTags';
import { profile, contributions } from '../content/profileData';
import { ME_PAGE_META } from '../../../../src/shared/siteIdentity';
import { scanDetails } from '../content/scanSdk';
import { CHATDVT_HISTORY_PATH } from '../../../../src/shared/chatdvt';

export function MePage() {
  const { locale, pathFor } = useLanguage();
  const en = locale === 'en', language = en ? 1 : 0;
  const meta = ME_PAGE_META[locale];
  usePageMeta(meta.title, { description: meta.description, schema: 'profile' });
  const [project, setProject] = useState<(typeof contributions)[number] | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const projectTrigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (project && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [project]);
  return <SiteLayout hideFooterContact><div className="me-profile">
    <section className="me-hero me-wrap" aria-labelledby="me-heading">
      <div className="me-hero-copy">
        <div className="me-summary">
          <div className="me-identity">
            <figure className="me-portrait"><img src="/images/tien-dang-profile.jpg" alt={en ? 'Portrait of Đặng Văn Tiến' : 'Chân dung Đặng Văn Tiến'} width={320} height={320} /></figure>
            <div className="me-identity-copy">
              <AnimatedHeadline id="me-heading" lines={[profile.name]} className="page-title" />
              <p className="me-role">{profile.role}</p>
            </div>
          </div>
          <p className="me-hero-meta">
            <strong>{profile.company}</strong>
            <span>{profile.period} – {en ? 'present' : 'hiện tại'}</span>
            <span>{en ? 'Ho Chi Minh City' : 'TP. Hồ Chí Minh'}</span>
          </p>
          <p className="me-intro">{en
            ? <>I’m Tiến. I build mobile apps for businesses, ship new features and debug issues on real devices. Outside work, I build ChatDVT and write about what I learn along the way.</>
            : <>Mình là Tiến. Mình làm ứng dụng mobile cho doanh nghiệp, từ phát triển tính năng đến debug trên thiết bị thật. Ngoài giờ, mình phát triển ChatDVT và viết về những gì học được khi làm sản phẩm.</>}</p>
          <div className="me-hero-actions">
            <a className="me-button me-button-primary" href="#experience">{en ? 'View experience' : 'Xem kinh nghiệm'}</a>
            <a className="me-button" href="/api/website/cv/download" download>
              <Download size={17} aria-hidden="true" />
              {en ? 'Download CV' : 'Tải CV'}
            </a>
            <a className="me-button" href={`mailto:${profile.email}`}>
              <Mail size={17} aria-hidden="true" />
              {en ? 'Email me' : 'Liên hệ qua email'}
            </a>
            <a className="me-text-link" href={profile.github} target="_blank" rel="noreferrer">
              <Github size={17} aria-hidden="true" />
              GitHub
            </a>
          </div>
        </div>
        <div className="me-focus" id="technologies">
          <a className="me-focus-link" href="#project-systems">
            <img src="/images/technology/react.svg" alt="" width={26} height={26} />
            <span><strong>React Native</strong><small>{en ? 'Cross-platform apps for iOS and Android' : 'Ứng dụng đa nền tảng iOS và Android'}</small></span>
          </a>
          <a className="me-focus-link" href="#project-scanner">
            <img src="/images/technology/kotlin.svg" alt="" width={26} height={26} />
            <span><strong>Android native · Kotlin</strong><small>{en ? 'Android SDKs and hardware integration' : 'SDK Android và tích hợp thiết bị'}</small></span>
          </a>
        </div>
      </div>
    </section>
    <section className="me-work me-wrap" id="experience" aria-labelledby="me-work">
      <div className="me-section-heading"><h2 id="me-work">{en ? 'Selected experience' : 'Kinh nghiệm nổi bật'}</h2></div>
      <div className="me-work-grid">
        {contributions.map(item => (
          <article className="me-work-card" id={'project-' + item.visual} key={item.visual}>
            <p className="me-card-type">{item.category}</p>
            <h3>{item.title[language]}</h3>
            <p>{item.summary[language]}</p>
            <WorkTechTags items={item.tags} en={en} />
            <button type="button" className="me-project-open" aria-haspopup="dialog" aria-label={(en ? 'View project: ' : 'Xem dự án: ') + item.title[language]} onClick={event => {
              projectTrigger.current = event.currentTarget;
              setProject(item);
            }}>{en ? 'View project' : 'Xem dự án'}<ArrowUpRight size={17} aria-hidden="true" /></button>
          </article>
        ))}
      </div>
    </section>
    <dialog ref={dialog} className="me-project-dialog" aria-labelledby={project ? 'me-project-title' : undefined} onClick={event => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }} onClose={() => {
      setProject(null);
      projectTrigger.current?.focus({ preventScroll: true });
    }}>
      {project && <div className="me-project-content">
        <header>
          <div><p className="me-project-category">{project.category}</p><h2 id="me-project-title">{project.title[language]}</h2></div>
          <button type="button" className="me-project-close" autoFocus aria-label={en ? 'Close project' : 'Đóng chi tiết dự án'} onClick={() => dialog.current?.close()}><X size={22} aria-hidden="true" /></button>
        </header>
        <div className="me-project-body">
          <div>
            <h3>{en ? 'My contribution' : 'Phần mình phụ trách'}</h3>
            <p>{project.description[language]}</p>
            {project.visual === 'scanner' && <details className="work-case-details">
              <summary>{en ? 'Technical details' : 'Chi tiết kỹ thuật'}</summary>
              <ul>{scanDetails.map(detail => <li key={detail[0]}>{detail[language]}</li>)}</ul>
            </details>}
            <WorkTechTags items={project.tags} en={en} />
          </div>
          <WorkVisual kind={project.visual} />
        </div>
      </div>}
    </dialog>
    <section className="me-edu me-wrap" id="education" aria-labelledby="me-edu">
      <div className="me-section-heading"><h2 id="me-edu">{en ? 'Education' : 'Học vấn'}</h2></div>
      <div className="me-edu-card">
        <div className="me-school-mark"><img src="/images/ptit-hcm-logo.png" alt="" width={300} height={300} loading="lazy" /></div>
        <div>
          <h3>{profile.education.degree}</h3>
          <p>{profile.education.shortSchool} · {en ? 'Class of' : 'Khóa'} {profile.education.period}</p>
        </div>
      </div>
      <p className="me-learning">
        <strong>{en ? 'Learning goal' : 'Mục tiêu học tiếp'}</strong>
        {' · '}
        {en ? 'Study toward' : 'Học để thi'}
        {' '}
        <a className="me-inline-link" href="https://aws.amazon.com/certification/certified-developer-associate/">AWS Certified Developer - Associate</a>.
      </p>
    </section>
    <section className="me-side me-wrap" aria-labelledby="me-side"><div className="me-side-grid"><div className="me-side-heading"><div><h2 id="me-side">{en ? 'Outside work' : 'Ngoài công việc'}</h2><p className="me-side-label">{en ? 'CHATDVT & EXPERIMENTS' : 'CHATDVT & NHỮNG THỬ NGHIỆM'}</p></div><Mascot character="chatdvt" size={160} action="tablet-show" /></div><div className="me-side-copy">
      <p>{en ? 'I also work on ' : 'Mình làm thêm '}<Link className="me-inline-link" to={pathFor('/discord')}>ChatDVT</Link>{en ? ' — an AI bot I originally wrote for the 8D group on Telegram, which later moved to Discord and gained web chat. It’s also where I experiment with Node.js, AI APIs and deploying applications to a server.' : ' — một bot AI ban đầu mình viết để nghịch với nhóm 8D trên Telegram, sau này chuyển sang Discord và có thêm bản chat trên web. Đây cũng là nơi mình thử nghiệm Node.js, AI API và cách triển khai ứng dụng lên server.'}</p>
      <p>{en ? 'Occasionally, I write blog posts, make small tools or try new technologies that I find interesting.' : 'Thỉnh thoảng mình viết blog, làm các công cụ nhỏ hoặc thử những công nghệ mới mà mình thấy thú vị.'}</p>
      <div className="me-side-links"><Link className="me-text-link" to={pathFor('/chat')}>{en ? 'Chat with ChatDVT' : 'Chat với ChatDVT'}</Link><Link className="me-text-link" to={pathFor(CHATDVT_HISTORY_PATH)}>{en ? 'The ChatDVT origin story (Vietnamese)' : 'Câu chuyện ChatDVT'}</Link></div>
    </div></div></section>
  </div></SiteLayout>;
}
