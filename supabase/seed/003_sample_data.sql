-- =============================================================================
-- KapitBiz — SAMPLE DATA (for testing the look of the site)
-- =============================================================================
-- 20 made-up businesses, all marked is_sample = true and named "(Sample)", spread
-- across 13 provinces/areas in 10 regions. Phone numbers, links and owners are fake.
--
-- Plus 2 extra INVISIBLE test listings used by the security checks:
--   "sample-test-expired"  (active but expired)   -> must NOT appear on the site
--   "sample-test-hidden"   (hidden)               -> must NOT appear on the site
--
-- Run AFTER 001_schema.sql and 002_locations.sql.
-- To remove ALL sample data later: Admin > Settings > "Delete all sample data",
-- or run supabase/seed/delete_sample_data.sql.
-- =============================================================================

with hours(kind, h) as (values
  ('office',  '{"mon":[["08:00","17:00"]],"tue":[["08:00","17:00"]],"wed":[["08:00","17:00"]],"thu":[["08:00","17:00"]],"fri":[["08:00","17:00"]],"sat":[["08:00","12:00"]],"sun":[]}'::jsonb),
  ('eatery',  '{"mon":[["06:00","21:00"]],"tue":[["06:00","21:00"]],"wed":[["06:00","21:00"]],"thu":[["06:00","21:00"]],"fri":[["06:00","22:00"]],"sat":[["06:00","22:00"]],"sun":[["07:00","20:00"]]}'::jsonb),
  ('late',    '{"mon":[],"tue":[["17:00","01:00"]],"wed":[["17:00","01:00"]],"thu":[["17:00","01:00"]],"fri":[["17:00","02:00"]],"sat":[["17:00","02:00"]],"sun":[["17:00","23:00"]]}'::jsonb),
  ('daily',   '{"mon":[["09:00","19:00"]],"tue":[["09:00","19:00"]],"wed":[["09:00","19:00"]],"thu":[["09:00","19:00"]],"fri":[["09:00","19:00"]],"sat":[["09:00","19:00"]],"sun":[["10:00","18:00"]]}'::jsonb),
  ('allday',  '{"mon":[["00:00","24:00"]],"tue":[["00:00","24:00"]],"wed":[["00:00","24:00"]],"thu":[["00:00","24:00"]],"fri":[["00:00","24:00"]],"sat":[["00:00","24:00"]],"sun":[["00:00","24:00"]]}'::jsonb)
),
s(slug, name, cat, psgc, address, short_d, descr, tags, hours_kind, pkg, featured, scope, status, expires_in_days) as (values
  ('sample-lola-nenas-carinderia-laoag', 'Lola Nena''s Carinderia (Sample)', 'food-and-restaurants', '0102812000',
   'Brgy. 1 San Lorenzo, Rizal St.', 'Home-cooked Ilocano dishes: pinakbet, bagnet and empanada.',
   'A family-run carinderia serving Ilocano favorites since 1998. Try the bagnet with KBL sauce and the Laoag-style empanada. Dine-in and take-out. (This is SAMPLE data.)',
   array['ilocano','bagnet','empanada','carinderia','take-out'], 'eatery', 'basic', false, null, 'active', 200),
  ('sample-calle-crisologo-crafts-vigan', 'Calle Crisologo Crafts (Sample)', 'shops-and-retail', '0102934000',
   'Calle Crisologo, Heritage Village', 'Abel Iloko weaves, burnay jars and handmade souvenirs.',
   'Local crafts from Vigan artisans: abel blankets, burnay pottery and wooden souvenirs. Bulk orders for events welcome. (This is SAMPLE data.)',
   array['souvenirs','abel','burnay','handicrafts'], 'daily', 'featured', true, 'province', 'active', 300),
  ('sample-pine-view-transient-baguio', 'Pine View Transient House (Sample)', 'resorts-and-lodging', '1430300000',
   'Brgy. Outlook Drive, near Mines View', 'Family rooms with kitchen and parking, 10 minutes from Burnham Park.',
   'Clean and cozy transient rooms for families and barkadas. Free Wi-Fi, hot shower, shared kitchen and 3 parking slots. (This is SAMPLE data.)',
   array['transient','family room','parking','wifi'], 'allday', 'featured', true, 'nationwide', 'active', 5),
  ('sample-kuya-bens-aircon-repair-angeles', 'Kuya Ben''s Aircon & Ref Repair (Sample)', 'repair-and-home-services', '0330100000',
   'Brgy. Balibago, McArthur Hwy.', 'Aircon cleaning, freon refill and refrigerator repair. Home service.',
   'TESDA-certified technicians for window and split-type aircon, refrigerators and washing machines. Same-day home service within Angeles. (This is SAMPLE data.)',
   array['aircon','cleaning','freon','home service','refrigerator'], 'office', 'basic', false, null, 'active', 25),
  ('sample-sisig-republic-san-fernando', 'Sisig Republic (Sample)', 'food-and-restaurants', '0305416000',
   'Brgy. Dolores, Jose Abad Santos Ave.', 'Kapampangan sisig, tocino and late-night pulutan.',
   'Sizzling sisig made the Kapampangan way, plus tocino, longganisa and buro. Open late for barkada nights. (This is SAMPLE data.)',
   array['sisig','kapampangan','pulutan','late night'], 'late', 'featured', true, 'city', 'active', 120),
  ('sample-anilao-dive-tours-batangas', 'Anilao Dive & Island Tours (Sample)', 'tours-and-travel', '0401005000',
   'Brgy. Wawa, Batangas Port Area', 'Scuba diving trips, island hopping and boat rentals.',
   'Discover Scuba, fun dives and island-hopping packages around Batangas Bay. Gear rental and PADI-certified guides. (This is SAMPLE data.)',
   array['diving','island hopping','boat rental','snorkeling'], 'daily', 'basic', false, null, 'active', 90),
  ('sample-nasugbu-beach-cottages', 'Nasugbu Beach Cottages (Sample)', 'resorts-and-lodging', '0401019000',
   'Brgy. Wawa, Nasugbu Beach Road', 'Beachfront cottages and day tour entrance, 2 hours from Manila.',
   'Simple beachfront cottages, day tour entrance, videoke and grilling area. Overnight rooms for up to 10 people. (This is SAMPLE data.)',
   array['beach','day tour','cottage','overnight'], 'allday', 'free', false, null, 'active', 400),
  ('sample-tagaytay-bulalohan', 'Tagaytay Bulalohan sa Ridge (Sample)', 'food-and-restaurants', '0402119000',
   'Brgy. Silang Crossing East, Aguinaldo Hwy.', 'Hot bulalo with a Taal Lake view.',
   'Our bulalo is simmered for 8 hours. Big servings for groups, with tawilis and kare-kare. Taal view seats on the second floor. (This is SAMPLE data.)',
   array['bulalo','taal view','family','kare-kare'], 'eatery', 'featured', true, 'nationwide', 'active', 365),
  ('sample-qc-tutorial-center', 'Bright Minds Tutorial Center (Sample)', 'education-and-training', '1381300000',
   'Brgy. Teachers Village East, Maginhawa St.', 'Reading, math and entrance-exam review for Grades 1 to 12.',
   'Small-group and one-on-one tutoring with licensed teachers. UPCAT and senior high entrance exam review every summer. (This is SAMPLE data.)',
   array['tutorial','review center','math','reading','upcat'], 'office', 'basic', false, null, 'active', 6),
  ('sample-makati-accounting-services', 'Dela Cruz Bookkeeping & Tax (Sample)', 'professional-services', '1380300000',
   'Brgy. Poblacion, J.P. Rizal Ave.', 'BIR registration, bookkeeping and tax filing for small businesses.',
   'We help sari-sari stores, online sellers and freelancers register with BIR, keep their books and file taxes on time. (This is SAMPLE data.)',
   array['bir','bookkeeping','tax','business registration'], 'office', 'basic', false, null, 'active', 150),
  ('sample-pasig-events-place', 'Kapitolyo Events Place (Sample)', 'events-and-weddings', '1381200000',
   'Brgy. Kapitolyo, East Capitol Dr.', 'Function hall for 80 guests: birthdays, debuts and small weddings.',
   'Air-conditioned function hall with tables, chairs, sound system and catering partners. Packages for 30 to 80 guests. (This is SAMPLE data.)',
   array['function hall','debut','birthday','wedding','catering'], 'daily', 'featured', true, 'province', 'active', 28),
  ('sample-cebu-lechon-house', 'Carcar Lechon House (Sample)', 'food-and-restaurants', '0730600000',
   'Brgy. Lahug, Gorordo Ave.', 'Crispy Cebu lechon by the kilo or whole, for delivery.',
   'Famous Cebu lechon, no sauce needed. Order by the kilo, half or whole for parties. Delivery within Metro Cebu. (This is SAMPLE data.)',
   array['lechon','cebu','delivery','party'], 'eatery', 'featured', true, 'nationwide', 'active', 200),
  ('sample-moalboal-dive-shop', 'Moalboal Sardine Run Divers (Sample)', 'tours-and-travel', '0702233000',
   'Brgy. Basdiot, Panagsama Beach', 'Sardine run snorkeling, canyoneering and dive trips.',
   'Snorkel with millions of sardines, swim with turtles at Pescador Island, or book a Kawasan canyoneering day trip. (This is SAMPLE data.)',
   array['sardine run','snorkeling','canyoneering','diving'], 'daily', 'basic', false, null, 'active', 60),
  ('sample-tagbilaran-hardware', 'Tagbilaran Builders Hardware (Sample)', 'hardware-and-construction', '0701242000',
   'Brgy. Cogon, CPG Ave.', 'Cement, steel bars, plywood, paint and plumbing supplies.',
   'Complete construction supplies with delivery around Bohol. Contractors'' accounts welcome. (This is SAMPLE data.)',
   array['cement','steel','plywood','paint','delivery'], 'office', 'free', false, null, 'active', null),
  ('sample-panglao-spa', 'Alona Hilot Spa (Sample)', 'health-and-wellness', '0701233000',
   'Brgy. Tawala, Alona Beach Road', 'Traditional hilot massage and foot spa near Alona Beach.',
   'Relaxing hilot, Swedish and foot massage by trained therapists. Home and hotel service available. (This is SAMPLE data.)',
   array['massage','hilot','spa','hotel service'], 'daily', 'basic', false, null, 'active', 45),
  ('sample-iloilo-salon', 'Molo Beauty Lounge (Sample)', 'beauty-and-salon', '0631000000',
   'Brgy. Molo, M.H. del Pilar St.', 'Haircut, rebond, nails and bridal make-up.',
   'Full-service salon for women and men. Bridal and debut make-up packages; home service for events. (This is SAMPLE data.)',
   array['haircut','rebond','nails','bridal makeup'], 'daily', 'basic', false, null, 'active', 3),
  ('sample-puerto-princesa-van-rental', 'Palawan Van & Car Rental (Sample)', 'transport-and-rentals', '1731500000',
   'Brgy. San Pedro, Malvar St.', 'Vans with driver to El Nido, Port Barton and the Underground River.',
   'Private and shared vans with experienced drivers. Airport pick-up, El Nido and Sabang transfers. (This is SAMPLE data.)',
   array['van rental','airport transfer','el nido','underground river'], 'allday', 'featured', true, 'province', 'active', 180),
  ('sample-el-nido-island-hopping', 'Bacuit Bay Island Hopping (Sample)', 'tours-and-travel', '1705312000',
   'Brgy. Buena Suerte, Calle Hama', 'Tours A, B, C and D with lunch, kayaks and snorkel gear.',
   'Join-in and private island-hopping tours around Bacuit Bay, including Big Lagoon and Secret Beach. (This is SAMPLE data.)',
   array['island hopping','tour a','big lagoon','kayak'], 'daily', 'basic', false, null, 'active', 75),
  ('sample-davao-durian-farm', 'Calinan Durian & Pomelo Farm (Sample)', 'farm-and-agriculture', '1130700000',
   'Brgy. Calinan Poblacion', 'Fresh durian, pomelo and marang straight from the farm.',
   'Farm-gate prices for durian, pomelo, marang and mangosteen. Farm tours on weekends; shipping to Luzon and Visayas. (This is SAMPLE data.)',
   array['durian','pomelo','fruits','farm tour'], 'daily', 'featured', true, 'city', 'active', 240),
  ('sample-legazpi-pili-shop', 'Mayon Pili Delicacies (Sample)', 'shops-and-retail', '0500506000',
   'Brgy. Bitano, Rizal St.', 'Pili tarts, pili brittle and Bicol express in jars.',
   'Bicolano pasalubong: pili nuts in many flavors, pili tarts, and spicy Bicol express and laing in jars. (This is SAMPLE data.)',
   array['pili','pasalubong','bicol express','laing'], 'daily', 'free', false, null, 'active', 330),

  -- invisible test fixtures (used by supabase/tests/rls_checks.sql and tests/rls-live.mjs)
  ('sample-test-expired', 'Expired Listing TEST (Sample)', 'others', '1381300000',
   'Test only', 'This listing is expired and must never appear on the public site.', null,
   array['test'], 'office', 'free', false, null, 'active', -10),
  ('sample-test-hidden', 'Hidden Listing TEST (Sample)', 'others', '1381300000',
   'Test only', 'This listing is hidden and must never appear on the public site.', null,
   array['test'], 'office', 'free', false, null, 'hidden', 100)
),
ins as (
  insert into public.businesses (slug, name, category_id, location_id, address, short_description, description,
                                 tags, phone, messenger, whatsapp, facebook_url, website_url, hours, package_id,
                                 is_featured, featured_scope, status, starts_at, expires_at, is_sample)
  select s.slug, s.name, c.id, l.id, s.address, s.short_d, s.descr, s.tags,
         '0900 000 ' || lpad((row_number() over ())::text, 4, '0'),
         'kapitbiz.sample', '+63 900 000 ' || lpad((row_number() over ())::text, 4, '0'),
         'https://www.facebook.com/', case when s.pkg <> 'free' then 'https://example.com/' end,
         h.h, p.id, s.featured, s.scope, s.status,
         public.manila_today() - 30,
         case when s.expires_in_days is null then null else public.manila_today() + s.expires_in_days end,
         true
    from s
    join public.categories c on c.slug = s.cat
    join public.locations  l on l.psgc_code = s.psgc
    left join public.packages p on p.code = s.pkg   -- 'free' rows get no package (1 photo); the Free package was removed
    join hours h on h.kind = s.hours_kind
  on conflict (slug) do nothing
  returning id, name, package_id
),
priv as (
  insert into public.business_private (business_id, owner_name, owner_phone, owner_messenger, notes, consent_to_publish, consent_date)
  select id, 'SAMPLE Owner', '0900 000 0000', 'sample.owner', 'Sample record. Safe to delete.', true, public.manila_today() - 30
    from ins
  returning business_id
)
insert into public.payments (business_id, business_name, package_id, amount_php, method, paid_on, reference, notes, is_sample)
select i.id, i.name, i.package_id, p.price_php, 'gcash', public.manila_today() - 3, 'SAMPLE-REF', 'Sample payment', true
  from ins i join public.packages p on p.id = i.package_id
 where p.price_php > 0;

