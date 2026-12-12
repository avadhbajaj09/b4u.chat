/**
 * IATA airport code & canonical city resolver for Guruji Travel.
 * Maps common Canadian, Indian, Middle Eastern, UK/European, US, and resort cities
 * (plus direct 3-letter IATA codes) to standardized city names and airport codes.
 */

export interface AirportResolution {
  city: string;
  code: string;
}

interface AirportEntry {
  city: string;
  code: string;
  aliases: readonly string[];
}

const AIRPORT_DIRECTORY: readonly AirportEntry[] = [
  // Canada
  { city: 'Toronto', code: 'YYZ', aliases: ['toronto', 'yyz', 'pearson', 'brampton', 'mississauga', 'gta', 'टोरंटो', 'ਟੋਰਾਂਟੋ'] },
  { city: 'Vancouver', code: 'YVR', aliases: ['vancouver', 'yvr', 'surrey', 'burnaby', 'richmond', 'वैंकूवर', 'ਵੈਨਕੂਵਰ'] },
  { city: 'Calgary', code: 'YYC', aliases: ['calgary', 'yyc', 'कैलगरी', 'ਕੈਲਗਰੀ'] },
  { city: 'Edmonton', code: 'YEG', aliases: ['edmonton', 'yeg', 'एडमोंटन', 'ਐਡਮਿੰਟਨ'] },
  { city: 'Montreal', code: 'YUL', aliases: ['montreal', 'yul', 'मॉन्ट्रियल'] },
  { city: 'Ottawa', code: 'YOW', aliases: ['ottawa', 'yow'] },
  { city: 'Winnipeg', code: 'YWG', aliases: ['winnipeg', 'ywg'] },
  { city: 'Halifax', code: 'YHZ', aliases: ['halifax', 'yhz'] },
  { city: 'Abbotsford', code: 'YXX', aliases: ['abbotsford', 'yxx'] },
  { city: 'Saskatoon', code: 'YXE', aliases: ['saskatoon', 'yxe'] },
  { city: 'Regina', code: 'YQR', aliases: ['regina', 'yqr'] },
  { city: 'Victoria', code: 'YYJ', aliases: ['victoria', 'yyj'] },
  { city: 'Kelowna', code: 'YLW', aliases: ['kelowna', 'ylw'] },
  { city: 'Hamilton', code: 'YHM', aliases: ['hamilton', 'yhm'] },

  // India
  { city: 'Delhi', code: 'DEL', aliases: ['delhi', 'new delhi', 'del', 'igi', 'दिल्ली', 'ਦਿੱਲੀ', 'newdelhi'] },
  { city: 'Amritsar', code: 'ATQ', aliases: ['amritsar', 'atq', 'jalandhar', 'अमृतसर', 'ਅੰਮ੍ਰਿਤਸਰ', 'जालंधर', 'ਜਲੰਧਰ'] },
  { city: 'Chandigarh', code: 'IXC', aliases: ['chandigarh', 'ixc', 'mohali', 'ludhiana', 'चंडीगढ़', 'ਚੰਡੀਗੜ੍ਹ', 'लुधियाना', 'ਲੁਧਿਆਣਾ'] },
  { city: 'Mumbai', code: 'BOM', aliases: ['mumbai', 'bombay', 'bom', 'मुंबई', 'ਮੁੰਬਈ'] },
  { city: 'Ahmedabad', code: 'AMD', aliases: ['ahmedabad', 'amd', 'अहमदाबाद'] },
  { city: 'Bengaluru', code: 'BLR', aliases: ['bengaluru', 'bangalore', 'blr', 'बेंगलुरु'] },
  { city: 'Hyderabad', code: 'HYD', aliases: ['hyderabad', 'hyd', 'हैदराबाद'] },
  { city: 'Chennai', code: 'MAA', aliases: ['chennai', 'madras', 'maa'] },
  { city: 'Kolkata', code: 'CCU', aliases: ['kolkata', 'calcutta', 'ccu'] },
  { city: 'Kochi', code: 'COK', aliases: ['kochi', 'cochin', 'cok'] },
  { city: 'Jaipur', code: 'JAI', aliases: ['jaipur', 'jai', 'जयपुर'] },
  { city: 'Goa', code: 'GOI', aliases: ['goa', 'goi', 'mopa', 'gox', 'गोवा'] },
  { city: 'Indore', code: 'IDR', aliases: ['indore', 'idr', 'इंदौर'] },
  { city: 'Pune', code: 'PNQ', aliases: ['pune', 'pnq'] },
  { city: 'Lucknow', code: 'LKO', aliases: ['lucknow', 'lko'] },
  { city: 'Srinagar', code: 'SXR', aliases: ['srinagar', 'sxr'] },
  { city: 'Jammu', code: 'IXJ', aliases: ['jammu', 'ixj'] },
  { city: 'Patna', code: 'PAT', aliases: ['patna', 'pat'] },
  { city: 'Bhopal', code: 'BHO', aliases: ['bhopal', 'bho'] },
  { city: 'Surat', code: 'STV', aliases: ['surat', 'stv'] },
  { city: 'Vadodara', code: 'BDQ', aliases: ['vadodara', 'baroda', 'bdq'] },

  // Middle East & Hubs
  { city: 'Dubai', code: 'DXB', aliases: ['dubai', 'dxb', 'दुबई', 'ਦੁਬਈ'] },
  { city: 'Abu Dhabi', code: 'AUH', aliases: ['abu dhabi', 'abudhabi', 'auh'] },
  { city: 'Doha', code: 'DOH', aliases: ['doha', 'doh'] },
  { city: 'Sharjah', code: 'SHJ', aliases: ['sharjah', 'shj'] },

  // UK & Europe
  { city: 'London', code: 'LHR', aliases: ['london', 'lhr', 'heathrow', 'gatwick', 'lgw', 'uk'] },
  { city: 'Frankfurt', code: 'FRA', aliases: ['frankfurt', 'fra'] },
  { city: 'Paris', code: 'CDG', aliases: ['paris', 'cdg'] },
  { city: 'Amsterdam', code: 'AMS', aliases: ['amsterdam', 'ams'] },
  { city: 'Zurich', code: 'ZRH', aliases: ['zurich', 'zrh'] },
  { city: 'Rome', code: 'FCO', aliases: ['rome', 'fco'] },
  { city: 'Istanbul', code: 'IST', aliases: ['istanbul', 'ist'] },

  // USA
  { city: 'New York', code: 'JFK', aliases: ['new york', 'nyc', 'jfk', 'newark', 'ewr'] },
  { city: 'Chicago', code: 'ORD', aliases: ['chicago', 'ord'] },
  { city: 'San Francisco', code: 'SFO', aliases: ['san francisco', 'sfo'] },
  { city: 'Los Angeles', code: 'LAX', aliases: ['los angeles', 'lax'] },
  { city: 'Seattle', code: 'SEA', aliases: ['seattle', 'sea'] },
  { city: 'Miami', code: 'MIA', aliases: ['miami', 'mia'] },
  { city: 'Las Vegas', code: 'LAS', aliases: ['las vegas', 'las'] },
  { city: 'Dallas', code: 'DFW', aliases: ['dallas', 'dfw'] },

  // Popular Holiday / Resort Destinations
  { city: 'Cancun', code: 'CUN', aliases: ['cancun', 'cun'] },
  { city: 'Punta Cana', code: 'PUJ', aliases: ['punta cana', 'puj'] },
  { city: 'Varadero', code: 'VRA', aliases: ['varadero', 'vra'] },
  { city: 'Montego Bay', code: 'MBJ', aliases: ['montego bay', 'jamaica', 'mbj'] },
  { city: 'Nassau', code: 'NAS', aliases: ['nassau', 'bahamas', 'nas'] },
  { city: 'Singapore', code: 'SIN', aliases: ['singapore', 'sin'] },
  { city: 'Bangkok', code: 'BKK', aliases: ['bangkok', 'thailand', 'bkk'] },
  { city: 'Bali', code: 'DPS', aliases: ['bali', 'denpasar', 'dps'] },
  { city: 'Maldives', code: 'MLE', aliases: ['maldives', 'male', 'mle'] },
  { city: 'Sydney', code: 'SYD', aliases: ['sydney', 'syd'] },
  { city: 'Melbourne', code: 'MEL', aliases: ['melbourne', 'mel'] },
  { city: 'Auckland', code: 'AKL', aliases: ['auckland', 'akl'] },
];

