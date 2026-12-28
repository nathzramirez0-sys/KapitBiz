/**
 * KapitBiz — site configuration (PUBLIC values only)
 * ===================================================
 * Everything in this file is downloaded by every visitor's browser, so it must
 * contain ONLY public values. That is fine for the Supabase "anon" / "publishable"
 * key: it is designed to be public, and Row Level Security decides what it can read.
 *
 * NEVER put the Supabase "service_role" / "secret" key, database password, or any
 * other secret in this file (or anywhere in this repository).
 *
 * Search this file for PLACEHOLDER to find what you still need to fill in.
 */
export const config = {
  brand: {
    name: 'KapitBiz',
    tagline: 'Local businesses, linked together.',
    // Text wordmark shown in the header. Replace with an image later by setting logoUrl,
    // e.g. '/assets/img/logo.svg' (keep the file small, ideally SVG).
    wordmark: { first: 'Kapit', second: 'Biz' },
    logoUrl: null,
  },

  // Restrained palette. These are copied into CSS variables when the page loads.
  colors: {
    primary: '#0B6B74',      // deep teal: buttons, links, header accents
    primaryDark: '#084F56',  // hover / pressed
    primarySoft: '#E5F2F2',  // light tint backgrounds
    accent: '#F2A33A',       // mango: "Featured" badge, highlights
    ink: '#12202B',          // main text
    muted: '#5A6573',        // secondary text (passes WCAG AA on white)
    bg: '#F8F7F3',           // page background
    surface: '#FFFFFF',      // cards
    border: '#E6E3DC',
    success: '#15803D',      // "Open now"
    danger: '#B42318',
  },

  // How customers and business owners reach YOU. All PLACEHOLDERS — replace them.
  contact: {
    ownerName: 'KapitBiz Team',                     // PLACEHOLDER: your name or business name
    messengerUsername: 'your.facebook.page',        // PLACEHOLDER: from facebook.com/<username>
    phone: '0900 000 0000',                         // PLACEHOLDER: your mobile number
    whatsapp: '',                                   // PLACEHOLDER (optional): e.g. '+63 917 123 4567'
    email: 'hello@example.com',                     // PLACEHOLDER: your email
    responseHours: 'Mon to Sat, 9:00 AM to 6:00 PM', // PLACEHOLDER
    facebookPageUrl: '',                            // PLACEHOLDER (optional): https://www.facebook.com/yourpage
    paymentMethods: 'GCash, Maya or bank transfer', // PLACEHOLDER: what you accept
    // PLACEHOLDER: where you operate from, shown on the Terms and Privacy pages
    // (e.g. 'Lipa City, Batangas'). The Data Privacy Act asks that people can tell who you are.
    address: '',
  },

  site: {
    // PLACEHOLDER: your live address, used in share links and SEO tags.
    url: 'https://kapitbiz.pages.dev',
    language: 'en',          // default language; text lives in /assets/js/i18n/
    locale: 'en-PH',
    currency: 'PHP',
    currencySymbol: '₱',
    timeZone: 'Asia/Manila',
    pageSize: 24,            // listings per "Load more"
  },

  // The map on business pages (components/map.js): free pictures from OpenStreetMap, no account or
  // key. Its rules: keep the credit visible, and it may stop serving a busy site; then use another
  // provider here, and allow its address in img-src in public/_headers and functions/_lib/shared.js.
  map: {
    tiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    credit: '© OpenStreetMap contributors',
    creditUrl: 'https://www.openstreetmap.org/copyright',
  },

  supabase: {
    // PLACEHOLDER: Supabase > Project Settings > Data API (or API Keys).
    url: 'https://fjxyrpjbwdxhljqomacm.supabase.co',
    // The "anon public" key (starts with eyJ...) or the newer "publishable" key (sb_publishable_...).
    anonKey: 'sb_publishable_ZU3QgTX88e80ZpajTfjeFw_O5Fk-RhR',
    photoBucket: 'business-photos',
  },
};

/** True while the contact details above are still the samples (the Terms and Privacy pages
 *  then show a short "Draft" note). */
export function contactIsSample(c = config.contact) {
  return !c.address || /@example\.com$/i.test(c.email) || c.phone === '0900 000 0000';
}

/** True once you have replaced the Supabase placeholders above. */
export function isConfigured() {
  return !config.supabase.url.includes('YOUR-PROJECT') && !config.supabase.anonKey.startsWith('YOUR-');
}
