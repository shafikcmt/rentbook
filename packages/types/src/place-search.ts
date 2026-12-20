/**
 * Smart, offline address search for the booking form.
 *
 * - Works from the first letter: "ঢ" → ঢাকা, "ট" → টাঙ্গাইল, "mir" → মিরপুর.
 * - Bangla, English and Banglish ("dhaka", "chittagong", "mirpur 10") all match.
 * - Forgives common spelling mistakes: similar Bangla letters (ি/ী, ন/ণ, শ/স/ষ, ং/ঙ …),
 *   old English names (Chittagong, Comilla, Jessore …) and one or two wrong letters.
 *
 * Pure and dependency-free, so the web and mobile apps show suggestions instantly
 * (no network) and the API uses the same rules before asking Barikoi.
 */
import { DISTRICTS, type District } from './places.js';

export interface KnownPlace {
  /** Stable id, e.g. "mirpur-10" or "d:tangail" */
  id: string;
  name: string;
  nameBn: string;
  /** District slug the place is in */
  district: string;
  lat: number;
  lng: number;
  /** Other spellings people type (English or Bangla) */
  aliases?: string[];
  /** Bigger = shown first when matches are equally good (0-10) */
  weight?: number;
  isDistrict?: boolean;
}

export interface PlaceMatch {
  place: KnownPlace;
  /** 0-100, higher is better */
  score: number;
  /** Matched only by forgiving a spelling mistake ("did you mean …?") */
  fuzzy: boolean;
}

type P = [id: string, name: string, nameBn: string, lat: number, lng: number, aliases?: string];

