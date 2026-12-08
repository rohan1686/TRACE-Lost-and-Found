import type { LocalizedTextSnapshot, SupportedLocale } from "@/lib/types";

export const localeLabels: Record<SupportedLocale, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  te: "తెలుగు (Telugu)",
};

export type UiDictionary = {
  appTagline: string;
  reportLostTitle: string;
  reportFoundTitle: string;
  languageLabel: string;
  itemNameLabel: string;
  categoryLabel: string;
  colorLabel: string;
  brandLabel: string;
  descriptionLabel: string;
  marksLabel: string;
  locationLabel: string;
  campusZoneLabel: string;
  dateLabel: string;
  reporterNameLabel: string;
  emailLabel: string;
  phoneLabel: string;
  photoLabel: string;
  submitLost: string;
  submitFound: string;
  smartSearchPlaceholder: string;
  smartSearchButton: string;
  originalPreservedNote: string;
};

export const dictionaries: Record<SupportedLocale, UiDictionary> = {
  en: {
    appTagline: "Campus Lost & Found Desk",
    reportLostTitle: "Report a lost item",
    reportFoundTitle: "Log a found item",
    languageLabel: "Report language",
    itemNameLabel: "Item name",
    categoryLabel: "Category",
    colorLabel: "Color or finish",
    brandLabel: "Brand (optional)",
    descriptionLabel: "Description",
    marksLabel: "Distinguishing marks, scratches, stickers, or case details",
    locationLabel: "Specific spot or landmark",
    campusZoneLabel: "Campus zone",
    dateLabel: "Date",
    reporterNameLabel: "Your name",
    emailLabel: "University email",
    phoneLabel: "Phone (optional)",
    photoLabel: "Item photo (optional, analyzed for visible marks)",
    submitLost: "File lost report",
    submitFound: "Log found property",
    smartSearchPlaceholder: "Describe what you lost, e.g. 'black Apple laptop near Library West last week with chip on palm rest'",
    smartSearchButton: "Smart search",
    originalPreservedNote: "Your original description is preserved verbatim; English normalization is stored alongside it for matching.",
  },
  hi: {
    appTagline: "कैंपस खोया-पाया सहायता डेस्क",
    reportLostTitle: "खोई हुई वस्तु की रिपोर्ट दर्ज करें",
    reportFoundTitle: "मिली हुई वस्तु दर्ज करें",
    languageLabel: "रिपोर्ट भाषा",
    itemNameLabel: "वस्तु का नाम",
    categoryLabel: "श्रेणी",
    colorLabel: "रंग या फ़िनिश",
    brandLabel: "ब्रांड (वैकल्पिक)",
    descriptionLabel: "विवरण",
    marksLabel: "विशेष पहचान, खरोंच, स्टिकर या केस का विवरण",
    locationLabel: "स्थान या भवन",
    campusZoneLabel: "कैंपस क्षेत्र",
    dateLabel: "दिनांक",
    reporterNameLabel: "आपका नाम",
    emailLabel: "विश्वविद्यालय ईमेल",
    phoneLabel: "फ़ोन (वैकल्पिक)",
    photoLabel: "वस्तु की तस्वीर (वैकल्पिक)",
    submitLost: "खोई रिपोर्ट भेजें",
    submitFound: "मिली वस्तु दर्ज करें",
    smartSearchPlaceholder: "अपनी खोई हुई वस्तु का वर्णन करें, जैसे 'लाइब्रेरी वेस्ट के पास काला लैपटॉप'",
    smartSearchButton: "स्मार्ट खोज",
    originalPreservedNote: "आपका मूल विवरण सुरक्षित रखा जाएगा; मिलान के लिए अंग्रेज़ी सामान्यीकरण साथ में जोड़ा जाएगा।",
  },
  te: {
    appTagline: "క్యాంపస్ కోల్పోయిన & దొరికిన వస్తువుల డెస్క్",
    reportLostTitle: "కోల్పోయిన వస్తువు నివేదిక",
    reportFoundTitle: "దొరికిన వస్తువు నమోదు",
    languageLabel: "నివేదిక భాష",
    itemNameLabel: "వస్తువు పేరు",
    categoryLabel: "వర్గం",
    colorLabel: "రంగు",
    brandLabel: "బ్రాండ్ (ఐచ్ఛికం)",
    descriptionLabel: "వివరణ",
    marksLabel: "ప్రత్యేక గుర్తులు, గీతలు, స్టిక్కర్లు లేదా కేస్ వివరాలు",
    locationLabel: "ప్రదేశం లేదా భవనం",
    campusZoneLabel: "క్యాంపస్ జోన్",
    dateLabel: "తేదీ",
    reporterNameLabel: "మీ పేరు",
    emailLabel: "విశ్వవిద్యాలయ ఇమెయిల్",
    phoneLabel: "ఫోన్ (ఐచ్ఛికం)",
    photoLabel: "వస్తువు ఫోటో (ఐచ్ఛికం)",
    submitLost: "నివేదిక సమర్పించండి",
    submitFound: "దొరికిన వస్తువు నమోదు చేయండి",
    smartSearchPlaceholder: "మీరు కోల్పోయిన వస్తువును వివరించండి, ఉదా: 'లైబ్రరీ దగ్గర నల్ల బ్యాగ్'",
    smartSearchButton: "స్మార్ట్ శోధన",
    originalPreservedNote: "మీ అసలు వివరణ అలాగే భద్రపరచబడుతుంది; మ్యాచింగ్ కోసం ఆంగ్ల సాధారణీకరణ జత చేయబడుతుంది.",
  },
};

