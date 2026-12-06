/** Sector taxonomy: keys used in the DB + keywords used to infer interest from free text / CVs. */
export const SECTORS: Record<string, { label: string; keywords: string[] }> = {
  ai: { label: "AI / ML", keywords: ["ai", "ml", "machine learning", "deep learning", "llm", "nlp", "genai", "generative", "computer vision", "pytorch", "tensorflow", "data science"] },
  devtools: { label: "Dev tools", keywords: ["developer", "devtools", "api", "sdk", "open source", "infrastructure", "devops", "cloud", "kubernetes", "testing", "graphql"] },
  fintech: { label: "Fintech", keywords: ["fintech", "payments", "finance", "banking", "lending", "investing", "trading", "upi", "credit", "wealth", "stock"] },
  saas: { label: "B2B SaaS", keywords: ["saas", "b2b", "enterprise", "crm", "hr tech", "workflow", "productivity", "analytics"] },
  consumer: { label: "Consumer", keywords: ["consumer", "b2c", "social", "content", "creator", "media", "entertainment", "gaming", "audio", "video"] },
  commerce: { label: "Commerce", keywords: ["ecommerce", "e-commerce", "quick commerce", "retail", "marketplace", "d2c", "logistics", "supply chain"] },
  mobility: { label: "Mobility & EV", keywords: ["ev", "electric vehicle", "mobility", "automotive", "battery", "transport", "ride"] },
  climate: { label: "Climate", keywords: ["climate", "sustainability", "clean energy", "solar", "carbon", "renewable"] },
  spacetech: { label: "Space & deep tech", keywords: ["space", "aerospace", "satellite", "rocket", "robotics", "hardware", "deep tech", "drone", "semiconductor"] },
  edtech: { label: "Edtech", keywords: ["edtech", "education", "learning", "teaching", "students", "exam"] },
  health: { label: "Health", keywords: ["health", "healthtech", "fitness", "wellness", "medical", "biotech", "wearable"] },
  data: { label: "Data", keywords: ["data", "analytics", "data engineering", "etl", "sql", "warehouse", "bi"] },
  manufacturing: { label: "Manufacturing", keywords: ["manufacturing", "industrial", "factory", "procurement"] },
};

export const STAGES: Record<string, string> = {
  seed: "Seed",
  "series-a": "Series A",
  "series-b": "Series B",
  growth: "Growth (C+)",
  public: "Public",
  bootstrapped: "Bootstrapped",
};

/** Canonical school names. Key = canonical; values = aliases (lowercase). */
const SCHOOL_ALIASES: Record<string, string[]> = {
  "IIT Bombay": ["iit bombay", "iitb", "iit-b", "iit b", "indian institute of technology bombay", "indian institute of technology, bombay", "iit mumbai"],
  "IIT Delhi": ["iit delhi", "iitd", "iit-d", "indian institute of technology delhi", "indian institute of technology, delhi"],
  "IIT Madras": ["iit madras", "iitm", "iit-m", "indian institute of technology madras", "indian institute of technology, madras", "iit chennai"],
  "IIT Kanpur": ["iit kanpur", "iitk", "iit-k", "indian institute of technology kanpur", "indian institute of technology, kanpur"],
  "IIT Kharagpur": ["iit kharagpur", "iit kgp", "iitkgp", "iit-kgp", "indian institute of technology kharagpur", "indian institute of technology, kharagpur"],
  "IIT Roorkee": ["iit roorkee", "iitr", "iit-r", "indian institute of technology roorkee", "indian institute of technology, roorkee"],
  "IIT Guwahati": ["iit guwahati", "iitg", "indian institute of technology guwahati"],
  "IIT (BHU) Varanasi": ["iit bhu", "iit (bhu)", "iit varanasi", "iit (bhu) varanasi", "indian institute of technology (bhu)", "banaras hindu university"],
  "IIT Hyderabad": ["iit hyderabad", "iith", "indian institute of technology hyderabad"],
  "BITS Pilani": ["bits pilani", "bits", "birla institute of technology and science", "bits goa", "bits hyderabad", "bits pilani goa"],
  "IIM Ahmedabad": ["iim ahmedabad", "iima", "iim-a", "indian institute of management ahmedabad"],
  "IIM Bangalore": ["iim bangalore", "iimb", "iim-b", "indian institute of management bangalore"],
  "IIM Calcutta": ["iim calcutta", "iimc", "iim-c", "indian institute of management calcutta"],
  "ISB": ["isb", "indian school of business", "isb hyderabad"],
  "NIT Trichy": ["nit trichy", "nitt", "nit tiruchirappalli", "national institute of technology tiruchirappalli"],
  "NIT Surathkal": ["nit surathkal", "nitk", "nitk surathkal"],
  "IIIT Hyderabad": ["iiit hyderabad", "iiit-h", "iiith", "international institute of information technology hyderabad"],
  "IIIT Delhi": ["iiit delhi", "iiitd", "iiit-d"],
  "IIIT Bangalore": ["iiit bangalore", "iiitb", "iiit-b"],
  "Delhi Technological University": ["dtu", "delhi technological university", "delhi college of engineering", "dce"],
  "VIT": ["vit", "vit vellore", "vellore institute of technology"],
  "Manipal Institute of Technology": ["manipal", "mit manipal", "manipal institute of technology", "manipal university"],
  "Stanford University": ["stanford", "stanford university"],
  "IISc Bangalore": ["iisc", "iisc bangalore", "indian institute of science"],
  "Carnegie Mellon University": ["cmu", "carnegie mellon", "carnegie mellon university"],
  "ETH Zurich": ["eth zurich", "eth"],
  "NTU Singapore": ["ntu", "nanyang technological university", "ntu singapore"],
  "IIT Bhubaneswar": ["iit bhubaneswar", "iitbbs", "indian institute of technology bhubaneswar"],
  "IIIT Allahabad": ["iiit allahabad", "iiita", "iiit-a", "indian institute of information technology allahabad"],
  "MNNIT Allahabad": ["mnnit", "mnnit allahabad", "motilal nehru national institute of technology", "nit allahabad"],
  "AIIMS Delhi": ["aiims", "aiims delhi", "aiims new delhi", "all india institute of medical sciences"],
  "NMIMS Mumbai": ["nmims", "nmims mumbai", "narsee monjee institute of management studies"],
  "College of Engineering, Guindy": ["ceg", "ceg guindy", "college of engineering guindy", "college of engineering, guindy", "anna university"],
  "Harcourt Butler Technical University": ["hbtu", "hbti", "harcourt butler", "harcourt butler technical university"],
  "UC Berkeley": ["uc berkeley", "berkeley", "university of california, berkeley", "university of california berkeley"],
  "Princeton University": ["princeton", "princeton university"],
  "Purdue University": ["purdue", "purdue university"],
  "McGill University": ["mcgill", "mcgill university"],
  "The Wharton School": ["wharton", "the wharton school", "wharton school"],
};

