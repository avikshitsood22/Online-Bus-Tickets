/* ==========================================================================
   BusGo – Smart Bus Booking Platform
   Vanilla JavaScript Application Engine (localStorage persistence, interactive
   seat maps, demo payment gateway, SVG QR codes, PDF 1.4 ticket generator,
   My Bookings dashboard, and Admin Operations Console)
   ========================================================================== */

const STORAGE_KEYS = {
  buses: 'busgo_buses_v1',
  routes: 'busgo_routes_v1',
  bookings: 'busgo_bookings_v1',
  seatLocks: 'busgo_seat_locks_v1',
  users: 'busgo_users_v1',
  currentUser: 'busgo_current_user_v1',
  history: 'busgo_search_history_v1',
  favourites: 'busgo_favourites_v1',
  theme: 'busgo_theme_v1',
};

const ROUTE_IMAGES = {
  coastal: '/src/assets/images/route_coastal_highway_1796743578123.jpg',
  mountain: '/src/assets/images/route_mountain_express_1796743578656.jpg',
  skyline: '/src/assets/images/route_city_skyline_1796743582245.jpg',
};

/* ==========================================================================
   Utility Functions
   ========================================================================== */
function getTodayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateReadable(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatCurrency(val) {
  return `$${Number(val || 0).toFixed(2)}`;
}

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseTimeToMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function getDepartureWindow(hhmm) {
  const mins = parseTimeToMinutes(hhmm);
  if (mins >= 300 && mins < 720) return 'morning';
  if (mins >= 720 && mins < 1020) return 'afternoon';
  if (mins >= 1020 && mins < 1260) return 'evening';
  return 'night';
}

function generatePNR() {
  const year = new Date().getFullYear();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `BG-${year}-${code}`;
}

function cityCode(city) {
  const map = {
    'New York': 'NYC',
    Boston: 'BOS',
    'San Francisco': 'SFO',
    'Los Angeles': 'LAX',
    Seattle: 'SEA',
    Portland: 'PDX',
    Chicago: 'CHI',
    Detroit: 'DTW',
    Austin: 'AUS',
    Dallas: 'DAL',
    Miami: 'MIA',
    Orlando: 'ORL',
    'Washington DC': 'DCA',
    Philadelphia: 'PHL',
  };
  return map[city] || String(city || 'CTY').slice(0, 3).toUpperCase();
}

function getAllSeatIdsForBus(bus) {
  if (bus.seatClass === 'Sleeper') {
    const seats = [];
    for (let i = 1; i <= 18; i += 1) seats.push(`L${i}`);
    for (let i = 1; i <= 18; i += 1) seats.push(`U${i}`);
    return seats;
  }
  const seats = [];
  const cols = ['A', 'B', 'C', 'D'];
  for (let row = 1; row <= 10; row += 1) {
    cols.forEach((c) => seats.push(`${row}${c}`));
  }
  return seats;
}

function defaultSeededBookedSeats(bus, date) {
  const all = getAllSeatIdsForBus(bus);
  const seedStr = `${bus.id}-${date}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 9973;
  }
  const count = 6 + (hash % 10);
  const booked = new Set();
  for (let i = 0; i < count; i += 1) {
    const idx = (hash + i * 7 + (i % 3) * 5) % all.length;
    booked.add(all[idx]);
  }
  return Array.from(booked);
}

/* ==========================================================================
   Seed Dataset
   ========================================================================== */
const DEFAULT_ROUTES = [
  {
    id: 'rt-1',
    from: 'San Francisco',
    to: 'Los Angeles',
    distance: 382,
    startingFare: 42,
    durationLabel: '6h 15m',
    dailyDepartures: 14,
    image: ROUTE_IMAGES.coastal,
    tagline: 'Pacific Coast Express',
  },
  {
    id: 'rt-2',
    from: 'Seattle',
    to: 'Portland',
    distance: 174,
    startingFare: 26,
    durationLabel: '3h 20m',
    dailyDepartures: 18,
    image: ROUTE_IMAGES.mountain,
    tagline: 'Cascade Evergreen Line',
  },
  {
    id: 'rt-3',
    from: 'New York',
    to: 'Boston',
    distance: 215,
    startingFare: 29,
    durationLabel: '4h 10m',
    dailyDepartures: 22,
    image: ROUTE_IMAGES.skyline,
    tagline: 'Northeast Corridor Direct',
  },
  {
    id: 'rt-4',
    from: 'Chicago',
    to: 'Detroit',
    distance: 282,
    startingFare: 34,
    durationLabel: '4h 45m',
    dailyDepartures: 10,
    image: null,
    tagline: 'Great Lakes Rapid Link',
  },
  {
    id: 'rt-5',
    from: 'Austin',
    to: 'Dallas',
    distance: 195,
    startingFare: 24,
    durationLabel: '3h 30m',
    dailyDepartures: 16,
    image: null,
    tagline: 'Texas Central Direct',
  },
  {
    id: 'rt-6',
    from: 'Miami',
    to: 'Orlando',
    distance: 236,
    startingFare: 28,
    durationLabel: '3h 55m',
    dailyDepartures: 15,
    image: null,
    tagline: 'Sunshine State Express',
  },
  {
    id: 'rt-7',
    from: 'Washington DC',
    to: 'Philadelphia',
    distance: 140,
    startingFare: 22,
    durationLabel: '2h 45m',
    dailyDepartures: 20,
    image: null,
    tagline: 'Mid-Atlantic Commuter',
  },
];

const DEFAULT_BUSES = [
  {
    id: 'BUS-101',
    busNumber: 'BG-NY-4420',
    operator: 'Meridian Coach Lines',
    from: 'New York',
    to: 'Boston',
    acType: 'AC',
    seatClass: 'Seater',
    departure: '07:15',
    arrival: '11:25',
    durationMins: 250,
    durationText: '4h 10m',
    price: 34,
    rating: 4.8,
    reviews: 412,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Live GPS'],
    boardingPoints: ['Port Authority Gate 42', 'Midtown West Terminal'],
    dropoffPoints: ['South Station Bus Terminal', 'Back Bay Transit Hub'],
  },
  {
    id: 'BUS-102',
    busNumber: 'BG-NY-8812',
    operator: 'BlueHorizon Sleeper',
    from: 'New York',
    to: 'Boston',
    acType: 'AC',
    seatClass: 'Sleeper',
    departure: '22:30',
    arrival: '02:55',
    durationMins: 265,
    durationText: '4h 25m',
    price: 52,
    rating: 4.9,
    reviews: 289,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Blanket', 'Reading Light'],
    boardingPoints: ['Port Authority Gate 18', 'GW Bridge Bus Station'],
    dropoffPoints: ['South Station Bus Terminal', 'Logan Express Stop'],
  },
  {
    id: 'BUS-103',
    busNumber: 'BG-NY-2190',
    operator: 'Cobalt Transit Co.',
    from: 'New York',
    to: 'Boston',
    acType: 'Non-AC',
    seatClass: 'Seater',
    departure: '13:40',
    arrival: '18:10',
    durationMins: 270,
    durationText: '4h 30m',
    price: 29,
    rating: 4.3,
    reviews: 194,
    amenities: ['Charging Point', 'Water Bottle'],
    boardingPoints: ['Midtown West Terminal', 'Canal Street Bay B'],
    dropoffPoints: ['South Station Bus Terminal'],
  },
  {
    id: 'BUS-104',
    busNumber: 'BG-BO-5102',
    operator: 'Meridian Coach Lines',
    from: 'Boston',
    to: 'New York',
    acType: 'AC',
    seatClass: 'Seater',
    departure: '08:30',
    arrival: '12:45',
    durationMins: 255,
    durationText: '4h 15m',
    price: 35,
    rating: 4.7,
    reviews: 331,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Live GPS'],
    boardingPoints: ['South Station Bus Terminal', 'Back Bay Transit Hub'],
    dropoffPoints: ['Port Authority Gate 42', 'Midtown West Terminal'],
  },
  {
    id: 'BUS-105',
    busNumber: 'BG-SF-9041',
    operator: 'Pacific Crest Express',
    from: 'San Francisco',
    to: 'Los Angeles',
    acType: 'AC',
    seatClass: 'Sleeper',
    departure: '21:45',
    arrival: '04:00',
    durationMins: 375,
    durationText: '6h 15m',
    price: 68,
    rating: 4.9,
    reviews: 528,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Blanket', 'Reading Light'],
    boardingPoints: ['Salesforce Transit Center Bay 9', 'Oakland Downtown Stop'],
    dropoffPoints: ['Union Station Patsaouras Plaza', 'Santa Monica Pier Hub'],
  },
  {
    id: 'BUS-106',
    busNumber: 'BG-SF-3318',
    operator: 'Meridian Coach Lines',
    from: 'San Francisco',
    to: 'Los Angeles',
    acType: 'AC',
    seatClass: 'Seater',
    departure: '08:00',
    arrival: '14:30',
    durationMins: 390,
    durationText: '6h 30m',
    price: 46,
    rating: 4.6,
    reviews: 310,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Live GPS'],
    boardingPoints: ['Salesforce Transit Center Bay 5', 'San Jose Diridon'],
    dropoffPoints: ['Union Station Patsaouras Plaza', 'Hollywood Highland'],
  },
  {
    id: 'BUS-107',
    busNumber: 'BG-SF-1182',
    operator: 'Cobalt Transit Co.',
    from: 'San Francisco',
    to: 'Los Angeles',
    acType: 'Non-AC',
    seatClass: 'Seater',
    departure: '15:15',
    arrival: '22:00',
    durationMins: 405,
    durationText: '6h 45m',
    price: 42,
    rating: 4.2,
    reviews: 162,
    amenities: ['Charging Point', 'Water Bottle'],
    boardingPoints: ['Mission Bay Bus Plaza'],
    dropoffPoints: ['Union Station Patsaouras Plaza'],
  },
  {
    id: 'BUS-108',
    busNumber: 'BG-LA-7721',
    operator: 'Pacific Crest Express',
    from: 'Los Angeles',
    to: 'San Francisco',
    acType: 'AC',
    seatClass: 'Sleeper',
    departure: '22:15',
    arrival: '04:35',
    durationMins: 380,
    durationText: '6h 20m',
    price: 66,
    rating: 4.8,
    reviews: 419,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Blanket'],
    boardingPoints: ['Union Station Patsaouras Plaza', 'Westwood UCLA Stop'],
    dropoffPoints: ['Salesforce Transit Center Bay 9'],
  },
  {
    id: 'BUS-109',
    busNumber: 'BG-SE-6204',
    operator: 'Pacific Crest Express',
    from: 'Seattle',
    to: 'Portland',
    acType: 'AC',
    seatClass: 'Seater',
    departure: '09:00',
    arrival: '12:20',
    durationMins: 200,
    durationText: '3h 20m',
    price: 28,
    rating: 4.8,
    reviews: 276,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Live GPS'],
    boardingPoints: ['King Street Station Plaza', 'Tacoma Dome Bay 3'],
    dropoffPoints: ['Portland Union Station', 'Lloyd Center Transit'],
  },
  {
    id: 'BUS-110',
    busNumber: 'BG-SE-4519',
    operator: 'BlueHorizon Sleeper',
    from: 'Seattle',
    to: 'Portland',
    acType: 'AC',
    seatClass: 'Sleeper',
    departure: '18:30',
    arrival: '22:00',
    durationMins: 210,
    durationText: '3h 30m',
    price: 41,
    rating: 4.7,
    reviews: 185,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Blanket'],
    boardingPoints: ['King Street Station Plaza'],
    dropoffPoints: ['Portland Union Station'],
  },
  {
    id: 'BUS-111',
    busNumber: 'BG-PD-3822',
    operator: 'Cobalt Transit Co.',
    from: 'Portland',
    to: 'Seattle',
    acType: 'Non-AC',
    seatClass: 'Seater',
    departure: '10:30',
    arrival: '14:05',
    durationMins: 215,
    durationText: '3h 35m',
    price: 26,
    rating: 4.4,
    reviews: 143,
    amenities: ['Charging Point', 'Water Bottle'],
    boardingPoints: ['Portland Union Station'],
    dropoffPoints: ['King Street Station Plaza'],
  },
  {
    id: 'BUS-112',
    busNumber: 'BG-CH-5509',
    operator: 'Meridian Coach Lines',
    from: 'Chicago',
    to: 'Detroit',
    acType: 'AC',
    seatClass: 'Seater',
    departure: '07:45',
    arrival: '12:30',
    durationMins: 285,
    durationText: '4h 45m',
    price: 36,
    rating: 4.6,
    reviews: 221,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Live GPS'],
    boardingPoints: ['Chicago Union Bus Concourse', '95th St Dan Ryan'],
    dropoffPoints: ['Detroit Howard St Terminal', 'Ann Arbor Blake Transit'],
  },
  {
    id: 'BUS-113',
    busNumber: 'BG-CH-8140',
    operator: 'BlueHorizon Sleeper',
    from: 'Chicago',
    to: 'Detroit',
    acType: 'AC',
    seatClass: 'Sleeper',
    departure: '21:15',
    arrival: '02:05',
    durationMins: 290,
    durationText: '4h 50m',
    price: 49,
    rating: 4.8,
    reviews: 168,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Blanket'],
    boardingPoints: ['Chicago Union Bus Concourse'],
    dropoffPoints: ['Detroit Howard St Terminal'],
  },
  {
    id: 'BUS-114',
    busNumber: 'BG-AU-2901',
    operator: 'Cobalt Transit Co.',
    from: 'Austin',
    to: 'Dallas',
    acType: 'AC',
    seatClass: 'Seater',
    departure: '06:30',
    arrival: '10:00',
    durationMins: 210,
    durationText: '3h 30m',
    price: 25,
    rating: 4.5,
    reviews: 264,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle'],
    boardingPoints: ['Austin Eastside Bus Plaza', 'UT Campus North'],
    dropoffPoints: ['Dallas Downtown Transit Center', 'Uptown Station'],
  },
  {
    id: 'BUS-115',
    busNumber: 'BG-MI-7120',
    operator: 'Meridian Coach Lines',
    from: 'Miami',
    to: 'Orlando',
    acType: 'AC',
    seatClass: 'Seater',
    departure: '08:15',
    arrival: '12:10',
    durationMins: 235,
    durationText: '3h 55m',
    price: 31,
    rating: 4.7,
    reviews: 348,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Live GPS'],
    boardingPoints: ['Miami Intermodal Center', 'Fort Lauderdale Bay 4'],
    dropoffPoints: ['Orlando Central Station', 'International Drive Stop'],
  },
  {
    id: 'BUS-116',
    busNumber: 'BG-MI-9305',
    operator: 'BlueHorizon Sleeper',
    from: 'Miami',
    to: 'Orlando',
    acType: 'AC',
    seatClass: 'Sleeper',
    departure: '20:00',
    arrival: '23:55',
    durationMins: 235,
    durationText: '3h 55m',
    price: 44,
    rating: 4.9,
    reviews: 205,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle', 'Blanket', 'Reading Light'],
    boardingPoints: ['Miami Intermodal Center'],
    dropoffPoints: ['Orlando Central Station'],
  },
  {
    id: 'BUS-117',
    busNumber: 'BG-DC-1844',
    operator: 'Cobalt Transit Co.',
    from: 'Washington DC',
    to: 'Philadelphia',
    acType: 'AC',
    seatClass: 'Seater',
    departure: '11:00',
    arrival: '13:45',
    durationMins: 165,
    durationText: '2h 45m',
    price: 22,
    rating: 4.6,
    reviews: 312,
    amenities: ['Wi-Fi', 'Charging Point', 'Water Bottle'],
    boardingPoints: ['Union Station Bus Deck', 'Dupont Circle Stop'],
    dropoffPoints: ['30th Street Station Curb', 'Center City Terminal'],
  },
];

const FEATURED_OPERATORS = [
  {
    name: 'Meridian Coach Lines',
    monogram: 'MC',
    fleetSize: '64 Coaches',
    rating: '4.8 / 5',
    onTime: '98.7% On-Time',
    summary: 'Executive AC seaters with dual-band Wi-Fi, wide legroom, and live GPS tracking.',
  },
  {
    name: 'Pacific Crest Express',
    monogram: 'PC',
    fleetSize: '48 Coaches',
    rating: '4.9 / 5',
    onTime: '99.1% On-Time',
    summary: 'Flagship West Coast overnight sleepers and coastal express coaches.',
  },
  {
    name: 'BlueHorizon Sleeper',
    monogram: 'BH',
    fleetSize: '36 Coaches',
    rating: '4.8 / 5',
    onTime: '97.9% On-Time',
    summary: 'Quiet multi-deck sleeper cabins equipped with privacy curtains, blankets, and USB-C power.',
  },
  {
    name: 'Cobalt Transit Co.',
    monogram: 'CT',
    fleetSize: '52 Coaches',
    rating: '4.5 / 5',
    onTime: '97.4% On-Time',
    summary: 'High-frequency value intercity departures linking major business and university hubs.',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'Selecting an exact upper sleeper berth on the San Francisco to Los Angeles overnight route took under two minutes. Boarding with the QR PDF pass at Salesforce Transit Center was effortless.',
    name: 'Priya Nair',
    role: 'Product Manager, San Francisco · SFO → LAX',
  },
  {
    quote:
      'I commute between New York and Boston twice a month. Filtering by departure window and seeing live remaining seats saves me from last-minute sellouts every Friday evening.',
    name: 'Daniel Kowalski',
    role: 'Architect, Boston · NYC → BOS',
  },
  {
    quote:
      'Had to reschedule my Seattle to Portland trip an hour before departure—cancelling in My Bookings released my seat immediately and booking the next coach was completely seamless.',
    name: 'Hannah Brooks',
    role: 'Operations Analyst, Portland · SEA → PDX',
  },
];

/* ==========================================================================
   State Management & LocalStorage Persistence
   ========================================================================== */
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function saveJSON(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Storage full or restricted
  }
}

function createInitialBookings() {
  const upcomingDate = getTodayISO(4);
  const pastDate = getTodayISO(-12);
  return [
    {
      pnr: 'BG-2026-K8M4P2',
      busId: 'BUS-101',
      busNumber: 'BG-NY-4420',
      operator: 'Meridian Coach Lines',
      acType: 'AC',
      seatClass: 'Seater',
      from: 'New York',
      to: 'Boston',
      date: upcomingDate,
      departure: '07:15',
      arrival: '11:25',
      durationText: '4h 10m',
      boardingPoint: 'Port Authority Gate 42',
      dropoffPoint: 'South Station Bus Terminal',
      seats: ['2A', '2B'],
      passengers: [
        { seat: '2A', name: 'Alex Morgan', age: 29, gender: 'Non-binary' },
        { seat: '2B', name: 'Jordan Lee', age: 31, gender: 'Female' },
      ],
      contactEmail: 'alex.morgan@example.com',
      contactPhone: '+1 555 234 5678',
      baseFare: 68,
      taxes: 3.4,
      serviceFee: 2.5,
      discount: 0,
      totalFare: 73.9,
      paymentMethod: 'UPI (Demo)',
      status: 'Confirmed',
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      pnr: 'BG-2026-R5T9W1',
      busId: 'BUS-105',
      busNumber: 'BG-SF-9041',
      operator: 'Pacific Crest Express',
      acType: 'AC',
      seatClass: 'Sleeper',
      from: 'San Francisco',
      to: 'Los Angeles',
      date: pastDate,
      departure: '21:45',
      arrival: '04:00',
      durationText: '6h 15m',
      boardingPoint: 'Salesforce Transit Center Bay 9',
      dropoffPoint: 'Union Station Patsaouras Plaza',
      seats: ['U4'],
      passengers: [{ seat: 'U4', name: 'Alex Morgan', age: 29, gender: 'Non-binary' }],
      contactEmail: 'alex.morgan@example.com',
      contactPhone: '+1 555 234 5678',
      baseFare: 68,
      taxes: 3.4,
      serviceFee: 2.5,
      discount: 0,
      totalFare: 73.9,
      paymentMethod: 'Card (Demo)',
      status: 'Completed',
      createdAt: new Date(Date.now() - 86400000 * 15).toISOString(),
    },
  ];
}

const state = {
  view: 'home',
  buses: loadJSON(STORAGE_KEYS.buses, null) || [...DEFAULT_BUSES],
  routes: loadJSON(STORAGE_KEYS.routes, null) || [...DEFAULT_ROUTES],
  bookings: loadJSON(STORAGE_KEYS.bookings, null) || createInitialBookings(),
  seatLocks: loadJSON(STORAGE_KEYS.seatLocks, {}),
  users: loadJSON(STORAGE_KEYS.users, [
    {
      id: 'usr-demo',
      name: 'Alex Morgan',
      email: 'alex.morgan@example.com',
      phone: '+1 555 234 5678',
      password: 'password123',
      city: 'New York',
      preference: 'AC Sleeper',
    },
  ]),
  currentUser: loadJSON(STORAGE_KEYS.currentUser, null),
  searchHistory: loadJSON(STORAGE_KEYS.history, [
    { from: 'New York', to: 'Boston', date: getTodayISO(2), passengers: 1 },
    { from: 'San Francisco', to: 'Los Angeles', date: getTodayISO(5), passengers: 2 },
  ]),
  favourites: loadJSON(STORAGE_KEYS.favourites, ['New York->Boston', 'San Francisco->Los Angeles']),
  theme: localStorage.getItem(STORAGE_KEYS.theme) || 'light',

  // Active Search & Filters
  search: {
    from: 'New York',
    to: 'Boston',
    date: getTodayISO(2),
    passengers: 1,
    showAll: false,
  },
  filters: {
    acType: 'all',
    seatClass: 'all',
    maxPrice: 150,
    departures: [],
    minRating: 0,
    operator: 'all',
    sortBy: 'price-asc',
  },

  // Active Booking Draft
  bookingDraft: {
    step: 1,
    bus: null,
    date: getTodayISO(2),
    deck: 'lower',
    selectedSeats: [],
    passengers: [],
    contactEmail: '',
    contactPhone: '',
    boardingPoint: '',
    dropoffPoint: '',
    promoCode: '',
    discountRate: 0,
    paymentMethod: 'upi',
    confirmedBooking: null,
  },

  // UI Sub-states
  bookingsTab: 'upcoming',
  adminTab: 'overview',
};

function persistAll() {
  saveJSON(STORAGE_KEYS.buses, state.buses);
  saveJSON(STORAGE_KEYS.routes, state.routes);
  saveJSON(STORAGE_KEYS.bookings, state.bookings);
  saveJSON(STORAGE_KEYS.seatLocks, state.seatLocks);
  saveJSON(STORAGE_KEYS.users, state.users);
  saveJSON(STORAGE_KEYS.currentUser, state.currentUser);
  saveJSON(STORAGE_KEYS.history, state.searchHistory);
  saveJSON(STORAGE_KEYS.favourites, state.favourites);
}

// Seed initial seat locks for initial bookings if not present
function ensureSeatLocksFor(bus, date) {
  const key = `${bus.id}__${date}`;
  if (!state.seatLocks[key]) {
    const baseBooked = new Set(defaultSeededBookedSeats(bus, date));
    state.bookings.forEach((b) => {
      if (b.busId === bus.id && b.date === date && b.status !== 'Cancelled') {
        b.seats.forEach((s) => baseBooked.add(s));
      }
    });
    state.seatLocks[key] = Array.from(baseBooked);
    saveJSON(STORAGE_KEYS.seatLocks, state.seatLocks);
  }
  return state.seatLocks[key];
}

function getAvailableSeatCount(bus, date) {
  const total = getAllSeatIdsForBus(bus).length;
  const booked = ensureSeatLocksFor(bus, date).length;
  return Math.max(0, total - booked);
}

function getAllCities() {
  const set = new Set();
  state.routes.forEach((r) => {
    set.add(r.from);
    set.add(r.to);
  });
  state.buses.forEach((b) => {
    set.add(b.from);
    set.add(b.to);
  });
  return Array.from(set).sort();
}

/* ==========================================================================
   Toast Notifications & Custom Modal Dialog
   ========================================================================== */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast-item ${type === 'success' ? 'is-success' : type === 'error' ? 'is-error' : ''}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
    setTimeout(() => toast.remove(), 200);
  }, 3200);
}

function openModal(title, bodyHTML) {
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHTML;
  overlay.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.hidden = true;
  document.getElementById('modal-body').innerHTML = '';
  document.body.style.overflow = '';
}

/* ==========================================================================
   Theme Management (Light / Dark)
   ========================================================================== */
function applyTheme(theme) {
  state.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.classList.toggle('dark', state.theme === 'dark');
  localStorage.setItem(STORAGE_KEYS.theme, state.theme);
  document.querySelectorAll('.theme-toggle-label').forEach((el) => {
    el.textContent = state.theme === 'dark' ? 'Light Mode' : 'Dark Mode';
  });
}

function toggleTheme() {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  showToast(`Switched to ${state.theme === 'dark' ? 'Dark' : 'Light'} Mode`);
}

/* ==========================================================================
   Deterministic QR Matrix Generator (SVG + Vector PDF)
   ========================================================================== */
function buildQRMatrix(text) {
  const size = 21;
  const grid = Array.from({ length: size }, () => Array(size).fill(0));

  function drawFinder(r0, c0) {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCenter ? 1 : 0;
      }
    }
  }

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    grid[6][i] = i % 2 === 0 ? 1 : 0;
    grid[i][6] = i % 2 === 0 ? 1 : 0;
  }

  // Deterministic pseudo-random data payload derived from ticket string
  let h1 = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h1 ^= text.charCodeAt(i);
    h1 = Math.imul(h1, 16777619);
  }
  let seed = Math.abs(h1) || 1337;

  const isReserved = (r, c) =>
    (r < 8 && c < 8) ||
    (r < 8 && c >= size - 8) ||
    (r >= size - 8 && c < 8) ||
    r === 6 ||
    c === 6;

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isReserved(r, c)) continue;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      grid[r][c] = (seed >>> 24) % 2 === 0 ? 1 : 0;
    }
  }
  return grid;
}

function renderQRSVG(text, px = 148) {
  const matrix = buildQRMatrix(text);
  const size = matrix.length;
  const quiet = 2;
  const total = size + quiet * 2;
  let rects = '';
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (matrix[r][c]) {
        rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#0B1F3A"/>`;
      }
    }
  }
  return `<svg width="${px}" height="${px}" viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="QR Code for ${escapeHTML(text)}">
    <rect width="${total}" height="${total}" fill="#FFFFFF"/>
    ${rects}
  </svg>`;
}

