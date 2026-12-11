import { useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ChevronDown, FileText, Gamepad2, Image, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../../shared/hooks/usePageMeta';
import { Mascot } from '../components/Mascot';
import { ProductProof } from '../components/ProductProof';
import { SiteLayout } from '../components/SiteLayout';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { CHATDVT_META, CHATDVT_HISTORY_PATH } from '../../../../src/shared/chatdvt';
import { CHATDVT_SOURCE_URL } from '../../../../src/shared/siteIdentity';

const INVITE_URL = 'https://discord.com/oauth2/authorize?client_id=1376397644238426173&permissions=277025441856&integration_type=0&scope=bot+applications.commands';

const capabilities = [
  {
    icon: MessageCircle,
    title: 'Hỏi AI ngay trong kênh',
    text: 'Mention @ChatDVT rồi đặt câu hỏi. Bot dùng các tin nhắn trước đó làm ngữ cảnh.',
  },
  {
    icon: Image,
    title: 'Phân tích ảnh và video',
    text: 'Đính kèm ảnh hoặc video cùng câu hỏi để bot mô tả, phân tích và giải thích nội dung.',
  },
  {
    icon: FileText,
    title: 'Theo kịp cuộc trò chuyện',
    text: 'Dùng /sum để nắm ý chính của những tin nhắn gần đây khi bạn vừa quay lại kênh.',
  },
  {
    icon: Gamepad2,
    title: 'Mini game trên Discord',
    text: 'Chơi Quiz, Wordle, Code Challenge hoặc so đạo hạnh trên bảng Cường Giả ngay trong Discord.',
  },
];

const capabilitiesEn = [
  { icon: MessageCircle, title: 'Ask AI in the channel', text: 'Mention @ChatDVT and ask a question. The bot keeps context so the conversation stays coherent.' },
  { icon: Image, title: 'Understand images and video', text: 'Attach an image or video with your question and the bot can describe, analyze, and explain it.' },
  { icon: FileText, title: 'Catch up on the conversation', text: 'Use /sum to get the main points from recent messages when you return to a busy channel.' },
  { icon: Gamepad2, title: 'Play together in Discord', text: 'Play Quiz, Wordle, Code Challenge, or compare cultivation rankings directly in Discord.' },
];

const steps = [
  {
    title: 'Thêm ChatDVT',
    text: 'Mời bot vào server và cấp quyền đọc, gửi tin nhắn cùng quyền dùng slash command.',
  },
  {
    title: 'Mention để bắt đầu',
    text: 'Gõ @ChatDVT kèm câu hỏi. Nếu gửi ảnh hoặc video, hãy nói rõ điều bạn muốn bot phân tích.',
  },
  {
    title: 'Xem lệnh bằng /help',
    text: 'Dùng /help để xem các lệnh đang hoạt động, hoặc chọn mini game cho cả channel.',
  },
];

const stepsEn = [
  { title: 'Add ChatDVT', text: 'Invite the bot and grant permission to read and send messages and use slash commands.' },
  { title: 'Mention it to begin', text: 'Type @ChatDVT with your question. For images or videos, explain what you want the bot to analyze.' },
  { title: 'Explore with /help', text: 'Use /help to see every active command, or start a mini game for the whole channel.' },
];

const commandGroups = [
  {
    title: 'Chat, tóm tắt, hồ sơ',
    description: 'Lệnh chat AI, tóm tắt tin nhắn và xem hồ sơ thành viên.',
    commands: [
      { syntax: '/help', text: 'Xem danh sách lệnh đang dùng được.' },
      { syntax: '/identity menu', text: 'Mở menu tạo và quản lý identity cá nhân.' },
      { syntax: '/identity view user:@thành_viên', text: 'Xem identity của bạn hoặc một thành viên.' },
      { syntax: '/sum [limit]', text: 'Tóm tắt 5–100 tin nhắn gần nhất; mặc định là 50.' },
      { syntax: '/cuonggia bang', text: 'Xem top 10 cường giả dựa trên thâm niên, hoạt động và role.' },
      { syntax: '/cuonggia hoso [thanhvien]', text: 'Xem cảnh giới và chỉ số của một thành viên.' },
      { syntax: '/cuonggia cach-tinh', text: 'Xem cách tính điểm.' },
    ],
  },
  {
    title: 'Game ngắn cho cả kênh',
    description: 'Quiz, Wordle và Code Challenge chơi ngay trong Discord.',
    commands: [
      { syntax: '/quiz setup', text: 'Tạo một ván quiz và chọn cấu hình trước khi chơi.' },
      { syntax: '/quiz cancel', text: 'Hủy ván quiz đang chạy trong kênh.' },
      { syntax: '/wordle setup', text: 'Bắt đầu một ván Wordle.' },
      { syntax: '/wordle cancel', text: 'Hủy ván Wordle đang chạy.' },
      { syntax: '/code start [questions] [topic] [difficulty] [time]', text: 'Tạo Code Challenge theo chủ đề, độ khó và thời gian.' },
      { syntax: '/code cancel', text: 'Hủy Code Challenge hiện tại.' },
      { syntax: '/code leaderboard', text: 'Xem bảng xếp hạng Code Challenge.' },
      { syntax: '/code stats', text: 'Xem thống kê Code Challenge của bạn.' },
    ],
  },
  {
    title: 'Cấu hình cho từng server',
    description: 'Nhóm lệnh quản trị chỉ dành cho người có quyền phù hợp.',
    commands: [
      { syntax: '/reset-chat-history', text: 'Xóa lịch sử chat AI đã lưu trong server này. Cần quyền Quản lý máy chủ và xác nhận RESET.' },
      { syntax: '/setting view', text: 'Xem cấu hình AI hiện tại của server.' },
      { syntax: '/setting edit', text: 'Chỉnh prompt và thiết lập phản hồi của bot.' },
      { syntax: '/setting reset', text: 'Đưa cấu hình bot về mặc định.' },
      { syntax: '/setapikey set', text: 'Lưu API key dùng riêng cho server.' },
      { syntax: '/setapikey view', text: 'Kiểm tra trạng thái API key hiện tại.' },
      { syntax: '/setapikey remove', text: 'Gỡ API key khỏi cấu hình server.' },
      { syntax: '/cuonggia dongbo', text: 'Đồng bộ thống kê tin nhắn lịch sử; yêu cầu quyền Manage Server.' },
    ],
  },
];

const commandGroupsEn = [
  {
    title: 'Ask, summarize, and create profiles',
    description: 'Commands for AI chat and contextual information in your server.',
    commands: [
      { syntax: '/help', text: 'See the current list of available commands.' },
      { syntax: '/identity menu', text: 'Open the menu for creating and managing your identity.' },
      { syntax: '/identity view user:@member', text: "View your own or another member's identity." },
      { syntax: '/sum [limit]', text: 'Summarize the latest 5–100 messages; the default is 50.' },
      { syntax: '/cuonggia bang', text: 'View the top 10 cultivators based on tenure, activity, and roles.' },
      { syntax: '/cuonggia hoso [thanhvien]', text: "Inspect a member's cultivation realm and stats." },
      { syntax: '/cuonggia cach-tinh', text: 'View the transparent scoring formula.' },
    ],
  },
  {
    title: 'Short games for the whole channel',
    description: 'Easy to start, quick to finish, and no complicated system to learn.',
    commands: [
      { syntax: '/quiz setup', text: 'Create and configure a quiz before playing.' },
      { syntax: '/quiz cancel', text: 'Cancel the quiz running in the channel.' },
      { syntax: '/wordle setup', text: 'Start a Wordle game.' },
      { syntax: '/wordle cancel', text: 'Cancel the current Wordle game.' },
      { syntax: '/code start [questions] [topic] [difficulty] [time]', text: 'Create a Code Challenge with a topic, difficulty, and time limit.' },
      { syntax: '/code cancel', text: 'Cancel the current Code Challenge.' },
      { syntax: '/code leaderboard', text: 'View the Code Challenge leaderboard.' },
      { syntax: '/code stats', text: 'View your Code Challenge statistics.' },
    ],
  },
  {
    title: 'Configure the bot for your server',
    description: 'Administration commands available only to members with the appropriate permissions.',
    commands: [
      { syntax: '/reset-chat-history', text: 'Clear AI chat history stored for this server. Requires Manage Server and RESET confirmation.' },
      { syntax: '/setting view', text: "View the server's current AI configuration." },
      { syntax: '/setting edit', text: "Edit the bot's prompt and response settings." },
      { syntax: '/setting reset', text: 'Restore the default bot configuration.' },
      { syntax: '/setapikey set', text: 'Save a private API key for this server.' },
      { syntax: '/setapikey view', text: 'Check the current API key status.' },
      { syntax: '/setapikey remove', text: "Remove the API key from the server's configuration." },
      { syntax: '/cuonggia dongbo', text: 'Sync historical message statistics; requires Manage Server permission.' },
    ],
  },
];

export function DiscordPage() {
  const { locale, pathFor } = useLanguage();
  const isEn = locale === 'en';
  const pageCapabilities = isEn ? capabilitiesEn : capabilities;
  const pageSteps = isEn ? stepsEn : steps;
  const pageCommandGroups = isEn ? commandGroupsEn : commandGroups;
  usePageMeta(CHATDVT_META[locale].title, {
    description: CHATDVT_META[locale].description,
    keywords: isEn ? 'ChatDVT, Chat DVT, Đặng Văn Tiến, Discord AI bot, Discord chatbot, Gemini bot, Discord mini games' : 'ChatDVT, Chat DVT, Đặng Văn Tiến, Tiến Đặng, Discord AI bot, Discord chatbot, Gemini bot, Discord mini game',
    schema: 'software',
    schemaName: 'ChatDVT',
  });

  const [proofIndex, setProofIndex] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const examples = [
    { screenshot: 1, label: isEn ? 'Conversation' : 'Hội thoại' },
    { screenshot: 0, label: 'Quiz' },
    { screenshot: 2, label: isEn ? 'Bot personality' : 'Tính cách bot' },
  ];
  const inviteLabel = isEn ? 'Add to Discord' : 'Thêm vào Discord';
  const chatLabel = isEn ? 'Try web chat' : 'Chat thử trên web';

  return <SiteLayout>
    <div className="chatdvt-landing site-container">
      <section className="chatdvt-landing__hero" aria-labelledby="discord-title">
        <div className="chatdvt-landing__intro">
          <h1 id="discord-title">ChatDVT</h1>
          <p className="chatdvt-landing__tagline">{isEn ? 'An AI bot for your Discord server.' : 'Bot AI cho server Discord của bạn.'}</p>
          <p className="chatdvt-landing__description">{isEn
            ? 'Mention ChatDVT to ask a question about the conversation, an image or a video. Catch up with a summary or start a quiz for the whole channel.'
            : 'Gọi ChatDVT ngay trong kênh để hỏi về đoạn chat, ảnh hay video. Dùng bot để tóm tắt tin nhắn hoặc mở một ván quiz cho cả nhóm.'}</p>
          <div className="page-actions chatdvt-landing__actions">
            <a className="page-button page-button--primary" href={INVITE_URL} target="_blank" rel="noreferrer">{inviteLabel}<ArrowRight size={17} aria-hidden="true" /></a>
            <Link className="page-button" to={pathFor('/chat')}>{chatLabel}</Link>
          </div>
          <a className="chatdvt-landing__jump" href="#discord-proof">{isEn ? 'See ChatDVT in action' : 'Xem ChatDVT hoạt động'}<ArrowDown size={15} aria-hidden="true" /></a>
        </div>
        <div className="chatdvt-landing__mascot-stage">
          <Mascot character="chatdvt" size={352} action="wave" />
          <div className="chatdvt-landing__example">
            <MessageCircle size={19} strokeWidth={1.6} aria-hidden="true" />
            <div>
              <p><strong>@ChatDVT</strong> {isEn ? 'What did I miss in this channel?' : 'Tóm tắt giúp mình đoạn chat nãy giờ.'}</p>
              <small>{isEn ? 'Example message' : 'Tin nhắn mẫu'}</small>
            </div>
          </div>
        </div>
      </section>

      <section className="chatdvt-landing__section chatdvt-landing__showcase" id="discord-proof" aria-labelledby="discord-showcase-title">
        <div>
          <h2 id="discord-showcase-title">{isEn ? 'Inside a Discord channel' : 'ChatDVT trong kênh Discord'}</h2>
          <p>{isEn
            ? 'See how ChatDVT replies to a mention, runs a quiz and lets admins set the bot’s personality.'
            : 'Xem bot trả lời khi được gọi, tổ chức một ván quiz và cho phép admin chỉnh tính cách theo từng server.'}</p>
        </div>
        <div className="chatdvt-landing__preview">
          <div className="chatdvt-landing__tabs" role="tablist" aria-label={isEn ? 'ChatDVT screenshots' : 'Ảnh ChatDVT trong Discord'}>
            {examples.map((example, index) => <button
              key={example.screenshot}
              ref={element => { tabs.current[index] = element; }}
              type="button"
              role="tab"
              id={'proof-tab-' + index}
              aria-selected={index === proofIndex}
              aria-controls={'proof-panel-' + index}
              tabIndex={index === proofIndex ? 0 : -1}
              onClick={() => setProofIndex(index)}
              onKeyDown={event => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                event.preventDefault();
                const count = examples.length;
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + count) % count;
                setProofIndex(next);
                tabs.current[next]?.focus();
              }}
            >{example.label}</button>)}
          </div>
          {examples.map((example, index) => <div key={example.screenshot} id={'proof-panel-' + index} role="tabpanel" aria-labelledby={'proof-tab-' + index} hidden={index !== proofIndex}>
            {index === proofIndex && <ProductProof index={example.screenshot} />}
          </div>)}
        </div>
      </section>

      <section className="chatdvt-landing__section" aria-labelledby="discord-features">
        <h2 id="discord-features">{isEn ? 'What can ChatDVT do?' : 'ChatDVT làm được gì?'}</h2>
        <ul className="chatdvt-landing__features">
          {pageCapabilities.map(({ icon: Icon, title, text }) => <li key={title}>
            <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
            <div><h3>{title}</h3><p>{text}</p></div>
          </li>)}
        </ul>
      </section>

      <section className="chatdvt-landing__section chatdvt-landing__start" id="discord-start" aria-labelledby="discord-start-title">
        <div>
          <h2 id="discord-start-title">{isEn ? 'Get started on Discord' : 'Bắt đầu trên Discord'}</h2>
          <p>{isEn ? 'Trying it by yourself? Start with ' : 'Muốn thử trước? Mở '}
            <Link className="page-inline-link" to={pathFor('/chat')}>{isEn ? 'web chat' : 'bản chat web'}</Link>.
          </p>
        </div>
        <ol>{pageSteps.map(step => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}</ol>
      </section>

      <section className="chatdvt-landing__section chatdvt-landing__reference" id="command-list" aria-labelledby="discord-commands">
        <div>
          <h2 id="discord-commands">{isEn ? 'Command reference' : 'Tra cứu lệnh'}</h2>
          <p>{isEn ? 'Type /help in Discord to see the commands available in your server.' : 'Gõ /help trong Discord để xem các lệnh dùng được trong server.'}</p>
        </div>
        <div>
          {pageCommandGroups.map(group => <details key={group.title}>
            <summary>{group.title}<ChevronDown size={18} aria-hidden="true" /></summary>
            <p>{group.description}</p>
            <dl>{group.commands.map(command => <div key={command.syntax} className="discord-command-row"><dt><code>{command.syntax}</code></dt><dd>{command.text}</dd></div>)}</dl>
          </details>)}
        </div>
      </section>

      <section className="chatdvt-landing__section chatdvt-landing__closing" aria-labelledby="discord-story">
        <div>
          <h2 id="discord-story">{isEn ? 'It started with a group chat' : 'Từ một trò đùa trong nhóm chat'}</h2>
          <p><strong>ChatDVT</strong>{isEn ? ' was built by ' : ' do '}<Link className="page-inline-link" to={pathFor('/me')}>Đặng Văn Tiến</Link>{isEn
            ? ' after a joke in the 8D group on Telegram. It grew into a Discord and web bot built with Discord.js, TypeScript and Google Gemini.'
            : ' phát triển từ một trò đùa trong nhóm 8D trên Telegram. Sau đó, bot lên Discord và web với Discord.js, TypeScript và Google Gemini.'}</p>
          <div className="chatdvt-landing__links">
            <Link className="page-inline-link" to={pathFor(CHATDVT_HISTORY_PATH)}>{isEn ? 'Read the story in Vietnamese' : 'Đọc câu chuyện ChatDVT'}</Link>
            <a className="page-inline-link" href={CHATDVT_SOURCE_URL} target="_blank" rel="noreferrer">{isEn ? 'Source on GitHub' : 'Mã nguồn GitHub'}</a>
          </div>
        </div>
        <a className="page-button page-button--primary" href={INVITE_URL} target="_blank" rel="noreferrer">{inviteLabel}<ArrowRight size={17} aria-hidden="true" /></a>
      </section>
    </div>
  </SiteLayout>;
}
