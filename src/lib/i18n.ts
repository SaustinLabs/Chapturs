/**
 * Lightweight site-UI i18n (no framework dependency).
 *
 * Scope: the shared site chrome (nav, footer, home hero, New & Promising,
 * browse controls, language switcher). Chapter CONTENT translation (fan
 * translations) is a separate system — see src/lib/translation.ts (?lang=).
 *
 * Add a language: add a Locale code to LOCALES + a dict below. Missing keys
 * fall back to English. The chosen locale lives in the `chapturs_locale`
 * cookie (set by <LocaleSwitcher/>) and drives <html lang> in the root layout.
 */

export type Locale = 'en' | 'es' | 'pt' | 'fr' | 'de' | 'ja' | 'zh'

export const LOCALES: { code: Locale; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'pt', label: 'Portuguese', native: 'Português' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'de', label: 'German', native: 'Deutsch' },
  { code: 'ja', label: 'Japanese', native: '日本語' },
  { code: 'zh', label: 'Chinese', native: '中文' },
]

export const LOCALE_COOKIE = 'chapturs_locale'

export const DEFAULT_LOCALE: Locale = 'en'

export function isLocale(v: string | undefined | null): v is Locale {
  return !!v && LOCALES.some((l) => l.code === v)
}

const en = {
  'nav.home': 'Home',
  'nav.trending': 'Trending',
  'nav.library': 'Library',
  'nav.subscriptions': 'Subscriptions',
  'nav.readingStats': 'Reading Stats',
  'nav.search': 'Search',
  'nav.settings': 'Settings',
  'nav.signIn': 'Sign In',
  'nav.following': 'Following',
  'nav.reader': 'Reader',
  'nav.creator': 'Creator',
  'nav.contributor': 'Contributor',
  'nav.readerHub': 'Reader Hub',
  'nav.creatorHub': 'Creator Hub',
  'nav.contributorHub': 'Contributor Hub',
  'nav.dashboard': 'Dashboard',
  'nav.upload': 'Upload',
  'nav.manageStories': 'Manage Stories',
  'nav.fanart': 'Fanart',
  'nav.analytics': 'Analytics',
  'nav.monetization': 'Monetization',
  'nav.translations': 'Translations',

  'footer.features': 'Features',
  'footer.about': 'About',
  'footer.contests': 'Contests',
  'footer.privacy': 'Privacy',
  'footer.terms': 'Terms',
  'footer.creatorAgreement': 'Creator Agreement',
  'footer.roadmap': 'Roadmap',
  'footer.language': 'Language',

  'hero.line1': 'Stories worth reading.',
  'hero.line2': 'Creators worth supporting.',
  'hero.sub': 'Chapturs is the free webnovel platform where 70% of ad revenue goes directly to the authors you love.',
  'hero.b1': 'Free to read, always',
  'hero.b2': '70% ad revenue to creators',
  'hero.b3': 'You own your work, always',
  'hero.signInGoogle': 'Sign in with Google',
  'hero.explore': 'Explore features',
  'hero.about': 'About Chapturs',

  'home.newPromising': 'New & Promising',
  'home.seeAll': 'See all',
  'home.readingFeed': 'Your Reading Feed',
  'home.discover': 'Discover new stories and continue your reading journey',

  'browse.title': 'Browse Stories',
  'browse.searchPlaceholder': 'Search stories...',
  'browse.popular': 'Popular',
  'browse.recent': 'Recent',
  'browse.alpha': 'A–Z',
  'browse.all': 'All',
  'browse.ongoing': 'Ongoing',
  'browse.completed': 'Completed',
  'browse.hiatus': 'Hiatus',
  'browse.loadMore': 'Load more',

  'genre.fantasy': 'Fantasy',
  'genre.romance': 'Romance',
  'genre.scifi': 'Science Fiction',
  'genre.mystery': 'Mystery',
  'genre.thriller': 'Thriller',
  'genre.horror': 'Horror',
  'genre.adventure': 'Adventure',
  'genre.comedy': 'Comedy',
  'genre.drama': 'Drama',
  'genre.historical': 'Historical',
  'genre.litrpg': 'LitRPG',
  'genre.isekai': 'Isekai',
} as const

