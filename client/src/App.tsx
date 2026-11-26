import { lazy, Suspense, type ComponentType } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppShell } from './shared/components/AppShell';
import { SiteLoadingFallback } from './site/components/SiteLoadingFallback';
import { siteLoadingView } from './site/components/siteLoadingView';

const _p = new URLSearchParams(window.location.search);
const isDiscordActivity = _p.has('frame_id') || _p.has('instance_id');

const HomePage = lazy(() => import('./site/pages/HomePage').then(m => ({ default: m.HomePage })));
const EcosystemPage = lazy(() => import('./site/pages/EcosystemPage').then(m => ({ default: m.EcosystemPage })));
const PlaygroundPage = lazy(() => import('./site/pages/PlaygroundPage').then(m => ({ default: m.PlaygroundPage })));
const AppsPage = lazy(() => import('./site/pages/AppsPage').then(m => ({ default: m.AppsPage })));
const WallpaperAppPage = lazy(() => import('./site/pages/WallpaperAppPage').then(m => ({ default: m.WallpaperAppPage })));
const MobilePage = lazy(() => import('./site/pages/MobilePage').then(m => ({ default: m.MobilePage })));
const DiscordPage = lazy(() => import('./site/pages/DiscordPage').then(m => ({ default: m.DiscordPage })));
const ChatDVTChatPage = lazy(() => import('./site/pages/ChatDVTChatPage').then(m => ({ default: m.ChatDVTChatPage })));
const MePage = lazy(() => import('./site/pages/MePage').then(m => ({ default: m.MePage })));
const BlogPage = lazy(() => import('./site/pages/BlogPage').then(m => ({ default: m.BlogPage })));
const BlogArticlePage = lazy(() => import('./site/pages/BlogArticlePage').then(m => ({ default: m.BlogArticlePage })));
const NotFoundPage = lazy(() => import('./site/pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));
// Removed WeatherFAB from global imports
const CicdVisualizer = lazy(() => import('./features/public/cicd-visualizer/pages/CicdVisualizer').then(m => ({ default: m.CicdVisualizer })));
const TdWorkspacePage = lazy(() => import('./features/public/td-workspace/pages/TdWorkspacePage').then(m => ({ default: m.TdWorkspacePage })));
const FoodWheel = lazy(() => import('./features/public/food-wheel/pages/FoodWheel'));
const ExcuseGenerator = lazy(() => import('./features/public/excuse-generator/pages/ExcuseGenerator'));
const HandsomeAnalyzer = lazy(() => import('./features/public/handsome-analyzer/pages/HandsomeAnalyzer').then(m => ({ default: m.HandsomeAnalyzer })));
const CVReviewer = lazy(() => import('./features/public/cv-reviewer/pages/CVReviewer').then(m => ({ default: m.CVReviewer })));
const MusicStation = lazy(() => import('./features/public/music-station/pages/MusicStation'));
const PixelAgents = lazy(() => import('./features/public/pixel-agents/pages/PixelAgents').then(m => ({ default: m.PixelAgents })));
const PixelAgentsActivity = lazy(() => import('./features/public/pixel-agents/pages/PixelAgentsActivity').then(m => ({ default: m.PixelAgentsActivity })));
const FlappyBirdGame = lazy(() => import('./features/public/flappy-bird/pages/FlappyBirdGame').then(m => ({ default: m.FlappyBirdGame })));
const FlappyBirdActivity = lazy(() => import('./features/public/flappy-bird/pages/FlappyBirdActivity').then(m => ({ default: m.FlappyBirdActivity })));
const SurvivorArena = lazy(() => import('./features/public/survivor-arena/pages/SurvivorArena').then(m => ({ default: m.SurvivorArena })));
const SurvivorArenaActivity = lazy(() => import('./features/public/survivor-arena/pages/SurvivorArenaActivity').then(m => ({ default: m.SurvivorArenaActivity })));
const MonopolyGame = lazy(() => import('./features/public/monopoly/pages/MonopolyGame').then(m => ({ default: m.MonopolyGame })));
const AramMayhem = lazy(() => import('./features/public/aram-mayhem/pages/AramMayhem').then(m => ({ default: m.AramMayhem })));
const DiscordActivityHub = lazy(() => import('./features/public/discord-activity/pages/DiscordActivityHub').then(m => ({ default: m.DiscordActivityHub })));
const NumerologyPage = lazy(() => import('./features/public/numerology/pages/NumerologyPage').then(m => ({ default: m.NumerologyPage })));
const GenderQuizPage = lazy(() => import('./features/public/gender-quiz/pages/GenderQuizPage').then(m => ({ default: m.GenderQuizPage })));
const AstrologyPage = lazy(() => import('./features/public/astrology/pages/AstrologyPage').then(m => ({ default: m.AstrologyPage })));
const birthdayImport = () => import('./features/public/birthday/pages/BirthdayGreeting');
if (window.location.pathname === '/hbd') birthdayImport();
const BirthdayGreeting = lazy(birthdayImport);
const QRGenerator = lazy(() => import('./features/public/qr-generator/pages/QRGenerator').then(m => ({ default: m.QRGenerator })));
const CostStudy = lazy(() => import('./features/public/cost-study/pages/CostStudy').then(m => ({ default: m.CostStudy })));
const TarotPage = lazy(() => import('./features/public/tarot/pages/TarotPage').then(m => ({ default: m.TarotPage })));
const MagicBallPage = lazy(() => import('./features/public/magic-ball/pages/MagicBallPage').then(m => ({ default: m.MagicBallPage })));
const DeepStatusPage = lazy(() => import('./features/public/deep-status/pages/DeepStatusPage').then(m => ({ default: m.DeepStatusPage })));
const ChickenGame = lazy(() => import('./features/public/chicken-game/pages/ChickenGame').then(m => ({ default: m.ChickenGame })));
const BurnoutCheckPage = lazy(() => import('./features/public/burnout-check/pages/BurnoutCheckPage').then(m => ({ default: m.BurnoutCheckPage })));
const PoemGenerator = lazy(() => import('./features/public/poem-generator/pages/PoemGenerator').then(m => ({ default: m.PoemGenerator })));
const ChibiSticker = lazy(() => import('./features/public/chibi-sticker/pages/ChibiSticker').then(m => ({ default: m.ChibiSticker })));
const FaceReader = lazy(() => import('./features/public/face-reader/pages/FaceReader').then(m => ({ default: m.FaceReader })));
const DreamInterpreter = lazy(() => import('./features/public/dream-interpreter/pages/DreamInterpreter').then(m => ({ default: m.DreamInterpreter })));
const TechDuel = lazy(() => import('./features/public/tech-duel/pages/TechDuel').then(m => ({ default: m.TechDuel })));
const EnglishHub = lazy(() => import('./features/public/english/pages/EnglishHub').then(m => ({ default: m.EnglishHub })));
const EnglishChat = lazy(() => import('./features/public/english/pages/EnglishChat').then(m => ({ default: m.EnglishChat })));
const EnglishFlashcard = lazy(() => import('./features/public/english/pages/EnglishFlashcard').then(m => ({ default: m.EnglishFlashcard })));
const EnglishChallenge = lazy(() => import('./features/public/english/pages/EnglishChallenge').then(m => ({ default: m.EnglishChallenge })));
const EnglishDictionary = lazy(() => import('./features/public/english/pages/EnglishDictionary').then(m => ({ default: m.EnglishDictionary })));
const DailyPuzzle = lazy(() => import('./features/public/english/pages/DailyPuzzle').then(m => ({ default: m.DailyPuzzle })));
const WordSprint = lazy(() => import('./features/public/english/pages/WordSprint').then(m => ({ default: m.WordSprint })));
const SpellingBee = lazy(() => import('./features/public/english/pages/SpellingBee').then(m => ({ default: m.SpellingBee })));
const PetLandingPage = lazy(() => import('./features/public/pet-landing/pages/PetLandingPage').then(m => ({ default: m.PetLandingPage })));
const EnglishCourseMap = lazy(() => import('./features/public/english/pages/EnglishCourseMap').then(m => ({ default: m.EnglishCourseMap })));
const EnglishUnitPlayer = lazy(() => import('./features/public/english/pages/EnglishUnitPlayer').then(m => ({ default: m.EnglishUnitPlayer })));
const WritingLab = lazy(() => import('./features/public/english/pages/WritingLab').then(m => ({ default: m.WritingLab })));
const DictationLab = lazy(() => import('./features/public/english/pages/DictationLab').then(m => ({ default: m.DictationLab })));
const SentenceScramble = lazy(() => import('./features/public/english/pages/SentenceScramble').then(m => ({ default: m.SentenceScramble })));
const WordMatch = lazy(() => import('./features/public/english/pages/WordMatch').then(m => ({ default: m.WordMatch })));
const IdiomQuest = lazy(() => import('./features/public/english/pages/IdiomQuest').then(m => ({ default: m.IdiomQuest })));
const ContextClues = lazy(() => import('./features/public/english/pages/ContextClues').then(m => ({ default: m.ContextClues })));
const TuTienGame = lazy(() => import('./features/public/tutien/pages/TuTienGame'));
const Login = lazy(() => import('./features/public/auth/pages/Login').then(m => ({ default: m.Login })));
const WebQuizLobby = lazy(() => import('./features/public/web-quiz/pages/Lobby').then(m => ({ default: m.WebQuizLobby })));
const WebQuizRoom = lazy(() => import('./features/public/web-quiz/pages/Room').then(m => ({ default: m.WebQuizRoom })));
const EmulatorCheck = lazy(() => import('./features/public/emulator-check/pages/EmulatorCheck').then(m => ({ default: m.EmulatorCheck })));
const DeeplinkTester = lazy(() => import('./features/public/deeplink-tester/pages/DeeplinkTester').then(m => ({ default: m.DeeplinkTester })));
const AndroidToolbox = lazy(() => import('./features/public/android-toolbox/pages/AndroidToolbox').then(m => ({ default: m.AndroidToolbox })));
const MermaidEditor = lazy(() => import('./features/public/mermaid-editor/pages/MermaidEditor').then(m => ({ default: m.MermaidEditor })));
const MermaidTutorial = lazy(() => import('./features/public/mermaid-editor/pages/MermaidTutorial').then(m => ({ default: m.MermaidTutorial })));
const Love8dPage = lazy(() => import('./features/public/love-8d/pages/Love8dPage').then(m => ({ default: m.Love8dPage })));
const DigitalDetox = lazy(() => import('./features/public/digital-detox/pages/DigitalDetox').then(m => ({ default: m.DigitalDetox })));
const Poe2TradeLink = lazy(() => import('./features/public/poe2-trade-link/pages/Poe2TradeLink').then(m => ({ default: m.Poe2TradeLink })));
const NoteDaily = lazy(() => import('./features/public/note-daily/pages/NoteDaily').then(m => ({ default: m.NoteDaily })));

const Layout = lazy(() => import('./shared/components/Layout').then(m => ({ default: m.Layout })));
const Dashboard = lazy(() => import('./features/admin/dashboard/pages/Dashboard').then(m => ({ default: m.Dashboard })));
const Logs = lazy(() => import('./features/admin/logs/pages/Logs').then(m => ({ default: m.Logs })));
const Prompts = lazy(() => import('./features/admin/prompts/pages/Prompts').then(m => ({ default: m.Prompts })));
const ControlCenter = lazy(() => import('./features/admin/control-center/pages/ControlCenter').then(m => ({ default: m.ControlCenter })));
const Settings = lazy(() => import('./features/admin/settings/pages/Settings').then(m => ({ default: m.Settings })));
const Notifications = lazy(() => import('./features/admin/notifications/pages/Notifications').then(m => ({ default: m.Notifications })));
const Pets = lazy(() => import('./features/admin/pets-admin/pages/Pets').then(m => ({ default: m.Pets })));
const UserManagement = lazy(() => import('./features/admin/user-management/pages/UserManagement').then(m => ({ default: m.UserManagement })));
const Identity = lazy(() => import('./features/admin/identity/pages/Identity').then(m => ({ default: m.Identity })));
const CoupleLandingPage = lazy(() => import('./features/admin/couple/pages/CoupleLandingPage').then(m => ({ default: m.CoupleLandingPage })));
const WebChatPrompt = lazy(() => import('./features/admin/web-chat-prompt/pages/WebChatPrompt').then(m => ({ default: m.WebChatPrompt })));
const FacebookChatPrompt = lazy(() => import('./features/admin/facebook-chat-prompt/pages/FacebookChatPrompt').then(m => ({ default: m.FacebookChatPrompt })));
const BlogManager = lazy(() => import('./features/admin/blog/pages/BlogManager').then(m => ({ default: m.BlogManager })));

const FeatureLoadingFallback = () => (
  <div className="min-h-screen bg-slate-50 dark:bg-[#0d1117] transition-colors">
    <div className="max-w-4xl mx-auto px-4 md:px-8 py-6 md:py-14">
      <div className="flex items-center gap-3 mb-8 md:mb-10">
        <div className="w-11 h-11 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse shrink-0" />
        <div className="space-y-2 flex-1">
          <div className="h-7 w-52 bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
          <div className="h-3 w-32 bg-slate-100 dark:bg-slate-800/60 rounded animate-pulse" />
        </div>
      </div>
      <div className="space-y-5">
        <div className="h-44 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
        <div className="grid grid-cols-2 gap-4">
          <div className="h-28 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
          <div className="h-28 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
        </div>
        <div className="h-32 bg-slate-100 dark:bg-slate-800/50 rounded-xl animate-pulse" />
      </div>
    </div>
  </div>
);

const RequireAuth = ({ children }: { children: JSX.Element }) => {
  const token = localStorage.getItem('token');
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

function App({ initialPage }: { initialPage?: { pathname: string; Component: ComponentType } }) {
  const { pathname } = useLocation();
  function publicPage(Fallback: ComponentType) {
    const Page = initialPage?.pathname === pathname ? initialPage.Component : Fallback;
    return <Page />;
  }
  const loadingView = isDiscordActivity && pathname === '/' ? null : siteLoadingView(pathname);
  return (
    <AppShell>
        <Suspense fallback={loadingView ? <SiteLoadingFallback view={loadingView} /> : <FeatureLoadingFallback />}>
          <Routes>
            <Route path="/" element={isDiscordActivity ? <DiscordActivityHub /> : publicPage(HomePage)} />
            <Route path="/en" element={publicPage(HomePage)} />
            <Route path="/ecosystem" element={<EcosystemPage />} />
            <Route path="/en/ecosystem" element={<EcosystemPage />} />
            <Route path="/playground" element={publicPage(PlaygroundPage)} />
            <Route path="/en/playground" element={publicPage(PlaygroundPage)} />
            <Route path="/apps" element={publicPage(AppsPage)} />
            <Route path="/en/apps" element={publicPage(AppsPage)} />
            <Route path="/apps/td-wallpaperengine" element={publicPage(WallpaperAppPage)} />
            <Route path="/en/apps/td-wallpaperengine" element={publicPage(WallpaperAppPage)} />
            <Route path="/mobile" element={<MobilePage />} />
            <Route path="/en/mobile" element={<MobilePage />} />
            <Route path="/discord" element={publicPage(DiscordPage)} />
            <Route path="/en/discord" element={publicPage(DiscordPage)} />
            <Route path="/chat" element={publicPage(ChatDVTChatPage)} />
            <Route path="/en/chat" element={publicPage(ChatDVTChatPage)} />
            <Route path="/blog" element={publicPage(BlogPage)} />
            <Route path="/en/blog" element={publicPage(BlogPage)} />
            <Route path="/blog/:slug" element={publicPage(BlogArticlePage)} />
            <Route path="/en/blog/:slug" element={publicPage(BlogArticlePage)} />
            <Route path="/me" element={publicPage(MePage)} />
            <Route path="/en/me" element={publicPage(MePage)} />
            <Route path="/chatDVT" element={<Navigate to="/discord" replace />} />
            <Route path="/cicd-visualizer" element={<CicdVisualizer />} />
            <Route path="/en/cicd-visualizer" element={<CicdVisualizer />} />
            <Route path="/tdworkspace" element={<TdWorkspacePage />} />
            <Route path="/en/tdworkspace" element={<TdWorkspacePage />} />
            <Route path="/food-wheel" element={<FoodWheel />} />
            <Route path="/excuse-generator" element={<ExcuseGenerator />} />
            <Route path="/handsome" element={<HandsomeAnalyzer />} />
            <Route path="/cv-review" element={<CVReviewer />} />
            <Route path="/music" element={<MusicStation />} />
            <Route path="/pixel-agents" element={<PixelAgents />} />
            <Route path="/pixel-agents-activity" element={<PixelAgentsActivity />} />
            <Route path="/flappy-bird" element={<FlappyBirdGame />} />
            <Route path="/flappy-bird-activity" element={<FlappyBirdActivity />} />
            <Route path="/survivor-arena" element={<SurvivorArena />} />
            <Route path="/survivor-arena-activity" element={<SurvivorArenaActivity />} />
            <Route path="/monopoly" element={<MonopolyGame />} />
            <Route path="/aram-mayhem" element={<AramMayhem />} />
            <Route path="/activity" element={<DiscordActivityHub />} />
            <Route path="/numerology" element={<NumerologyPage />} />
            <Route path="/gender-quiz" element={<GenderQuizPage />} />
            <Route path="/astrology" element={<AstrologyPage />} />
            <Route path="/hbd" element={<BirthdayGreeting />} />
            <Route path="/qr-generator" element={<QRGenerator />} />
            <Route path="/cost-study" element={<CostStudy />} />
            <Route path="/tarot" element={<TarotPage />} />
            <Route path="/magic-ball" element={<MagicBallPage />} />
            <Route path="/deep-status" element={<DeepStatusPage />} />
            <Route path="/chicken-game" element={<ChickenGame />} />
            <Route path="/burnout-check" element={<BurnoutCheckPage />} />
            <Route path="/poem-generator" element={<PoemGenerator />} />
            <Route path="/chibi-sticker" element={<ChibiSticker />} />
            <Route path="/face-reader" element={<FaceReader />} />
            <Route path="/dream-interpreter" element={<DreamInterpreter />} />
            <Route path="/tech-duel" element={<TechDuel />} />
            <Route path="/english" element={<EnglishHub />} />
            <Route path="/english/course" element={<EnglishCourseMap />} />
            <Route path="/english/course/:unitId" element={<EnglishUnitPlayer />} />
            <Route path="/english/chat" element={<EnglishChat />} />
            <Route path="/english/flashcard" element={<EnglishFlashcard />} />
            <Route path="/english/challenge" element={<EnglishChallenge />} />
            <Route path="/english/dictionary" element={<EnglishDictionary />} />
            <Route path="/english/daily-puzzle" element={<DailyPuzzle />} />
            <Route path="/english/word-sprint" element={<WordSprint />} />
            <Route path="/english/spelling-bee" element={<SpellingBee />} />
            <Route path="/english/writing" element={<WritingLab />} />
            <Route path="/english/dictation" element={<DictationLab />} />
            <Route path="/english/scramble" element={<SentenceScramble />} />
            <Route path="/english/word-match" element={<WordMatch />} />
            <Route path="/english/idiom-quest" element={<IdiomQuest />} />
            <Route path="/english/context-clues" element={<ContextClues />} />
            <Route path="/profile" element={<Navigate to="/me" replace />} />
            <Route path="/en/profile" element={<Navigate to="/en/me" replace />} />

            <Route path="/petlandingpage" element={<PetLandingPage />} />
            <Route path="/tutien" element={<TuTienGame />} />
            <Route path="/login" element={<Login />} />
            <Route path="/quiz" element={<div className="bg-slate-50 dark:bg-slate-900 min-h-screen p-4 md:p-8"><WebQuizLobby /></div>} />
            <Route path="/quiz/room/:roomId" element={<div className="bg-slate-50 dark:bg-slate-900 min-h-screen p-4 md:p-8 flex items-center justify-center"><WebQuizRoom /></div>} />
            <Route path="/emulator-check" element={<EmulatorCheck />} />
            <Route path="/deeplink-tester" element={<DeeplinkTester />} />
            <Route path="/android-toolbox" element={<AndroidToolbox />} />
            <Route path="/mermaid-editor" element={<MermaidEditor />} />
            <Route path="/mermaid-tutorial" element={<MermaidTutorial />} />
            <Route path="/love8d" element={<Love8dPage />} />
            <Route path="/digital-detox" element={<DigitalDetox />} />
            <Route path="/poe2-trade-link/*" element={<Poe2TradeLink />} />
            <Route path="/note-daily" element={<NoteDaily />} />
            <Route path="/admin/*" element={
              <RequireAuth>
                <Layout>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/couple" element={<CoupleLandingPage />} />
                    <Route path="/prompts" element={<Prompts />} />
                    <Route path="/identity" element={<Identity />} />
                    <Route path="/control" element={<ControlCenter />} />
                    <Route path="/users" element={<UserManagement />} />
                    <Route path="/pets" element={<Pets />} />
                    <Route path="/logs" element={<Logs />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/notifications" element={<Notifications />} />
                    <Route path="/web-chat-prompt" element={<WebChatPrompt />} />
                    <Route path="/facebook-chat-prompt" element={<FacebookChatPrompt />} />
                    <Route path="/blog" element={<BlogManager />} />
                  </Routes>
                </Layout>
              </RequireAuth>
            } />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
    </AppShell>
  );
}

export default App;
