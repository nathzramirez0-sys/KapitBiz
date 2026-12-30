// What the listing form hands to the Preview tab (admin/preview.js), through this browser's own storage.
// Public fields only, named one by one: the owner's private details must never end up in here.
export const PREVIEW_KEY = 'kb:preview';

const TEXT = ['name', 'slug', 'address', 'short_description', 'description', 'phone', 'messenger', 'whatsapp',
  'facebook_url', 'website_url', 'email', 'latitude', 'longitude', 'hours', 'price_list'];

/** The same shape as the database's get_business(), except the province and region: the tab looks those up. */
export function previewData({ id = null, record, category, place, photos = [], sample = false, today = '' }) {
  const out = Object.fromEntries(TEXT.map((k) => [k, record[k] ?? null]));
  return {
    ...out,
    id,   // so "More to explore" leaves the business itself out
    tags: record.tags || [],
    notice: (!record.notice_until || record.notice_until >= today) && record.notice || null,   // as the database does it
    is_featured: !!record.is_featured,
    is_sample: !!sample,
    category: { id: category.id, name: category.name, slug: category.slug },
    location: { id: place.id, name: place.name, slug: place.slug, area_slug: place.area_slug || '' },
    photos: photos.map((p) => ({ path: p.storage_path, thumb: p.thumb_path, width: p.width, height: p.height, alt: p.alt_text })),
  };
}