/** Busy areas, terminals and landmarks people book from most. Coordinates are area centres. */
const DHAKA: P[] = [
  ['mirpur-1', 'Mirpur 1', 'মিরপুর ১', 23.7957, 90.3537],
  ['mirpur-2', 'Mirpur 2', 'মিরপুর ২', 23.8058, 90.3622],
  ['mirpur-10', 'Mirpur 10', 'মিরপুর ১০', 23.8069, 90.3687],
  ['mirpur-12', 'Mirpur 12', 'মিরপুর ১২', 23.8269, 90.364, 'pallabi|পল্লবী'],
  ['uttara', 'Uttara', 'উত্তরা', 23.8759, 90.3795, 'uttora'],
  [
    'airport-dhaka',
    'Dhaka Airport',
    'ঢাকা এয়ারপোর্ট',
    23.8433,
    90.3978,
    'shahjalal|biman bondor|বিমানবন্দর|শাহজালাল|airport',
  ],
  ['banani', 'Banani', 'বনানী', 23.7937, 90.4066],
  ['gulshan-1', 'Gulshan 1', 'গুলশান ১', 23.7806, 90.4167],
  ['gulshan-2', 'Gulshan 2', 'গুলশান ২', 23.7925, 90.4078],
  ['baridhara', 'Baridhara', 'বারিধারা', 23.8, 90.421],
  ['badda', 'Badda', 'বাড্ডা', 23.7805, 90.426],
  ['rampura', 'Rampura', 'রামপুরা', 23.7614, 90.4205],
  ['banasree', 'Banasree', 'বনশ্রী', 23.763, 90.438, 'banashree'],
  ['malibagh', 'Malibagh', 'মালিবাগ', 23.7485, 90.412],
  ['moghbazar', 'Moghbazar', 'মগবাজার', 23.749, 90.404, 'mogbazar'],
  ['mohakhali', 'Mohakhali', 'মহাখালী', 23.778, 90.405, 'mohakhali bus terminal'],
  ['tejgaon', 'Tejgaon', 'তেজগাঁও', 23.759, 90.392],
  ['farmgate', 'Farmgate', 'ফার্মগেট', 23.7577, 90.3896, 'farm gate'],
  ['karwan-bazar', 'Karwan Bazar', 'কারওয়ান বাজার', 23.7509, 90.3935, 'kawran bazar|কাওরান বাজার'],
  ['shahbagh', 'Shahbagh', 'শাহবাগ', 23.738, 90.3958],
  ['dhanmondi', 'Dhanmondi', 'ধানমন্ডি', 23.7461, 90.3742, 'dhanmondi 32|ধানমণ্ডি'],
  ['mohammadpur', 'Mohammadpur', 'মোহাম্মদপুর', 23.7662, 90.3589],
  ['shyamoli', 'Shyamoli', 'শ্যামলী', 23.7745, 90.3655, 'shamoli'],
  ['agargaon', 'Agargaon', 'আগারগাঁও', 23.7781, 90.38],
  ['gabtoli', 'Gabtoli Bus Terminal', 'গাবতলী বাস টার্মিনাল', 23.7837, 90.344, 'gabtali|গাবতলী'],
  ['savar', 'Savar', 'সাভার', 23.8583, 90.2667],
  ['ashulia', 'Ashulia', 'আশুলিয়া', 23.893, 90.327],
  ['tongi', 'Tongi', 'টঙ্গী', 23.891, 90.402],
  ['abdullahpur', 'Abdullahpur', 'আব্দুল্লাহপুর', 23.879, 90.401],
  ['khilkhet', 'Khilkhet', 'খিলক্ষেত', 23.83, 90.423],
  ['kuril', 'Kuril Bishwa Road', 'কুড়িল বিশ্বরোড', 23.82, 90.421, 'kuril|কুড়িল'],
  ['bashundhara', 'Bashundhara R/A', 'বসুন্ধরা আবাসিক', 23.819, 90.452, 'bosundhora|বসুন্ধরা'],
  ['notun-bazar', 'Notun Bazar', 'নতুন বাজার', 23.798, 90.423, 'natun bazar'],
  ['purbachal', 'Purbachal', 'পূর্বাচল', 23.85, 90.51],
  ['motijheel', 'Motijheel', 'মতিঝিল', 23.733, 90.4172],
  ['paltan', 'Paltan', 'পল্টন', 23.736, 90.412],
  ['gulistan', 'Gulistan', 'গুলিস্তান', 23.725, 90.412],
  ['sadarghat', 'Sadarghat', 'সদরঘাট', 23.7058, 90.409, 'launch ghat|লঞ্চঘাট'],
  ['old-dhaka', 'Old Dhaka', 'পুরান ঢাকা', 23.71, 90.407, 'puran dhaka'],
  ['lalbagh', 'Lalbagh', 'লালবাগ', 23.719, 90.388],
  ['azimpur', 'Azimpur', 'আজিমপুর', 23.727, 90.385],
  ['new-market', 'New Market', 'নিউ মার্কেট', 23.733, 90.385],
  ['jatrabari', 'Jatrabari', 'যাত্রাবাড়ী', 23.7104, 90.4347],
  [
    'sayedabad',
    'Sayedabad Bus Terminal',
    'সায়েদাবাদ বাস টার্মিনাল',
    23.719,
    90.428,
    'saidabad|সায়েদাবাদ',
  ],
  ['kamalapur', 'Kamalapur Railway Station', 'কমলাপুর রেলস্টেশন', 23.732, 90.426, 'kamalapur|কমলাপুর'],
  ['khilgaon', 'Khilgaon', 'খিলগাঁও', 23.751, 90.429],
  ['keraniganj', 'Keraniganj', 'কেরানীগঞ্জ', 23.698, 90.345],
];