/**
 * Deterministic multilingual domain lexicon mapping Hindi and Telugu terms
 * (both native scripts and common romanized spellings) into canonical English
 * matching tokens without mutating the user's original text.
 */
const MULTILINGUAL_LEXICON: Array<[RegExp, string]> = [
  // Hindi Devanagari
  [/लैपटॉप|लैपटाप/g, "laptop"],
  [/मैकबुक/g, "macbook"],
  [/बैग|बस्ता|बैकपैक/g, "backpack bag"],
  [/बोतल|फ़्लास्क|फ्लास्क/g, "water bottle flask"],
  [/चाबी|चाबियाँ|चाबियां|की-फ़ॉब|कीफॉब/g, "keys key fob"],
  [/चश्मा|ऐनक/g, "glasses eyewear"],
  [/पहचान पत्र|आईडी|कार्ड/g, "student id card"],
  [/कैलकुलेटर/g, "calculator"],
  [/ईयरबड्स|एयरपॉड्स/g, "airpods earbuds"],
  [/छतरी|छाता/g, "umbrella"],
  [/स्काफ़|स्कार्फ़|मफलर/g, "scarf"],
  [/हेलमेट/g, "helmet"],
  [/नीला|नीली|नीले/g, "blue"],
  [/काला|काली|काले/g, "black"],
  [/सफ़ेद|सफेद/g, "white"],
  [/हरा|हरी|हरे/g, "sage green"],
  [/चाँदी|चांदी|सिल्वर/g, "silver"],
  [/खरोंच|निशान|चिप/g, "scratch chip mark"],
  [/दरार|टूटा|टूटी/g, "crack"],
  [/स्टिकर/g, "sticker"],
  [/केस|कवर/g, "case cover"],
  [/डेंट/g, "dent"],
  [/पुस्तकालय|लाइब्रेरी/g, "library"],
  [/इंजीनियरिंग/g, "engineering"],
  [/मनोरंजन|जिम/g, "recreation gym"],
  [/यूनियन/g, "union"],
  // Telugu script
  [/ల్యాప్‌టాప్|ల్యాప్టాప్/g, "laptop"],
  [/మ్యాక్‌బుక్/g, "macbook"],
  [/బ్యాగ్|బ్యాక్‌ప్యాక్/g, "backpack bag"],
  [/బాటిల్|సీసా|ఫ్లాస్క్/g, "water bottle flask"],
  [/తాళాలు|తాళం|చావి|ఫాబ్/g, "keys key fob"],
  [/కళ్ళద్దాలు|కళ్లద్దాలు/g, "glasses eyewear"],
  [/ఐడీ కార్డు|గుర్తింపు కార్డు|కార్డు/g, "student id card"],
  [/కాలిక్యులేటర్/g, "calculator"],
  [/ఇయర్‌బడ్స్|ఎయిర్‌పాడ్స్/g, "airpods earbuds"],
  [/గొడుగు/g, "umbrella"],
  [/స్కార్ఫ్/g, "scarf"],
  [/హెల్మెట్/g, "helmet"],
  [/నీలం|నీలి/g, "blue"],
  [/నలుపు|నల్ల/g, "black"],
  [/తెలుపు|తెల్ల/g, "white"],
  [/ఆకుపచ్చ/g, "sage green"],
  [/వెండి|సిల్వర్/g, "silver"],
  [/గీత|గీతలు|గుర్తు/g, "scratch mark"],
  [/పగులు|విరిగిన/g, "crack"],
  [/స్టిక్కర్/g, "sticker"],
  [/కేస్|కవర్/g, "case cover"],
  [/లైబ్రరీ|గ్రంథాలయం/g, "library"],
  [/ఇంజనీరింగ్/g, "engineering"],
  [/జిమ్/g, "recreation gym"],
  // Common Romanized Hindi/Telugu
  [/\b(kala|kaala|nallani|nalla)\b/gi, "black"],
  [/\b(neela|neeli|neelam)\b/gi, "blue"],
  [/\b(safed|thella|tellani)\b/gi, "white"],
  [/\b(chabi|chabiyan|taalam|thalalu)\b/gi, "keys"],
  [/\b(chashma|kalladdalu)\b/gi, "glasses"],
  [/\b(basta)\b/gi, "backpack"],
  [/\b(kharoch|geetha)\b/gi, "scratch"],
  [/\b(toota|pagulu)\b/gi, "crack"],
];