/* ==========================================================================
   Client-Side Zero-Dependency PDF 1.4 Generator for Digital Tickets
   ========================================================================== */
function pdfEscape(str) {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function downloadTicketPDF(booking) {
  const cmds = [];
  const addText = (x, y, size, text, bold = false, rgb = [0.04, 0.12, 0.23]) => {
    cmds.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg`);
    cmds.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfEscape(text)}) Tj ET`);
  };
  const addRect = (x, y, w, h, rgb) => {
    cmds.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x} ${y} ${w} ${h} re f`);
  };
  const addLine = (x1, y1, x2, y2) => {
    cmds.push(`0.82 0.86 0.92 RG 0.8 w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  // Outer Card Border
  cmds.push('0.75 0.81 0.88 RG 1 w 42 150 528 600 re S');

  // Navy Header Band
  addRect(42, 670, 528, 80, [0.04, 0.12, 0.23]);
  addText(64, 716, 20, 'BusGo  |  Digital Boarding Pass', true, [1, 1, 1]);
  addText(64, 692, 10, 'Smart Bus Booking Platform  -  Verified Demo E-Ticket', false, [0.82, 0.9, 0.98]);
  addText(415, 718, 9, 'BOOKING ID / PNR', false, [0.75, 0.86, 0.98]);
  addText(415, 696, 15, booking.pnr, true, [1, 1, 1]);

  // Route & Schedule
  addText(64, 636, 18, `${booking.from}  to  ${booking.to}`, true);
  addText(
    64,
    614,
    11,
    `${formatDateReadable(booking.date)}   |   Departure ${booking.departure}  ->  Arrival ${booking.arrival} (${booking.durationText})`,
    false,
    [0.26, 0.33, 0.43]
  );

  // Status Indicator
  const statusRgb =
    booking.status === 'Cancelled' ? [0.86, 0.15, 0.15] : [0.09, 0.64, 0.29];
  addText(450, 636, 12, `STATUS: ${booking.status.toUpperCase()}`, true, statusRgb);

  addLine(64, 596, 548, 596);

  // Bus Details
  addText(64, 574, 9, 'BUS OPERATOR', true, [0.39, 0.45, 0.55]);
  addText(64, 558, 12, booking.operator, true);

  addText(240, 574, 9, 'BUS NUMBER & TYPE', true, [0.39, 0.45, 0.55]);
  addText(240, 558, 12, `${booking.busNumber} (${booking.acType} ${booking.seatClass})`, false);

  addText(435, 574, 9, 'SEAT NUMBERS', true, [0.39, 0.45, 0.55]);
  addText(435, 558, 12, booking.seats.join(', '), true, [0.11, 0.31, 0.85]);

  addText(64, 530, 9, 'BOARDING TERMINAL', true, [0.39, 0.45, 0.55]);
  addText(64, 514, 10.5, booking.boardingPoint || `${booking.from} Central Hub`);

  addText(310, 530, 9, 'DROP-OFF TERMINAL', true, [0.39, 0.45, 0.55]);
  addText(310, 514, 10.5, booking.dropoffPoint || `${booking.to} Main Terminal`);

  addLine(64, 496, 548, 496);

  // Passenger Table
  addText(64, 474, 11, 'Passenger Manifest', true);
  addRect(64, 446, 330, 20, [0.95, 0.97, 0.99]);
  addText(72, 452, 9, 'Seat', true, [0.39, 0.45, 0.55]);
  addText(120, 452, 9, 'Full Name', true, [0.39, 0.45, 0.55]);
  addText(285, 452, 9, 'Age / Gender', true, [0.39, 0.45, 0.55]);

  let py = 428;
  booking.passengers.forEach((p) => {
    addText(72, py, 10, p.seat, true);
    addText(120, py, 10, p.name);
    addText(285, py, 10, `${p.age} yrs, ${p.gender}`);
    py -= 20;
  });

  // Draw Vector QR Code on Right Side
  const qrPayload = `BUSGO|${booking.pnr}|${booking.busNumber}|${booking.date}|${booking.seats.join(',')}`;
  const matrix = buildQRMatrix(qrPayload);
  const qrOriginX = 432;
  const qrOriginY = 344;
  const cell = 5;
  addRect(qrOriginX - 8, qrOriginY - 8, matrix.length * cell + 16, matrix.length * cell + 16, [0.97, 0.98, 1]);
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = 0; c < matrix.length; c += 1) {
      if (matrix[r][c]) {
        const rx = qrOriginX + c * cell;
        const ry = qrOriginY + (matrix.length - 1 - r) * cell;
        addRect(rx, ry, cell, cell, [0.04, 0.12, 0.23]);
      }
    }
  }
  addText(430, 322, 8.5, 'Scan at Boarding Gate (Demo)', false, [0.39, 0.45, 0.55]);

  // Fare Breakdown Footer Box
  addLine(64, 290, 548, 290);
  addText(64, 268, 11, 'Fare & Payment Summary', true);
  addText(64, 248, 10, `Base Ticket Fare: ${formatCurrency(booking.baseFare)}`, false, [0.26, 0.33, 0.43]);
  addText(220, 248, 10, `Taxes & Fees: ${formatCurrency((booking.taxes || 0) + (booking.serviceFee || 0))}`, false, [0.26, 0.33, 0.43]);
  if (booking.discount > 0) {
    addText(370, 248, 10, `Promo Discount: -${formatCurrency(booking.discount)}`, false, [0.09, 0.64, 0.29]);
  }
  addText(64, 222, 14, `Total Paid: ${formatCurrency(booking.totalFare)}`, true, [0.11, 0.31, 0.85]);
  addText(240, 224, 10, `Method: ${booking.paymentMethod}`, false, [0.39, 0.45, 0.55]);

  addText(64, 174, 8.5, `Contact: ${booking.contactEmail}  |  ${booking.contactPhone}`, false, [0.39, 0.45, 0.55]);
  addText(64, 160, 8.5, 'Please arrive 20 minutes before departure with a valid photo ID. Issued by BusGo Demo Platform.', false, [0.39, 0.45, 0.55]);

  const streamContent = cmds.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${streamContent.length} >> stream\n${streamContent}\nendstream endobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `BusGo-Ticket-${booking.pnr}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Downloaded PDF ticket ${booking.pnr}`, 'success');
}