const BY_CODE = new Map<string, AirportEntry>();
const BY_ALIAS = new Map<string, AirportEntry>();

for (const entry of AIRPORT_DIRECTORY) {
  BY_CODE.set(entry.code, entry);
  BY_ALIAS.set(entry.city.toLowerCase(), entry);
  for (const alias of entry.aliases) {
    BY_ALIAS.set(alias.toLowerCase(), entry);
  }
}

/**
 * Resolve a free-form city name or airport string (e.g. "Toronto", "Toronto YYZ",
 * "DEL", "New Delhi (DEL)", "अमृतसर") into its canonical city name and 3-letter IATA code.
 */
export function resolveAirport(input?: string | null): AirportResolution | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();

  // 1) Direct exact match on alias or city
  const direct = BY_ALIAS.get(lower);
  if (direct) return { city: direct.city, code: direct.code };

  // 2) Explicit 3-letter uppercase IATA code in parentheses or standalone (e.g. "Toronto (YYZ)" or "YYZ")
  const parenCode = /\(([A-Z]{3})\)/.exec(trimmed);
  if (parenCode) {
    const found = BY_CODE.get(parenCode[1]);
    if (found) return { city: found.city, code: found.code };
    const cleanCity = trimmed.replace(/\s*\([A-Z]{3}\)\s*/, '').trim() || parenCode[1];
    return { city: cleanCity, code: parenCode[1] };
  }

  const tokenCode = /\b([A-Z]{3})\b/.exec(trimmed);
  if (tokenCode) {
    const found = BY_CODE.get(tokenCode[1]);
    if (found) return { city: found.city, code: found.code };
  }

  // 3) Substring match against known aliases (longest alias first to prefer "new delhi" over "delhi")
  for (const entry of AIRPORT_DIRECTORY) {
    for (const alias of entry.aliases) {
      if (alias.length <= 3) {
        if (new RegExp(`(?:^|\\b)${alias}(?:\\b|$)`, 'iu').test(lower)) {
          return { city: entry.city, code: entry.code };
        }
      } else if (lower.includes(alias)) {
        return { city: entry.city, code: entry.code };
      }
    }
  }

  return null;
}