/** Canonical company names (for "both ex-X" matches). */
const COMPANY_ALIASES: Record<string, string[]> = {
  Flipkart: ["flipkart", "flipkart internet"],
  Google: ["google", "google llc", "google india", "alphabet"],
  Microsoft: ["microsoft", "microsoft research", "msr", "microsoft india"],
  Amazon: ["amazon", "aws", "amazon web services", "amazon india"],
  Yahoo: ["yahoo", "yahoo!"],
  Zoho: ["zoho", "zoho corporation", "adventnet"],
  McKinsey: ["mckinsey", "mckinsey & company", "mckinsey and company"],
  "Goldman Sachs": ["goldman sachs", "goldman", "gs"],
  ISRO: ["isro", "indian space research organisation", "vssc"],
  Myntra: ["myntra"],
  Swiggy: ["swiggy"],
  Zomato: ["zomato"],
  Ola: ["ola", "ola cabs", "ani technologies"],
  Paytm: ["paytm", "one97"],
  Razorpay: ["razorpay"],
  "IBM Research": ["ibm research", "ibm"],
  ITC: ["itc", "itc limited"],
  Samsung: ["samsung", "samsung r&d", "samsung electronics"],
  Uber: ["uber"],
  Meta: ["meta", "facebook"],
  Deloitte: ["deloitte"],
  Schlumberger: ["schlumberger", "slb"],
};

function buildIndex(map: Record<string, string[]>) {
  const idx = new Map<string, string>();
  for (const [canon, aliases] of Object.entries(map)) {
    idx.set(canon.toLowerCase(), canon);
    for (const a of aliases) idx.set(a, canon);
  }
  return idx;
}
const schoolIdx = buildIndex(SCHOOL_ALIASES);
const companyIdx = buildIndex(COMPANY_ALIASES);

const clean = (s: string) =>
  s.toLowerCase().replace(/[.,()]/g, " ").replace(/\s+/g, " ").trim();

function canon(idx: Map<string, string>, raw: string): string {
  const c = clean(raw);
  if (idx.has(c)) return idx.get(c)!;
  // longest alias contained in the string ("B.Tech, IIT Bombay (2019)")
  let best: string | null = null;
  let bestLen = 0;
  for (const [alias, name] of idx) {
    if (alias.length < 3) continue;
    const re = new RegExp(`(^|\\s)${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`);
    if (alias.length > bestLen && re.test(c)) {
      best = name;
      bestLen = alias.length;
    }
  }
  return best ?? raw.trim();
}

export const canonSchool = (raw: string) => canon(schoolIdx, raw);
export const canonCompany = (raw: string) => canon(companyIdx, raw);

/** School "family" so IIT X ↔ IIT Y earns a weaker but real overlap. */
export function schoolFamily(school: string): string | null {
  if (/^IIT\b/.test(school)) return "IIT";
  if (/^IIM\b/.test(school)) return "IIM";
  if (/^NIT\b/.test(school)) return "NIT";
  if (/^IIIT\b/.test(school)) return "IIIT";
  if (/^BITS\b/.test(school)) return "BITS";
  return null;
}

/** Infer sector keys from arbitrary text (skills, interests, CV). */
export function inferSectors(texts: string[]): string[] {
  const blob = ` ${texts.join(" ").toLowerCase()} `;
  const out: string[] = [];
  for (const [key, { keywords }] of Object.entries(SECTORS)) {
    if (keywords.some((k) => blob.includes(` ${k} `) || blob.includes(` ${k},`) || blob.includes(` ${k}.`)))
      out.push(key);
  }
  return out;
}

export const CITIES = ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Chennai", "Pune", "Remote"];

export function canonCity(raw: string): string {
  const c = raw.toLowerCase();
  if (/bangalore|bengaluru/.test(c)) return "Bengaluru";
  if (/mumbai|bombay|navi mumbai|thane/.test(c)) return "Mumbai";
  if (/delhi|gurgaon|gurugram|noida|ncr/.test(c)) return "Delhi NCR";
  if (/hyderabad|secunderabad/.test(c)) return "Hyderabad";
  if (/chennai|madras/.test(c)) return "Chennai";
  if (/pune/.test(c)) return "Pune";
  return raw.trim();
}