/* ==========================================================================
   Navigation & View Switching
   ========================================================================== */
function navigateTo(viewName) {
  const valid = ['home', 'search', 'booking', 'bookings', 'admin', 'account'];
  const target = valid.includes(viewName) ? viewName : 'home';
  state.view = target;

  document.querySelectorAll('.app-view').forEach((sec) => {
    sec.classList.toggle('is-visible', sec.id === `view-${target}`);
  });

  document.querySelectorAll('[data-nav]').forEach((el) => {
    const isMatch = el.getAttribute('data-nav') === target;
    if (el.classList.contains('nav-link') || el.classList.contains('mobile-nav-link')) {
      el.classList.toggle('is-active', isMatch);
    }
  });

  closeMobileDrawer();
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (target === 'home') renderHomeView();
  if (target === 'search') renderSearchView(false);
  if (target === 'bookings') renderMyBookingsView();
  if (target === 'admin') renderAdminView();
  if (target === 'account') renderAccountView();
}

function updateHeaderAuthButton() {
  const btn = document.getElementById('header-auth-btn');
  if (!btn) return;
  if (state.currentUser) {
    const first = state.currentUser.name.split(' ')[0];
    btn.textContent = first;
  } else {
    btn.textContent = 'Sign In';
  }
}

function openMobileDrawer() {
  const drawer = document.getElementById('mobile-drawer');
  const btn = document.getElementById('mobile-menu-btn');
  drawer.hidden = false;
  btn.setAttribute('aria-expanded', 'true');
}