/**
 * Format a city + IATA code cleanly (e.g. "Toronto (YYZ)").
 */
export function formatCityWithAirportCode(city?: string | null, code?: string | null): string {
  const resolved = resolveAirport(city) ?? resolveAirport(code);
  const finalCity = city?.trim() || resolved?.city || '';
  const finalCode = code?.trim().toUpperCase() || resolved?.code || '';

  if (finalCity && finalCode) {
    if (finalCity.toUpperCase().includes(`(${finalCode})`)) return finalCity;
    return `${finalCity} (${finalCode})`;
  }
  return finalCity || finalCode || '';
}

/**
 * Format a full route string with IATA codes (e.g. "Toronto (YYZ) → Amritsar (ATQ)").
 */
export function formatRouteWithAirports(args: {
  origin?: string | null;
  originCode?: string | null;
  destination?: string | null;
  destinationCode?: string | null;
}): string {
  const from = formatCityWithAirportCode(args.origin, args.originCode);
  const to = formatCityWithAirportCode(args.destination, args.destinationCode);
  if (from && to) return `${from} → ${to}`;
  return to || from || 'Not specified';
}

/**
 * Extract traveller count from natural language (English / Hinglish / Roman Punjabi)
 * only when explicitly mentioned. Never invents a count.
 */
export function extractTravellersFromText(text?: string | null): string | null {
  if (!text) return null;
  const match =
    /\b(\d{1,2})\s*(?:adults?|passengers?|travellers?|travelers?|people|persons?|pax|tickets?|log|jaane|jane|bande|members?)\b/i.exec(
      text,
    ) ||
    /\b(?:for|layi|ke liye)\s+(\d{1,2})\s*(?:adults?|passengers?|people|pax|log|jaane|jane)?\b/i.exec(text);

  if (match) {
    const count = Number(match[1]);
    if (count >= 1 && count <= 50) {
      return `${count}`;
    }
  }
  if (/\b(family of\s+(\d{1,2}))\b/i.test(text)) {
    const fam = /\bfamily of\s+(\d{1,2})\b/i.exec(text);
    if (fam) return `${fam[1]} (family)`;
  }
  return null;
}
