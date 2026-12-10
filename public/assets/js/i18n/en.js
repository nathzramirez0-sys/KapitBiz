/**
 * KapitBiz — all visible text of the public website (English).
 * ============================================================
 * To add Filipino later: copy this file to fil.js, translate the values (not the
 * keys), and register it in i18n/index.js.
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
    photoOf: 'Photo of {name}',
    photoNumber: 'Photo {n} of {total}',
    homeLink: '{brand} home',
    quickNav: 'Quick navigation',
    categoriesNav: 'Categories',
    footerNav: 'Footer',
    popularSearches: 'Popular searches',
  },

  nav: {
    home: 'Home',
    directory: 'Directory',
    packages: 'Packages',
    howItWorks: 'How it works',
    about: 'About',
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
  },

  // Short labels for the category strip on the homepage. New categories show their full name.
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
      chatIn: "Sure — send us your business name and town, and we'll set up your page for you.",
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
    aboutTitle: 'About',
    servicesTitle: 'Services and tags',
    addressTitle: 'Address',
    photosTitle: 'Photos',
    swipeHint: '{count} photos · swipe to see more →',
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
    note: 'Prices are in Philippine pesos (₱). Payment: {methods}.',
    emptyTitle: 'Packages coming soon',
    empty: 'Packages will be posted soon. Message us for details.',
    emptyCta: 'Message us',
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
      { title: 'Pay', text: 'Pay through {methods}. We send you a confirmation.' },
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
    consentNote: 'By sending your details you agree that we publish them on {brand}. You can ask us to update or remove your listing any time.',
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
        <p><strong>{brand}</strong> is a directory of local businesses across the Philippines, from big cities to small municipalities.</p>
        <p>Customers can search by province, city or town and category, then call, message or visit with one tap. Every listing is added and checked by our team, so the details stay accurate.</p>
        <p>We want to make it easy for neighbors to support the businesses around them: the carinderia down the street, the repair shop in the next barangay, and the resort in the next town.</p>
        <h2>For business owners</h2>
        <p>Business owners do not need to create an account. Message us, choose a package, and we set up your page. See <a href="/contact">How it works</a> and <a href="/packages">Packages</a>.</p>`,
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
        { q: 'How do I get my business listed?', a: 'Message us on Messenger, call or email. We agree on a package, you pay, send your details and photos, and we publish your page. See <a href="/contact">How it works</a>.' },
        { q: 'Do I need to create an account?', a: 'No. We add and update your listing for you.' },
        { q: 'How much does it cost?', a: 'See <a href="/packages">Packages and pricing</a>. Prices are in Philippine pesos.' },
        { q: 'What does "Featured" mean?', a: 'Featured listings appear first in results for their town, province, or the whole country, depending on the package, and may appear on the homepage.' },
        { q: 'How do I update or remove my listing?', a: 'Message us any time. We will update or remove it.' },
        { q: 'What happens when my listing expires?', a: 'It is hidden from the site until you renew. Nothing is lost; we can turn it back on right away.' },
        { q: 'How accurate are the listings?', a: 'We check details when we add them, but things change. Please confirm hours and prices with the business directly.' },
      ],
    },
    terms: {
      eyebrow: 'Legal',
      title: 'Terms of Use',
      description: 'Terms of use of {brand}.',
      lead: 'The rules for using {brand} and for paid listings.',
      html: `
        <p class="notice"><strong>PLACEHOLDER — not legal advice.</strong> Replace this text with terms reviewed by a lawyer before you launch.</p>
        <p>Last updated: [DATE]</p>
        <h2>1. About these terms</h2>
        <p>By using {brand} ("we", "us"), you agree to these terms. If you do not agree, please do not use the site.</p>
        <h2>2. Listings</h2>
        <p>Business information is provided by the business owners. We try to keep it accurate but do not guarantee it. Always confirm details, prices and availability directly with the business. We are not a party to any transaction between you and a business.</p>
        <h2>3. Paid listings</h2>
        <p>Business owners pay for listing packages as agreed with us. Listings run for the period paid and are hidden when they expire unless renewed. Refunds: [YOUR REFUND POLICY]. We may refuse or remove listings that are false, illegal, offensive, or that infringe others' rights.</p>
        <h2>4. Acceptable use</h2>
        <p>Do not copy the directory in bulk, scrape it, attempt to access the admin area, or use the site for anything illegal.</p>
        <h2>5. Liability</h2>
        <p>The site is provided "as is". To the extent allowed by Philippine law, we are not liable for losses arising from use of the site or from dealings with listed businesses.</p>
        <h2>6. Changes</h2>
        <p>We may update these terms. The date above shows the latest version.</p>
        <h2>7. Contact</h2>
        <p>Questions: {email}.</p>`,
    },
    privacy: {
      eyebrow: 'Legal',
      title: 'Privacy Policy',
      description: 'How {brand} handles personal information.',
      lead: 'What we collect, how we use it, and your rights under the Data Privacy Act.',
      html: `
        <p class="notice"><strong>PLACEHOLDER — not legal advice.</strong> Review this with a lawyer and the National Privacy Commission (NPC) guidance before launch. The Philippine Data Privacy Act of 2012 (Republic Act No. 10173) applies to how you collect, publish and keep personal information.</p>
        <p>Last updated: [DATE]</p>
        <h2>1. Who we are</h2>
        <p>{brand} is operated by [YOUR NAME / BUSINESS NAME], [ADDRESS]. Contact: {email}.</p>
        <h2>2. Visitors</h2>
        <p>You can browse without an account. We do not use advertising trackers. Our hosting and database providers may keep basic technical logs (such as IP address and browser type) for security and to keep the service running.</p>
        <h2>3. Business owners</h2>
        <p>To create a listing, we collect the details you send us: business information to publish, and private details such as the owner's name, contact details and payment records. We publish only the business information you agree to publish. Private details are stored securely, are not shown on the site, and are used only to manage your listing and contact you about renewals.</p>
        <p>We publish a listing only with the owner's consent. If a listing includes personal information (for example, a personal mobile number), you may ask us to change or remove it at any time.</p>
        <h2>4. Your rights</h2>
        <p>Under the Data Privacy Act you have the right to be informed, to access, to correct, to object, to erasure or blocking, to data portability, and to file a complaint with the National Privacy Commission. To use these rights, contact us at {email}.</p>
        <h2>5. Retention</h2>
        <p>We keep listing and payment records for as long as needed to provide the service and meet legal and tax requirements: [RETENTION PERIOD].</p>
        <h2>6. Service providers</h2>
        <p>We use Supabase (database and photo storage) and [Cloudflare Pages / Netlify] (website hosting). Data may be stored on servers outside the Philippines.</p>
        <h2>7. Changes</h2>
        <p>We will post updates on this page.</p>`,
    },
  },
};