-- Most samples get a spot on the map (made-up places in those towns), and were "added" on different days.
update public.businesses b set latitude = v.lat, longitude = v.lng
  from (values ('sample-calle-crisologo-crafts-vigan',   17.5726, 120.3888),
               ('sample-pine-view-transient-baguio',     16.4196, 120.6280),
               ('sample-kuya-bens-aircon-repair-angeles', 15.1647, 120.5903),
               ('sample-sisig-republic-san-fernando',    15.0312, 120.6937),
               ('sample-tagaytay-bulalohan',             14.1153, 120.9621),
               ('sample-qc-tutorial-center',             14.6445, 121.0605),
               ('sample-makati-accounting-services',     14.5661, 121.0290),
               ('sample-pasig-events-place',             14.5697, 121.0601),
               ('sample-cebu-lechon-house',              10.3302, 123.8990),
               ('sample-moalboal-dive-shop',              9.9477, 123.3696),
               ('sample-panglao-spa',                     9.5490, 123.7680),
               ('sample-iloilo-salon',                   10.6968, 122.5446),
               ('sample-puerto-princesa-van-rental',      9.7430, 118.7436),
               ('sample-davao-durian-farm',               7.1907, 125.4556)) v(slug, lat, lng)
 where b.slug = v.slug and b.is_sample;
update public.businesses b set created_at = now() - make_interval(days => v.days)
  from (select slug, (3 * row_number() over (order by md5(slug)))::int as days from public.businesses where is_sample) v
 where b.slug = v.slug;

-- One has a price list and a notice.
update public.businesses set notice = 'Closed on January 1. Order your New Year lechon by December 30.',
       notice_until = public.manila_today() + 7,
       price_list = '[{"name":"Lechon belly, 1 kg","price":"850"},{"name":"Lechon by the kilo","price":"700"},
                      {"name":"Half lechon, 6 to 7 kg","price":"4500"},{"name":"Whole lechon, 12 to 14 kg","price":"from ₱8,500"},
                      {"name":"Puso (hanging rice), 1 piece","price":"10"},{"name":"Delivery within Cebu City","price":"150"}]'
 where slug = 'sample-cebu-lechon-house' and is_sample;

-- Quick check: should say 20 live sample listings.
select count(*) as live_sample_listings
  from public.businesses where is_sample and public.is_live(status, starts_at, expires_at);
