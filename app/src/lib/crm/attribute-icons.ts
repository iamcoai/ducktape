/**
 * CRM attribute icon registry — curated set of lucide-react icons that
 * users can pick when creating or editing a column. The full lucide
 * library has 1500+ icons but bundling them all is wasteful, so this
 * file imports only the ones we expose in the picker.
 *
 * Icons are stored on CrmAttribute.icon as kebab-case slugs ("building-2",
 * "calendar", ...). The `getIcon(slug)` helper resolves a slug to the
 * matching React component, falling back to a generic Type icon if the
 * slug is unknown.
 */

import {
  // Common
  AlignLeft,
  Type,
  Hash,
  Tag,
  Tags,
  Star,
  Heart,
  Bookmark,
  Flag,
  Pin,
  Pencil,
  Sparkles,

  // People & users
  User,
  Users,
  UserCircle,
  UserCheck,
  UserPlus,
  Contact,
  IdCard,

  // Business & companies
  Building,
  Building2,
  Briefcase,
  Factory,
  Store,
  Package,
  Award,
  Target,
  TrendingUp,
  TrendingDown,
  Trophy,

  // Money & finance
  Banknote,
  CircleDollarSign,
  PiggyBank,
  Wallet,
  CreditCard,
  Receipt,
  ShoppingCart,
  ShoppingBag,
  Percent,

  // Time & dates
  Clock,
  Calendar,
  CalendarDays,
  CalendarPlus,
  CalendarCheck,
  Timer,
  Hourglass,

  // Location
  MapPin,
  Map,
  Globe,
  Globe2,
  Navigation,
  Home,
  Plane,

  // Communication
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  PhoneCall,
  Send,
  Inbox,
  Bell,
  AtSign,

  // Tech / web
  Link,
  Link2,
  ExternalLink,
  Code,
  Terminal,
  Database,
  Server,
  Cloud,
  Laptop,
  Smartphone,
  Wifi,

  // Social
  Twitter,
  Linkedin,
  Github,
  Facebook,
  Instagram,
  Youtube,

  // Status / state
  CheckCircle,
  Circle,
  XCircle,
  AlertCircle,
  Info,
  Lock,
  Unlock,
  Eye,

  // Files & data
  File,
  FileText,
  Folder,
  FolderOpen,
  List,
  LayoutGrid,
  LayoutList,
  Filter,
  Search,
} from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

export interface IconEntry {
  slug: string;
  label: string;
  Component: LucideIcon;
}

export interface IconCategory {
  id: string;
  label: string;
  icons: IconEntry[];
}

// Helper to keep the table below readable
const e = (slug: string, label: string, Component: LucideIcon): IconEntry => ({
  slug,
  label,
  Component,
});

