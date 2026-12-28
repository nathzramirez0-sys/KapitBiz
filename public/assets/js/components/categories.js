// How each category looks: a Lucide icon, a colour tone (the .tone-* classes in site.css) and a
// short label for the category strip. The database only stores the name, slug and an emoji, so the
// starting categories are mapped here by slug. New categories added in Admin get a safe fallback
// (store icon, brand tone, full name) until they are added to this list.
import { t, td } from '../i18n/index.js';

const LOOKS = {
  'food-and-restaurants': { icon: 'utensils', tone: 'tone-food', key: 'food' },
  'shops-and-retail': { icon: 'shopping-bag', tone: 'tone-shops', key: 'shops' },
  'resorts-and-lodging': { icon: 'tree-palm', tone: 'tone-resorts', key: 'resorts' },
  'tours-and-travel': { icon: 'compass', tone: 'tone-tours', key: 'tours' },
  'health-and-wellness': { icon: 'heart-pulse', tone: 'tone-health', key: 'health' },
  'beauty-and-salon': { icon: 'scissors', tone: 'tone-beauty', key: 'beauty' },
  'education-and-training': { icon: 'graduation-cap', tone: 'tone-education', key: 'education' },
  'repair-and-home-services': { icon: 'wrench', tone: 'tone-repair', key: 'repair' },
  'hardware-and-construction': { icon: 'hammer', tone: 'tone-hardware', key: 'hardware' },
  'farm-and-agriculture': { icon: 'sprout', tone: 'tone-farm', key: 'farm' },
  'transport-and-rentals': { icon: 'car', tone: 'tone-transport', key: 'transport' },
  'events-and-weddings': { icon: 'party-popper', tone: 'tone-events', key: 'events' },
  'professional-services': { icon: 'briefcase-business', tone: 'tone-pro', key: 'pro' },
  others: { icon: 'circle-ellipsis', tone: 'tone-others', key: 'others' },
};

/** "Food and Restaurants" -> "food-and-restaurants" (the slug rule used by the starting data). */
const slugOf = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * categoryLook({ slug, name }) -> { icon, tone, short }   (the full name in the visitor's language: td(name))
 * Either field may be missing (some listing queries return only the category name).
 */
export function categoryLook(cat = {}) {
  const slug = String(cat?.slug || '').trim().toLowerCase();
  const look = LOOKS[slug] || LOOKS[slugOf(cat?.name)];
  if (look) return { icon: look.icon, tone: look.tone, short: t(`categories.short.${look.key}`) };
  return { icon: 'store', tone: 'tone-brand', short: String(td(cat?.name) || '') };
}