function closeMobileDrawer() {
  const drawer = document.getElementById('mobile-drawer');
  const btn = document.getElementById('mobile-menu-btn');
  if (drawer) drawer.hidden = true;
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

/* ==========================================================================
   Populate City Dropdowns Across App
   ========================================================================== */
function populateCitySelects() {
  const cities = getAllCities();
  const selects = ['home-from', 'home-to', 'res-from', 'res-to', 'prof-city'];

  selects.forEach((id) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = cities
      .map((c) => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`)
      .join('');
    if (prev && cities.includes(prev)) {
      sel.value = prev;
    }
  });

  const homeFrom = document.getElementById('home-from');
  const homeTo = document.getElementById('home-to');
  if (homeFrom) homeFrom.value = cities.includes(state.search.from) ? state.search.from : cities[0];
  if (homeTo) homeTo.value = cities.includes(state.search.to) ? state.search.to : cities[1] || cities[0];

  const resFrom = document.getElementById('res-from');
  const resTo = document.getElementById('res-to');
  if (resFrom) resFrom.value = state.search.from;
  if (resTo) resTo.value = state.search.to;
}

/* ==========================================================================
   1. HOME VIEW RENDERING
   ========================================================================== */
function renderHomeView() {
  populateCitySelects();
  const dateInput = document.getElementById('home-date');
  if (dateInput) {
    dateInput.min = getTodayISO(0);
    if (!dateInput.value) dateInput.value = state.search.date;
  }

  // Hero Quick Bar (Recent Searches & Favourites)
  const quickBar = document.getElementById('hero-quick-bar');
  if (quickBar) {
    const items = state.searchHistory.slice(0, 3);
    if (items.length > 0) {
      quickBar.innerHTML = `
        <span class="quick-bar-label">Recent searches:</span>
        ${items
          .map(
            (h) => `
          <button type="button" class="quick-route-link" data-quick-from="${escapeHTML(h.from)}" data-quick-to="${escapeHTML(h.to)}">
            ${escapeHTML(h.from)} &rarr; ${escapeHTML(h.to)}
          </button>`
          )
          .join('')}
      `;
    } else {
      quickBar.innerHTML = `
        <span class="quick-bar-label">Popular shortcuts:</span>
        <button type="button" class="quick-route-link" data-quick-from="New York" data-quick-to="Boston">New York &rarr; Boston</button>
        <button type="button" class="quick-route-link" data-quick-from="San Francisco" data-quick-to="Los Angeles">San Francisco &rarr; Los Angeles</button>
      `;
    }
  }

  // Popular Routes Grid
  const routesGrid = document.getElementById('popular-routes-grid');
  if (routesGrid) {
    routesGrid.innerHTML = state.routes
      .slice(0, 6)
      .map((r) => {
        const favKey = `${r.from}->${r.to}`;
        const isFav = state.favourites.includes(favKey);
        const mediaHTML = r.image
          ? `<img src="${r.image}" alt="${escapeHTML(r.from)} to ${escapeHTML(r.to)} scenic route" referrerpolicy="no-referrer" onerror="this.style.display='none'" />`
          : `<div class="route-card-graphic">
               <span class="route-card-graphic-code">${cityCode(r.from)} &rarr; ${cityCode(r.to)}</span>
               <span class="route-card-graphic-sub">${escapeHTML(r.tagline || 'Direct Intercity Corridor')}</span>
             </div>`;
        return `
          <article class="route-card">
            <div class="route-card-media">${mediaHTML}</div>
            <div class="route-card-body">
              <div class="route-card-top">
                <h3 class="route-card-title">${escapeHTML(r.from)} &rarr; ${escapeHTML(r.to)}</h3>
                <button
                  type="button"
                  class="fav-icon-btn ${isFav ? 'is-fav' : ''}"
                  data-toggle-fav="${escapeHTML(favKey)}"
                  aria-label="${isFav ? 'Remove from favourites' : 'Save route to favourites'}"
                  title="${isFav ? 'Saved to favourites' : 'Save favourite route'}"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                  </svg>
                </button>
              </div>
              <p class="route-card-meta tabular-nums">${escapeHTML(r.durationLabel || '4h 00m')} · ${r.distance} mi · ${r.dailyDepartures || 8} daily buses</p>
              <div class="route-card-footer">
                <div>
                  <span class="route-price tabular-nums">From $${r.startingFare}</span>
                  <span class="route-price-note">per seat</span>
                </div>
                <button type="button" class="btn btn-outline btn-sm" data-quick-from="${escapeHTML(r.from)}" data-quick-to="${escapeHTML(r.to)}">
                  View Buses
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // Featured Bus Operators
  const opGrid = document.getElementById('featured-operators-grid');
  if (opGrid) {
    opGrid.innerHTML = FEATURED_OPERATORS.map(
      (op) => `
      <article class="operator-card">
        <div class="operator-monogram">${escapeHTML(op.monogram)}</div>
        <h3 class="operator-name">${escapeHTML(op.name)}</h3>
        <p class="operator-meta tabular-nums">${escapeHTML(op.rating)} · ${escapeHTML(op.onTime)} · ${escapeHTML(op.fleetSize)}</p>
        <p class="operator-desc">${escapeHTML(op.summary)}</p>
        <button type="button" class="text-link-btn" data-filter-by-operator="${escapeHTML(op.name)}">
          Browse Fleet &rarr;
        </button>
      </article>
    `
    ).join('');
  }

  // Testimonials
  const testGrid = document.getElementById('testimonials-grid');
  if (testGrid) {
    testGrid.innerHTML = TESTIMONIALS.map(
      (t) => `
      <article class="testimonial-card">
        <p class="testimonial-quote">&ldquo;${escapeHTML(t.quote)}&rdquo;</p>
        <div class="testimonial-author">
          <span class="testimonial-name">${escapeHTML(t.name)}</span>
          <span class="testimonial-role">${escapeHTML(t.role)}</span>
        </div>
      </article>
    `
    ).join('');
  }
}

function toggleFavouriteRoute(favKey) {
  const idx = state.favourites.indexOf(favKey);
  if (idx >= 0) {
    state.favourites.splice(idx, 1);
    showToast(`Removed ${favKey.replace('->', ' to ')} from favourites`);
  } else {
    state.favourites.unshift(favKey);
    showToast(`Saved ${favKey.replace('->', ' to ')} to favourites`, 'success');
  }
  persistAll();
  if (state.view === 'home') renderHomeView();
  if (state.view === 'search') updateFavCurrentRouteButton();
  if (state.view === 'account') renderAccountView();
}

function triggerRouteSearch(from, to, date = state.search.date || getTodayISO(2), passengers = 1, showAll = false) {
  state.search = {
    from,
    to,
    date: date || getTodayISO(2),
    passengers: Number(passengers) || 1,
    showAll,
  };

  if (!showAll && from && to && from !== to) {
    state.searchHistory = [
      { from, to, date: state.search.date, passengers: state.search.passengers },
      ...state.searchHistory.filter((h) => !(h.from === from && h.to === to)),
    ].slice(0, 8);
    persistAll();
  }

  navigateTo('search');
  renderSearchView(true);
}

/* ==========================================================================
   2. BUS SEARCH & FILTERING SYSTEM
   ========================================================================== */
function populateOperatorFilter() {
  const sel = document.getElementById('filter-operator');
  if (!sel) return;
  const ops = Array.from(new Set(state.buses.map((b) => b.operator))).sort();
  const prev = state.filters.operator;
  sel.innerHTML =
    '<option value="all">All Operators</option>' +
    ops.map((o) => `<option value="${escapeHTML(o)}">${escapeHTML(o)}</option>`).join('');
  sel.value = ops.includes(prev) ? prev : 'all';
}

function updateFavCurrentRouteButton() {
  const btn = document.getElementById('fav-current-route-btn');
  if (!btn) return;
  if (state.search.showAll) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  const key = `${state.search.from}->${state.search.to}`;
  const isFav = state.favourites.includes(key);
  btn.textContent = isFav ? 'Saved Route' : 'Save Route';
}

function renderSearchView(withSkeleton = false) {
  populateCitySelects();
  populateOperatorFilter();

  document.getElementById('res-from').value = state.search.from;
  document.getElementById('res-to').value = state.search.to;
  const resDate = document.getElementById('res-date');
  resDate.min = getTodayISO(0);
  resDate.value = state.search.date;
  document.getElementById('res-passengers').value = String(state.search.passengers);

  updateFavCurrentRouteButton();

  const skeleton = document.getElementById('search-loading-skeleton');
  const listEl = document.getElementById('bus-results-list');

  if (withSkeleton) {
    skeleton.hidden = false;
    listEl.innerHTML = '';
    setTimeout(() => {
      skeleton.hidden = true;
      renderBusResultsList();
    }, 220);
  } else {
    skeleton.hidden = true;
    renderBusResultsList();
  }
}

function getFilteredBuses() {
  let list = [...state.buses];

  if (!state.search.showAll) {
    list = list.filter((b) => b.from === state.search.from && b.to === state.search.to);
  }

  if (state.filters.acType !== 'all') {
    list = list.filter((b) => b.acType === state.filters.acType);
  }
  if (state.filters.seatClass !== 'all') {
    list = list.filter((b) => b.seatClass === state.filters.seatClass);
  }
  list = list.filter((b) => b.price <= state.filters.maxPrice);

  if (state.filters.departures.length > 0) {
    list = list.filter((b) => state.filters.departures.includes(getDepartureWindow(b.departure)));
  }
  if (state.filters.minRating > 0) {
    list = list.filter((b) => b.rating >= state.filters.minRating);
  }
  if (state.filters.operator !== 'all') {
    list = list.filter((b) => b.operator === state.filters.operator);
  }

  switch (state.filters.sortBy) {
    case 'price-desc':
      list.sort((a, b) => b.price - a.price);
      break;
    case 'duration-asc':
      list.sort((a, b) => a.durationMins - b.durationMins);
      break;
    case 'departure-asc':
      list.sort((a, b) => parseTimeToMinutes(a.departure) - parseTimeToMinutes(b.departure));
      break;
    case 'rating-desc':
      list.sort((a, b) => b.rating - a.rating);
      break;
    default:
      list.sort((a, b) => a.price - b.price);
  }

  return list;
}

function renderBusResultsList() {
  const titleEl = document.getElementById('results-route-title');
  const metaEl = document.getElementById('results-meta-line');
  const listEl = document.getElementById('bus-results-list');

  const results = getFilteredBuses();

  if (state.search.showAll) {
    titleEl.textContent = 'All Scheduled Intercity Buses';
    metaEl.textContent = `${results.length} coaches available · ${formatDateReadable(state.search.date)} · ${state.search.passengers} passenger(s)`;
  } else {
    titleEl.textContent = `${state.search.from} to ${state.search.to}`;
    metaEl.textContent = `${results.length} bus${results.length === 1 ? '' : 'es'} found · ${formatDateReadable(state.search.date)} · ${state.search.passengers} passenger(s)`;
  }

  if (results.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state-box">
        <h3 class="empty-state-title">No matching buses on this selection</h3>
        <p class="empty-state-desc">
          Try clearing active filters, switching cities, or exploring all active BusGo corridors across our fleet.
        </p>
        <div class="status-box-actions">
          <button type="button" class="btn btn-outline btn-sm" id="empty-reset-filters-btn">Reset Filters</button>
          <button type="button" class="btn btn-primary btn-sm" id="empty-show-all-btn">Show All Available Buses</button>
        </div>
      </div>
    `;
    document.getElementById('empty-reset-filters-btn')?.addEventListener('click', resetSearchFilters);
    document.getElementById('empty-show-all-btn')?.addEventListener('click', () => {
      state.search.showAll = true;
      resetSearchFilters();
    });
    return;
  }

  listEl.innerHTML = results
    .map((bus) => {
      const avail = getAvailableSeatCount(bus, state.search.date);
      const seatClassMod = avail === 0 ? 'bus-seats-full' : avail <= 6 ? 'bus-seats-low' : '';
      const canBook = avail >= state.search.passengers;

      return `
        <article class="bus-result-card">
          <div>
            <h3 class="bus-op-name">${escapeHTML(bus.operator)}</h3>
            <p class="bus-type-line">${escapeHTML(bus.acType)} ${escapeHTML(bus.seatClass)} · Coach ${escapeHTML(bus.busNumber)}</p>
            <p class="bus-rating-line tabular-nums">
              <span class="rating-score">${bus.rating.toFixed(1)} / 5</span> · ${bus.reviews} verified reviews
            </p>
            <p class="bus-amenities-line">${bus.amenities.map(escapeHTML).join(' · ')}</p>
          </div>

          <div class="bus-schedule-col">
            <div class="time-block">
              <span class="time-value tabular-nums">${escapeHTML(bus.departure)}</span>
              <span class="city-code">${escapeHTML(bus.from)}</span>
            </div>
            <div class="duration-track">
              <span class="duration-label tabular-nums">${escapeHTML(bus.durationText)}</span>
              <span class="duration-line" aria-hidden="true"></span>
              <span class="duration-label">Direct</span>
            </div>
            <div class="time-block">
              <span class="time-value tabular-nums">${escapeHTML(bus.arrival)}</span>
              <span class="city-code">${escapeHTML(bus.to)}</span>
            </div>
          </div>

          <div class="bus-price-col">
            <div>
              <span class="bus-fare-value tabular-nums">${formatCurrency(bus.price)}</span>
              <span class="route-price-note">per seat</span>
            </div>
            <span class="bus-seats-avail ${seatClassMod} tabular-nums">
              ${avail === 0 ? 'Sold Out' : `${avail} seats available`}
            </span>
            <button
              type="button"
              class="btn btn-primary btn-sm"
              data-select-bus="${escapeHTML(bus.id)}"
              ${canBook ? '' : 'disabled'}
            >
              ${canBook ? 'Select Seats' : avail === 0 ? 'Sold Out' : 'Insufficient Seats'}
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

function resetSearchFilters() {
  state.filters = {
    acType: 'all',
    seatClass: 'all',
    maxPrice: 150,
    departures: [],
    minRating: 0,
    operator: 'all',
    sortBy: 'price-asc',
  };

  document.querySelectorAll('[data-filter-ac]').forEach((b) => b.classList.toggle('is-active', b.dataset.filterAc === 'all'));
  document.querySelectorAll('[data-filter-class]').forEach((b) => b.classList.toggle('is-active', b.dataset.filterClass === 'all'));
  document.querySelectorAll('[data-filter-rating]').forEach((b) => b.classList.toggle('is-active', b.dataset.filterRating === '0'));
  document.querySelectorAll('.filter-dep-cb').forEach((cb) => {
    cb.checked = false;
  });

  const slider = document.getElementById('filter-max-price');
  if (slider) slider.value = '150';
  const priceDisplay = document.getElementById('price-range-display');
  if (priceDisplay) priceDisplay.textContent = '$150';
  const opSel = document.getElementById('filter-operator');
  if (opSel) opSel.value = 'all';
  const sortSel = document.getElementById('sort-buses-select');
  if (sortSel) sortSel.value = 'price-asc';

  renderSearchView(false);
}

/* ==========================================================================
   3. BOOKING FLOW: SEAT SELECTION -> PASSENGERS -> SUMMARY -> PAYMENT -> TICKET
   ========================================================================== */
function startBookingForBus(busId) {
  const bus = state.buses.find((b) => b.id === busId);
  if (!bus) return;

  state.bookingDraft = {
    step: 1,
    bus,
    date: state.search.date || getTodayISO(2),
    deck: 'lower',
    selectedSeats: [],
    passengers: [],
    contactEmail: state.currentUser ? state.currentUser.email : '',
    contactPhone: state.currentUser ? state.currentUser.phone : '',
    boardingPoint: (bus.boardingPoints && bus.boardingPoints[0]) || `${bus.from} Central Terminal`,
    dropoffPoint: (bus.dropoffPoints && bus.dropoffPoints[0]) || `${bus.to} Main Terminal`,
    promoCode: '',
    discountRate: 0,
    paymentMethod: 'upi',
    confirmedBooking: null,
  };

  navigateTo('booking');
  setBookingStep(1);
}

function setBookingStep(stepNum) {
  state.bookingDraft.step = stepNum;

  document.querySelectorAll('.booking-step-panel').forEach((panel) => {
    panel.classList.toggle('is-active', panel.id === `booking-step-${stepNum}`);
  });

  document.querySelectorAll('#booking-stepper .step-item').forEach((li) => {
    const s = Number(li.dataset.step);
    li.classList.toggle('is-active', s === stepNum);
    li.classList.toggle('is-done', s < stepNum);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (stepNum === 1) renderSeatSelectionStep();
  if (stepNum === 2) renderPassengerFormStep();
  if (stepNum === 3) renderBookingSummaryStep();
  if (stepNum === 4) renderPaymentStep();
  if (stepNum === 5) renderDigitalTicketStep();
}

function calculateFareTotals() {
  const { bus, selectedSeats, discountRate } = state.bookingDraft;
  const count = selectedSeats.length;
  const baseFare = count * (bus ? bus.price : 0);
  const discount = Number((baseFare * discountRate).toFixed(2));
  const discountedBase = Math.max(0, baseFare - discount);
  const taxes = count > 0 ? Number((discountedBase * 0.05).toFixed(2)) : 0;
  const serviceFee = count > 0 ? 2.5 : 0;
  const totalFare = Number((discountedBase + taxes + serviceFee).toFixed(2));
  return { count, baseFare, discount, taxes, serviceFee, totalFare };
}

function renderSeatSelectionStep() {
  const { bus, date, deck, selectedSeats } = state.bookingDraft;
  if (!bus) return;

  const booked = new Set(ensureSeatLocksFor(bus, date));
  const isSleeper = bus.seatClass === 'Sleeper';

  document.getElementById('seat-step-bus-meta').textContent = `${bus.operator} · ${bus.from} → ${bus.to} · ${formatDateReadable(date)}`;
  document.getElementById('seat-selection-hint').textContent = `Requested passengers: ${state.search.passengers}. Click green seats to select or deselect (max 6 per booking).`;

  const deckTabs = document.getElementById('sleeper-deck-tabs');
  deckTabs.hidden = !isSleeper;
  deckTabs.querySelectorAll('[data-deck]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.deck === deck);
  });

  const gridEl = document.getElementById('seat-grid-container');
  let html = '';

  if (isSleeper) {
    const prefix = deck === 'upper' ? 'U' : 'L';
    for (let row = 0; row < 6; row += 1) {
      const s1 = `${prefix}${row * 3 + 1}`;
      const s2 = `${prefix}${row * 3 + 2}`;
      const s3 = `${prefix}${row * 3 + 3}`;
      html += `
        <div class="seat-row is-sleeper">
          ${renderSeatButtonHTML(s1, booked.has(s1), selectedSeats.includes(s1), true)}
          <span class="seat-aisle-marker">${row + 1}</span>
          ${renderSeatButtonHTML(s2, booked.has(s2), selectedSeats.includes(s2), true)}
          ${renderSeatButtonHTML(s3, booked.has(s3), selectedSeats.includes(s3), true)}
        </div>
      `;
    }
  } else {
    for (let row = 1; row <= 10; row += 1) {
      const a = `${row}A`;
      const b = `${row}B`;
      const c = `${row}C`;
      const d = `${row}D`;
      html += `
        <div class="seat-row">
          ${renderSeatButtonHTML(a, booked.has(a), selectedSeats.includes(a), false)}
          ${renderSeatButtonHTML(b, booked.has(b), selectedSeats.includes(b), false)}
          <span class="seat-aisle-marker">${row}</span>
          ${renderSeatButtonHTML(c, booked.has(c), selectedSeats.includes(c), false)}
          ${renderSeatButtonHTML(d, booked.has(d), selectedSeats.includes(d), false)}
        </div>
      `;
    }
  }

  gridEl.innerHTML = html;
  updateSeatAsideSummary();
}

function renderSeatButtonHTML(seatId, isBooked, isSelected, isSleeper) {
  const statusClass = isBooked ? 'is-booked' : isSelected ? 'is-selected' : '';
  const statusWord = isBooked ? 'Booked' : isSelected ? 'Selected' : 'Open';
  return `
    <button
      type="button"
      class="seat-btn ${isSleeper ? 'is-sleeper-berth' : ''} ${statusClass}"
      data-seat-id="${seatId}"
      data-seat-booked="${isBooked ? '1' : '0'}"
      aria-pressed="${isSelected ? 'true' : 'false'}"
      aria-label="Seat ${seatId}, ${statusWord}"
    >
      <span>${seatId}</span>
      <span class="seat-btn-sub">${statusWord}</span>
    </button>
  `;
}

function handleSeatClick(seatId, isBooked) {
  if (isBooked) {
    showToast(`Seat ${seatId} is already booked and cannot be selected.`, 'error');
    return;
  }
  const idx = state.bookingDraft.selectedSeats.indexOf(seatId);
  if (idx >= 0) {
    state.bookingDraft.selectedSeats.splice(idx, 1);
  } else {
    if (state.bookingDraft.selectedSeats.length >= 6) {
      showToast('Maximum 6 seats can be reserved in a single booking.', 'error');
      return;
    }
    state.bookingDraft.selectedSeats.push(seatId);
  }
  renderSeatSelectionStep();
}

function updateSeatAsideSummary() {
  const { bus, date, selectedSeats } = state.bookingDraft;
  const totals = calculateFareTotals();

  document.getElementById('seat-aside-trip').innerHTML = `
    <strong>${escapeHTML(bus.from)} &rarr; ${escapeHTML(bus.to)}</strong>
    <span>${escapeHTML(bus.operator)} · ${escapeHTML(bus.acType)} ${escapeHTML(bus.seatClass)}</span>
    <span class="tabular-nums">${formatDateReadable(date)} · ${escapeHTML(bus.departure)} – ${escapeHTML(bus.arrival)}</span>
  `;

  document.getElementById('seat-selected-list').textContent =
    selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None';
  document.getElementById('seat-selected-count').textContent = String(totals.count);
  document.getElementById('seat-base-fare').textContent = formatCurrency(totals.baseFare);
  document.getElementById('seat-tax-fee').textContent = formatCurrency(totals.taxes + totals.serviceFee);
  document.getElementById('seat-total-fare').textContent = formatCurrency(totals.totalFare);
  document.getElementById('proceed-to-passengers-btn').disabled = totals.count === 0;
}

/* Step 2: Passenger Details Form */
function renderPassengerFormStep() {
  const { bus, date, selectedSeats, passengers } = state.bookingDraft;
  const container = document.getElementById('passenger-forms-container');

  container.innerHTML = selectedSeats
    .map((seat, i) => {
      const existing = passengers[i] || {};
      const defaultName =
        existing.name || (i === 0 && state.currentUser ? state.currentUser.name : '');
      const defaultAge = existing.age || '';
      const defaultGender = existing.gender || '';

      return `
        <div class="passenger-entry" data-pax-index="${i}">
          <div class="passenger-entry-header">
            <h3 class="passenger-entry-title">Passenger ${i + 1}</h3>
            <span class="passenger-seat-label">Seat ${escapeHTML(seat)}</span>
          </div>
          <div class="form-grid-3">
            <div class="form-group">
              <label for="pax-name-${i}" class="field-label">Full Name *</label>
              <input type="text" id="pax-name-${i}" class="field-input" value="${escapeHTML(defaultName)}" placeholder="Full legal name" required />
              <span class="field-error" id="err-pax-name-${i}"></span>
            </div>
            <div class="form-group">
              <label for="pax-age-${i}" class="field-label">Age *</label>
              <input type="number" id="pax-age-${i}" class="field-input tabular-nums" value="${escapeHTML(defaultAge)}" min="1" max="110" placeholder="28" required />
              <span class="field-error" id="err-pax-age-${i}"></span>
            </div>
            <div class="form-group">
              <label for="pax-gender-${i}" class="field-label">Gender *</label>
              <select id="pax-gender-${i}" class="field-input" required>
                <option value="">Select gender</option>
                <option value="Female" ${defaultGender === 'Female' ? 'selected' : ''}>Female</option>
                <option value="Male" ${defaultGender === 'Male' ? 'selected' : ''}>Male</option>
                <option value="Non-binary" ${defaultGender === 'Non-binary' ? 'selected' : ''}>Non-binary</option>
                <option value="Prefer not to say" ${defaultGender === 'Prefer not to say' ? 'selected' : ''}>Prefer not to say</option>
              </select>
              <span class="field-error" id="err-pax-gender-${i}"></span>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  document.getElementById('contact-email').value = state.bookingDraft.contactEmail || '';
  document.getElementById('contact-phone').value = state.bookingDraft.contactPhone || '';

  const bpSel = document.getElementById('boarding-point');
  const dpSel = document.getElementById('dropoff-point');
  const bps = bus.boardingPoints?.length ? bus.boardingPoints : [`${bus.from} Central Terminal`];
  const dps = bus.dropoffPoints?.length ? bus.dropoffPoints : [`${bus.to} Main Terminal`];
  bpSel.innerHTML = bps.map((p) => `<option value="${escapeHTML(p)}">${escapeHTML(p)}</option>`).join('');
  dpSel.innerHTML = dps.map((p) => `<option value="${escapeHTML(p)}">${escapeHTML(p)}</option>`).join('');
  bpSel.value = state.bookingDraft.boardingPoint || bps[0];
  dpSel.value = state.bookingDraft.dropoffPoint || dps[0];

  const totals = calculateFareTotals();
  document.getElementById('passenger-aside-summary').innerHTML = `
    <h3 class="aside-title">Trip Overview</h3>
    <div class="aside-trip-info">
      <strong>${escapeHTML(bus.from)} &rarr; ${escapeHTML(bus.to)}</strong>
      <span>${escapeHTML(bus.operator)} · Coach ${escapeHTML(bus.busNumber)}</span>
      <span class="tabular-nums">${formatDateReadable(date)} · ${escapeHTML(bus.departure)} – ${escapeHTML(bus.arrival)}</span>
    </div>
    <div class="hairline-divider"></div>
    <div class="aside-row"><span>Seats</span><strong class="tabular-nums">${selectedSeats.join(', ')}</strong></div>
    <div class="aside-row"><span>Base Fare</span><strong class="tabular-nums">${formatCurrency(totals.baseFare)}</strong></div>
    <div class="aside-row"><span>Taxes &amp; Service Fee</span><strong class="tabular-nums">${formatCurrency(totals.taxes + totals.serviceFee)}</strong></div>
    <div class="hairline-divider"></div>
    <div class="aside-row aside-total"><span>Total Payable</span><strong class="tabular-nums">${formatCurrency(totals.totalFare)}</strong></div>
  `;
}

function validateAndSavePassengers(e) {
  e.preventDefault();
  const { selectedSeats } = state.bookingDraft;
  let valid = true;
  let firstInvalid = null;
  const paxList = [];

  selectedSeats.forEach((seat, i) => {
    const nameEl = document.getElementById(`pax-name-${i}`);
    const ageEl = document.getElementById(`pax-age-${i}`);
    const genderEl = document.getElementById(`pax-gender-${i}`);
    const errName = document.getElementById(`err-pax-name-${i}`);
    const errAge = document.getElementById(`err-pax-age-${i}`);
    const errGender = document.getElementById(`err-pax-gender-${i}`);

    errName.textContent = '';
    errAge.textContent = '';
    errGender.textContent = '';

    const name = nameEl.value.trim();
    const age = Number(ageEl.value);
    const gender = genderEl.value;

    if (name.length < 2) {
      errName.textContent = 'Enter passenger full name (min 2 characters).';
      valid = false;
      if (!firstInvalid) firstInvalid = nameEl;
    }
    if (!Number.isFinite(age) || age < 1 || age > 110) {
      errAge.textContent = 'Enter a valid age (1–110).';
      valid = false;
      if (!firstInvalid) firstInvalid = ageEl;
    }
    if (!gender) {
      errGender.textContent = 'Please select gender.';
      valid = false;
      if (!firstInvalid) firstInvalid = genderEl;
    }

    paxList.push({ seat, name, age, gender });
  });

  const emailEl = document.getElementById('contact-email');
  const phoneEl = document.getElementById('contact-phone');
  const errEmail = document.getElementById('err-contact-email');
  const errPhone = document.getElementById('err-contact-phone');
  errEmail.textContent = '';
  errPhone.textContent = '';

  const email = emailEl.value.trim();
  const phone = phoneEl.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errEmail.textContent = 'Enter a valid email address for ticket delivery.';
    valid = false;
    if (!firstInvalid) firstInvalid = emailEl;
  }
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    errPhone.textContent = 'Enter a valid mobile number (10–15 digits).';
    valid = false;
    if (!firstInvalid) firstInvalid = phoneEl;
  }

  if (!valid) {
    if (firstInvalid) firstInvalid.focus();
    showToast('Please fix the highlighted passenger details.', 'error');
    return;
  }

  state.bookingDraft.passengers = paxList;
  state.bookingDraft.contactEmail = email;
  state.bookingDraft.contactPhone = phone;
  state.bookingDraft.boardingPoint = document.getElementById('boarding-point').value;
  state.bookingDraft.dropoffPoint = document.getElementById('dropoff-point').value;
  setBookingStep(3);
}

/* Step 3: Booking Summary */
function renderBookingSummaryStep() {
  const { bus, date, selectedSeats, passengers, contactEmail, contactPhone, boardingPoint, dropoffPoint } =
    state.bookingDraft;

  document.getElementById('booking-summary-details').innerHTML = `
    <div class="summary-section">
      <h2 class="panel-heading">Review Your Booking</h2>
      <p class="panel-subtext">Confirm journey timing, boarding points, and passenger names before checkout.</p>
    </div>

    <div class="summary-section">
      <h3 class="subsection-title">Journey Details</h3>
      <div class="summary-kv-grid">
        <div class="kv-item">
          <span class="kv-label">Route</span>
          <span class="kv-value">${escapeHTML(bus.from)} &rarr; ${escapeHTML(bus.to)}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Journey Date</span>
          <span class="kv-value tabular-nums">${formatDateReadable(date)}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Bus Operator</span>
          <span class="kv-value">${escapeHTML(bus.operator)} (${escapeHTML(bus.busNumber)})</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Coach Class</span>
          <span class="kv-value">${escapeHTML(bus.acType)} ${escapeHTML(bus.seatClass)}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Departure &rarr; Arrival</span>
          <span class="kv-value tabular-nums">${escapeHTML(bus.departure)} &rarr; ${escapeHTML(bus.arrival)} (${escapeHTML(bus.durationText)})</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Selected Seats</span>
          <span class="kv-value tabular-nums">${selectedSeats.join(', ')}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Boarding Terminal</span>
          <span class="kv-value">${escapeHTML(boardingPoint)}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Drop-off Terminal</span>
          <span class="kv-value">${escapeHTML(dropoffPoint)}</span>
        </div>
      </div>
    </div>

    <div class="summary-section">
      <h3 class="subsection-title">Passenger Manifest</h3>
      <table class="ticket-passengers-table">
        <thead>
          <tr><th>Seat</th><th>Full Name</th><th>Age</th><th>Gender</th></tr>
        </thead>
        <tbody>
          ${passengers
            .map(
              (p) => `
            <tr>
              <td class="tabular-nums"><strong>${escapeHTML(p.seat)}</strong></td>
              <td>${escapeHTML(p.name)}</td>
              <td class="tabular-nums">${escapeHTML(p.age)}</td>
              <td>${escapeHTML(p.gender)}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <div class="summary-section">
      <h3 class="subsection-title">Contact Information</h3>
      <p class="panel-subtext">${escapeHTML(contactEmail)} · ${escapeHTML(contactPhone)}</p>
    </div>
  `;

  renderSummaryFareCard();
}

function renderSummaryFareCard() {
  const totals = calculateFareTotals();
  document.getElementById('summary-fare-breakdown').innerHTML = `
    <div class="aside-row">
      <span>Ticket Fare (${totals.count} &times; ${formatCurrency(state.bookingDraft.bus.price)})</span>
      <strong class="tabular-nums">${formatCurrency(totals.baseFare)}</strong>
    </div>
    ${
      totals.discount > 0
        ? `<div class="aside-row"><span>Promo Discount (${escapeHTML(state.bookingDraft.promoCode)})</span><strong class="tabular-nums status-confirmed">-${formatCurrency(totals.discount)}</strong></div>`
        : ''
    }
    <div class="aside-row"><span>Transport Tax (5%)</span><strong class="tabular-nums">${formatCurrency(totals.taxes)}</strong></div>
    <div class="aside-row"><span>Platform Service Charge</span><strong class="tabular-nums">${formatCurrency(totals.serviceFee)}</strong></div>
    <div class="hairline-divider"></div>
    <div class="aside-row aside-total"><span>Final Payable Amount</span><strong class="tabular-nums">${formatCurrency(totals.totalFare)}</strong></div>
  `;
}

/* Step 4: Demo Payment Interface */
function renderPaymentStep() {
  document.getElementById('payment-interface-body').hidden = false;
  document.getElementById('payment-processing-state').hidden = true;
  document.getElementById('payment-failure-state').hidden = true;

  const { bus, date, selectedSeats, passengers } = state.bookingDraft;
  const totals = calculateFareTotals();

  const cardNameInput = document.getElementById('demo-card-name');
  if (cardNameInput && passengers[0]?.name) {
    cardNameInput.value = passengers[0].name;
  }

  document.getElementById('payment-order-summary').innerHTML = `
    <h3 class="aside-title">Order Summary</h3>
    <div class="aside-trip-info">
      <strong>${escapeHTML(bus.from)} &rarr; ${escapeHTML(bus.to)}</strong>
      <span>${escapeHTML(bus.operator)}</span>
      <span class="tabular-nums">${formatDateReadable(date)} · ${escapeHTML(bus.departure)}</span>
      <span>Seats: <strong class="tabular-nums">${selectedSeats.join(', ')}</strong></span>
    </div>
    <div class="hairline-divider"></div>
    <div class="aside-row"><span>Base Fare</span><strong class="tabular-nums">${formatCurrency(totals.baseFare)}</strong></div>
    ${totals.discount > 0 ? `<div class="aside-row"><span>Promo</span><strong class="tabular-nums status-confirmed">-${formatCurrency(totals.discount)}</strong></div>` : ''}
    <div class="aside-row"><span>Taxes &amp; Charges</span><strong class="tabular-nums">${formatCurrency(totals.taxes + totals.serviceFee)}</strong></div>
    <div class="hairline-divider"></div>
    <div class="aside-row aside-total"><span>Amount Due</span><strong class="tabular-nums">${formatCurrency(totals.totalFare)}</strong></div>
  `;
}

function processDemoPayment(shouldSucceed) {
  const methodLabels = {
    upi: 'UPI (Demo)',
    card: 'Debit/Credit Card (Demo)',
    netbanking: 'Net Banking (Demo)',
    cash: 'Cash on Booking (Demo)',
  };

  if (state.bookingDraft.paymentMethod === 'upi') {
    const upi = document.getElementById('demo-upi-id').value.trim();
    if (!upi.includes('@')) {
      showToast('Enter a valid demo UPI handle (e.g. traveler@busgodemo).', 'error');
      return;
    }
  }

  document.getElementById('payment-interface-body').hidden = true;
  document.getElementById('payment-failure-state').hidden = true;
  document.getElementById('payment-processing-state').hidden = false;

  setTimeout(() => {
    document.getElementById('payment-processing-state').hidden = true;

    if (!shouldSucceed) {
      document.getElementById('payment-failure-state').hidden = false;
      showToast('Simulated payment declined. You can retry or switch payment methods.', 'error');
      return;
    }

    const { bus, date, selectedSeats, passengers, contactEmail, contactPhone, boardingPoint, dropoffPoint } =
      state.bookingDraft;
    const totals = calculateFareTotals();

    const newBooking = {
      pnr: generatePNR(),
      busId: bus.id,
      busNumber: bus.busNumber,
      operator: bus.operator,
      acType: bus.acType,
      seatClass: bus.seatClass,
      from: bus.from,
      to: bus.to,
      date,
      departure: bus.departure,
      arrival: bus.arrival,
      durationText: bus.durationText,
      boardingPoint,
      dropoffPoint,
      seats: [...selectedSeats],
      passengers: passengers.map((p) => ({ ...p })),
      contactEmail,
      contactPhone,
      baseFare: totals.baseFare,
      taxes: totals.taxes,
      serviceFee: totals.serviceFee,
      discount: totals.discount,
      totalFare: totals.totalFare,
      paymentMethod: methodLabels[state.bookingDraft.paymentMethod] || 'Demo Payment',
      status: 'Confirmed',
      createdAt: new Date().toISOString(),
    };

    // Lock seats permanently for this bus & date
    const existingLocks = new Set(ensureSeatLocksFor(bus, date));
    newBooking.seats.forEach((s) => existingLocks.add(s));
    state.seatLocks[`${bus.id}__${date}`] = Array.from(existingLocks);

    state.bookings.unshift(newBooking);
    state.bookingDraft.confirmedBooking = newBooking;
    persistAll();

    setBookingStep(5);
    showToast(`Booking ${newBooking.pnr} confirmed!`, 'success');

    // Booking Confirmation Popup Modal
    openModal(
      'Booking Confirmed',
      `
        <div style="display:flex;flex-direction:column;gap:14px;">
          <p>Your seats <strong>${escapeHTML(newBooking.seats.join(', '))}</strong> on <strong>${escapeHTML(newBooking.operator)}</strong> (${escapeHTML(newBooking.from)} &rarr; ${escapeHTML(newBooking.to)}) are officially reserved.</p>
          <div class="hairline-divider"></div>
          <div class="aside-row"><span>Booking ID / PNR</span><strong class="tabular-nums">${escapeHTML(newBooking.pnr)}</strong></div>
          <div class="aside-row"><span>Travel Date</span><strong class="tabular-nums">${formatDateReadable(newBooking.date)}</strong></div>
          <div class="aside-row"><span>Total Paid (${escapeHTML(newBooking.paymentMethod)})</span><strong class="tabular-nums">${formatCurrency(newBooking.totalFare)}</strong></div>
          <div class="ticket-actions-group" style="margin-top:10px;">
            <button type="button" class="btn btn-primary" id="modal-view-ticket-ok">View Digital Ticket</button>
            <button type="button" class="btn btn-outline" id="modal-download-pdf-now">Download PDF</button>
          </div>
        </div>
      `
    );
    document.getElementById('modal-view-ticket-ok')?.addEventListener('click', closeModal);
    document.getElementById('modal-download-pdf-now')?.addEventListener('click', () => {
      downloadTicketPDF(newBooking);
      closeModal();
    });
  }, 950);
}

/* Step 5 & Reusable Digital Bus Ticket Renderer */
function buildDigitalTicketHTML(booking, showFooterActions = true) {
  const qrPayload = `BUSGO|${booking.pnr}|${booking.busNumber}|${booking.date}|${booking.seats.join(',')}`;
  const statusClass =
    booking.status === 'Cancelled'
      ? 'status-cancelled'
      : booking.status === 'Completed'
        ? 'status-completed'
        : 'status-confirmed';

  const canCancel = booking.status === 'Confirmed' && booking.date >= getTodayISO(0);

  return `
    <article class="digital-ticket-card" data-ticket-pnr="${escapeHTML(booking.pnr)}">
      <div class="ticket-header-band">
        <div class="ticket-brand-col">
          <span class="ticket-brand-title">BusGo Digital Boarding Pass</span>
          <span class="ticket-brand-sub">${escapeHTML(booking.operator)} · Coach ${escapeHTML(booking.busNumber)} · ${escapeHTML(booking.acType)} ${escapeHTML(booking.seatClass)}</span>
        </div>
        <div class="ticket-pnr-block">
          <span class="ticket-pnr-label">Booking ID / PNR</span>
          <span class="ticket-pnr-value">${escapeHTML(booking.pnr)}</span>
        </div>
      </div>

      <div class="ticket-body-grid">
        <div class="ticket-details-col">
          <div class="ticket-route-banner">
            <div>
              <div class="ticket-city-name">${escapeHTML(booking.from)}</div>
              <div class="ticket-time-sub">${escapeHTML(booking.departure)} · ${escapeHTML(booking.boardingPoint)}</div>
            </div>
            <div class="ticket-route-arrow tabular-nums">
              ${escapeHTML(booking.durationText)}<br />&rarr;
            </div>
            <div style="text-align:right;">
              <div class="ticket-city-name">${escapeHTML(booking.to)}</div>
              <div class="ticket-time-sub">${escapeHTML(booking.arrival)} · ${escapeHTML(booking.dropoffPoint)}</div>
            </div>
          </div>

          <div class="ticket-meta-grid">
            <div class="kv-item">
              <span class="kv-label">Journey Date</span>
              <span class="kv-value tabular-nums">${formatDateReadable(booking.date)}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Seat Numbers</span>
              <span class="kv-value tabular-nums">${escapeHTML(booking.seats.join(', '))}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Total Fare</span>
              <span class="kv-value tabular-nums">${formatCurrency(booking.totalFare)}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Payment Method</span>
              <span class="kv-value">${escapeHTML(booking.paymentMethod)}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Contact Email</span>
              <span class="kv-value">${escapeHTML(booking.contactEmail)}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Booking Status</span>
              <span class="ticket-status-text ${statusClass}">${escapeHTML(booking.status)}</span>
            </div>
          </div>

          <table class="ticket-passengers-table">
            <thead>
              <tr><th>Seat</th><th>Passenger Name</th><th>Age</th><th>Gender</th></tr>
            </thead>
            <tbody>
              ${booking.passengers
                .map(
                  (p) => `
                <tr>
                  <td class="tabular-nums"><strong>${escapeHTML(p.seat)}</strong></td>
                  <td>${escapeHTML(p.name)}</td>
                  <td class="tabular-nums">${escapeHTML(p.age)}</td>
                  <td>${escapeHTML(p.gender)}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="ticket-qr-col">
          <div class="qr-frame">${renderQRSVG(qrPayload, 140)}</div>
          <span class="ticket-status-text ${statusClass}">${escapeHTML(booking.status)}</span>
          <span class="qr-caption">Demo verification QR · Present with valid photo ID at boarding</span>
        </div>
      </div>

      ${
        showFooterActions
          ? `
        <div class="ticket-actions-footer">
          <div class="ticket-actions-group">
            <button type="button" class="btn btn-primary btn-sm" data-ticket-pdf="${escapeHTML(booking.pnr)}">
              Download Ticket (PDF)
            </button>
            <button type="button" class="btn btn-outline btn-sm" data-ticket-print="${escapeHTML(booking.pnr)}">
              Print Ticket
            </button>
          </div>
          ${
            canCancel
              ? `<button type="button" class="btn btn-danger btn-sm" data-ticket-cancel="${escapeHTML(booking.pnr)}">Cancel Booking</button>`
              : ''
          }
        </div>
      `
          : ''
      }
    </article>
  `;
}

function renderDigitalTicketStep() {
  const booking = state.bookingDraft.confirmedBooking;
  const mount = document.getElementById('active-digital-ticket-mount');
  if (!booking || !mount) return;
  const fresh = state.bookings.find((b) => b.pnr === booking.pnr) || booking;
  mount.innerHTML = buildDigitalTicketHTML(fresh, true);
}

function printBookingTicket(pnr) {
  const booking = state.bookings.find((b) => b.pnr === pnr);
  if (!booking) return;
  const printRoot = document.getElementById('print-ticket-root');
  printRoot.innerHTML = buildDigitalTicketHTML(booking, false);
  window.print();
}

function openTicketModal(pnr) {
  const booking = state.bookings.find((b) => b.pnr === pnr);
  if (!booking) return;
  openModal(`Digital Ticket · ${booking.pnr}`, buildDigitalTicketHTML(booking, true));
}

function promptCancelBooking(pnr) {
  const booking = state.bookings.find((b) => b.pnr === pnr);
  if (!booking || booking.status === 'Cancelled') return;

  openModal(
    'Cancel Demo Booking',
    `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <p>Are you sure you want to cancel booking <strong>${escapeHTML(booking.pnr)}</strong> (${escapeHTML(booking.from)} &rarr; ${escapeHTML(booking.to)} on ${formatDateReadable(booking.date)})?</p>
        <p class="panel-subtext">Reserved seats <strong>${escapeHTML(booking.seats.join(', '))}</strong> will be immediately released back to available inventory.</p>
        <div class="ticket-actions-group" style="margin-top:8px;">
          <button type="button" class="btn btn-danger" id="confirm-cancel-yes">Confirm Cancellation</button>
          <button type="button" class="btn btn-outline" id="confirm-cancel-no">Keep Booking</button>
        </div>
      </div>
    `
  );

  document.getElementById('confirm-cancel-no')?.addEventListener('click', closeModal);
  document.getElementById('confirm-cancel-yes')?.addEventListener('click', () => {
    cancelBookingByPNR(pnr);
    closeModal();
  });
}

function cancelBookingByPNR(pnr) {
  const booking = state.bookings.find((b) => b.pnr === pnr);
  if (!booking) return;
  booking.status = 'Cancelled';

  // Release seats
  const key = `${booking.busId}__${booking.date}`;
  if (state.seatLocks[key]) {
    state.seatLocks[key] = state.seatLocks[key].filter((s) => !booking.seats.includes(s));
  }
  persistAll();
  showToast(`Booking ${pnr} cancelled and seats released.`, 'info');

  if (state.view === 'bookings') renderMyBookingsView();
  if (state.view === 'booking' && state.bookingDraft.step === 5) renderDigitalTicketStep();
  if (state.view === 'admin') renderAdminView();
}

/* ==========================================================================
   4. MY BOOKINGS DASHBOARD
   ========================================================================== */
function renderMyBookingsView() {
  const container = document.getElementById('bookings-list-container');
  const query = (document.getElementById('bookings-search-input')?.value || '').trim().toLowerCase();
  const today = getTodayISO(0);

  let list = [...state.bookings];

  if (state.bookingsTab === 'upcoming') {
    list = list.filter((b) => b.status === 'Confirmed' && b.date >= today);
  } else if (state.bookingsTab === 'completed') {
    list = list.filter((b) => b.status === 'Completed' || (b.status === 'Confirmed' && b.date < today));
  } else if (state.bookingsTab === 'cancelled') {
    list = list.filter((b) => b.status === 'Cancelled');
  }

  if (query) {
    list = list.filter(
      (b) =>
        b.pnr.toLowerCase().includes(query) ||
        b.from.toLowerCase().includes(query) ||
        b.to.toLowerCase().includes(query) ||
        b.operator.toLowerCase().includes(query)
    );
  }

  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state-box">
        <h3 class="empty-state-title">No bookings in this view</h3>
        <p class="empty-state-desc">Your confirmed tickets and past journeys will appear here as soon as you complete a booking.</p>
        <button type="button" class="btn btn-primary btn-sm" data-nav="search">Search Available Buses</button>
      </div>
    `;
    return;
  }

  container.innerHTML = list
    .map((b) => {
      const statusClass =
        b.status === 'Cancelled'
          ? 'status-cancelled'
          : b.status === 'Completed'
            ? 'status-completed'
            : 'status-confirmed';
      const canCancel = b.status === 'Confirmed' && b.date >= today;

      return `
        <article class="booking-history-card">
          <div>
            <h3 class="booking-card-route">${escapeHTML(b.from)} &rarr; ${escapeHTML(b.to)}</h3>
            <p class="booking-card-meta">${escapeHTML(b.operator)} · Coach ${escapeHTML(b.busNumber)} · ${escapeHTML(b.acType)} ${escapeHTML(b.seatClass)}</p>
            <p class="booking-card-meta tabular-nums">PNR: <strong>${escapeHTML(b.pnr)}</strong> · <span class="ticket-status-text ${statusClass}">${escapeHTML(b.status)}</span></p>
          </div>
          <div>
            <p class="booking-card-meta tabular-nums"><strong>${formatDateReadable(b.date)}</strong> · ${escapeHTML(b.departure)} – ${escapeHTML(b.arrival)}</p>
            <p class="booking-card-meta tabular-nums">Seats: ${escapeHTML(b.seats.join(', '))} · ${b.passengers.length} passenger(s)</p>
            <p class="booking-card-meta tabular-nums">Total: <strong>${formatCurrency(b.totalFare)}</strong></p>
          </div>
          <div class="booking-card-actions">
            <button type="button" class="btn btn-primary btn-sm" data-open-ticket="${escapeHTML(b.pnr)}">View Ticket</button>
            <button type="button" class="btn btn-outline btn-sm" data-ticket-pdf="${escapeHTML(b.pnr)}">PDF</button>
            ${canCancel ? `<button type="button" class="btn btn-danger btn-sm" data-ticket-cancel="${escapeHTML(b.pnr)}">Cancel</button>` : ''}
          </div>
        </article>
      `;
    })
    .join('');
}

/* ==========================================================================
   5. ADMIN DASHBOARD (KPIs, Charts, Fleet CRUD, Routes, Seat Manager, Bookings)
   ========================================================================== */
function setAdminTab(tab) {
  state.adminTab = tab;
  document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.adminTab === tab);
  });
  document.querySelectorAll('.admin-tab-panel').forEach((p) => {
    p.classList.toggle('is-active', p.id === `admin-panel-${tab}`);
  });

  const titles = {
    overview: ['Admin / Overview & Analytics', 'Operations Overview'],
    buses: ['Admin / Fleet Inventory', 'Manage Buses'],
    routes: ['Admin / Network Corridors', 'Manage Routes'],
    seats: ['Admin / Live Inventory', 'Manage Seat Availability'],
    bookings: ['Admin / Customer Ledger', 'All Bookings & Status'],
  };
  const [crumb, heading] = titles[tab] || titles.overview;
  document.getElementById('admin-breadcrumb').textContent = crumb;
  document.getElementById('admin-panel-heading').textContent = heading;

  renderAdminView();
}

function renderAdminView() {
  // KPI Calculations
  const totalBuses = state.buses.length;
  const totalBookings = state.bookings.length;
  const activeBookings = state.bookings.filter((b) => b.status !== 'Cancelled');
  const totalPassengers = activeBookings.reduce((sum, b) => sum + b.passengers.length, 0);
  const totalRevenue = activeBookings.reduce((sum, b) => sum + Number(b.totalFare || 0), 0);

  document.getElementById('admin-kpi-grid').innerHTML = `
    <div class="kpi-card">
      <span class="kpi-label">Total Buses</span>
      <span class="kpi-val tabular-nums">${totalBuses}</span>
      <span class="kpi-sub">${state.routes.length} active corridors</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Total Bookings</span>
      <span class="kpi-val tabular-nums">${totalBookings}</span>
      <span class="kpi-sub">${activeBookings.length} active / completed</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Total Passengers</span>
      <span class="kpi-val tabular-nums">${totalPassengers}</span>
      <span class="kpi-sub">Confirmed travelers</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">Demo Revenue</span>
      <span class="kpi-val tabular-nums">${formatCurrency(totalRevenue)}</span>
      <span class="kpi-sub">Simulated transactions</span>
    </div>
  `;

  if (state.adminTab === 'overview') renderAdminOverview();
  if (state.adminTab === 'buses') renderAdminBusesTable();
  if (state.adminTab === 'routes') renderAdminRoutesTable();
  if (state.adminTab === 'seats') renderAdminSeatManager();
  if (state.adminTab === 'bookings') renderAdminAllBookingsTable();
}

function renderAdminOverview() {
  // Revenue by Route Bar Chart
  const routeRev = {};
  state.bookings.forEach((b) => {
    if (b.status === 'Cancelled') return;
    const key = `${b.from} → ${b.to}`;
    routeRev[key] = (routeRev[key] || 0) + Number(b.totalFare || 0);
  });

  // Add zero baselines for top routes if few bookings exist
  state.routes.slice(0, 4).forEach((r) => {
    const k = `${r.from} → ${r.to}`;
    if (!routeRev[k]) routeRev[k] = 0;
  });

  const entries = Object.entries(routeRev)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxVal = Math.max(...entries.map((e) => e[1]), 100);

  document.getElementById('chart-revenue-routes').innerHTML = `
    <div class="bar-chart-list">
      ${entries
        .map(([label, val]) => {
          const pct = Math.max(4, Math.round((val / maxVal) * 100));
          return `
            <div class="bar-chart-row">
              <div class="bar-chart-label-row">
                <span>${escapeHTML(label)}</span>
                <strong class="tabular-nums">${formatCurrency(val)}</strong>
              </div>
              <div class="bar-chart-track">
                <div class="bar-chart-fill" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  // Booking Status SVG Donut Chart
  const confirmed = state.bookings.filter((b) => b.status === 'Confirmed').length;
  const completed = state.bookings.filter((b) => b.status === 'Completed').length;
  const cancelled = state.bookings.filter((b) => b.status === 'Cancelled').length;
  const total = Math.max(1, confirmed + completed + cancelled);

  const r = 46;
  const circ = 2 * Math.PI * r;
  const seg1 = (confirmed / total) * circ;
  const seg2 = (completed / total) * circ;
  const seg3 = (cancelled / total) * circ;

  document.getElementById('chart-fleet-status').innerHTML = `
    <div class="donut-layout">
      <svg width="124" height="124" viewBox="0 0 124 124" aria-label="Booking status breakdown chart">
        <circle cx="62" cy="62" r="${r}" fill="none" stroke="var(--border-color)" stroke-width="14" />
        <circle cx="62" cy="62" r="${r}" fill="none" stroke="#16a34a" stroke-width="14"
          stroke-dasharray="${seg1} ${circ}" stroke-dashoffset="0" transform="rotate(-90 62 62)" />
        <circle cx="62" cy="62" r="${r}" fill="none" stroke="#1d4ed8" stroke-width="14"
          stroke-dasharray="${seg2} ${circ}" stroke-dashoffset="${-seg1}" transform="rotate(-90 62 62)" />
        <circle cx="62" cy="62" r="${r}" fill="none" stroke="#dc2626" stroke-width="14"
          stroke-dasharray="${seg3} ${circ}" stroke-dashoffset="${-(seg1 + seg2)}" transform="rotate(-90 62 62)" />
        <text x="62" y="66" text-anchor="middle" fill="var(--text-primary)" font-size="18" font-weight="700" font-family="var(--font-mono)">${state.bookings.length}</text>
      </svg>
      <div class="donut-legend">
        <div class="donut-legend-row">
          <span class="donut-legend-left"><span class="legend-square" style="background:#16a34a"></span>Confirmed</span>
          <strong class="tabular-nums">${confirmed}</strong>
        </div>
        <div class="donut-legend-row">
          <span class="donut-legend-left"><span class="legend-square" style="background:#1d4ed8"></span>Completed</span>
          <strong class="tabular-nums">${completed}</strong>
        </div>
        <div class="donut-legend-row">
          <span class="donut-legend-left"><span class="legend-square" style="background:#dc2626"></span>Cancelled</span>
          <strong class="tabular-nums">${cancelled}</strong>
        </div>
      </div>
    </div>
  `;

  // Recent Bookings Table
  const recent = state.bookings.slice(0, 5);
  document.getElementById('admin-recent-bookings-table').innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>PNR</th>
          <th>Route</th>
          <th>Date</th>
          <th>Seats</th>
          <th>Status</th>
          <th class="num-col">Fare</th>
        </tr>
      </thead>
      <tbody>
        ${recent
          .map(
            (b) => `
          <tr>
            <td class="tabular-nums"><strong>${escapeHTML(b.pnr)}</strong></td>
            <td>${escapeHTML(b.from)} &rarr; ${escapeHTML(b.to)}</td>
            <td class="tabular-nums">${escapeHTML(b.date)}</td>
            <td class="tabular-nums">${escapeHTML(b.seats.join(', '))}</td>
            <td><span class="ticket-status-text ${b.status === 'Cancelled' ? 'status-cancelled' : b.status === 'Completed' ? 'status-completed' : 'status-confirmed'}">${escapeHTML(b.status)}</span></td>
            <td class="num-col tabular-nums">${formatCurrency(b.totalFare)}</td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

function renderAdminBusesTable() {
  const q = (document.getElementById('admin-bus-search')?.value || '').trim().toLowerCase();
  const filtered = state.buses.filter(
    (b) =>
      !q ||
      b.operator.toLowerCase().includes(q) ||
      b.busNumber.toLowerCase().includes(q) ||
      b.from.toLowerCase().includes(q) ||
      b.to.toLowerCase().includes(q)
  );

  document.getElementById('admin-buses-table').innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Bus #</th>
          <th>Operator</th>
          <th>Route</th>
          <th>Type</th>
          <th>Schedule</th>
          <th class="num-col">Fare</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${filtered
          .map(
            (b) => `
          <tr>
            <td class="tabular-nums"><strong>${escapeHTML(b.busNumber)}</strong></td>
            <td>${escapeHTML(b.operator)}</td>
            <td>${escapeHTML(b.from)} &rarr; ${escapeHTML(b.to)}</td>
            <td>${escapeHTML(b.acType)} ${escapeHTML(b.seatClass)}</td>
            <td class="tabular-nums">${escapeHTML(b.departure)} – ${escapeHTML(b.arrival)}</td>
            <td class="num-col tabular-nums">${formatCurrency(b.price)}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="text-link-btn" data-admin-edit-bus="${escapeHTML(b.id)}">Edit</button>
                <button type="button" class="text-link-btn" style="color:var(--red-600)" data-admin-delete-bus="${escapeHTML(b.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

function openBusFormModal(editBusId = null) {
  const existing = editBusId ? state.buses.find((b) => b.id === editBusId) : null;
  const isEdit = Boolean(existing);

  openModal(
    isEdit ? `Edit Bus · ${existing.busNumber}` : 'Add New Bus',
    `
      <form id="admin-bus-modal-form" style="display:flex;flex-direction:column;gap:14px;">
        <div class="form-grid-2">
          <div class="form-group">
            <label for="mb-op" class="field-label">Operator Name *</label>
            <input type="text" id="mb-op" class="field-input field-input-sm" value="${escapeHTML(existing?.operator || 'Meridian Coach Lines')}" required />
          </div>
          <div class="form-group">
            <label for="mb-num" class="field-label">Bus Number *</label>
            <input type="text" id="mb-num" class="field-input field-input-sm" value="${escapeHTML(existing?.busNumber || `BG-${Math.floor(1000 + Math.random() * 9000)}`)}" required />
          </div>
          <div class="form-group">
            <label for="mb-from" class="field-label">From City *</label>
            <input type="text" id="mb-from" class="field-input field-input-sm" value="${escapeHTML(existing?.from || 'New York')}" required />
          </div>
          <div class="form-group">
            <label for="mb-to" class="field-label">To City *</label>
            <input type="text" id="mb-to" class="field-input field-input-sm" value="${escapeHTML(existing?.to || 'Boston')}" required />
          </div>
          <div class="form-group">
            <label for="mb-ac" class="field-label">Climate</label>
            <select id="mb-ac" class="field-input field-input-sm">
              <option value="AC" ${existing?.acType === 'AC' ? 'selected' : ''}>AC</option>
              <option value="Non-AC" ${existing?.acType === 'Non-AC' ? 'selected' : ''}>Non-AC</option>
            </select>
          </div>
          <div class="form-group">
            <label for="mb-class" class="field-label">Seat Type</label>
            <select id="mb-class" class="field-input field-input-sm">
              <option value="Seater" ${existing?.seatClass === 'Seater' ? 'selected' : ''}>Seater (40 seats)</option>
              <option value="Sleeper" ${existing?.seatClass === 'Sleeper' ? 'selected' : ''}>Sleeper (36 berths)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="mb-dep" class="field-label">Departure (HH:MM) *</label>
            <input type="time" id="mb-dep" class="field-input field-input-sm" value="${escapeHTML(existing?.departure || '09:00')}" required />
          </div>
          <div class="form-group">
            <label for="mb-arr" class="field-label">Arrival (HH:MM) *</label>
            <input type="time" id="mb-arr" class="field-input field-input-sm" value="${escapeHTML(existing?.arrival || '13:15')}" required />
          </div>
          <div class="form-group">
            <label for="mb-price" class="field-label">Base Fare ($) *</label>
            <input type="number" id="mb-price" class="field-input field-input-sm" value="${existing?.price ?? 38}" min="10" max="500" required />
          </div>
          <div class="form-group">
            <label for="mb-rating" class="field-label">Rating (1–5)</label>
            <input type="number" id="mb-rating" class="field-input field-input-sm" value="${existing?.rating ?? 4.7}" step="0.1" min="1" max="5" required />
          </div>
        </div>
        <div class="form-group">
          <label for="mb-amenities" class="field-label">Amenities (comma-separated)</label>
          <input type="text" id="mb-amenities" class="field-input field-input-sm" value="${escapeHTML((existing?.amenities || ['Wi-Fi', 'Charging Point', 'Water Bottle']).join(', '))}" />
        </div>
        <div class="ticket-actions-group" style="margin-top:6px;">
          <button type="submit" class="btn btn-primary btn-sm">${isEdit ? 'Save Bus Updates' : 'Add Bus to Fleet'}</button>
          <button type="button" class="btn btn-outline btn-sm" id="mb-cancel">Cancel</button>
        </div>
      </form>
    `
  );

  document.getElementById('mb-cancel')?.addEventListener('click', closeModal);
  document.getElementById('admin-bus-modal-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const from = document.getElementById('mb-from').value.trim();
    const to = document.getElementById('mb-to').value.trim();
    if (!from || !to || from.toLowerCase() === to.toLowerCase()) {
      showToast('Origin and destination cities must be different.', 'error');
      return;
    }
    const dep = document.getElementById('mb-dep').value;
    const arr = document.getElementById('mb-arr').value;
    let diff = parseTimeToMinutes(arr) - parseTimeToMinutes(dep);
    if (diff <= 0) diff += 24 * 60;
    const hrs = Math.floor(diff / 60);
    const mins = diff % 60;
    const durationText = `${hrs}h ${String(mins).padStart(2, '0')}m`;

    const payload = {
      id: existing ? existing.id : `BUS-${Date.now().toString().slice(-4)}`,
      busNumber: document.getElementById('mb-num').value.trim(),
      operator: document.getElementById('mb-op').value.trim(),
      from,
      to,
      acType: document.getElementById('mb-ac').value,
      seatClass: document.getElementById('mb-class').value,
      departure: dep,
      arrival: arr,
      durationMins: diff,
      durationText,
      price: Number(document.getElementById('mb-price').value) || 35,
      rating: Math.min(5, Math.max(1, Number(document.getElementById('mb-rating').value) || 4.5)),
      reviews: existing ? existing.reviews : 48,
      amenities: document
        .getElementById('mb-amenities')
        .value.split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      boardingPoints: existing?.boardingPoints || [`${from} Central Transit Hub`],
      dropoffPoints: existing?.dropoffPoints || [`${to} Main Bus Terminal`],
    };

    if (isEdit) {
      const idx = state.buses.findIndex((b) => b.id === existing.id);
      if (idx >= 0) state.buses[idx] = payload;
      showToast(`Updated bus ${payload.busNumber}`, 'success');
    } else {
      state.buses.unshift(payload);
      showToast(`Added bus ${payload.busNumber} to live fleet`, 'success');
    }

    persistAll();
    populateCitySelects();
    closeModal();
    renderAdminView();
  });
}

function renderAdminRoutesTable() {
  document.getElementById('admin-routes-table').innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Corridor</th>
          <th class="num-col">Distance</th>
          <th class="num-col">Starting Fare</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${state.routes
          .map(
            (r) => `
          <tr>
            <td><strong>${escapeHTML(r.from)} &rarr; ${escapeHTML(r.to)}</strong></td>
            <td class="num-col tabular-nums">${r.distance} mi</td>
            <td class="num-col tabular-nums">${formatCurrency(r.startingFare)}</td>
            <td>
              <button type="button" class="text-link-btn" style="color:var(--red-600)" data-admin-delete-route="${escapeHTML(r.id)}">Remove</button>
            </td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

function renderAdminSeatManager() {
  const busSel = document.getElementById('admin-seat-bus-select');
  const dateInput = document.getElementById('admin-seat-date-input');

  const prevBus = busSel.value;
  busSel.innerHTML = state.buses
    .map(
      (b) =>
        `<option value="${escapeHTML(b.id)}">${escapeHTML(b.busNumber)} · ${escapeHTML(b.from)} → ${escapeHTML(b.to)} (${escapeHTML(b.seatClass)})</option>`
    )
    .join('');
  if (prevBus && state.buses.some((b) => b.id === prevBus)) {
    busSel.value = prevBus;
  }
  if (!dateInput.value) dateInput.value = state.search.date || getTodayISO(2);

  const bus = state.buses.find((b) => b.id === busSel.value) || state.buses[0];
  if (!bus) return;
  const date = dateInput.value;
  const allSeats = getAllSeatIdsForBus(bus);
  const bookedSet = new Set(ensureSeatLocksFor(bus, date));

  document.getElementById('admin-seat-summary-line').textContent = `${bus.operator} (${bus.busNumber}) on ${formatDateReadable(date)} · ${allSeats.length - bookedSet.size} available / ${bookedSet.size} booked. Click any seat to toggle availability.`;

  document.getElementById('admin-seat-matrix').innerHTML = allSeats
    .map((seatId) => {
      const isBooked = bookedSet.has(seatId);
      return `
        <button
          type="button"
          class="seat-btn ${isBooked ? 'is-booked' : ''}"
          data-admin-toggle-seat="${seatId}"
        >
          <span>${seatId}</span>
          <span class="seat-btn-sub">${isBooked ? 'Booked' : 'Open'}</span>
        </button>
      `;
    })
    .join('');
}

function renderAdminAllBookingsTable() {
  const statusFilter = document.getElementById('admin-booking-status-filter')?.value || 'all';
  const query = (document.getElementById('admin-booking-search')?.value || '').trim().toLowerCase();

  const list = state.bookings.filter((b) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (!query) return true;
    const names = b.passengers.map((p) => p.name.toLowerCase()).join(' ');
    return (
      b.pnr.toLowerCase().includes(query) ||
      names.includes(query) ||
      b.from.toLowerCase().includes(query) ||
      b.to.toLowerCase().includes(query)
    );
  });

  document.getElementById('admin-all-bookings-table').innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>PNR</th>
          <th>Passenger(s)</th>
          <th>Route &amp; Date</th>
          <th>Seats</th>
          <th class="num-col">Fare</th>
          <th>Status</th>
          <th>Ticket</th>
        </tr>
      </thead>
      <tbody>
        ${list
          .map(
            (b) => `
          <tr>
            <td class="tabular-nums"><strong>${escapeHTML(b.pnr)}</strong></td>
            <td>${escapeHTML(b.passengers[0]?.name || 'Guest')}${b.passengers.length > 1 ? ` +${b.passengers.length - 1}` : ''}</td>
            <td>${escapeHTML(b.from)} &rarr; ${escapeHTML(b.to)}<br /><span class="tabular-nums" style="font-size:0.78rem;color:var(--text-muted)">${escapeHTML(b.date)} · ${escapeHTML(b.departure)}</span></td>
            <td class="tabular-nums">${escapeHTML(b.seats.join(', '))}</td>
            <td class="num-col tabular-nums">${formatCurrency(b.totalFare)}</td>
            <td>
              <select class="field-input field-input-sm" data-admin-status-pnr="${escapeHTML(b.pnr)}" aria-label="Booking status for ${escapeHTML(b.pnr)}">
                <option value="Confirmed" ${b.status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
                <option value="Completed" ${b.status === 'Completed' ? 'selected' : ''}>Completed</option>
                <option value="Cancelled" ${b.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
              </select>
            </td>
            <td>
              <button type="button" class="text-link-btn" data-open-ticket="${escapeHTML(b.pnr)}">View</button>
            </td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

/* ==========================================================================
   6. ACCOUNT, AUTH & PREFERENCES VIEW
   ========================================================================== */
function renderAccountView() {
  populateCitySelects();
  const authPanel = document.getElementById('account-auth-panel');
  const profilePanel = document.getElementById('account-profile-panel');

  if (!state.currentUser) {
    authPanel.hidden = false;
    profilePanel.hidden = true;
    document.getElementById('guest-saved-prefs').innerHTML = `
      <p class="panel-subtext" style="margin-bottom:8px;">Favourite corridors saved: <strong class="tabular-nums">${state.favourites.length}</strong></p>
      <p class="panel-subtext">Recent searches stored: <strong class="tabular-nums">${state.searchHistory.length}</strong></p>
    `;
    return;
  }

  authPanel.hidden = true;
  profilePanel.hidden = false;

  const user = state.currentUser;
  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  document.getElementById('profile-avatar-initials').textContent = initials || 'BG';
  document.getElementById('profile-display-name').textContent = user.name;
  document.getElementById('profile-display-email').textContent = user.email;
  document.getElementById('prof-name').value = user.name;
  document.getElementById('prof-phone').value = user.phone || '';
  document.getElementById('prof-city').value = user.city || 'New York';
  document.getElementById('prof-pref').value = user.preference || 'AC Sleeper';

  // Favourites List
  const favList = document.getElementById('account-favourites-list');
  if (state.favourites.length === 0) {
    favList.innerHTML = '<p class="panel-subtext">No favourite routes saved yet.</p>';
  } else {
    favList.innerHTML = state.favourites
      .map((f) => {
        const [from, to] = f.split('->');
        return `
          <div class="saved-list-item">
            <span>${escapeHTML(from)} &rarr; ${escapeHTML(to)}</span>
            <div class="table-actions">
              <button type="button" class="text-link-btn" data-quick-from="${escapeHTML(from)}" data-quick-to="${escapeHTML(to)}">Search</button>
              <button type="button" class="text-link-btn" style="color:var(--red-600)" data-toggle-fav="${escapeHTML(f)}">Remove</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // Search History List
  const histList = document.getElementById('account-history-list');
  if (state.searchHistory.length === 0) {
    histList.innerHTML = '<p class="panel-subtext">Your recent searches will appear here.</p>';
  } else {
    histList.innerHTML = state.searchHistory
      .map(
        (h) => `
        <div class="saved-list-item">
          <div>
            <strong>${escapeHTML(h.from)} &rarr; ${escapeHTML(h.to)}</strong>
            <div class="panel-subtext tabular-nums">${formatDateReadable(h.date)} · ${h.passengers} pax</div>
          </div>
          <button type="button" class="text-link-btn" data-quick-from="${escapeHTML(h.from)}" data-quick-to="${escapeHTML(h.to)}">Re-run</button>
        </div>
      `
      )
      .join('');
  }
}

/* ==========================================================================
   Global Event Wiring & Initialization
   ========================================================================== */
function initEventListeners() {
  // Navigation & Global Delegated Actions
  document.addEventListener('click', (e) => {
    const target = e.target.closest('button, a');
    if (!target) return;

    // Theme toggle triggers
    if (target.classList.contains('theme-toggle-trigger')) {
      toggleTheme();
      return;
    }

    // Navigation links
    const navTarget = target.getAttribute('data-nav');
    if (navTarget) {
      e.preventDefault();
      navigateTo(navTarget);
      return;
    }

    // Quick route search buttons
    if (target.hasAttribute('data-quick-from') && target.hasAttribute('data-quick-to')) {
      triggerRouteSearch(
        target.getAttribute('data-quick-from'),
        target.getAttribute('data-quick-to'),
        document.getElementById('home-date')?.value || getTodayISO(2),
        1,
        false
      );
      return;
    }

    // Toggle favourite route
    if (target.hasAttribute('data-toggle-fav')) {
      toggleFavouriteRoute(target.getAttribute('data-toggle-fav'));
      return;
    }

    // Filter by featured operator
    if (target.hasAttribute('data-filter-by-operator')) {
      state.search.showAll = true;
      state.filters.operator = target.getAttribute('data-filter-by-operator');
      navigateTo('search');
      return;
    }

    // Select bus from search results
    if (target.hasAttribute('data-select-bus')) {
      startBookingForBus(target.getAttribute('data-select-bus'));
      return;
    }

    // Seat selection click
    if (target.hasAttribute('data-seat-id')) {
      handleSeatClick(
        target.getAttribute('data-seat-id'),
        target.getAttribute('data-seat-booked') === '1'
      );
      return;
    }

    // Ticket actions (PDF, Print, Cancel, View)
    if (target.hasAttribute('data-ticket-pdf')) {
      const b = state.bookings.find((x) => x.pnr === target.getAttribute('data-ticket-pdf'));
      if (b) downloadTicketPDF(b);
      return;
    }
    if (target.hasAttribute('data-ticket-print')) {
      printBookingTicket(target.getAttribute('data-ticket-print'));
      return;
    }
    if (target.hasAttribute('data-ticket-cancel')) {
      promptCancelBooking(target.getAttribute('data-ticket-cancel'));
      return;
    }
    if (target.hasAttribute('data-open-ticket')) {
      openTicketModal(target.getAttribute('data-open-ticket'));
      return;
    }

    // Admin actions
    if (target.hasAttribute('data-admin-edit-bus')) {
      openBusFormModal(target.getAttribute('data-admin-edit-bus'));
      return;
    }
    if (target.hasAttribute('data-admin-delete-bus')) {
      const id = target.getAttribute('data-admin-delete-bus');
      const bus = state.buses.find((b) => b.id === id);
      if (!bus) return;
      openModal(
        'Delete Bus from Fleet',
        `
          <p style="margin-bottom:16px;">Remove <strong>${escapeHTML(bus.operator)} (${escapeHTML(bus.busNumber)})</strong> from active schedules?</p>
          <div class="ticket-actions-group">
            <button type="button" class="btn btn-danger btn-sm" id="confirm-del-bus-yes">Delete Bus</button>
            <button type="button" class="btn btn-outline btn-sm" id="confirm-del-bus-no">Cancel</button>
          </div>
        `
      );
      document.getElementById('confirm-del-bus-no')?.addEventListener('click', closeModal);
      document.getElementById('confirm-del-bus-yes')?.addEventListener('click', () => {
        state.buses = state.buses.filter((b) => b.id !== id);
        persistAll();
        closeModal();
        renderAdminView();
        showToast(`Deleted bus ${bus.busNumber}`);
      });
      return;
    }
    if (target.hasAttribute('data-admin-delete-route')) {
      const rid = target.getAttribute('data-admin-delete-route');
      state.routes = state.routes.filter((r) => r.id !== rid);
      persistAll();
      renderAdminView();
      showToast('Route removed from network.');
      return;
    }
    if (target.hasAttribute('data-admin-toggle-seat')) {
      const seatId = target.getAttribute('data-admin-toggle-seat');
      const busId = document.getElementById('admin-seat-bus-select').value;
      const date = document.getElementById('admin-seat-date-input').value;
      const bus = state.buses.find((b) => b.id === busId);
      if (!bus) return;
      const locks = new Set(ensureSeatLocksFor(bus, date));
      if (locks.has(seatId)) {
        locks.delete(seatId);
      } else {
        locks.add(seatId);
      }
      state.seatLocks[`${bus.id}__${date}`] = Array.from(locks);
      persistAll();
      renderAdminSeatManager();
      return;
    }
  });

  // Mobile Drawer Controls
  document.getElementById('mobile-menu-btn')?.addEventListener('click', openMobileDrawer);
  document.getElementById('mobile-drawer-close')?.addEventListener('click', closeMobileDrawer);
  document.getElementById('mobile-drawer-backdrop')?.addEventListener('click', closeMobileDrawer);

  // Modal Close Controls
  document.getElementById('modal-close-btn')?.addEventListener('click', closeModal);
  document.getElementById('modal-backdrop')?.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      closeMobileDrawer();
    }
  });

  // Home Search Form
  document.getElementById('home-swap-btn')?.addEventListener('click', () => {
    const f = document.getElementById('home-from');
    const t = document.getElementById('home-to');
    const tmp = f.value;
    f.value = t.value;
    t.value = tmp;
  });

  document.getElementById('home-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const from = document.getElementById('home-from').value;
    const to = document.getElementById('home-to').value;
    const date = document.getElementById('home-date').value;
    const pax = Number(document.getElementById('home-passengers').value) || 1;
    const err = document.getElementById('home-search-error');

    if (from === to) {
      err.textContent = 'Please select different origin and destination cities.';
      err.hidden = false;
      return;
    }
    if (!date) {
      err.textContent = 'Please select a valid journey date.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    triggerRouteSearch(from, to, date, pax, false);
  });

  document.getElementById('view-all-buses-btn')?.addEventListener('click', () => {
    triggerRouteSearch(state.search.from, state.search.to, state.search.date, 1, true);
  });

  // Results Search Form
  document.getElementById('res-swap-btn')?.addEventListener('click', () => {
    const f = document.getElementById('res-from');
    const t = document.getElementById('res-to');
    const tmp = f.value;
    f.value = t.value;
    t.value = tmp;
  });

  document.getElementById('results-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const from = document.getElementById('res-from').value;
    const to = document.getElementById('res-to').value;
    const date = document.getElementById('res-date').value || getTodayISO(1);
    const pax = Number(document.getElementById('res-passengers').value) || 1;
    if (from === to) {
      showToast('Departure and destination cities must be different.', 'error');
      return;
    }
    triggerRouteSearch(from, to, date, pax, false);
  });

  // Search Filters
  document.querySelectorAll('[data-filter-ac]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.acType = btn.dataset.filterAc;
      document.querySelectorAll('[data-filter-ac]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderBusResultsList();
    });
  });

  document.querySelectorAll('[data-filter-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.seatClass = btn.dataset.filterClass;
      document.querySelectorAll('[data-filter-class]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderBusResultsList();
    });
  });

  document.getElementById('filter-max-price')?.addEventListener('input', (e) => {
    state.filters.maxPrice = Number(e.target.value);
    document.getElementById('price-range-display').textContent = `$${state.filters.maxPrice}`;
    renderBusResultsList();
  });

  document.querySelectorAll('.filter-dep-cb').forEach((cb) => {
    cb.addEventListener('change', () => {
      state.filters.departures = Array.from(document.querySelectorAll('.filter-dep-cb:checked')).map((x) => x.value);
      renderBusResultsList();
    });
  });

  document.querySelectorAll('[data-filter-rating]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.minRating = Number(btn.dataset.filterRating);
      document.querySelectorAll('[data-filter-rating]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderBusResultsList();
    });
  });

  document.getElementById('filter-operator')?.addEventListener('change', (e) => {
    state.filters.operator = e.target.value;
    renderBusResultsList();
  });

  document.getElementById('sort-buses-select')?.addEventListener('change', (e) => {
    state.filters.sortBy = e.target.value;
    renderBusResultsList();
  });

  document.getElementById('reset-filters-btn')?.addEventListener('click', resetSearchFilters);
  document.getElementById('fav-current-route-btn')?.addEventListener('click', () => {
    toggleFavouriteRoute(`${state.search.from}->${state.search.to}`);
  });

  // Booking Flow Controls
  document.getElementById('back-to-results-btn')?.addEventListener('click', () => navigateTo('search'));
  document.querySelectorAll('[data-deck]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.bookingDraft.deck = btn.dataset.deck;
      renderSeatSelectionStep();
    });
  });
  document.getElementById('proceed-to-passengers-btn')?.addEventListener('click', () => {
    if (state.bookingDraft.selectedSeats.length === 0) return;
    setBookingStep(2);
  });
  document.getElementById('back-to-seats-btn')?.addEventListener('click', () => setBookingStep(1));
  document.getElementById('passenger-details-form')?.addEventListener('submit', validateAndSavePassengers);
  document.getElementById('back-to-passengers-btn')?.addEventListener('click', () => setBookingStep(2));

  document.getElementById('apply-promo-btn')?.addEventListener('click', () => {
    const code = (document.getElementById('promo-code-input').value || '').trim().toUpperCase();
    const msg = document.getElementById('promo-status-msg');
    if (code === 'BUSGO10') {
      state.bookingDraft.promoCode = 'BUSGO10';
      state.bookingDraft.discountRate = 0.1;
      msg.textContent = '10% demo promo applied (BUSGO10).';
      msg.style.color = 'var(--green-600)';
      renderSummaryFareCard();
    } else {
      state.bookingDraft.promoCode = '';
      state.bookingDraft.discountRate = 0;
      msg.textContent = 'Try promo code BUSGO10 for 10% off.';
      msg.style.color = 'var(--red-600)';
      renderSummaryFareCard();
    }
  });

  document.getElementById('confirm-booking-btn')?.addEventListener('click', () => setBookingStep(4));
  document.getElementById('back-to-summary-btn')?.addEventListener('click', () => setBookingStep(3));

  // Payment Tabs & Outcomes
  document.querySelectorAll('.pay-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const method = tab.dataset.payMethod;
      state.bookingDraft.paymentMethod = method;
      document.querySelectorAll('.pay-tab').forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      document.querySelectorAll('.pay-panel').forEach((p) => {
        p.classList.toggle('is-active', p.id === `pay-panel-${method}`);
      });
    });
  });

  document.getElementById('simulate-pay-success-btn')?.addEventListener('click', () => processDemoPayment(true));
  document.getElementById('simulate-pay-fail-btn')?.addEventListener('click', () => processDemoPayment(false));
  document.getElementById('retry-payment-btn')?.addEventListener('click', () => processDemoPayment(true));
  document.getElementById('change-payment-method-btn')?.addEventListener('click', () => {
    document.getElementById('payment-failure-state').hidden = true;
    document.getElementById('payment-interface-body').hidden = false;
  });

  // My Bookings Tabs & Search
  document.querySelectorAll('[data-booking-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.bookingsTab = btn.dataset.bookingTab;
      document.querySelectorAll('[data-booking-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderMyBookingsView();
    });
  });
  document.getElementById('bookings-search-input')?.addEventListener('input', renderMyBookingsView);

  // Admin Navigation & Forms
  document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => setAdminTab(btn.dataset.adminTab));
  });
  document.getElementById('admin-view-all-bookings-link')?.addEventListener('click', () => setAdminTab('bookings'));
  document.getElementById('admin-quick-add-bus-btn')?.addEventListener('click', () => openBusFormModal(null));
  document.getElementById('admin-bus-search')?.addEventListener('input', renderAdminBusesTable);
  document.getElementById('admin-booking-status-filter')?.addEventListener('change', renderAdminAllBookingsTable);
  document.getElementById('admin-booking-search')?.addEventListener('input', renderAdminAllBookingsTable);

  document.getElementById('admin-add-route-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const from = document.getElementById('route-from-input').value.trim();
    const to = document.getElementById('route-to-input').value.trim();
    const distance = Number(document.getElementById('route-dist-input').value) || 200;
    const startingFare = Number(document.getElementById('route-fare-input').value) || 35;

    if (!from || !to || from.toLowerCase() === to.toLowerCase()) {
      showToast('Enter two distinct city names.', 'error');
      return;
    }

    state.routes.unshift({
      id: `rt-${Date.now()}`,
      from,
      to,
      distance,
      startingFare,
      durationLabel: `${Math.max(2, Math.round(distance / 55))}h 15m`,
      dailyDepartures: 6,
      image: null,
      tagline: 'Direct Intercity Corridor',
    });
    persistAll();
    populateCitySelects();
    e.target.reset();
    renderAdminView();
    showToast(`Added route ${from} → ${to}`, 'success');
  });

  document.getElementById('admin-seat-bus-select')?.addEventListener('change', renderAdminSeatManager);
  document.getElementById('admin-seat-date-input')?.addEventListener('change', renderAdminSeatManager);
  document.getElementById('admin-reset-seats-btn')?.addEventListener('click', () => {
    const busId = document.getElementById('admin-seat-bus-select').value;
    const date = document.getElementById('admin-seat-date-input').value;
    state.seatLocks[`${busId}__${date}`] = [];
    persistAll();
    renderAdminSeatManager();
    showToast('All seats reset to available for this date.', 'success');
  });

  // Inline Admin Booking Status Dropdown
  document.getElementById('admin-all-bookings-table')?.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-admin-status-pnr]');
    if (!sel) return;
    const pnr = sel.getAttribute('data-admin-status-pnr');
    const newStatus = sel.value;
    const booking = state.bookings.find((b) => b.pnr === pnr);
    if (!booking) return;

    const prevStatus = booking.status;
    booking.status = newStatus;
    const key = `${booking.busId}__${booking.date}`;
    const bus = state.buses.find((b) => b.id === booking.busId);

    if (newStatus === 'Cancelled' && state.seatLocks[key]) {
      state.seatLocks[key] = state.seatLocks[key].filter((s) => !booking.seats.includes(s));
    } else if (prevStatus === 'Cancelled' && newStatus !== 'Cancelled' && bus) {
      const locks = new Set(ensureSeatLocksFor(bus, booking.date));
      booking.seats.forEach((s) => locks.add(s));
      state.seatLocks[key] = Array.from(locks);
    }

    persistAll();
    renderAdminView();
    showToast(`Updated ${pnr} status to ${newStatus}`, 'success');
  });

  // Account & Auth Controls
  document.querySelectorAll('[data-auth-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.authMode;
      document.querySelectorAll('[data-auth-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
      document.getElementById('login-form').classList.toggle('is-active', mode === 'login');
      document.getElementById('register-form').classList.toggle('is-active', mode === 'register');
    });
  });

  document.getElementById('demo-quick-login-btn')?.addEventListener('click', () => {
    const demoUser = state.users[0];
    state.currentUser = { ...demoUser };
    persistAll();
    updateHeaderAuthButton();
    renderAccountView();
    showToast(`Signed in as ${demoUser.name}`, 'success');
  });

  document.getElementById('login-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const pass = document.getElementById('login-password').value;
    const err = document.getElementById('login-error');

    const found = state.users.find((u) => u.email.toLowerCase() === email && u.password === pass);
    if (!found) {
      err.textContent = 'Invalid email or password. Try the Demo Traveler Account button below.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    state.currentUser = { ...found };
    persistAll();
    updateHeaderAuthButton();
    renderAccountView();
    showToast(`Welcome back, ${found.name}!`, 'success');
  });

  document.getElementById('register-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const phone = document.getElementById('reg-phone').value.trim();
    const password = document.getElementById('reg-password').value;
    const err = document.getElementById('register-error');

    if (name.length < 2 || !email.includes('@') || password.length < 6) {
      err.textContent = 'Complete all fields (password must be at least 6 characters).';
      err.hidden = false;
      return;
    }
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      err.textContent = 'An account with this email already exists.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    const newUser = {
      id: `usr-${Date.now()}`,
      name,
      email,
      phone,
      password,
      city: 'New York',
      preference: 'AC Seater',
    };
    state.users.push(newUser);
    state.currentUser = { ...newUser };
    persistAll();
    updateHeaderAuthButton();
    renderAccountView();
    showToast(`Account created for ${name}!`, 'success');
  });

  document.getElementById('profile-edit-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.currentUser) return;
    state.currentUser.name = document.getElementById('prof-name').value.trim() || state.currentUser.name;
    state.currentUser.phone = document.getElementById('prof-phone').value.trim();
    state.currentUser.city = document.getElementById('prof-city').value;
    state.currentUser.preference = document.getElementById('prof-pref').value;

    const idx = state.users.findIndex((u) => u.id === state.currentUser.id);
    if (idx >= 0) state.users[idx] = { ...state.currentUser };
    persistAll();
    updateHeaderAuthButton();
    renderAccountView();
    showToast('Profile saved locally.', 'success');
  });

  document.getElementById('logout-btn')?.addEventListener('click', () => {
    state.currentUser = null;
    persistAll();
    updateHeaderAuthButton();
    renderAccountView();
    showToast('Signed out.');
  });

  document.getElementById('clear-history-btn')?.addEventListener('click', () => {
    state.searchHistory = [];
    persistAll();
    renderAccountView();
    showToast('Search history cleared.');
  });
}

/* ==========================================================================
   Bootstrap Application
   ========================================================================== */
function boot() {
  applyTheme(state.theme);
  persistAll();
  updateHeaderAuthButton();
  initEventListeners();
  renderHomeView();
}

document.addEventListener('DOMContentLoaded', boot);