/** Other cities and well-known spots outside Dhaka. [id, name, nameBn, lat, lng, district, aliases] */
const OTHERS: Array<[...P, string] | [string, string, string, number, number, undefined, string]> =
  [
    ['gec', 'GEC Circle', 'জিইসি মোড়', 22.359, 91.821, undefined, 'chattogram'],
    ['agrabad', 'Agrabad', 'আগ্রাবাদ', 22.326, 91.812, undefined, 'chattogram'],
    ['bahaddarhat', 'Bahaddarhat', 'বহদ্দারহাট', 22.368, 91.845, undefined, 'chattogram'],
    ['patenga', 'Patenga', 'পতেঙ্গা', 22.235, 91.791, 'patenga beach', 'chattogram'],
    [
      'airport-ctg',
      'Chattogram Airport',
      'চট্টগ্রাম এয়ারপোর্ট',
      22.2496,
      91.8133,
      'shah amanat|শাহ আমানত',
      'chattogram',
    ],
    ['zindabazar', 'Zindabazar', 'জিন্দাবাজার', 24.896, 91.868, undefined, 'sylhet'],
    ['ambarkhana', 'Ambarkhana', 'আম্বরখানা', 24.905, 91.865, undefined, 'sylhet'],
    [
      'airport-sylhet',
      'Sylhet Airport',
      'সিলেট এয়ারপোর্ট',
      24.9632,
      91.8668,
      'osmani|ওসমানী',
      'sylhet',
    ],
    ['sreemangal', 'Sreemangal', 'শ্রীমঙ্গল', 24.306, 91.729, 'srimangal|শ্রীমংগল', 'moulvibazar'],
    [
      'gazipur-chowrasta',
      'Gazipur Chowrasta',
      'গাজীপুর চৌরাস্তা',
      23.999,
      90.42,
      undefined,
      'gazipur',
    ],
    ['board-bazar', 'Board Bazar', 'বোর্ড বাজার', 23.947, 90.383, undefined, 'gazipur'],
    ['chashara', 'Chashara', 'চাষাড়া', 23.623, 90.5, undefined, 'narayanganj'],
    ['bhairab', 'Bhairab', 'ভৈরব', 24.052, 90.976, undefined, 'kishoreganj'],
    [
      'mawa',
      'Mawa (Padma Bridge)',
      'মাওয়া (পদ্মা সেতু)',
      23.446,
      90.26,
      'padma bridge|পদ্মা সেতু',
      'munshiganj',
    ],
    ['kandirpar', 'Kandirpar', 'কান্দিরপাড়', 23.461, 91.181, undefined, 'cumilla'],
    ['satmatha', 'Satmatha', 'সাতমাথা', 24.847, 89.373, undefined, 'bogura'],
    ['benapole', 'Benapole', 'বেনাপোল', 23.043, 88.89, undefined, 'jashore'],
    ['kuakata', 'Kuakata', 'কুয়াকাটা', 21.816, 90.12, undefined, 'patuakhali'],
    ['saheb-bazar', 'Shaheb Bazar', 'সাহেব বাজার', 24.367, 88.6, undefined, 'rajshahi'],
    ['sonadanga', 'Sonadanga', 'সোনাডাঙ্গা', 22.818, 89.549, undefined, 'khulna'],
  ];

/** Old or common English spellings and Bangla variants for district names. */
const DISTRICT_ALIASES: Record<string, string> = {
  dhaka: 'dacca|ঢাকা শহর',
  chattogram: 'chittagong|ctg|chottogram|চিটাগাং|চিটাগং',
  cumilla: 'comilla',
  barishal: 'barisal',
  jashore: 'jessore',
  bogura: 'bogra|বগুড়া',
  chapainawabganj: 'chapai nawabganj|nawabganj|চাপাই',
  'coxs-bazar': 'cox bazar|coxbazar|কক্সবাজার',
  jhalokati: 'jhalakathi|jhalokathi',
  netrokona: 'netrakona',
  brahmanbaria: 'bbaria|বি বাড়িয়া|বিবাড়িয়া',
  moulvibazar: 'moulvi bazar|maulvibazar',
  lakshmipur: 'laxmipur|লক্ষীপুর',
  narayanganj: 'narayangonj|নারায়নগঞ্জ',
  kishoreganj: 'kishorgonj',
  mymensingh: 'moymonsingh|ময়মনসিং',
  tangail: 'tangile|টাংগাইল',
};

const BIG_CITIES = new Set([
  'dhaka',
  'chattogram',
  'sylhet',
  'rajshahi',
  'khulna',
  'gazipur',
  'narayanganj',
  'cumilla',
  'tangail',
  'mymensingh',
  'barishal',
  'rangpur',
  'bogura',
  'coxs-bazar',
]);

const splitAliases = (s?: string) => (s ? s.split('|') : undefined);

function districtPlace(d: District): KnownPlace {
  return {
    id: `d:${d.slug}`,
    name: d.name,
    nameBn: d.nameBn,
    district: d.slug,
    lat: d.lat,
    lng: d.lng,
    aliases: splitAliases(DISTRICT_ALIASES[d.slug]),
    weight: d.slug === 'dhaka' ? 10 : BIG_CITIES.has(d.slug) ? 6 : 3,
    isDistrict: true,
  };
}