export type TranslationKey = keyof typeof en

const es: Partial<Record<TranslationKey, string>> = {
  'nav.home': 'Inicio', 'nav.trending': 'Tendencias', 'nav.library': 'Biblioteca', 'nav.subscriptions': 'Suscripciones',
  'nav.readingStats': 'Estadísticas de lectura', 'nav.search': 'Buscar', 'nav.settings': 'Ajustes', 'nav.signIn': 'Iniciar sesión',
  'nav.following': 'Siguiendo', 'nav.reader': 'Lector', 'nav.creator': 'Creador', 'nav.contributor': 'Colaborador',
  'nav.readerHub': 'Hub de lector', 'nav.creatorHub': 'Hub de creador', 'nav.contributorHub': 'Hub de colaborador',
  'nav.dashboard': 'Panel', 'nav.upload': 'Subir', 'nav.manageStories': 'Gestionar historias', 'nav.fanart': 'Fanart',
  'nav.analytics': 'Analíticas', 'nav.monetization': 'Monetización', 'nav.translations': 'Traducciones',
  'footer.features': 'Funciones', 'footer.about': 'Acerca de', 'footer.contests': 'Concursos', 'footer.privacy': 'Privacidad',
  'footer.terms': 'Términos', 'footer.creatorAgreement': 'Acuerdo de creadores', 'footer.roadmap': 'Hoja de ruta', 'footer.language': 'Idioma',
  'hero.line1': 'Historias que merecen leerse.', 'hero.line2': 'Creadores que merecen apoyo.',
  'hero.sub': 'Chapturs es la plataforma gratuita de novelas web donde el 70 % de los ingresos por anuncios va directamente a los autores que te gustan.',
  'hero.b1': 'Gratis para leer, siempre', 'hero.b2': '70 % de ingresos por anuncios para creadores', 'hero.b3': 'Tu obra siempre es tuya',
  'hero.signInGoogle': 'Iniciar sesión con Google', 'hero.explore': 'Explorar funciones', 'hero.about': 'Acerca de Chapturs',
  'home.newPromising': 'Nuevos y prometedores', 'home.seeAll': 'Ver todo', 'home.readingFeed': 'Tu feed de lectura',
  'home.discover': 'Descubre nuevas historias y continúa tu lectura',
  'browse.title': 'Explorar historias', 'browse.searchPlaceholder': 'Buscar historias...', 'browse.popular': 'Populares',
  'browse.recent': 'Recientes', 'browse.alpha': 'A–Z', 'browse.all': 'Todos', 'browse.ongoing': 'En curso',
  'browse.completed': 'Completados', 'browse.hiatus': 'En pausa', 'browse.loadMore': 'Cargar más',
  'genre.fantasy': 'Fantasía', 'genre.romance': 'Romance', 'genre.scifi': 'Ciencia ficción', 'genre.mystery': 'Misterio',
  'genre.thriller': 'Suspense', 'genre.horror': 'Terror', 'genre.adventure': 'Aventura', 'genre.comedy': 'Comedia',
  'genre.drama': 'Drama', 'genre.historical': 'Histórico', 'genre.litrpg': 'LitRPG', 'genre.isekai': 'Isekai',
}

