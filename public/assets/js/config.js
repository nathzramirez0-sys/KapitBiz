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
    primary: '#0E5A6B',      // deep teal: buttons, links, header accents
    primaryDark: '#0A4250',  // hover / pressed
    primarySoft: '#E3F0F2',  // light tint backgrounds
    accent: '#E9A23B',       // mango: "Featured" badge, highlights
    ink: '#1B2530',          // main text
    muted: '#56616D',        // secondary text (passes WCAG AA on white)
    bg: '#F6F5F1',           // page background
    surface: '#FFFFFF',      // cards
    border: '#DEDBD2',
    success: '#1E7B4D',      // "Open now"
    danger: '#B3261E',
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
  },

  site: {
    // PLACEHOLDER: your live address, used in share links and SEO tags.
    url: 'https://kapitbiz.nathzramirez0.workers.dev',
    language: 'en',          // default language; text lives in /assets/js/i18n/
    locale: 'en-PH',
    currency: 'PHP',
    currencySymbol: '₱',
    timeZone: 'Asia/Manila',
    pageSize: 24,            // listings per "Load more"
  },

  supabase: {
    // PLACEHOLDER: Supabase > Project Settings > Data API (or API Keys).
    url: 'https://fjxyrpjbwdxhljqomacm.supabase.co',
    // The "anon public" key (starts with eyJ...) or the newer "publishable" key (sb_publishable_...).
    anonKey: 'sb_publishable_ZU3QgTX88e80ZpajTfjeFw_O5Fk-RhR',
    photoBucket: 'business-photos',
  },
};

/** True once you have replaced the Supabase placeholders above. */
export function isConfigured() {
  return !config.supabase.url.includes('YOUR-PROJECT') && !config.supabase.anonKey.startsWith('YOUR-');
}