/** Every place the offline search knows: 64 districts + popular areas and terminals. */
export const KNOWN_PLACES: KnownPlace[] = [
  ...DISTRICTS.map(districtPlace),
  ...DHAKA.map(([id, name, nameBn, lat, lng, aliases]) => ({
    id,
    name,
    nameBn,
    district: 'dhaka',
    lat,
    lng,
    aliases: splitAliases(aliases),
    weight: 5,
  })),
  ...OTHERS.map(([id, name, nameBn, lat, lng, aliases, district]) => ({
    id,
    name,
    nameBn,
    district,
    lat,
    lng,
    aliases: splitAliases(aliases),
    weight: 4,
  })),
];

// ---------------------------------------------------------------------------
// Normalising text so different spellings meet
// ---------------------------------------------------------------------------

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

/** Lower case, Bangla digits → 0-9, punctuation → spaces, single spaces. */
export function basicNormalize(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[০-৯]/g, (c) => String(BN_DIGITS.indexOf(c)))
    .replace(/[\u200c\u200d]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

/** Bangla letters people often mix up, folded to one letter each. */
const BN_FOLD: Record<string, string> = {
  '\u09C0': '\u09BF', // ী → ি
  '\u09C2': '\u09C1', // ূ → ু
  '\u0988': '\u0987', // ঈ → ই
  '\u098A': '\u0989', // ঊ → উ
  '\u09A3': '\u09A8', // ণ → ন
  '\u09B6': '\u09B8', // শ → স
  '\u09B7': '\u09B8', // ষ → স
  '\u09AF': '\u099C', // য → জ
  '\u099D': '\u099C', // ঝ → জ
  '\u09A2': '\u09A1', // ঢ → ড
  '\u0998': '\u0997', // ঘ → গ
  '\u0996': '\u0995', // খ → ক
  '\u09A5': '\u09A4', // থ → ত
  '\u09A7': '\u09A6', // ধ → দ
  '\u09AD': '\u09AC', // ভ → ব
  '\u09AB': '\u09AA', // ফ → প
  '\u099B': '\u099A', // ছ → চ
  '\u09A0': '\u099F', // ঠ → ট
  '\u09CE': '\u09A4', // ৎ → ত
  '\u0982': '\u0999', // ং → ঙ
  '\u0981': '', // ঁ
  '\u0983': '', // ঃ
  '\u09CD': '', // ্ (hasanta)
  '\u09C8': '\u0987', // ৈ → ই
  '\u0990': '\u0993\u0987', // ঐ → ওই
  '\u09CC': '\u0993', // ৌ → ও
};

/** Banglish letter groups people spell differently (dh/d, sh/s, ee/i, oo/u …). */
const EN_FOLD: Array<[RegExp, string]> = [
  [/([bcdgjkpt])h/g, '$1'],
  [/sh/g, 's'],
  [/ph/g, 'p'],
  [/ee|ea|y/g, 'i'],
  [/oo|ou/g, 'u'],
  [/[wv]/g, 'b'],
  [/z/g, 'j'],
  [/q/g, 'k'],
  [/x/g, 'ks'],
  [/(.)\1+/g, '$1'],
];

/** Fold a string so similar spellings become equal ("টাংগাইল" = "টাঙ্গাইল", "dhaka" = "daka"). */
export function foldSpelling(text: string): string {
  // NFC splits ড়/ঢ়/য় into letter + nukta: ড়/ঢ় sound like র, and য় is often left out.
  let s = basicNormalize(text)
    .replace(/[\u09A1\u09A2]\u09BC/g, '\u09B0')
    .replace(/\u09AF\u09BC/g, '');
  s = [...s].map((c) => BN_FOLD[c] ?? c).join('');
  for (const [re, to] of EN_FOLD) s = s.replace(re, to);
  return s.replace(/(.)\1+/g, '$1');
}

/** Consonant outline of a Latin word ("tangile" → "tngl"), for badly spelt Banglish. */
function skeleton(folded: string): string {
  return folded.replace(/(?!^)[aeiou]/g, '').replace(/(.)\1+/g, '$1');
}

/** Edit distance with swaps (Damerau-Levenshtein, optimal string alignment). */
export function editDistance(a: string, b: string): number {
  const A = [...a];
  const B = [...b];
  const d: number[][] = Array.from({ length: A.length + 1 }, (_, i) =>
    Array.from({ length: B.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= A.length; i++) {
    for (let j = 1; j <= B.length; j++) {
      const cost = A[i - 1] === B[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1])
        v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[A.length]![B.length]!;
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

interface Variant {
  raw: string;
  folded: string;
  skel: string;
}

const variantCache = new WeakMap<KnownPlace, Variant[]>();

function variantsOf(p: KnownPlace): Variant[] {
  let v = variantCache.get(p);
  if (!v) {
    v = [p.nameBn, p.name, ...(p.aliases ?? [])].map((s) => {
      const folded = foldSpelling(s);
      return { raw: basicNormalize(s), folded, skel: skeleton(folded) };
    });
    variantCache.set(p, v);
  }
  return v;
}

const laterWordStarts = (hay: string, needle: string) => hay.includes(` ${needle}`);
const hasWords = (hay: string, needle: string) => ` ${hay} `.includes(` ${needle} `);

/** How well a query matches one name (0 = not at all). */
function scoreVariant(q: Variant, v: Variant): { score: number; fuzzy: boolean } {
  const len = [...q.raw].length;
  if (v.raw === q.raw) return { score: 100, fuzzy: false };
  if (v.raw.startsWith(q.raw)) return { score: 92, fuzzy: false };
  if (q.folded && v.folded.startsWith(q.folded)) return { score: 80, fuzzy: false };
  if (laterWordStarts(v.raw, q.raw)) return { score: 70, fuzzy: false };
  if (q.folded && laterWordStarts(v.folded, q.folded)) return { score: 64, fuzzy: false };
  // The typed text contains the whole place name ("road 5, mirpur 10").
  if (len > [...v.raw].length + 1 && (hasWords(q.raw, v.raw) || hasWords(q.folded, v.folded)))
    return { score: 62, fuzzy: false };
  if (len < 3) return { score: 0, fuzzy: false };
  if (q.folded.length >= 3 && v.folded.includes(q.folded)) return { score: 55, fuzzy: false };
  if (q.skel.length >= 3 && /^[a-z0-9 ]+$/.test(q.skel) && v.skel.startsWith(q.skel))
    return { score: 50, fuzzy: true };
  // One or two wrong letters, compared with the same length of the name.
  const allowed = len >= 7 ? 2 : len >= 4 ? 1 : 0;
  if (allowed) {
    const qLen = [...q.folded].length;
    const head = [...v.folded].slice(0, qLen).join('');
    const whole = v.folded;
    const dist = Math.min(editDistance(q.folded, head), editDistance(q.folded, whole));
    if (dist <= allowed) return { score: 45 - dist * 5, fuzzy: true };
  }
  return { score: 0, fuzzy: false };
}

/**
 * Best known places for what the person typed, best first.
 * One letter is enough ("ঢ" → ঢাকা). Results with `fuzzy` were found by forgiving a typo.
 */
export function searchKnownPlaces(query: string, limit = 8): PlaceMatch[] {
  const raw = basicNormalize(query);
  if (!raw) return [];
  const folded = foldSpelling(raw);
  const q: Variant = { raw, folded, skel: skeleton(folded) };
  const out: PlaceMatch[] = [];
  for (const place of KNOWN_PLACES) {
    let best = { score: 0, fuzzy: false };
    for (const v of variantsOf(place)) {
      const s = scoreVariant(q, v);
      if (s.score > best.score) best = s;
    }
    if (best.score > 0)
      out.push({ place, score: best.score + (place.weight ?? 0) * 0.5, fuzzy: best.fuzzy });
  }
  out.sort((a, b) => b.score - a.score);
  // Once something clearly matches, typo guesses are only noise.
  const clear = out.some((m) => !m.fuzzy && m.score >= 75);
  return (clear ? out.filter((m) => !m.fuzzy) : out).slice(0, limit);
}

/**
 * The rest of the top suggestion's name when it starts with the typed text,
 * so the box can show it greyed out ("ঢ" → "াকা"). Empty when nothing fits.
 */
export function completionFor(typed: string, suggestion: string): string {
  if (!typed || !suggestion) return '';
  if (suggestion.toLowerCase().startsWith(typed.toLowerCase()) && suggestion.length > typed.length)
    return suggestion.slice(typed.length);
  return '';
}

/** Rough distance in km between two points (haversine). */
function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/**
 * A readable name for a GPS point without any API: the nearest known area within ~4 km
 * ("মিরপুর ১০, ঢাকা"), otherwise the district ("টাঙ্গাইল").
 */
export function describePoint(
  point: { lat: number; lng: number },
  locale: 'bn' | 'en' = 'bn',
): { label: string; place: KnownPlace; near: boolean } {
  let best: KnownPlace | null = null;
  let bestKm = Infinity;
  for (const p of KNOWN_PLACES) {
    if (p.isDistrict) continue;
    const km = kmBetween(point, p);
    if (km < bestKm) {
      bestKm = km;
      best = p;
    }
  }
  let district: KnownPlace = KNOWN_PLACES[0]!;
  let dKm = Infinity;
  for (const p of KNOWN_PLACES) {
    if (!p.isDistrict) continue;
    const km = kmBetween(point, p);
    if (km < dKm) {
      dKm = km;
      district = p;
    }
  }
  const name = (p: KnownPlace) => (locale === 'en' ? p.name : p.nameBn);
  if (best && bestKm <= 4) {
    const d = KNOWN_PLACES.find((p) => p.isDistrict && p.district === best.district) ?? district;
    return { label: `${name(best)}, ${name(d)}`, place: best, near: true };
  }
  return { label: name(district), place: district, near: false };
}

/** Suggestion shape shared by the API and the apps (same as PlaceDto). */
export interface PlaceSuggestion {
  id: string;
  label: string;
  secondary?: string;
  lat: number;
  lng: number;
  /** Found by forgiving a spelling mistake: show as "did you mean …?" */
  fuzzy?: boolean;
}

/**
 * Offline suggestions ready for the address box. When the typed text has more detail than
 * the matched place ("বাসা ১২, রোড ৫, মিরপুর ১০"), the first suggestion keeps the typed text
 * and borrows the place's position, so house and road details are never lost.
 */
export function suggestPlaces(
  query: string,
  locale: 'bn' | 'en' = 'bn',
  limit = 8,
): PlaceSuggestion[] {
  const matches = searchKnownPlaces(query, limit);
  const name = (p: KnownPlace) => (locale === 'en' ? p.name : p.nameBn);
  const out: PlaceSuggestion[] = [];
  const top = matches[0];
  const typed = query.trim();
  if (top && !top.fuzzy && top.score < 70 && typed.length > name(top.place).length) {
    out.push({
      id: `t:${top.place.id}:${typed}`,
      label: typed,
      secondary: locale === 'en' ? `Near ${name(top.place)}` : `${name(top.place)} এর কাছে`,
      lat: top.place.lat,
      lng: top.place.lng,
    });
  }
  for (const m of matches) out.push(toSuggestion(m.place, locale, m.fuzzy));
  return out.slice(0, limit);
}

function toSuggestion(p: KnownPlace, locale: 'bn' | 'en', fuzzy = false): PlaceSuggestion {
  const d = KNOWN_PLACES.find((x) => x.isDistrict && x.district === p.district);
  const dName = d ? (locale === 'en' ? d.name : d.nameBn) : '';
  return {
    id: `k:${p.id}`,
    label: locale === 'en' ? p.name : p.nameBn,
    secondary: p.isDistrict
      ? locale === 'en'
        ? `${p.name} district`
        : `${p.nameBn} জেলা · ${p.name}`
      : `${dName} · ${locale === 'en' ? p.nameBn : p.name}`,
    lat: p.lat,
    lng: p.lng,
    ...(fuzzy ? { fuzzy: true } : {}),
  };
}

const POPULAR_IDS = ['d:dhaka', 'mirpur-10', 'uttara', 'airport-dhaka', 'd:chattogram', 'd:sylhet'];

/** A few one-tap places shown before the person types anything. */
export function popularPlaces(locale: 'bn' | 'en' = 'bn'): PlaceSuggestion[] {
  return POPULAR_IDS.map((id) => KNOWN_PLACES.find((p) => p.id === id))
    .filter((p): p is KnownPlace => !!p)
    .map((p) => toSuggestion(p, locale));
}