const pt: Partial<Record<TranslationKey, string>> = {
  'nav.home': 'Início', 'nav.trending': 'Em alta', 'nav.library': 'Biblioteca', 'nav.subscriptions': 'Inscrições',
  'nav.readingStats': 'Estatísticas de leitura', 'nav.search': 'Buscar', 'nav.settings': 'Configurações', 'nav.signIn': 'Entrar',
  'nav.following': 'Seguindo', 'nav.reader': 'Leitor', 'nav.creator': 'Criador', 'nav.contributor': 'Colaborador',
  'nav.readerHub': 'Hub do leitor', 'nav.creatorHub': 'Hub do criador', 'nav.contributorHub': 'Hub do colaborador',
  'nav.dashboard': 'Painel', 'nav.upload': 'Enviar', 'nav.manageStories': 'Gerenciar histórias', 'nav.fanart': 'Fanart',
  'nav.analytics': 'Análises', 'nav.monetization': 'Monetização', 'nav.translations': 'Traduções',
  'footer.features': 'Recursos', 'footer.about': 'Sobre', 'footer.contests': 'Concursos', 'footer.privacy': 'Privacidade',
  'footer.terms': 'Termos', 'footer.creatorAgreement': 'Acordo de autores', 'footer.roadmap': 'Roteiro', 'footer.language': 'Idioma',
  'hero.line1': 'Histórias que valem a pena.', 'hero.line2': 'Autores que merecem apoio.',
  'hero.sub': 'Chapturs é a plataforma gratuita de webnovels onde 70% da receita de anúncios vai direto para os autores que você curte.',
  'hero.b1': 'Grátis para ler, sempre', 'hero.b2': '70% da receita de anúncios para criadores', 'hero.b3': 'Sua obra é sempre sua',
  'hero.signInGoogle': 'Entrar com o Google', 'hero.explore': 'Explorar recursos', 'hero.about': 'Sobre o Chapturs',
  'home.newPromising': 'Novos e promissores', 'home.seeAll': 'Ver tudo', 'home.readingFeed': 'Seu feed de leitura',
  'home.discover': 'Descubra novas histórias e continue sua leitura',
  'browse.title': 'Explorar histórias', 'browse.searchPlaceholder': 'Buscar histórias...', 'browse.popular': 'Populares',
  'browse.recent': 'Recentes', 'browse.alpha': 'A–Z', 'browse.all': 'Todos', 'browse.ongoing': 'Em andamento',
  'browse.completed': 'Concluídos', 'browse.hiatus': 'Em pausa', 'browse.loadMore': 'Carregar mais',
  'genre.fantasy': 'Fantasia', 'genre.romance': 'Romance', 'genre.scifi': 'Ficção científica', 'genre.mystery': 'Mistério',
  'genre.thriller': 'Suspense', 'genre.horror': 'Terror', 'genre.adventure': 'Aventura', 'genre.comedy': 'Comédia',
  'genre.drama': 'Drama', 'genre.historical': 'Histórico', 'genre.litrpg': 'LitRPG', 'genre.isekai': 'Isekai',
}