export const ICON_CATEGORIES: IconCategory[] = [
  {
    id: 'common',
    label: 'Algemeen',
    icons: [
      e('type', 'Tekst', Type),
      e('align-left', 'Beschrijving', AlignLeft),
      e('hash', 'Nummer', Hash),
      e('tag', 'Tag', Tag),
      e('tags', 'Tags', Tags),
      e('star', 'Ster', Star),
      e('heart', 'Hart', Heart),
      e('bookmark', 'Bladwijzer', Bookmark),
      e('flag', 'Vlag', Flag),
      e('pin', 'Pin', Pin),
      e('pencil', 'Pen', Pencil),
      e('sparkles', 'AI', Sparkles),
    ],
  },
  {
    id: 'people',
    label: 'Mensen',
    icons: [
      e('user', 'Gebruiker', User),
      e('users', 'Gebruikers', Users),
      e('user-circle', 'Profiel', UserCircle),
      e('user-check', 'Geverifieerd', UserCheck),
      e('user-plus', 'Toevoegen', UserPlus),
      e('contact', 'Contact', Contact),
      e('id-card', 'ID kaart', IdCard),
    ],
  },
  {
    id: 'business',
    label: 'Bedrijf',
    icons: [
      e('building', 'Gebouw', Building),
      e('building-2', 'Bedrijf', Building2),
      e('briefcase', 'Werk', Briefcase),
      e('factory', 'Fabriek', Factory),
      e('store', 'Winkel', Store),
      e('package', 'Pakket', Package),
      e('award', 'Prijs', Award),
      e('target', 'Doel', Target),
      e('trending-up', 'Stijging', TrendingUp),
      e('trending-down', 'Daling', TrendingDown),
      e('trophy', 'Trofee', Trophy),
    ],
  },
  {
    id: 'money',
    label: 'Financieel',
    icons: [
      e('banknote', 'Bedrag', Banknote),
      e('circle-dollar-sign', 'Dollar', CircleDollarSign),
      e('piggy-bank', 'Spaargeld', PiggyBank),
      e('wallet', 'Wallet', Wallet),
      e('credit-card', 'Kaart', CreditCard),
      e('receipt', 'Bon', Receipt),
      e('shopping-cart', 'Winkelwagen', ShoppingCart),
      e('shopping-bag', 'Tas', ShoppingBag),
      e('percent', 'Procent', Percent),
    ],
  },
  {
    id: 'time',
    label: 'Tijd',
    icons: [
      e('clock', 'Klok', Clock),
      e('calendar', 'Kalender', Calendar),
      e('calendar-days', 'Dagen', CalendarDays),
      e('calendar-plus', 'Plannen', CalendarPlus),
      e('calendar-check', 'Voltooid', CalendarCheck),
      e('timer', 'Timer', Timer),
      e('hourglass', 'Zandloper', Hourglass),
    ],
  },
  {
    id: 'location',
    label: 'Locatie',
    icons: [
      e('map-pin', 'Pin', MapPin),
      e('map', 'Kaart', Map),
      e('globe', 'Wereld', Globe),
      e('globe-2', 'Aarde', Globe2),
      e('navigation', 'Richting', Navigation),
      e('home', 'Thuis', Home),
      e('plane', 'Vliegtuig', Plane),
    ],
  },
  {
    id: 'communication',
    label: 'Contact',
    icons: [
      e('mail', 'Mail', Mail),
      e('message-circle', 'Bericht', MessageCircle),
      e('message-square', 'Chat', MessageSquare),
      e('phone', 'Telefoon', Phone),
      e('phone-call', 'Bellen', PhoneCall),
      e('send', 'Verzenden', Send),
      e('inbox', 'Inbox', Inbox),
      e('bell', 'Bel', Bell),
      e('at-sign', '@', AtSign),
    ],
  },
  {
    id: 'tech',
    label: 'Tech',
    icons: [
      e('link', 'Link', Link),
      e('link-2', 'Link 2', Link2),
      e('external-link', 'Extern', ExternalLink),
      e('code', 'Code', Code),
      e('terminal', 'Terminal', Terminal),
      e('database', 'Database', Database),
      e('server', 'Server', Server),
      e('cloud', 'Cloud', Cloud),
      e('laptop', 'Laptop', Laptop),
      e('smartphone', 'Mobiel', Smartphone),
      e('wifi', 'Wifi', Wifi),
    ],
  },
  {
    id: 'social',
    label: 'Social',
    icons: [
      e('twitter', 'Twitter', Twitter),
      e('linkedin', 'LinkedIn', Linkedin),
      e('github', 'GitHub', Github),
      e('facebook', 'Facebook', Facebook),
      e('instagram', 'Instagram', Instagram),
      e('youtube', 'YouTube', Youtube),
    ],
  },
  {
    id: 'status',
    label: 'Status',
    icons: [
      e('check-circle', 'OK', CheckCircle),
      e('circle', 'Cirkel', Circle),
      e('x-circle', 'Niet OK', XCircle),
      e('alert-circle', 'Let op', AlertCircle),
      e('info', 'Info', Info),
      e('lock', 'Slot', Lock),
      e('unlock', 'Open', Unlock),
      e('eye', 'Zichtbaar', Eye),
    ],
  },
  {
    id: 'data',
    label: 'Data',
    icons: [
      e('file', 'Bestand', File),
      e('file-text', 'Document', FileText),
      e('folder', 'Map', Folder),
      e('folder-open', 'Map open', FolderOpen),
      e('list', 'Lijst', List),
      e('layout-grid', 'Raster', LayoutGrid),
      e('layout-list', 'Lijst layout', LayoutList),
      e('filter', 'Filter', Filter),
      e('search', 'Zoeken', Search),
    ],
  },
];

// Flat slug → component map for fast O(1) lookup
const ICON_INDEX: Record<string, LucideIcon> = (() => {
  const out: Record<string, LucideIcon> = {};
  for (const cat of ICON_CATEGORIES) {
    for (const ic of cat.icons) {
      out[ic.slug] = ic.Component;
    }
  }
  return out;
})();

/**
 * Resolve a stored icon slug to the lucide component. Returns the
 * fallback when the slug is unknown so the UI never crashes.
 */
export function getIcon(slug: string | null | undefined, fallback: LucideIcon = Type): LucideIcon {
  if (!slug) return fallback;
  return ICON_INDEX[slug] ?? fallback;
}

/**
 * Default icon slug for a given attribute type. Used when the user has
 * not picked an icon explicitly.
 */
export function defaultIconForType(type: string): string {
  switch (type) {
    case 'text':
      return 'type';
    case 'number':
      return 'hash';
    case 'currency':
      return 'banknote';
    case 'checkbox':
      return 'check-circle';
    case 'date':
      return 'calendar';
    case 'timestamp':
      return 'clock';
    case 'rating':
      return 'star';
    case 'select':
      return 'tag';
    case 'multi_select':
      return 'tags';
    case 'status':
      return 'flag';
    case 'record':
      return 'link-2';
    case 'user':
      return 'user-circle';
    case 'location':
      return 'map-pin';
    case 'phone_number':
      return 'phone';
    case 'url':
      return 'link';
    default:
      return 'type';
  }
}