export function detectLocaleFromText(text: string): SupportedLocale {
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  return "en";
}

export function normalizeTextToEnglishTokens(text: string): string[] {
  let working = text.toLowerCase();
  for (const [pattern, replacement] of MULTILINGUAL_LEXICON) {
    working = working.replace(pattern, ` ${replacement} `);
  }
  const rawTokens = working
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
  return [...new Set(rawTokens)];
}

export function normalizePhraseToEnglish(text: string): string {
  let working = text.trim();
  for (const [pattern, replacement] of MULTILINGUAL_LEXICON) {
    working = working.replace(pattern, ` ${replacement} `);
  }
  return working.replace(/\s+/g, " ").trim();
}

export function buildLocalizedNormalization(
  input: LocalizedTextSnapshot,
  locale: SupportedLocale,
): {
  originalLanguage: SupportedLocale;
  originalText: LocalizedTextSnapshot;
  normalizedEnglish: LocalizedTextSnapshot & { tokens: string[] };
} {
  const originalText: LocalizedTextSnapshot = {
    itemName: input.itemName,
    description: input.description,
    marks: input.marks,
  };

  if (locale === "en") {
    const tokens = normalizeTextToEnglishTokens(
      `${input.itemName} ${input.description} ${input.marks}`,
    );
    return {
      originalLanguage: "en",
      originalText,
      normalizedEnglish: {
        ...originalText,
        tokens,
      },
    };
  }

  const normalizedItem = normalizePhraseToEnglish(input.itemName);
  const normalizedDesc = normalizePhraseToEnglish(input.description);
  const normalizedMarks = normalizePhraseToEnglish(input.marks);
  const tokens = normalizeTextToEnglishTokens(
    `${normalizedItem} ${normalizedDesc} ${normalizedMarks}`,
  );

  return {
    originalLanguage: locale,
    originalText,
    normalizedEnglish: {
      itemName: normalizedItem || input.itemName,
      description: normalizedDesc || input.description,
      marks: normalizedMarks || input.marks,
      tokens,
    },
  };
}
