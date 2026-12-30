/**
 * KapitBiz — all visible text of the public website (English).
 * ============================================================
 * The Filipino version is fil.js: same keys, same {placeholders}. Change both files together
 * (`npm test` finds a key, placeholder or link that is missing on either side).
 *
 * {brand}, {name}, {count} ... are placeholders filled in by the code.
 * Long pages (about, faq, terms, privacy) are simple HTML that YOU write; the
 * values put into {placeholders} are escaped automatically.
 */
export default {
  meta: {
    defaultTitle: '{brand} | Local businesses in the Philippines',
    defaultDescription: '{brand} is a directory of local businesses across the Philippines. Find shops, food, resorts, services and more by province, city and category.',
    titleSuffix: ' | {brand}',
  },

  a11y: {
    skipToContent: 'Skip to main content',
    menu: 'Menu',
    closeMenu: 'Close menu',
    mainNav: 'Main navigation',
    breadcrumb: 'Breadcrumb',
    loading: 'Loading…',
    photosOf: 'Photos of {name}',
    photoNumber: 'Photo {n} of {total}',
    homeLink: '{brand} home',
    quickNav: 'Quick navigation',
    categoriesNav: 'Categories',
    footerNav: 'Footer',
    popularSearches: 'Popular searches',
    language: 'Language',
  },

  nav: {
    home: 'Home',
    directory: 'Directory',
    packages: 'Packages',
    howItWorks: 'How it works',
    about: 'About',
    tabHowItWorks: 'How it works',   // the same two in the phone menu, where space is tight
    saved: 'Saved',
    faq: 'FAQ',
    listYourBusiness: 'List your business',
  },

  common: {
    search: 'Search',
    loadMore: 'Load more',
    retry: 'Try again',
    all: 'All',
    clear: 'Clear filters',
    featured: 'Featured',
    sample: 'Sample',
    new: 'New',
    kmAway: '{km} km away',
    underKm: 'Less than 1 km away',
    city: 'City',
    municipality: 'Municipality',
    listings: '{count} listings',
    listing: '1 listing',
    listingWord: 'listing',
    listingsWord: 'listings',
    viewAll: 'View all',
    backToDirectory: 'Back to directory',
    errorTitle: 'Something went wrong',
    errorBody: 'We could not load this right now. Please check your connection and try again.',
    notConfigured: 'Setup needed: add your Supabase URL and key in assets/js/config.js (see README).',
    demoMode: 'Demo mode: showing sample data from your computer.',
  },

  search: {
    whatLabel: 'What are you looking for?',
    whatPlaceholder: 'e.g. lechon, aircon repair, resort',
    whereLabel: 'Where?',
    wherePlaceholder: 'Province, city or town',
    anywhere: 'Anywhere in the Philippines',
    noPlaces: 'No matching place',
    placesFound: '{count} places found. Use the up and down arrow keys to choose one.',
    placesOne: '1 place found. Use the down arrow key to choose it.',
    hasListings: '{count} listed',
    kind: { region: 'Region', province: 'Province', city: 'City / Municipality' },
    // Suggestions under "What are you looking for?"
    category: 'Category',
    service: 'Search for this',
    found: '{count} suggestions. Use the up and down arrow keys to choose one.',
    foundOne: '1 suggestion. Use the down arrow key to choose it.',
  },

  // Short labels for the category strip in the directory. New categories show their full name.
  categories: {
    all: 'All',
    short: {
      food: 'Food', shops: 'Shops', resorts: 'Resorts', tours: 'Tours', health: 'Health', beauty: 'Beauty',
      education: 'Education', repair: 'Repair', hardware: 'Hardware', farm: 'Farm', transport: 'Transport',
      events: 'Events', pro: 'Professional', others: 'Others',
    },
  },

  home: {
    heroEyebrow: 'Local businesses across the Philippines',
    heroTitle: 'Find trusted local businesses',
    heroTitleAccent: 'near you',
    heroText: 'Shops, food, resorts, repairs and services from every province — all in one place.',
    popularLabel: 'Popular:',
    popular: ['Lechon', 'Resort', 'Aircon repair', 'Car rental', 'Catering'],
    categoriesEyebrow: 'Directory',
    categoriesTitle: 'Browse by category',
    categoriesText: 'Find the right shop or service in a few taps.',
    provincesEyebrow: 'Places',
    provincesTitle: 'Browse by province',
    provincesText: 'Places with businesses listed so far.',
    provincesEmpty: 'New places are added as businesses join.',
    islands: { luzon: 'Luzon', visayas: 'Visayas', mindanao: 'Mindanao' },
    featuredEyebrow: 'Spotlight',
    featuredTitle: 'Featured businesses',
    featuredText: 'Local businesses in the spotlight.',
    recentEyebrow: 'Just added',
    recentTitle: 'Recently added',
    recentText: 'The newest businesses on {brand}.',
    moreEyebrow: 'Explore',
    moreTitle: 'More to discover',
    moreText: 'More businesses recently listed on {brand}.',
    moreAllTitle: 'Open the full directory',
    moreAllText: 'Every category, every province with listings',
    howEyebrow: 'For business owners',
    howTitle: 'How it works',
    howText: 'Message us, choose a package, and we set up your page for you.',
    howLink: 'See all the steps',
    // Exactly four cards (the layout and the small illustrations are made for four).
    how: [
      { n: '01', label: 'Step one', title: 'Message us', text: 'Reach us on Messenger, by phone or by email with your business details.' },
      { n: '02', label: 'Step two', title: 'Choose a package', text: 'Pick the listing package that fits your business.' },
      { n: '03', label: 'Step three', title: 'Go live', text: 'We set up your page for you, so customers in your town can find you.' },
      { n: '04', label: 'Then', title: 'Customers reach you directly', text: 'People search by place and category, then call or message your business.' },
    ],
    // Text inside the small illustrations of the How it works cards
    howArt: {
      chatChannel: 'Messenger',
      chatOut: "Hi! I'd like to list my business.",
      chatIn: "Sure! What's your business name and town?",
      live: 'Live',
      call: 'Call',
      message: 'Message',
      flowSearch: 'Search',
      flowFind: 'Find you',
      flowContact: 'Call or message',
    },
    ctaKicker: 'List your business',
    ctaBubble: 'Get found in your town',
    ctaTitle: 'Want your business listed?',
    ctaText: 'Get found by customers searching in your town. Message us, choose a package, and we set up your page for you.',
    ctaButton: 'See how it works',
    ctaPackages: 'View packages',
  },

  directory: {
    title: 'Business directory',
    intro: 'Search and filter local businesses across the Philippines.',
    searchLabel: 'Search the directory',
    resultsTitle: 'Results',
    sort: 'Sort by',
    sortRelevance: 'Best match',
    sortName: 'Name (A–Z)',
    sortNewest: 'Newest',
    sortNear: 'Nearest first',
    nearMe: 'Near me',
    nearOff: 'Show places without a map location',
    nearFinding: 'Finding where you are…',
    nearNote: 'Nearest first, in a straight line. Only businesses with a map location are here. Your exact position stays on your device.',
    nearDenied: 'Your browser did not share where you are. Allow location for this site in your browser settings, then try again, or choose a place above.',
    nearTap: 'To see the nearest first, tap Near me.',
    nearNone: 'None of these have a map location yet, so they are not sorted by distance.',
    nearFailed: 'We could not find where you are. Try again, or choose a place above.',
    emptyNear: 'Near me only shows businesses with a map location, and none of them match.',
    viewLabel: 'Show the results as',
    list: 'List',
    map: 'Map',
    mapLabel: 'Map of the results',
    mapCount: '{shown} of {total} businesses on the map',
    mapHint: 'Tap a pin to see the business.',
    mapFirst: 'Only the first {count} are shown. Choose a place or a category to see the rest.',
    mapMissing: '{count} more have no map location yet; you can see them in the list.',
    mapMissingNear: '{count} more have no map location yet; turn off Near me to see them in the list.',
    pinMany: '{count} businesses close together',
    emptyMapTitle: 'None of these are on the map yet',
    emptyMapText: 'You can still see them in the list.',
    emptyMapNear: 'Turn off Near me to see them in the list.',
    showList: 'Show the list',
    openNow: 'Open now',
    anyCategory: 'All categories',
    activeFilters: 'Active filters',
    queryChip: '“{q}”',
    removeFilter: 'Remove filter: {label}',
    placeNotFound: 'We could not find “{place}”. Choose a place from the list.',
    showing: 'Showing {shown} of {total} businesses',
    showingOne: 'Showing 1 business',
    emptyTitle: 'No businesses found',
    emptyText: 'Try a different keyword, a nearby town, or clear the filters.',
    emptyAll: 'No businesses are listed yet. Please check back soon.',
    emptyOpenTitle: 'Nothing open right now',
    emptyOpenText: 'Nothing that matches your search is open at this time. Businesses without opening hours are left out.',
    showClosed: 'Show closed ones too',
    searchEverywhere: 'Search “{q}” everywhere',
    tryPopular: 'Popular searches',
    emptyOwner: 'Own a business here? Be the first to be listed.',
  },

  place: {
    titleArea: 'Businesses in {area}',
    titleCity: 'Businesses in {city}, {area}',
    titleCategoryCity: '{category} in {city}, {area}',
    descAreaPlain: 'Find local businesses in {area}: contact numbers, opening hours and directions.',
    descArea: 'Find local businesses in {area}: {categories} and more.',
    descCity: 'Local businesses in {city}, {area}. Contact numbers, opening hours and directions.',
    descCategoryCity: '{category} in {city}, {area}. Contact numbers, opening hours and directions.',
    citiesTitle: 'Cities and towns with listings',
    categoriesTitle: 'Categories',
    emptyTitle: 'No listings here yet',
    emptyText: 'There are no businesses listed in this place yet.',
    // The small label above the page title
    kindProvince: 'Province · {region}',
    kindRegion: 'Region',
    kindCity: 'City in {area}',
    kindMunicipality: 'Municipality in {area}',
    // The line under the page title
    leadArea: 'Shops, food, services and more across {area}: contact details, opening hours and directions.',
    leadCity: 'Shops, food, services and more in {city}: contact details, opening hours and directions.',
    leadCategory: 'See contact details, opening hours and directions, then reach the business directly.',
    browseLabel: 'Browse {place}',
    allIn: 'All of {place}',
    allCategories: 'All categories',
    resultsTitle: 'Listings',
    emptyTextCategory: 'Nothing is listed under {category} in {place} yet.',
    emptyOwner: 'Own a business here? Be the first to be listed.',
    emptyBack: 'See all of {place}',
    emptyDirectory: 'Browse the directory',
    ownerTitle: 'Own a business in {place}?',
    ownerText: 'Message us, choose a package, and we set up your page for you.',
  },

  business: {
    title: '{name} in {city}, {area}',
    summary: '{name} — {category} in {place}. {text}',   // search results, link previews, Share
    openNow: 'Open now',
    closedNow: 'Closed now',
    open24: 'Open 24 hours',
    closesAt: 'Closes {time}',
    opensAt: 'Opens {time}',
    opensDayAt: 'Opens {day} {time}',
    hoursTitle: 'Opening hours',
    closed: 'Closed',
    today: 'Today',
    hoursNote: 'Hours are in Philippine time.',
    contactTitle: 'Contact',
    call: 'Call',
    messenger: 'Messenger',
    whatsapp: 'WhatsApp',
    facebook: 'Facebook',
    website: 'Website',
    email: 'Email',
    map: 'Map',
    share: 'Share',
    copied: 'Link copied',
    previewShare: 'Preview only',
    aboutTitle: 'About',
    servicesTitle: 'Services and tags',
    noticeLabel: 'From the business',
    pricesTitle: 'Prices',
    pricesAsk: 'Ask',
    pricesMore: 'Show all {count} prices',
    pricesNote: 'Prices can change. Ask the business to be sure.',
    addressTitle: 'Address',
    photosTitle: 'Photos',
    swipeHint: '{count} photos · tap to enlarge, swipe for more',
    enlarge: '(enlarge)',
    ownerNote: 'Is this your business? Contact {brand} to update this page.',
    notFoundTitle: 'Business not found',
    notFoundText: 'This listing may have ended or the link is wrong.',
    sampleNote: 'This is a SAMPLE listing for demonstration only.',
    days: { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' },
    daysShort: { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' },
    tomorrow: 'tomorrow',
    moreContact: 'More ways to contact',
    quickContact: 'Quick contact',
    openInMaps: 'Open in Maps',
    mapLabel: 'Map of {name}',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    newTab: '(opens in a new tab)',
    noPhotos: 'No photos yet',
    coverLabel: 'No photos yet. {category} artwork shown instead.',
    hoursCaption: 'Opening hours, Monday to Sunday',
    sideLabel: 'Opening hours and owner information',
    sideLabelNoHours: 'Owner information',
    ownerTitle: 'Own this business?',
    ownerText: 'Message {brand} to update this page.',
    ownerLink: 'Message us',
    relatedEyebrow: 'Keep exploring',
    relatedTitle: 'More to explore',
    relatedLink: 'Browse the directory',
  },

  saved: {
    title: 'Saved businesses',
    lead: 'The ones you tapped the heart on. The list is kept only on this device, in this browser.',
    save: 'Save {name}',
    off: 'Save',
    on: 'Saved',
    emptyTitle: 'Nothing saved yet',
    emptyText: 'Tap the heart on a business to find it here again.',
    gone: '{count} businesses you saved are not listed right now.',
    goneOne: '1 business you saved is not listed right now.',
    forget: 'Remove from my list',
  },
  map: {
    off: 'The map could not load. Check your internet connection.',
  },

  photos: {
    count: '{n} of {total}',
    close: 'Close',
    previous: 'Previous photo',
    next: 'Next photo',
  },

  packages: {
    eyebrow: 'For business owners',
    title: 'Packages and pricing',
    intro: 'Simple yearly packages. No owner account needed: we set up and update your listing for you.',
    photos: 'Up to {count} photos',
    photo: '1 photo',
    // Label of the package marked "highlighted" in the admin. Keep it a recommendation, not a statistic.
    highlight: 'Recommended',
    cta: 'Message us to get listed',
    ctaContext: '({name} package)',
    note: 'Prices are in Philippine pesos (₱). Payment: {methods}. You can cancel for a full refund until your page is published. After that, payments are not refundable (see the Terms of Use).',
    emptyTitle: 'Packages coming soon',
    empty: 'Packages will be posted soon. Message us for details.',
    emptyCta: 'Message us',
    exampleTitle: 'What will your page look like?',
    exampleText: 'Open a business page and look around.',
    exampleLink: 'See an example page',
    helpTitle: 'Not sure which package fits?',
    helpText: 'Message us. We help you choose and set up your page for you.',
    helpLink: 'See how it works',
  },

  contact: {
    eyebrow: 'For business owners',
    title: 'How it works',
    intro: 'Business owners do not need to sign up. Just message us and we handle the rest.',
    chosen: 'You picked the {name} package. Mention it when you message us.',
    newTab: '(opens in a new tab)',
    packagesLink: 'See packages and pricing',
    faqLink: 'Read the FAQ',
    stepsTitle: 'Get listed in 5 easy steps',
    steps: [
      { title: 'Message us', text: 'Send a message on Messenger, call, or email.' },
      { title: 'Agree on a package', text: 'Choose the package that fits your business. We will answer your questions.' },
      { title: 'Pay', text: 'Pay through {methods}. We confirm your payment and give you a receipt.' },
      { title: 'Send your details', text: 'Business name, address, contact numbers, opening hours, a short description and photos.' },
      { title: 'Go live', text: 'We publish your page and send you the link to share.' },
    ],
    reachTitle: 'Contact us',
    reachText: 'We usually reply {hours}.',
    messenger: 'Message on Messenger',
    call: 'Call {phone}',
    email: 'Email {email}',
    whatsapp: 'WhatsApp',
    prepareTitle: 'What to prepare',
    prepare: ['Business name and category', 'Full address (barangay, street) and city or town', 'Phone, Messenger, WhatsApp, Facebook page or website', 'Opening hours', 'A short description and the services you offer', 'Clear photos (we resize them for you)'],
    consentNote: 'Before we publish your page, we ask for your permission in writing. You can ask us to update or remove your listing any time.',
  },

  footer: {
    contactTitle: 'Contact',
    messenger: 'Messenger',
    facebook: 'Facebook',
    backToTop: 'Back to top',
    linksTitle: 'KapitBiz',
    rights: '© {year} {brand}. All rights reserved.',
    terms: 'Terms',
    privacy: 'Privacy',
    look: 'Colors',
    lookAuto: 'Auto',
    lookLight: 'Light',
    lookDark: 'Dark',
  },

  notFound: {
    eyebrow: 'Error 404',
    title: 'Page not found',
    text: 'The link may be old or mistyped. Search for a business, or pick a page below.',
    searchLabel: 'Search businesses',
    searchPlaceholder: 'e.g. lechon, resort',
    linksTitle: 'Or go to',
  },

  // ----- Long pages. Simple HTML. Review these with a lawyer before launch. -----
  pages: {
    about: {
      eyebrow: 'About us',
      title: 'About {brand}',
      description: '{brand} helps customers find local businesses across the Philippines.',
      lead: '{brand} helps customers find local businesses across the Philippines.',
      ownerTitle: 'Own a business?',
      ownerText: 'Get listed so customers in your town can find you.',
      ownerLink: 'See how it works',
      html: `
        <p>Good local businesses can be hard to find online if you do not already know their name. {brand} puts them in one place, sorted by town and by type: the carinderia down the street, the repair shop in the next barangay, the resort in the next town.</p>
        <h2>For customers</h2>
        <ul>
          <li>Search by name or service, or browse by province, city or town, and category.</li>
          <li>Call, message or find the business on a map, straight from its page. It is free, and you do not need an account.</li>
          <li>You deal with the business directly. We are not part of the sale.</li>
        </ul>
        <h2>How businesses get listed</h2>
        <ul>
          <li>We add every listing ourselves, with the owner's permission, and check the details when we add it.</li>
          <li>Businesses pay to be listed (see <a href="/packages">Packages</a>), so {brand} stays free for customers.</li>
          <li>Businesses marked "Featured" pay for a package that shows them before others in their town, their province or the whole country.</li>
        </ul>
        <p>Details can change, so please confirm hours and prices with the business before you go. If something on a page is wrong, <a href="/contact">tell us</a> and we will check it.</p>
        <h2>Why we started {brand}</h2>
        <p>We are a small team, and we had trouble finding local shops and services online ourselves. So we started {brand}: one place to look them up, and a way for small businesses to get more customers without needing their own website. It is also how we earn an income, which is why businesses pay to be listed.</p>`,
    },
    faq: {
      eyebrow: 'Help',
      title: 'Frequently asked questions',
      description: 'Answers to common questions about {brand} for customers and business owners.',
      lead: 'Answers to common questions about {brand} for customers and business owners.',
      moreTitle: 'Still have a question?',
      moreText: 'Message us and we will help.',
      moreLink: 'Contact us',
      items: [
        { q: 'Is {brand} free for customers?', a: 'Yes. Searching and contacting businesses is free.' },
        { q: 'How do I get my business listed?', a: 'Message us on Messenger, call or email. We agree on a package, you pay, send your details and photos, and give your permission in writing. Then we publish your page. See <a href="/contact">How it works</a>.' },
        { q: 'Do I need to create an account?', a: 'No. We add and update your listing for you.' },
        { q: 'How much does it cost?', a: 'See <a href="/packages">Packages and pricing</a>. Prices are in Philippine pesos.' },
        { q: 'What does "Featured" mean?', a: 'Featured listings are shown first when people search in the area the owner chose: their town, their province or the whole country. Places with no province, such as Metro Manila, can choose the city or the whole country. Nationwide ones also take turns on the homepage.' },
        { q: 'How do I update or remove my listing?', a: 'Message us any time. We will update or remove it.' },
        { q: 'Can I get a refund?', a: 'Yes, in full, if you cancel before your page is published. After that, payments are not refundable, even if you ask us to take your page down. If we remove your listing or close {brand} for a reason that is not your fault, we refund the full months left. See the <a href="/terms">Terms of Use</a>.' },
        { q: 'What happens when my listing expires?', a: 'Your page is hidden until you renew. We keep your details for up to 12 months, so we can turn it back on quickly. After that, we delete them.' },
        { q: 'How accurate are the listings?', a: 'We check details when we add them, but we cannot verify everything, and things change. Please confirm hours and prices with the business directly.' },
      ],
    },
    // Terms and Privacy: a plain-language DRAFT (December 2026), not legal advice. Have a
    // lawyer check both before you rely on them. {owner}, {address}, {phone}, {payments} and
    // {email} come from config.contact. Change "Last updated" whenever you change the text.
    legalDraft: '<strong>Draft.</strong> Some details on this page, such as who runs {brand} and how to reach us, are still being filled in.',
    legalNoAddress: 'the Philippines',
    englishOnly: '',   // fil.js: says that Terms and Privacy are in English
    terms: {
      eyebrow: 'Legal',
      title: 'Terms of Use',
      description: 'The rules for using {brand} and for paid business listings.',
      lead: 'The rules for using {brand} and for paid listings.',
      html: `
        <p>Last updated: 22 December 2026</p>
        <h2>1. Who we are</h2>
        <p>{brand} is a directory of local businesses, run by {owner}, based in {address}. In these terms, "we" and "us" means {brand}, and "you" means anyone who uses the site. By using {brand} you agree to these terms. If you do not agree, please do not use the site.</p>
        <h2>2. Using the directory</h2>
        <ul>
          <li>Searching and contacting businesses is free. You do not need an account.</li>
          <li>Business details come from the business owners. We check them when we add a listing, but we cannot verify everything, and things change. Please confirm prices, hours and availability with the business before you go or pay.</li>
          <li>When you call, message or visit a business, you deal with them directly. We are not part of that deal, we do not handle payments between you and a business, and we are not responsible for their products or services.</li>
          <li>If a listing is wrong or misleading, please tell us at {email}.</li>
        </ul>
        <h2>3. Listing your business</h2>
        <ul>
          <li>You choose a package, pay, send us your details and photos, and give your permission in writing. We publish your page once your payment is confirmed and we have what we need.</li>
          <li>Your listing runs for the length of your package, starting on the day we publish it. When it ends, your page is hidden until you renew. We try to remind you before it expires, and we keep your details for up to 12 months after it does, so you can renew easily.</li>
          <li>Featured listings are shown before other listings in the area you choose: your town, your province or the whole country. Places with no province, such as Metro Manila, can choose the city or the whole country. Several businesses can be featured in the same area, and nationwide ones take turns on the homepage. We do not promise a number of views, calls or sales.</li>
          <li>We may shorten or tidy your text and resize or crop your photos so they fit the site. If anything needs changing, tell us and we fix it for free.</li>
          <li>You can pay by {payments}. Prices are in Philippine pesos and are shown on the <a href="/packages">Packages</a> page. We give you a receipt for every payment. If prices change, the new price applies from your next renewal.</li>
        </ul>
        <h2>4. What you promise when you list a business</h2>
        <ul>
          <li>You own or run the business, or you have permission to list it.</li>
          <li>The details you give us are true and lawful, and you will tell us when they change.</li>
          <li>You own the photos and text you send us, or have permission to use them, and anyone who can be recognized in the photos agreed to be shown.</li>
          <li>If you give us someone else's personal details to publish (for example, a staff member's mobile number), that person agreed.</li>
          <li>Your business has the licenses and permits it needs.</li>
        </ul>
        <p>You let us show your text, photos and logo on {brand}, including in the preview that appears when someone shares your page, for as long as your listing is on the site. You keep ownership of them.</p>
        <h2>5. Refunds</h2>
        <ul>
          <li>Before your listing is published, you get a full refund if you cancel or if we decide not to publish it.</li>
          <li>After it is published, payments are not refundable, even if you ask us to take it down. We still fix any mistake in your listing for free.</li>
          <li>A renewal is not refundable once we have extended your listing. If you pay twice or pay too much by mistake, we return the extra.</li>
          <li>If we remove your listing or close {brand} for a reason that is not your fault, we refund the full months left on your package.</li>
          <li>If we remove a listing because it breaks these terms, there is no refund.</li>
        </ul>
        <h2>6. Listings we refuse or remove</h2>
        <p>We may refuse, change or remove a listing that is false or misleading, illegal or offensive, that uses someone else's content or personal details without permission, or that a government authority or court asks us to remove. Where we can, we tell the owner first and explain why.</p>
        <h2>7. What you may not do</h2>
        <ul>
          <li>Copy the directory in bulk, or collect it with bots or scrapers.</li>
          <li>Use the contact details on {brand} to send spam or unwanted marketing.</li>
          <li>Try to get into the admin area, test our security without permission, or overload the site.</li>
          <li>Use {brand} for anything illegal, or pretend to be someone else.</li>
        </ul>
        <h2>8. Our content</h2>
        <p>The {brand} name, logo, design and the way the directory is put together belong to us. Business text and photos belong to the businesses that sent them.</p>
        <h2>9. Other websites</h2>
        <p>Messenger, Facebook, WhatsApp, Google Maps and businesses' own websites are run by others. When a link takes you there, their own terms and privacy policies apply.</p>
        <h2>10. Availability and liability</h2>
        <p>We work to keep {brand} running and accurate, but we provide it "as is". It may sometimes be unavailable for maintenance or because of problems at our providers. As far as Philippine law allows, we are not liable for losses caused by using the site, by mistakes in listings, or by your dealings with a business. If we are liable to a business owner, the most we pay is what that owner paid us in the 12 months before the claim. Nothing in these terms limits liability that the law does not allow us to limit, such as for fraud or gross negligence.</p>
        <h2>11. Changes to these terms</h2>
        <p>We may update these terms. The date at the top shows the latest version. If a change affects paid listings, it applies from your next renewal.</p>
        <h2>12. Law</h2>
        <p>These terms are governed by the laws of the Republic of the Philippines.</p>
        <h2>13. Contact</h2>
        <p>Questions about these terms: {email} or {phone}.</p>`,
    },
    privacy: {
      eyebrow: 'Legal',
      title: 'Privacy Policy',
      description: 'How {brand} handles personal information, and your rights under the Data Privacy Act.',
      lead: 'What we collect, how we use it, and your rights under the Data Privacy Act.',
      html: `
        <p>Last updated: 30 December 2026</p>
        <p>This policy explains what personal information {brand} collects, why, and your rights under the Data Privacy Act of 2012 (Republic Act No. 10173).</p>
        <h2>1. Who is responsible</h2>
        <p>{brand} is run by {owner}, based in {address}. {owner} decides how personal information on {brand} is used and also acts as our Data Protection Officer. Contact: {email} or {phone}.</p>
        <h2>2. If you are browsing</h2>
        <ul>
          <li>You can search and read listings without an account. We do not ask for your name or contact details.</li>
          <li>We do not use advertising or tracking tools, and we never sell information.</li>
          <li>The site itself sets no cookies. While a tab is open, it keeps a few things in your browser, such as the lists of places and categories and where you scrolled to, so pages load faster. They are deleted when you close the tab. If you change the language or the colors, or save a business with the heart, your browser also remembers that until you clear your browsing data. The list of businesses you saved is kept in your browser, not by us: when you open Saved, your browser sends us only their listing numbers, so the page can show them.</li>
          <li>We count how many times each business page is opened and how many times its buttons, such as Call or Map, are tapped. We keep only a total per business and per day, not who you are, your IP address or your device, and we share these totals with the owner of that business.</li>
          <li>If you tap Near me, your browser first asks for your permission. Your exact position stays on your device. We get only a rounded one, to about one kilometer, to find the closest businesses, and we do not keep it. Once you have allowed it, a Directory page that opens with Near me already on (a reload, a bookmark, a link, or a search with words like “near me”) uses your position in the same way without asking again.</li>
          <li>Some business pages and the map in the Directory show map pictures. Your browser gets them straight from OpenStreetMap (run by the OpenStreetMap Foundation), which can then see your IP address and that you came from {brand}. If you use Near me on the map, the pictures are of the area around you, so they can also tell roughly where you are.</li>
          <li>Our hosting provider (Cloudflare) and database provider (Supabase) handle technical information such as your IP address, browser type and the pages you open, to deliver the site and protect it from abuse. Cloudflare may set a cookie for that purpose.</li>
          <li>When you tap Call, Messenger, WhatsApp, Map or a business's website, you leave {brand}. What you send there goes to the business or to that service (such as Meta or Google), not to us.</li>
          <li>If you message, call or email us, we use your name, contact details and message only to help you.</li>
        </ul>
        <h2>3. If you list a business</h2>
        <p><strong>What we collect</strong></p>
        <ul>
          <li>Business details you ask us to publish: name, category, address and map location, phone, Messenger, WhatsApp, email, Facebook page, website, opening hours, description, services, price list, notices and photos.</li>
          <li>Private details we never publish: the owner's or contact person's name, phone, Messenger and email, notes about your listing, your consent to publish with its date and proof (your signed form or message), and payment records (amount, date, method and reference number).</li>
        </ul>
        <p><strong>Why we use it</strong></p>
        <ul>
          <li>To create, update and renew your listing, as agreed with you.</li>
          <li>To publish your business details, with your consent. You can withdraw it at any time.</li>
          <li>To keep payment records and issue receipts, as tax rules require.</li>
          <li>To contact you about your listing and renewals. We do not use your details for unrelated marketing, and we never sell or rent them.</li>
        </ul>
        <p>Published details are public: anyone can see them, and search engines and link previews may show them. If you ask us to remove them, we take them off {brand} as soon as we can, but copies kept by search engines can take some time to disappear.</p>
        <h2>4. Who can see it</h2>
        <ul>
          <li>Published business details: everyone.</li>
          <li>Private details: only {owner} and people we authorize to manage listings. They are kept in a part of the database that the public website cannot read, behind a password-protected admin area. Signed forms, messages and our backup copies are kept in our own private files and accounts, never on the website.</li>
          <li>Our service providers, Supabase (database and photo storage) and Cloudflare (website hosting), store and deliver data for us and use it only to provide their service. We may keep backup copies in private cloud storage, such as Google Drive. The servers of these services may be outside the Philippines.</li>
          <li>Government authorities, when the law requires it.</li>
        </ul>
        <h2>5. How long we keep it</h2>
        <ul>
          <li>Business details and private contact details: while your listing is active. When it expires, your page is hidden, and we keep the details for up to 12 months so you can renew easily. After that, or sooner if you ask, we delete them from the site, and from our backup copies when we replace those. Until we delete a photo, someone who already has its direct link can still open it, and copies saved by browsers can take some time to disappear.</li>
          <li>Payment records: for as long as Philippine tax rules require, then we delete them.</li>
          <li>Technical logs: kept by Cloudflare and Supabase for a limited time under their own policies.</li>
        </ul>
        <h2>6. How we protect it</h2>
        <ul>
          <li>All connections to {brand} are encrypted (HTTPS).</li>
          <li>Private details and payment records are locked in the database so the public website cannot read them.</li>
          <li>Only people who manage listings can sign in to the admin area.</li>
          <li>If a data breach is likely to put you at risk, we will tell you and the National Privacy Commission, as the law requires.</li>
        </ul>
        <h2>7. Your rights</h2>
        <p>Under the Data Privacy Act you have the right to:</p>
        <ul>
          <li>be informed about how your personal information is used (this page);</li>
          <li>access your personal information and get a copy;</li>
          <li>have wrong or outdated information corrected;</li>
          <li>object to its use, or withdraw your consent to publication;</li>
          <li>have it removed or blocked;</li>
          <li>get it in a commonly used electronic format (data portability);</li>
          <li>claim damages if your rights are violated;</li>
          <li>file a complaint with the National Privacy Commission (privacy.gov.ph).</li>
        </ul>
        <p>To use any of these rights, contact us at {email}. We may ask you to confirm who you are, and we aim to reply within 15 days. If your personal details appear on someone else's listing (for example, your mobile number as a staff member), tell us and we will remove them.</p>
        <h2>8. Changes to this policy</h2>
        <p>We will post changes on this page and update the date at the top. If a change affects how we use the private details of listed owners, we will tell them directly.</p>`,
    },
  },

  // Translations of texts that come from the database or config.js (see td() in i18n/index.js).
  // Empty here: in English they are shown as they are.
  data: {},
};