const fr: Partial<Record<TranslationKey, string>> = {
  'nav.home': 'Accueil', 'nav.trending': 'Tendances', 'nav.library': 'Bibliothèque', 'nav.subscriptions': 'Abonnements',
  'nav.readingStats': 'Statistiques de lecture', 'nav.search': 'Rechercher', 'nav.settings': 'Paramètres', 'nav.signIn': 'Se connecter',
  'nav.following': 'Abonnements', 'nav.reader': 'Lecteur', 'nav.creator': 'Créateur', 'nav.contributor': 'Contributeur',
  'nav.readerHub': 'Espace lecteur', 'nav.creatorHub': 'Espace créateur', 'nav.contributorHub': 'Espace contributeur',
  'nav.dashboard': 'Tableau de bord', 'nav.upload': 'Importer', 'nav.manageStories': 'Gérer les histoires', 'nav.fanart': 'Fanart',
  'nav.analytics': 'Analyses', 'nav.monetization': 'Monétisation', 'nav.translations': 'Traductions',
  'footer.features': 'Fonctionnalités', 'footer.about': 'À propos', 'footer.contests': 'Concours', 'footer.privacy': 'Confidentialité',
  'footer.terms': 'Conditions', 'footer.creatorAgreement': 'Contrat créateur', 'footer.roadmap': 'Feuille de route', 'footer.language': 'Langue',
  'hero.line1': 'Des histoires qui valent la peine.', 'hero.line2': 'Des créateurs qui méritent d’être soutenus.',
  'hero.sub': 'Chapturs est la plateforme gratuite de webnovels où 70 % des revenus publicitaires reviennent directement aux auteurs que vous aimez.',
  'hero.b1': 'Gratuit à lire, toujours', 'hero.b2': '70 % des revenus publicitaires aux créateurs', 'hero.b3': 'Votre œuvre reste la vôtre, toujours',
  'hero.signInGoogle': 'Se connecter avec Google', 'hero.explore': 'Découvrir les fonctionnalités', 'hero.about': 'À propos de Chapturs',
  'home.newPromising': 'Nouveautés prometteuses', 'home.seeAll': 'Tout voir', 'home.readingFeed': 'Votre flux de lecture',
  'home.discover': 'Découvrez de nouvelles histoires et poursuivez votre lecture',
  'browse.title': 'Parcourir les histoires', 'browse.searchPlaceholder': 'Rechercher des histoires...', 'browse.popular': 'Populaires',
  'browse.recent': 'Récents', 'browse.alpha': 'A–Z', 'browse.all': 'Tous', 'browse.ongoing': 'En cours',
  'browse.completed': 'Terminés', 'browse.hiatus': 'En pause', 'browse.loadMore': 'Charger plus',
  'genre.fantasy': 'Fantasy', 'genre.romance': 'Romance', 'genre.scifi': 'Science-fiction', 'genre.mystery': 'Mystère',
  'genre.thriller': 'Thriller', 'genre.horror': 'Horreur', 'genre.adventure': 'Aventure', 'genre.comedy': 'Comédie',
  'genre.drama': 'Drame', 'genre.historical': 'Historique', 'genre.litrpg': 'LitRPG', 'genre.isekai': 'Isekai',
}

const de: Partial<Record<TranslationKey, string>> = {
  'nav.home': 'Start', 'nav.trending': 'Im Trend', 'nav.library': 'Bibliothek', 'nav.subscriptions': 'Abonnements',
  'nav.readingStats': 'Lesestatistik', 'nav.search': 'Suche', 'nav.settings': 'Einstellungen', 'nav.signIn': 'Anmelden',
  'nav.following': 'Abonniert', 'nav.reader': 'Leser', 'nav.creator': 'Autor', 'nav.contributor': 'Mitarbeiter',
  'nav.readerHub': 'Leser-Hub', 'nav.creatorHub': 'Autor-Hub', 'nav.contributorHub': 'Mitarbeiter-Hub',
  'nav.dashboard': 'Dashboard', 'nav.upload': 'Hochladen', 'nav.manageStories': 'Geschichten verwalten', 'nav.fanart': 'Fanart',
  'nav.analytics': 'Analysen', 'nav.monetization': 'Monetarisierung', 'nav.translations': 'Übersetzungen',
  'footer.features': 'Funktionen', 'footer.about': 'Über uns', 'footer.contests': 'Wettbewerbe', 'footer.privacy': 'Datenschutz',
  'footer.terms': 'Nutzungsbedingungen', 'footer.creatorAgreement': 'Urhebervereinbarung', 'footer.roadmap': 'Roadmap', 'footer.language': 'Sprache',
  'hero.line1': 'Geschichten, die es wert sind.', 'hero.line2': 'Schöpfer, die Unterstützung verdienen.',
  'hero.sub': 'Chapturs ist die kostenlose Webnovel-Plattform, bei der 70 % der Werbeeinnahmen direkt an die Autoren gehen, die du liebst.',
  'hero.b1': 'Kostenlos lesen, immer', 'hero.b2': '70 % der Werbeeinnahmen an Schöpfer', 'hero.b3': 'Dein Werk bleibt dein, immer',
  'hero.signInGoogle': 'Mit Google anmelden', 'hero.explore': 'Funktionen entdecken', 'hero.about': 'Über Chapturs',
  'home.newPromising': 'Neu & vielversprechend', 'home.seeAll': 'Alle anzeigen', 'home.readingFeed': 'Dein Lesefeed',
  'home.discover': 'Entdecke neue Geschichten und lies weiter',
  'browse.title': 'Geschichten entdecken', 'browse.searchPlaceholder': 'Geschichten suchen...', 'browse.popular': 'Beliebt',
  'browse.recent': 'Neu', 'browse.alpha': 'A–Z', 'browse.all': 'Alle', 'browse.ongoing': 'Laufend',
  'browse.completed': 'Abgeschlossen', 'browse.hiatus': 'Pausiert', 'browse.loadMore': 'Mehr laden',
  'genre.fantasy': 'Fantasy', 'genre.romance': 'Romanze', 'genre.scifi': 'Science-Fiction', 'genre.mystery': 'Mystery',
  'genre.thriller': 'Thriller', 'genre.horror': 'Horror', 'genre.adventure': 'Abenteuer', 'genre.comedy': 'Komödie',
  'genre.drama': 'Drama', 'genre.historical': 'Historisch', 'genre.litrpg': 'LitRPG', 'genre.isekai': 'Isekai',
}

