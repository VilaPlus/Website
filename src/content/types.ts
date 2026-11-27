import type { MediaItem } from '../types';

/** 0 = Domingo … 6 = Sábado */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface TimeRange {
  start: string; // "HH:MM"
  end: string;
}

export interface Closure {
  date: string; // AAAA-MM-DD
  label: string;
  ranges: TimeRange[];
}

export interface Hours {
  week: Record<string, TimeRange[]>;
  closures: Closure[];
  note: string;
  sundayText: string;
}

export interface Category {
  id: string;
  label: string;
}

export interface LinkItem {
  label: string;
  href: string;
}

interface Seo {
  seoTitle: string;
  seoDescription: string;
  seoImage: string;
}

export interface PageContent extends Seo {
  title: string;
  lead: string;
  image: string;
  focus: string;
}

export type PageKey = 'servicos' | 'projetos' | 'galeria' | 'treinadores' | 'parcerias' | 'loja' | 'noticias' | 'contactos';
export type HomeSectionId = 'services' | 'about' | 'hours' | 'team' | 'contact';

export interface Service {
  id: string;
  title: string;
  category: string;
  image: string;
  summary: string;
  details: string;
  benefitsLabel: string;
  benefits: string[];
  includes: string;
  duration: string;
  media: MediaItem[];
}

export interface Trainer {
  id: string;
  name: string;
  fullName: string;
  role: string;
  badge: string;
  photo: string;
  /** Posição vertical da cara na foto (para o recorte), em %. */
  focusY: number;
  areas: string[];
  tags: string[];
  bio: string;
  specialties: string[];
  education: string[];
}

export interface Project {
  id: string;
  title: string;
  chip: string;
  cover: string;
  summary: string;
  features: string[];
  about: string;
  facts: { label: string; text: string }[];
  cta: { label: string; to: string };
  media: MediaItem[];
}

export interface Album {
  id: string;
  title: string;
  date: string;
  dateLabel: string;
  location: string;
  category: string;
  tags: string[];
  description: string;
  cover: string;
  media: MediaItem[];
}

export interface Partner {
  name: string;
  logo: string;
  area: string;
  links: LinkItem[];
}

export interface ClassItem {
  day: Weekday;
  start: string;
  end: string;
  name: string;
  trainer?: string;
  room?: string;
}

export interface ProductItem {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  oldPrice: number;
  image: string;
  sizes: string[];
  colors: string[];
  featured: boolean;
  soldOut: boolean;
}

export interface NewsEntry {
  slug: string;
  category: string;
  title: string;
  image: string;
  text: string;
  hashtags: string[];
  date: string;
}

export interface Content {
  settings: {
    name: string;
    legalName: string;
    tagline: string;
    description: string;
    foundedYear: number;
    footerText: string;
    ogImage: string;
    dataSource: 'backoffice' | 'sheet';
    sheetId: string;
  };
  contact: {
    phone: string;
    whatsapp: string;
    whatsappMessage: string;
    email: string;
    street: string;
    postalCode: string;
    locality: string;
    mapsUrl: string;
    mapsEmbedUrl: string;
    instagram: string;
    instagramLabel: string;
    facebook: string;
    facebookLabel: string;
    trialUrl: string;
  };
  hours: Hours;
  menu: { items: { label: string; to: string }[]; cta: string };
  alert: { enabled: boolean; text: string; cta: string; url: string };
  popup: {
    enabled: boolean;
    id: string;
    eyebrow: string;
    title: string;
    highlight: string;
    text: string;
    cta: string;
    subject: string;
    image: string;
    start: string;
    end: string;
  };
  home: Seo & {
    titleLine1: string;
    titleLine2: string;
    titleHighlight: string;
    titleLine3: string;
    lead: string;
    ctaPrimary: string;
    ctaSecondary: string;
    plates: { video: string; image: string }[];
    sections: { id: HomeSectionId; visible: boolean }[];
    servicesTitle: string;
    servicesLead: string;
    servicesLink: string;
    servicesCards: { category: string; title: string; text: string; photo: string }[];
    statement: string;
    statementPhotos: string[];
    storyTitle: string;
    story1: string;
    story2: string;
    storyLink: string;
    hoursTitle: string;
    teamTitle: string;
    teamLead: string;
    teamLink: string;
    contactTitle: string;
    contactLead: string;
  };
  pages: Record<PageKey, PageContent>;
  services: { items: Service[] };
  servicesPage: {
    categories: Category[];
    catalogTitle: string;
    catalogLead: string;
    groupTitle: string;
    groupImage: string;
    groupText: string;
    plansTitle1: string;
    plansTitle2: string;
    plansText1: string;
    plansText2: string;
    plans: { title: string; text: string; price: string }[];
    discountsTitle: string;
    discounts: { value: string; label: string }[];
    plansCta: string;
    whyTitle: string;
    why: { title: string; text: string }[];
    timetableTitle: string;
    timetableLead: string;
    timetableNote: string;
  };
  quiz: {
    enabled: boolean;
    title: string;
    lead: string;
    steps: { key: string; question: string; options: { value: string; label: string }[] }[];
    results: { id: string; label: string; category: string }[];
    rules: Record<string, string[]>;
  };
  classes: { items: ClassItem[] };
  trainers: { items: Trainer[] };
  trainersPage: {
    filters: Category[];
    careersEnabled: boolean;
    careersTitle: string;
    careersLead: string;
    requirementsTitle: string;
    requirements: string[];
  };
  projects: { items: Project[]; formTitle: string; formLead: string };
  albums: { items: Album[]; categories: string[] };
  partners: {
    items: Partner[];
    listTitle: string;
    listLead: string;
    promoEnabled: boolean;
    promoLogo: string;
    promoTitle: string;
    promoText: string;
    promoLinkLabel: string;
    promoLink: string;
    stepsTitle: string;
    stepsLead: string;
    steps: { title: string; text: string }[];
    formTitle: string;
    formLead: string;
  };
  faq: { title: string; lead: string; items: { q: string; a: string }[] };
  contactPage: {
    phoneNote: string;
    whatsappNote: string;
    emailNote: string;
    locationTitle: string;
    locationLead: string;
    locationImage: string;
    classesNote: string;
    formTitle: string;
    formLead: string;
  };
  forms: { general: string; careers: string; subjects: string[]; privacy: string; success: string };
  products: {
    items: ProductItem[];
    categories: Category[];
    title: string;
    orderTitle: string;
    orderLead: string;
    cartNote: string;
  };
  news: { items: NewsEntry[] };
  cta: { title1: string; title2: string; text: string; button: string };
  theme: { navy: string; wall: string; gold: string; ink: string };
}

export interface MediaInfo {
  w?: number;
  h?: number;
  thumb?: string;
  poster?: string;
}

/** O que a API devolve e o que vai gravado no build. */
export interface SitePayload {
  version: string;
  content: Content;
  media: Record<string, MediaInfo>;
}
