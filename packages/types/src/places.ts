/**
 * Bangladesh's 64 districts (district town centre coordinates).
 * Used for district landing pages, the offline place search fallback,
 * and long-route fares (Fare.fromArea / toArea use the English `name`).
 */
export interface District {
  slug: string;
  name: string;
  nameBn: string;
  division: string;
  lat: number;
  lng: number;
}

export const DISTRICTS: District[] = [
  // Dhaka division
  { slug: 'dhaka', name: 'Dhaka', nameBn: 'ঢাকা', division: 'Dhaka', lat: 23.8103, lng: 90.4125 },
  {
    slug: 'gazipur',
    name: 'Gazipur',
    nameBn: 'গাজীপুর',
    division: 'Dhaka',
    lat: 23.9999,
    lng: 90.4203,
  },
  {
    slug: 'narayanganj',
    name: 'Narayanganj',
    nameBn: 'নারায়ণগঞ্জ',
    division: 'Dhaka',
    lat: 23.6238,
    lng: 90.5,
  },
  {
    slug: 'narsingdi',
    name: 'Narsingdi',
    nameBn: 'নরসিংদী',
    division: 'Dhaka',
    lat: 23.9322,
    lng: 90.7154,
  },
  {
    slug: 'manikganj',
    name: 'Manikganj',
    nameBn: 'মানিকগঞ্জ',
    division: 'Dhaka',
    lat: 23.8617,
    lng: 90.0003,
  },
  {
    slug: 'munshiganj',
    name: 'Munshiganj',
    nameBn: 'মুন্সিগঞ্জ',
    division: 'Dhaka',
    lat: 23.5422,
    lng: 90.5305,
  },
  {
    slug: 'tangail',
    name: 'Tangail',
    nameBn: 'টাঙ্গাইল',
    division: 'Dhaka',
    lat: 24.2513,
    lng: 89.9167,
  },
  {
    slug: 'kishoreganj',
    name: 'Kishoreganj',
    nameBn: 'কিশোরগঞ্জ',
    division: 'Dhaka',
    lat: 24.4449,
    lng: 90.7766,
  },
  {
    slug: 'faridpur',
    name: 'Faridpur',
    nameBn: 'ফরিদপুর',
    division: 'Dhaka',
    lat: 23.6071,
    lng: 89.8429,
  },
  {
    slug: 'gopalganj',
    name: 'Gopalganj',
    nameBn: 'গোপালগঞ্জ',
    division: 'Dhaka',
    lat: 23.0051,
    lng: 89.8266,
  },
  {
    slug: 'madaripur',
    name: 'Madaripur',
    nameBn: 'মাদারীপুর',
    division: 'Dhaka',
    lat: 23.1641,
    lng: 90.1897,
  },
  {
    slug: 'rajbari',
    name: 'Rajbari',
    nameBn: 'রাজবাড়ী',
    division: 'Dhaka',
    lat: 23.7574,
    lng: 89.6444,
  },
  {
    slug: 'shariatpur',
    name: 'Shariatpur',
    nameBn: 'শরীয়তপুর',
    division: 'Dhaka',
    lat: 23.2423,
    lng: 90.4348,
  },
  // Chattogram division
  {
    slug: 'chattogram',
    name: 'Chattogram',
    nameBn: 'চট্টগ্রাম',
    division: 'Chattogram',
    lat: 22.3569,
    lng: 91.7832,
  },
  {
    slug: 'coxs-bazar',
    name: "Cox's Bazar",
    nameBn: 'কক্সবাজার',
    division: 'Chattogram',
    lat: 21.4272,
    lng: 92.0058,
  },
  {
    slug: 'cumilla',
    name: 'Cumilla',
    nameBn: 'কুমিল্লা',
    division: 'Chattogram',
    lat: 23.4607,
    lng: 91.1809,
  },
  {
    slug: 'feni',
    name: 'Feni',
    nameBn: 'ফেনী',
    division: 'Chattogram',
    lat: 23.0159,
    lng: 91.3976,
  },
  {
    slug: 'noakhali',
    name: 'Noakhali',
    nameBn: 'নোয়াখালী',
    division: 'Chattogram',
    lat: 22.8696,
    lng: 91.0995,
  },
  {
    slug: 'lakshmipur',
    name: 'Lakshmipur',
    nameBn: 'লক্ষ্মীপুর',
    division: 'Chattogram',
    lat: 22.9425,
    lng: 90.8412,
  },
  {
    slug: 'chandpur',
    name: 'Chandpur',
    nameBn: 'চাঁদপুর',
    division: 'Chattogram',
    lat: 23.2333,
    lng: 90.6712,
  },
  {
    slug: 'brahmanbaria',
    name: 'Brahmanbaria',
    nameBn: 'ব্রাহ্মণবাড়িয়া',
    division: 'Chattogram',
    lat: 23.9571,
    lng: 91.1119,
  },
  {
    slug: 'rangamati',
    name: 'Rangamati',
    nameBn: 'রাঙ্গামাটি',
    division: 'Chattogram',
    lat: 22.6533,
    lng: 92.1789,
  },
  {
    slug: 'khagrachhari',
    name: 'Khagrachhari',
    nameBn: 'খাগড়াছড়ি',
    division: 'Chattogram',
    lat: 23.1193,
    lng: 91.9847,
  },
  {
    slug: 'bandarban',
    name: 'Bandarban',
    nameBn: 'বান্দরবান',
    division: 'Chattogram',
    lat: 22.1953,
    lng: 92.2184,
  },
  // Sylhet division
  {
    slug: 'sylhet',
    name: 'Sylhet',
    nameBn: 'সিলেট',
    division: 'Sylhet',
    lat: 24.8949,
    lng: 91.8687,
  },
  {
    slug: 'moulvibazar',
    name: 'Moulvibazar',
    nameBn: 'মৌলভীবাজার',
    division: 'Sylhet',
    lat: 24.4829,
    lng: 91.7774,
  },
  {
    slug: 'habiganj',
    name: 'Habiganj',
    nameBn: 'হবিগঞ্জ',
    division: 'Sylhet',
    lat: 24.3749,
    lng: 91.4155,
  },
  {
    slug: 'sunamganj',
    name: 'Sunamganj',
    nameBn: 'সুনামগঞ্জ',
    division: 'Sylhet',
    lat: 25.0658,
    lng: 91.395,
  },
  // Rajshahi division
  {
    slug: 'rajshahi',
    name: 'Rajshahi',
    nameBn: 'রাজশাহী',
    division: 'Rajshahi',
    lat: 24.3745,
    lng: 88.6042,
  },
  {
    slug: 'bogura',
    name: 'Bogura',
    nameBn: 'বগুড়া',
    division: 'Rajshahi',
    lat: 24.8465,
    lng: 89.3773,
  },
  {
    slug: 'pabna',
    name: 'Pabna',
    nameBn: 'পাবনা',
    division: 'Rajshahi',
    lat: 24.0064,
    lng: 89.2372,
  },
  {
    slug: 'sirajganj',
    name: 'Sirajganj',
    nameBn: 'সিরাজগঞ্জ',
    division: 'Rajshahi',
    lat: 24.4534,
    lng: 89.7007,
  },
  {
    slug: 'natore',
    name: 'Natore',
    nameBn: 'নাটোর',
    division: 'Rajshahi',
    lat: 24.4102,
    lng: 89.0076,
  },
  {
    slug: 'naogaon',
    name: 'Naogaon',
    nameBn: 'নওগাঁ',
    division: 'Rajshahi',
    lat: 24.8136,
    lng: 88.9318,
  },
  {
    slug: 'chapainawabganj',
    name: 'Chapainawabganj',
    nameBn: 'চাঁপাইনবাবগঞ্জ',
    division: 'Rajshahi',
    lat: 24.5965,
    lng: 88.2775,
  },
  {
    slug: 'joypurhat',
    name: 'Joypurhat',
    nameBn: 'জয়পুরহাট',
    division: 'Rajshahi',
    lat: 25.0968,
    lng: 89.0227,
  },
  // Khulna division
  {
    slug: 'khulna',
    name: 'Khulna',
    nameBn: 'খুলনা',
    division: 'Khulna',
    lat: 22.8456,
    lng: 89.5403,
  },
  {
    slug: 'jashore',
    name: 'Jashore',
    nameBn: 'যশোর',
    division: 'Khulna',
    lat: 23.1664,
    lng: 89.2081,
  },
  {
    slug: 'satkhira',
    name: 'Satkhira',
    nameBn: 'সাতক্ষীরা',
    division: 'Khulna',
    lat: 22.7185,
    lng: 89.0705,
  },
  {
    slug: 'bagerhat',
    name: 'Bagerhat',
    nameBn: 'বাগেরহাট',
    division: 'Khulna',
    lat: 22.6602,
    lng: 89.7895,
  },
  {
    slug: 'kushtia',
    name: 'Kushtia',
    nameBn: 'কুষ্টিয়া',
    division: 'Khulna',
    lat: 23.9013,
    lng: 89.1205,
  },
  {
    slug: 'jhenaidah',
    name: 'Jhenaidah',
    nameBn: 'ঝিনাইদহ',
    division: 'Khulna',
    lat: 23.5448,
    lng: 89.1726,
  },
  {
    slug: 'magura',
    name: 'Magura',
    nameBn: 'মাগুরা',
    division: 'Khulna',
    lat: 23.4873,
    lng: 89.4199,
  },
  {
    slug: 'narail',
    name: 'Narail',
    nameBn: 'নড়াইল',
    division: 'Khulna',
    lat: 23.1725,
    lng: 89.5127,
  },
  {
    slug: 'chuadanga',
    name: 'Chuadanga',
    nameBn: 'চুয়াডাঙ্গা',
    division: 'Khulna',
    lat: 23.6402,
    lng: 88.8418,
  },
  {
    slug: 'meherpur',
    name: 'Meherpur',
    nameBn: 'মেহেরপুর',
    division: 'Khulna',
    lat: 23.7622,
    lng: 88.6318,
  },
  // Barishal division
  {
    slug: 'barishal',
    name: 'Barishal',
    nameBn: 'বরিশাল',
    division: 'Barishal',
    lat: 22.701,
    lng: 90.3535,
  },
  {
    slug: 'patuakhali',
    name: 'Patuakhali',
    nameBn: 'পটুয়াখালী',
    division: 'Barishal',
    lat: 22.3596,
    lng: 90.3299,
  },
  {
    slug: 'bhola',
    name: 'Bhola',
    nameBn: 'ভোলা',
    division: 'Barishal',
    lat: 22.6859,
    lng: 90.6482,
  },
  {
    slug: 'pirojpur',
    name: 'Pirojpur',
    nameBn: 'পিরোজপুর',
    division: 'Barishal',
    lat: 22.5841,
    lng: 89.972,
  },
  {
    slug: 'jhalokati',
    name: 'Jhalokati',
    nameBn: 'ঝালকাঠি',
    division: 'Barishal',
    lat: 22.6406,
    lng: 90.1987,
  },
  {
    slug: 'barguna',
    name: 'Barguna',
    nameBn: 'বরগুনা',
    division: 'Barishal',
    lat: 22.1591,
    lng: 90.1255,
  },
  // Rangpur division
  {
    slug: 'rangpur',
    name: 'Rangpur',
    nameBn: 'রংপুর',
    division: 'Rangpur',
    lat: 25.7439,
    lng: 89.2752,
  },
  {
    slug: 'dinajpur',
    name: 'Dinajpur',
    nameBn: 'দিনাজপুর',
    division: 'Rangpur',
    lat: 25.6217,
    lng: 88.6354,
  },
  {
    slug: 'thakurgaon',
    name: 'Thakurgaon',
    nameBn: 'ঠাকুরগাঁও',
    division: 'Rangpur',
    lat: 26.0336,
    lng: 88.4616,
  },
  {
    slug: 'panchagarh',
    name: 'Panchagarh',
    nameBn: 'পঞ্চগড়',
    division: 'Rangpur',
    lat: 26.3411,
    lng: 88.5542,
  },
  {
    slug: 'nilphamari',
    name: 'Nilphamari',
    nameBn: 'নীলফামারী',
    division: 'Rangpur',
    lat: 25.931,
    lng: 88.856,
  },
  {
    slug: 'lalmonirhat',
    name: 'Lalmonirhat',
    nameBn: 'লালমনিরহাট',
    division: 'Rangpur',
    lat: 25.9923,
    lng: 89.2847,
  },
  {
    slug: 'kurigram',
    name: 'Kurigram',
    nameBn: 'কুড়িগ্রাম',
    division: 'Rangpur',
    lat: 25.8072,
    lng: 89.6295,
  },
  {
    slug: 'gaibandha',
    name: 'Gaibandha',
    nameBn: 'গাইবান্ধা',
    division: 'Rangpur',
    lat: 25.3288,
    lng: 89.5281,
  },
  // Mymensingh division
  {
    slug: 'mymensingh',
    name: 'Mymensingh',
    nameBn: 'ময়মনসিংহ',
    division: 'Mymensingh',
    lat: 24.7471,
    lng: 90.4203,
  },
  {
    slug: 'jamalpur',
    name: 'Jamalpur',
    nameBn: 'জামালপুর',
    division: 'Mymensingh',
    lat: 24.9375,
    lng: 89.9372,
  },
  {
    slug: 'sherpur',
    name: 'Sherpur',
    nameBn: 'শেরপুর',
    division: 'Mymensingh',
    lat: 25.0205,
    lng: 90.0153,
  },
  {
    slug: 'netrokona',
    name: 'Netrokona',
    nameBn: 'নেত্রকোনা',
    division: 'Mymensingh',
    lat: 24.8835,
    lng: 90.7279,
  },
];

export function findDistrict(slug: string): District | undefined {
  return DISTRICTS.find((d) => d.slug === slug);
}

/** Simple offline search over district names (Bangla or English). */
export function searchDistricts(query: string, limit = 8): District[] {
  const q = query.trim().toLowerCase();
  if (!q) return DISTRICTS.slice(0, limit);
  return DISTRICTS.filter(
    (d) => d.name.toLowerCase().includes(q) || d.nameBn.includes(q) || d.slug.includes(q),
  ).slice(0, limit);
}

/** Nearest district centre to a point (used to tag trips with an area for route fares). */
export function nearestDistrict(point: { lat: number; lng: number }): District {
  let best = DISTRICTS[0]!;
  let bestD = Infinity;
  for (const d of DISTRICTS) {
    const dist = (d.lat - point.lat) ** 2 + (d.lng - point.lng) ** 2;
    if (dist < bestD) {
      bestD = dist;
      best = d;
    }
  }
  return best;
}