const ja: Partial<Record<TranslationKey, string>> = {
  'nav.home': 'ホーム', 'nav.trending': 'トレンド', 'nav.library': 'ライブラリ', 'nav.subscriptions': 'フォロー中',
  'nav.readingStats': '読書統計', 'nav.search': '検索', 'nav.settings': '設定', 'nav.signIn': 'ログイン',
  'nav.following': 'フォロー中', 'nav.reader': '読者', 'nav.creator': '作者', 'nav.contributor': '貢献者',
  'nav.readerHub': '読者ハブ', 'nav.creatorHub': '作者ハブ', 'nav.contributorHub': '貢献者ハブ',
  'nav.dashboard': 'ダッシュボード', 'nav.upload': 'アップロード', 'nav.manageStories': '作品管理', 'nav.fanart': 'ファンアート',
  'nav.analytics': '分析', 'nav.monetization': '収益化', 'nav.translations': '翻訳',
  'footer.features': '機能', 'footer.about': '概要', 'footer.contests': 'コンテスト', 'footer.privacy': 'プライバシー',
  'footer.terms': '利用規約', 'footer.creatorAgreement': '作者契約', 'footer.roadmap': 'ロードマップ', 'footer.language': '言語',
  'hero.line1': '読む価値のある物語。', 'hero.line2': '応援する価値のある作家たち。',
  'hero.sub': 'Chaptursは、広告収入の70%が応援する作者に直接還元される無料のウェブ小説プラットフォームです。',
  'hero.b1': 'いつでも無料で読める', 'hero.b2': '広告収入の70%を作者へ', 'hero.b3': '作品の権利は常にあなたのもの',
  'hero.signInGoogle': 'Googleでログイン', 'hero.explore': '機能を見る', 'hero.about': 'Chaptursについて',
  'home.newPromising': '新着・注目', 'home.seeAll': 'すべて見る', 'home.readingFeed': 'あなたの読書フィード',
  'home.discover': '新しい物語を見つけて、読書を続けましょう',
  'browse.title': '作品を探す', 'browse.searchPlaceholder': '作品を検索...', 'browse.popular': '人気',
  'browse.recent': '新着', 'browse.alpha': '五十音', 'browse.all': 'すべて', 'browse.ongoing': '連載中',
  'browse.completed': '完結', 'browse.hiatus': '休載', 'browse.loadMore': 'もっと見る',
  'genre.fantasy': 'ファンタジー', 'genre.romance': 'ロマンス', 'genre.scifi': 'SF', 'genre.mystery': 'ミステリー',
  'genre.thriller': 'スリラー', 'genre.horror': 'ホラー', 'genre.adventure': 'アドベンチャー', 'genre.comedy': 'コメディ',
  'genre.drama': 'ドラマ', 'genre.historical': '歴史', 'genre.litrpg': 'LitRPG', 'genre.isekai': '異世界',
}

const zh: Partial<Record<TranslationKey, string>> = {
  'nav.home': '首页', 'nav.trending': '热门', 'nav.library': '书架', 'nav.subscriptions': '订阅',
  'nav.readingStats': '阅读统计', 'nav.search': '搜索', 'nav.settings': '设置', 'nav.signIn': '登录',
  'nav.following': '关注', 'nav.reader': '读者', 'nav.creator': '作者', 'nav.contributor': '贡献者',
  'nav.readerHub': '读者中心', 'nav.creatorHub': '作者中心', 'nav.contributorHub': '贡献者中心',
  'nav.dashboard': '概览', 'nav.upload': '上传', 'nav.manageStories': '管理作品', 'nav.fanart': '同人图',
  'nav.analytics': '分析', 'nav.monetization': '收益', 'nav.translations': '翻译',
  'footer.features': '功能', 'footer.about': '关于', 'footer.contests': '比赛', 'footer.privacy': '隐私',
  'footer.terms': '条款', 'footer.creatorAgreement': '创作者协议', 'footer.roadmap': '路线图', 'footer.language': '语言',
  'hero.line1': '值得一读的故事。', 'hero.line2': '值得支持的创作者。',
  'hero.sub': 'Chapturs 是一个免费的网文平台，70% 的广告收入直接归你喜爱的作者所有。',
  'hero.b1': '永远免费阅读', 'hero.b2': '70% 广告收入归创作者', 'hero.b3': '作品永远属于你',
  'hero.signInGoogle': '使用 Google 登录', 'hero.explore': '了解功能', 'hero.about': '关于 Chapturs',
  'home.newPromising': '新锐推荐', 'home.seeAll': '查看全部', 'home.readingFeed': '你的阅读动态',
  'home.discover': '发现新故事，继续你的阅读之旅',
  'browse.title': '浏览故事', 'browse.searchPlaceholder': '搜索故事...', 'browse.popular': '热门',
  'browse.recent': '最近', 'browse.alpha': 'A–Z', 'browse.all': '全部', 'browse.ongoing': '连载中',
  'browse.completed': '已完结', 'browse.hiatus': '暂停', 'browse.loadMore': '加载更多',
  'genre.fantasy': '奇幻', 'genre.romance': '言情', 'genre.scifi': '科幻', 'genre.mystery': '悬疑',
  'genre.thriller': '惊悚', 'genre.horror': '恐怖', 'genre.adventure': '冒险', 'genre.comedy': '喜剧',
  'genre.drama': '剧情', 'genre.historical': '历史', 'genre.litrpg': 'LitRPG', 'genre.isekai': '异世界',
}

export const DICTIONARIES: Record<Locale, Partial<Record<TranslationKey, string>>> = { en, es, pt, fr, de, ja, zh }

export function translate(locale: Locale, key: TranslationKey): string {
  return DICTIONARIES[locale]?.[key] ?? en[key] ?? key
}

/** Map a UI-language select value to a genre key when genres are translated. */
export const GENRE_KEYS: Record<string, TranslationKey> = {
  Fantasy: 'genre.fantasy',
  Romance: 'genre.romance',
  'Science Fiction': 'genre.scifi',
  Mystery: 'genre.mystery',
  Thriller: 'genre.thriller',
  Horror: 'genre.horror',
  Adventure: 'genre.adventure',
  Comedy: 'genre.comedy',
  Drama: 'genre.drama',
  Historical: 'genre.historical',
  LitRPG: 'genre.litrpg',
  Isekai: 'genre.isekai',
}
