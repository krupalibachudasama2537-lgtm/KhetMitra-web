/**
 * Disease info for the Crop Doctor model (trained on PlantVillage: tomato, potato, maize, capsicum).
 *
 * The model outputs a class name such as "Tomato___Late_blight". findLeafDisease() matches that name
 * by crop + keyword (ignoring case, spaces and punctuation), so small naming differences between
 * dataset versions still work.
 *
 * Advice is general good practice. It never gives exact doses: the product label decides the dose and
 * waiting period, and the farmer is told to confirm with the local KVK / agriculture officer.
 */
import type { DiseaseDiagnosis, LanguageCode, Localized, Status } from '@/data/types'

interface LeafDisease {
  /** lower-case crop prefix of the class name: tomato | potato | corn | pepper */
  prefix: string
  /** keyword that must appear in the normalised class name */
  keyword: string
  crop: string // glossary crop name
  id: string
  disease: Localized
  severity: Status
  steps: Localized[]
}

/* ---------- steps shared by several diseases ---------- */

const FOLLOW_LABEL: Localized = {
  en: 'Use any spray exactly as the product label says (dose and waiting period). Ask your KVK or agriculture officer if unsure.',
  hi: 'कोई भी दवा लेबल पर लिखी मात्रा और प्रतीक्षा अवधि के अनुसार ही छिड़कें। संदेह हो तो KVK या कृषि अधिकारी से पूछें।',
  gu: 'કોઈ પણ દવા લેબલ પર લખેલા પ્રમાણ અને રાહ જોવાના સમય મુજબ જ છાંટો. શંકા હોય તો KVK કે ખેતી અધિકારીને પૂછો.',
}
const NO_OVERHEAD: Localized = {
  en: 'Avoid overhead irrigation. Water at the base of the plant in the morning.',
  hi: 'ऊपर से सिंचाई न करें। सुबह पौधे की जड़ के पास पानी दें।',
  gu: 'ઉપરથી પિયત ન આપો. સવારે છોડના મૂળ પાસે પાણી આપો.',
}
const REMOVE_LEAVES: Localized = {
  en: 'Pick off and destroy the badly infected leaves today. Do not leave them in the field.',
  hi: 'आज ही ज़्यादा संक्रमित पत्तियाँ तोड़कर नष्ट करें। उन्हें खेत में न छोड़ें।',
  gu: 'આજે જ વધુ રોગવાળાં પાન તોડીને નાશ કરો. તેમને ખેતરમાં ન છોડો.',
}
const ROTATE: Localized = {
  en: 'Rotate crops next season and clear old crop residue after harvest.',
  hi: 'अगले मौसम में फसल चक्र अपनाएँ और कटाई के बाद पुराने अवशेष हटा दें।',
  gu: 'આવતી સિઝનમાં પાક ફેરબદલી કરો અને કાપણી પછી જૂના અવશેષો દૂર કરો.',
}
const FUNGICIDE: Localized = {
  en: 'If spots keep spreading, spray a fungicide recommended for this crop (for example mancozeb or chlorothalonil).',
  hi: 'धब्बे बढ़ते रहें तो इस फसल के लिए अनुशंसित फफूंदनाशक (जैसे मैनकोज़ेब या क्लोरोथैलोनिल) छिड़कें।',
  gu: 'ડાઘ વધતા રહે તો આ પાક માટે ભલામણ કરેલી ફૂગનાશક દવા (જેમ કે મેન્કોઝેબ કે ક્લોરોથેલોનિલ) છાંટો.',
}
const COPPER: Localized = {
  en: 'Spray a copper-based product (such as copper oxychloride) on the plants.',
  hi: 'पौधों पर कॉपर-आधारित दवा (जैसे कॉपर ऑक्सीक्लोराइड) छिड़कें।',
  gu: 'છોડ પર કોપર આધારિત દવા (જેમ કે કોપર ઓક્સીક્લોરાઇડ) છાંટો.',
}
const HEALTHY_STEPS: Localized[] = [
  {
    en: 'No disease found on this leaf. Keep checking the plants every few days.',
    hi: 'इस पत्ती में कोई रोग नहीं मिला। हर कुछ दिन में पौधों की जाँच करते रहें।',
    gu: 'આ પાનમાં કોઈ રોગ મળ્યો નથી. દર થોડા દિવસે છોડની તપાસ કરતા રહો.',
  },
  NO_OVERHEAD,
  {
    en: 'Keep the field free of weeds and old crop residue.',
    hi: 'खेत को खरपतवार और पुराने फसल अवशेषों से साफ रखें।',
    gu: 'ખેતરને નીંદણ અને જૂના પાકના અવશેષોથી સાફ રાખો.',
  },
]

const HEALTHY_NAME: Localized = { en: 'Healthy leaf', hi: 'स्वस्थ पत्ती', gu: 'સ્વસ્થ પાન' }

const EARLY_BLIGHT_NAME: Localized = {
  en: 'Early blight (Alternaria)',
  hi: 'अगेती झुलसा (अल्टरनेरिया)',
  gu: 'વહેલો સુકારો (અલ્ટરનેરિયા)',
}
const LATE_BLIGHT_NAME: Localized = {
  en: 'Late blight (Phytophthora)',
  hi: 'पछेती झुलसा (फाइटोफ्थोरा)',
  gu: 'મોડો સુકારો (ફાયટોફથોરા)',
}
const BACTERIAL_SPOT_NAME: Localized = {
  en: 'Bacterial spot (Xanthomonas)',
  hi: 'जीवाणु धब्बा रोग (ज़ैंथोमोनास)',
  gu: 'બેક્ટેરિયલ ડાઘ રોગ (ઝેન્થોમોનાસ)',
}

const EARLY_BLIGHT_STEPS: Localized[] = [REMOVE_LEAVES, FUNGICIDE, NO_OVERHEAD, FOLLOW_LABEL]
const BACTERIAL_SPOT_STEPS: Localized[] = [
  {
    en: 'Remove and destroy badly spotted leaves. Do not work in the field while plants are wet.',
    hi: 'ज़्यादा धब्बे वाली पत्तियाँ तोड़कर नष्ट करें। पौधे गीले हों तो खेत में काम न करें।',
    gu: 'વધુ ડાઘવાળાં પાન તોડીને નાશ કરો. છોડ ભીના હોય ત્યારે ખેતરમાં કામ ન કરો.',
  },
  COPPER,
  NO_OVERHEAD,
  {
    en: 'Use disease-free seed or seedlings next season.',
    hi: 'अगले मौसम में रोगमुक्त बीज या पौध का उपयोग करें।',
    gu: 'આવતી સિઝનમાં રોગમુક્ત બીજ કે ધરુનો ઉપયોગ કરો.',
  },
  FOLLOW_LABEL,
]
const LATE_BLIGHT_STEPS: Localized[] = [
  {
    en: 'Act today: this disease spreads very fast in cool, cloudy, humid weather. Remove infected plants or leaves and bury or burn them away from the field.',
    hi: 'आज ही कार्रवाई करें: ठंडे, बादल वाले, नमी भरे मौसम में यह रोग बहुत तेज़ी से फैलता है। संक्रमित पौधे या पत्तियाँ हटाकर खेत से दूर गाड़ दें या जला दें।',
    gu: 'આજે જ પગલાં લો: ઠંડા, વાદળછાયા, ભેજવાળા હવામાનમાં આ રોગ બહુ ઝડપથી ફેલાય છે. રોગવાળા છોડ કે પાન કાઢીને ખેતરથી દૂર દાટી કે બાળી દો.',
  },
  {
    en: 'Spray a fungicide recommended for late blight on the healthy plants around, before the next rain.',
    hi: 'आसपास के स्वस्थ पौधों पर अगली बारिश से पहले पछेती झुलसा के लिए अनुशंसित फफूंदनाशक छिड़कें।',
    gu: 'આસપાસના સ્વસ્થ છોડ પર આગલા વરસાદ પહેલાં મોડા સુકારા માટે ભલામણ કરેલી ફૂગનાશક દવા છાંટો.',
  },
  {
    en: 'Do not irrigate in the evening. Keep leaves as dry as possible.',
    hi: 'शाम को सिंचाई न करें। पत्तियों को जितना हो सके सूखा रखें।',
    gu: 'સાંજે પિયત ન આપો. પાનને બને તેટલાં સૂકાં રાખો.',
  },
  FOLLOW_LABEL,
]

/* ---------- the table ---------- */

export const LEAF_DISEASES: LeafDisease[] = [
  /* tomato */
  { prefix: 'tomato', keyword: 'bacterialspot', crop: 'Tomato', id: 'tomato-bacterial-spot', disease: BACTERIAL_SPOT_NAME, severity: 'warn', steps: BACTERIAL_SPOT_STEPS },
  { prefix: 'tomato', keyword: 'earlyblight', crop: 'Tomato', id: 'tomato-early-blight', disease: EARLY_BLIGHT_NAME, severity: 'warn', steps: EARLY_BLIGHT_STEPS },
  { prefix: 'tomato', keyword: 'lateblight', crop: 'Tomato', id: 'tomato-late-blight', disease: LATE_BLIGHT_NAME, severity: 'crit', steps: LATE_BLIGHT_STEPS },
  {
    prefix: 'tomato',
    keyword: 'leafmold',
    crop: 'Tomato',
    id: 'tomato-leaf-mold',
    disease: { en: 'Leaf mold', hi: 'पत्ती का फफूंद (लीफ मोल्ड)', gu: 'પાનનો ફૂગ (લીફ મોલ્ડ)' },
    severity: 'warn',
    steps: [
      {
        en: 'Improve air flow: prune the lower leaves and avoid crowding the plants.',
        hi: 'हवा का संचार बढ़ाएँ: नीचे की पत्तियाँ छाँटें और पौधों को घना न रखें।',
        gu: 'હવાની અવરજવર વધારો: નીચેનાં પાન કાપો અને છોડ ગીચ ન રાખો.',
      },
      {
        en: 'Reduce humidity. Do not wet the leaves when watering.',
        hi: 'नमी कम करें। सिंचाई करते समय पत्तियों को गीला न करें।',
        gu: 'ભેજ ઘટાડો. પિયત વખતે પાન ભીનાં ન કરો.',
      },
      FUNGICIDE,
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'tomato',
    keyword: 'septoria',
    crop: 'Tomato',
    id: 'tomato-septoria',
    disease: { en: 'Septoria leaf spot', hi: 'सेप्टोरिया पत्ती धब्बा', gu: 'સેપ્ટોરિયા પાનના ડાઘ' },
    severity: 'warn',
    steps: [
      REMOVE_LEAVES,
      {
        en: 'Mulch the soil so rain and water do not splash soil onto the leaves.',
        hi: 'मिट्टी पर मल्च बिछाएँ ताकि बारिश या सिंचाई से मिट्टी पत्तियों पर न उछले।',
        gu: 'જમીન પર મલ્ચ પાથરો જેથી વરસાદ કે પિયતથી માટી પાન પર ન ઉડે.',
      },
      FUNGICIDE,
      ROTATE,
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'tomato',
    keyword: 'spidermite',
    crop: 'Tomato',
    id: 'tomato-spider-mite',
    disease: { en: 'Spider mite damage', hi: 'लाल मकड़ी (स्पाइडर माइट) का प्रकोप', gu: 'કરોળિયા (સ્પાઇડર માઇટ) નો ઉપદ્રવ' },
    severity: 'warn',
    steps: [
      {
        en: 'Look at the underside of the leaves for tiny mites and fine webs. Remove badly infested leaves.',
        hi: 'पत्तियों के नीचे की तरफ छोटे कीट और महीन जाल देखें। ज़्यादा प्रभावित पत्तियाँ हटा दें।',
        gu: 'પાનની નીચેની બાજુ નાની જીવાત અને બારીક જાળાં જુઓ. વધુ અસરવાળાં પાન કાઢી નાખો.',
      },
      {
        en: 'Spray neem oil or a miticide recommended for this crop, covering the underside of the leaves.',
        hi: 'नीम का तेल या इस फसल के लिए अनुशंसित माइटनाशक छिड़कें, पत्तियों के नीचे की तरफ भी।',
        gu: 'લીમડાનું તેલ કે આ પાક માટે ભલામણ કરેલી માઇટનાશક દવા છાંટો, પાનની નીચેની બાજુ પણ.',
      },
      {
        en: 'Mites like hot, dry, dusty weather. Keep irrigation regular so plants are not stressed.',
        hi: 'कीट गर्म, सूखे और धूल भरे मौसम में बढ़ते हैं। सिंचाई नियमित रखें ताकि पौधे तनाव में न आएँ।',
        gu: 'જીવાત ગરમ, સૂકા અને ધૂળિયા હવામાનમાં વધે છે. પિયત નિયમિત રાખો જેથી છોડ તાણમાં ન આવે.',
      },
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'tomato',
    keyword: 'targetspot',
    crop: 'Tomato',
    id: 'tomato-target-spot',
    disease: { en: 'Target spot', hi: 'टारगेट स्पॉट (गोल छल्लेदार धब्बे)', gu: 'ટાર્ગેટ સ્પોટ (ગોળ કુંડાળાવાળા ડાઘ)' },
    severity: 'warn',
    steps: [
      REMOVE_LEAVES,
      {
        en: 'Give plants more space so air can move between them.',
        hi: 'पौधों के बीच ज़्यादा जगह रखें ताकि हवा आ-जा सके।',
        gu: 'છોડ વચ્ચે વધુ જગ્યા રાખો જેથી હવા અવરજવર કરી શકે.',
      },
      FUNGICIDE,
      NO_OVERHEAD,
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'tomato',
    keyword: 'yellowleafcurl',
    crop: 'Tomato',
    id: 'tomato-yellow-leaf-curl',
    disease: {
      en: 'Tomato yellow leaf curl virus',
      hi: 'टमाटर पीला पत्ती मरोड़ विषाणु',
      gu: 'ટામેટાંનો પીળો પાન કોકડવા વાઇરસ',
    },
    severity: 'crit',
    steps: [
      {
        en: 'There is no cure. Uproot and destroy infected plants early so the virus does not spread.',
        hi: 'इसका कोई इलाज नहीं है। संक्रमित पौधों को जल्दी उखाड़कर नष्ट करें ताकि विषाणु न फैले।',
        gu: 'આનો કોઈ ઈલાજ નથી. રોગવાળા છોડ વહેલા ઉખેડીને નાશ કરો જેથી વાઇરસ ન ફેલાય.',
      },
      {
        en: 'The virus is spread by whiteflies. Put up yellow sticky traps and spray neem oil or an insecticide recommended for whitefly.',
        hi: 'यह विषाणु सफेद मक्खी से फैलता है। पीले चिपचिपे जाल लगाएँ और नीम का तेल या सफेद मक्खी के लिए अनुशंसित कीटनाशक छिड़कें।',
        gu: 'આ વાઇરસ સફેદ માખીથી ફેલાય છે. પીળા ચીકણા ટ્રેપ લગાવો અને લીમડાનું તેલ કે સફેદ માખી માટે ભલામણ કરેલી દવા છાંટો.',
      },
      {
        en: 'Next season use virus-free seedlings (covered with a net in the nursery) and resistant varieties.',
        hi: 'अगले मौसम में विषाणु-मुक्त पौध (नर्सरी में जाली से ढकी) और प्रतिरोधी किस्में लगाएँ।',
        gu: 'આવતી સિઝનમાં વાઇરસમુક્ત ધરુ (નર્સરીમાં જાળીથી ઢાંકેલું) અને પ્રતિકારક જાતો વાપરો.',
      },
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'tomato',
    keyword: 'mosaic',
    crop: 'Tomato',
    id: 'tomato-mosaic',
    disease: { en: 'Tomato mosaic virus', hi: 'टमाटर मोज़ेक विषाणु', gu: 'ટામેટાંનો મોઝેક વાઇરસ' },
    severity: 'crit',
    steps: [
      {
        en: 'There is no cure. Remove and destroy infected plants.',
        hi: 'इसका कोई इलाज नहीं है। संक्रमित पौधे हटाकर नष्ट करें।',
        gu: 'આનો કોઈ ઈલાજ નથી. રોગવાળા છોડ કાઢીને નાશ કરો.',
      },
      {
        en: 'The virus spreads by touch. Wash your hands and tools with soap after touching infected plants.',
        hi: 'यह विषाणु छूने से फैलता है। संक्रमित पौधों को छूने के बाद हाथ और औज़ार साबुन से धोएँ।',
        gu: 'આ વાઇરસ સ્પર્શથી ફેલાય છે. રોગવાળા છોડને અડક્યા પછી હાથ અને સાધનો સાબુથી ધોવો.',
      },
      {
        en: 'Use clean, disease-free seed and rotate crops next season.',
        hi: 'साफ, रोगमुक्त बीज का उपयोग करें और अगले मौसम में फसल चक्र अपनाएँ।',
        gu: 'સાફ, રોગમુક્ત બીજ વાપરો અને આવતી સિઝનમાં પાક ફેરબદલી કરો.',
      },
    ],
  },
  { prefix: 'tomato', keyword: 'healthy', crop: 'Tomato', id: 'tomato-healthy', disease: HEALTHY_NAME, severity: 'ok', steps: HEALTHY_STEPS },

  /* potato */
  { prefix: 'potato', keyword: 'earlyblight', crop: 'Potato', id: 'potato-early-blight', disease: EARLY_BLIGHT_NAME, severity: 'warn', steps: EARLY_BLIGHT_STEPS },
  {
    prefix: 'potato',
    keyword: 'lateblight',
    crop: 'Potato',
    id: 'potato-late-blight',
    disease: LATE_BLIGHT_NAME,
    severity: 'crit',
    steps: [
      ...LATE_BLIGHT_STEPS.slice(0, 3),
      {
        en: 'Earth up the soil around the plants so tubers stay covered and do not get infected.',
        hi: 'पौधों के चारों ओर मिट्टी चढ़ाएँ ताकि कंद ढके रहें और संक्रमित न हों।',
        gu: 'છોડ ફરતે માટી ચડાવો જેથી કંદ ઢંકાયેલા રહે અને રોગ ન લાગે.',
      },
      FOLLOW_LABEL,
    ],
  },
  { prefix: 'potato', keyword: 'healthy', crop: 'Potato', id: 'potato-healthy', disease: HEALTHY_NAME, severity: 'ok', steps: HEALTHY_STEPS },

  /* maize (PlantVillage calls it corn) */
  {
    prefix: 'corn',
    keyword: 'cercospora',
    crop: 'Maize',
    id: 'maize-gray-leaf-spot',
    disease: { en: 'Gray leaf spot (Cercospora)', hi: 'ग्रे लीफ स्पॉट (सरकोस्पोरा)', gu: 'ગ્રે લીફ સ્પોટ (સર્કોસ્પોરા)' },
    severity: 'warn',
    steps: [
      {
        en: 'If only a few plants are affected, remove the heavily infected lower leaves.',
        hi: 'यदि कुछ ही पौधे प्रभावित हैं तो नीचे की ज़्यादा संक्रमित पत्तियाँ हटा दें।',
        gu: 'ફક્ત થોડા છોડ અસરગ્રસ્ત હોય તો નીચેનાં વધુ રોગવાળાં પાન કાઢી નાખો.',
      },
      FUNGICIDE,
      ROTATE,
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'corn',
    keyword: 'commonrust',
    crop: 'Maize',
    id: 'maize-common-rust',
    disease: { en: 'Common rust', hi: 'सामान्य किट्ट (कॉमन रस्ट)', gu: 'સામાન્ય ગેરુ (કોમન રસ્ટ)' },
    severity: 'warn',
    steps: [
      {
        en: 'Check how many leaves have rust spots. Light rust often needs no spray.',
        hi: 'देखें कितनी पत्तियों पर किट्ट के धब्बे हैं। हल्के प्रकोप में अक्सर छिड़काव ज़रूरी नहीं होता।',
        gu: 'કેટલાં પાન પર ગેરુના ડાઘ છે તે જુઓ. હળવા ઉપદ્રવમાં ઘણી વાર છંટકાવની જરૂર નથી પડતી.',
      },
      {
        en: 'If rust spreads widely before the tassels come out, spray a fungicide recommended for maize.',
        hi: 'यदि मंजरी निकलने से पहले किट्ट बहुत फैल जाए तो मक्के के लिए अनुशंसित फफूंदनाशक छिड़कें।',
        gu: 'ડોડા નીકળતા પહેલાં ગેરુ બહુ ફેલાય તો મકાઈ માટે ભલામણ કરેલી ફૂગનાશક દવા છાંટો.',
      },
      {
        en: 'Next season choose rust-resistant hybrids.',
        hi: 'अगले मौसम में किट्ट-प्रतिरोधी संकर किस्में चुनें।',
        gu: 'આવતી સિઝનમાં ગેરુ પ્રતિકારક સંકર જાતો પસંદ કરો.',
      },
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'corn',
    keyword: 'northernleafblight',
    crop: 'Maize',
    id: 'maize-northern-leaf-blight',
    disease: { en: 'Northern leaf blight', hi: 'उत्तरी पत्ती झुलसा', gu: 'ઉત્તરીય પાનનો સુકારો' },
    severity: 'warn',
    steps: [
      {
        en: 'Spray a fungicide recommended for maize at the first long grey-green lesions.',
        hi: 'लंबे भूरे-हरे धब्बे दिखते ही मक्के के लिए अनुशंसित फफूंदनाशक छिड़कें।',
        gu: 'લાંબા રાખોડી-લીલા ડાઘ દેખાય કે તરત મકાઈ માટે ભલામણ કરેલી ફૂગનાશક દવા છાંટો.',
      },
      ROTATE,
      {
        en: 'Next season choose resistant hybrids.',
        hi: 'अगले मौसम में प्रतिरोधी संकर किस्में चुनें।',
        gu: 'આવતી સિઝનમાં પ્રતિકારક સંકર જાતો પસંદ કરો.',
      },
      FOLLOW_LABEL,
    ],
  },
  { prefix: 'corn', keyword: 'healthy', crop: 'Maize', id: 'maize-healthy', disease: HEALTHY_NAME, severity: 'ok', steps: HEALTHY_STEPS },

  /* groundnut */
  {
    prefix: 'groundnut',
    keyword: 'lateleafspot',
    crop: 'Groundnut',
    id: 'groundnut-late-leaf-spot',
    disease: { en: 'Late leaf spot (Tikka)', hi: 'पछेती पत्ती धब्बा (टिक्का रोग)', gu: 'મોડા પાનના ટપકાં (ટિક્કા રોગ)' },
    severity: 'warn',
    steps: [
      {
        en: 'Dark round spots on the leaves mean tikka disease. Spray a recommended fungicide (for example mancozeb or chlorothalonil) at the first spots and repeat as the label says.',
        hi: 'पत्तियों पर गहरे गोल धब्बे टिक्का रोग का संकेत हैं। पहले धब्बे दिखते ही अनुशंसित फफूंदनाशक (जैसे मैनकोज़ेब या क्लोरोथैलोनिल) छिड़कें और लेबल के अनुसार दोहराएँ।',
        gu: 'પાન પર ઘેરા ગોળ ટપકાં ટિક્કા રોગની નિશાની છે. પહેલાં ટપકાં દેખાય કે તરત ભલામણ કરેલી ફૂગનાશક દવા (જેમ કે મેન્કોઝેબ કે ક્લોરોથેલોનિલ) છાંટો અને લેબલ મુજબ ફરી છાંટો.',
      },
      {
        en: 'Do not keep plants too close together, and keep the field free of weeds so leaves dry quickly.',
        hi: 'पौधों को बहुत पास-पास न रखें और खेत को खरपतवार से साफ रखें ताकि पत्तियाँ जल्दी सूखें।',
        gu: 'છોડ બહુ નજીક ન રાખો અને ખેતર નીંદણમુક્ત રાખો જેથી પાન જલ્દી સુકાય.',
      },
      {
        en: 'After harvest, remove or plough in old plants. Next season use seed treatment and a tolerant variety.',
        hi: 'कटाई के बाद पुराने पौधे हटाएँ या खेत में जोत दें। अगले मौसम में बीज उपचार करें और सहनशील किस्म लगाएँ।',
        gu: 'કાપણી પછી જૂના છોડ કાઢી નાખો કે ખેડી દો. આવતી સિઝનમાં બીજ માવજત કરો અને સહનશીલ જાત વાપરો.',
      },
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'groundnut',
    keyword: 'earlyleafspot',
    crop: 'Groundnut',
    id: 'groundnut-early-leaf-spot',
    disease: { en: 'Early leaf spot (Tikka)', hi: 'अगेती पत्ती धब्बा (टिक्का रोग)', gu: 'વહેલા પાનના ટપકાં (ટિક્કા રોગ)' },
    severity: 'warn',
    steps: [
      {
        en: 'Brown spots, often with a yellow ring, can mean early leaf spot. Spray a recommended fungicide (for example mancozeb or chlorothalonil) at the first spots and repeat as the label says.',
        hi: 'भूरे धब्बे, अक्सर पीले घेरे के साथ, अगेती पत्ती धब्बा हो सकते हैं। पहले धब्बे दिखते ही अनुशंसित फफूंदनाशक (जैसे मैनकोज़ेब या क्लोरोथैलोनिल) छिड़कें और लेबल के अनुसार दोहराएँ।',
        gu: 'ભૂરા ટપકાં, ઘણી વાર પીળા કુંડાળા સાથે, વહેલા પાનના ટપકાં હોઈ શકે. પહેલાં ટપકાં દેખાય કે તરત ભલામણ કરેલી ફૂગનાશક દવા (જેમ કે મેન્કોઝેબ કે ક્લોરોથેલોનિલ) છાંટો અને લેબલ મુજબ ફરી છાંટો.',
      },
      NO_OVERHEAD,
      ROTATE,
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'groundnut',
    keyword: 'rust',
    crop: 'Groundnut',
    id: 'groundnut-rust',
    disease: { en: 'Rust', hi: 'रतुआ (गेरुआ रोग)', gu: 'ગેરુ' },
    severity: 'warn',
    steps: [
      {
        en: 'Small orange-brown powdery pustules, mostly under the leaves, can mean rust. Spray a fungicide recommended for groundnut rust (for example mancozeb or chlorothalonil) at the first signs.',
        hi: 'छोटे नारंगी-भूरे पाउडर वाले दाने, ज़्यादातर पत्ती के नीचे, रतुआ हो सकते हैं। शुरुआत में ही मूँगफली के रतुआ के लिए अनुशंसित फफूंदनाशक (जैसे मैनकोज़ेब या क्लोरोथैलोनिल) छिड़कें।',
        gu: 'નાના નારંગી-ભૂરા પાઉડરવાળા દાણા, મોટે ભાગે પાનની નીચે, ગેરુ હોઈ શકે. શરૂઆતમાં જ મગફળીના ગેરુ માટે ભલામણ કરેલી ફૂગનાશક દવા (જેમ કે મેન્કોઝેબ કે ક્લોરોથેલોનિલ) છાંટો.',
      },
      NO_OVERHEAD,
      ROTATE,
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'groundnut',
    keyword: 'nutrition',
    crop: 'Groundnut',
    id: 'groundnut-nutrient-deficiency',
    disease: { en: 'Nutrient deficiency', hi: 'पोषक तत्वों की कमी', gu: 'પોષક તત્વોની ઉણપ' },
    severity: 'warn',
    steps: [
      {
        en: 'Yellow or pale leaves can come from a missing nutrient (such as sulphur, iron or calcium), but also from waterlogging or disease. Check the field first.',
        hi: 'पत्तियाँ पीली या पीली-फीकी होना किसी पोषक तत्व (जैसे सल्फर, आयरन या कैल्शियम) की कमी से हो सकता है, पर जलभराव या रोग से भी। पहले खेत की जाँच करें।',
        gu: 'પાન પીળાં કે ફિક્કાં થવું કોઈ પોષક તત્વ (જેમ કે સલ્ફર, આયર્ન કે કેલ્શિયમ)ની ઉણપથી થઈ શકે, પણ પાણી ભરાવા કે રોગથી પણ થાય. પહેલાં ખેતરની તપાસ કરો.',
      },
      {
        en: 'Use your Soil Health Card or a soil test to find what is low, and apply only the recommended dose. The Fertilizer page shows the plan for this crop.',
        hi: 'अपने सॉइल हेल्थ कार्ड या मिट्टी जाँच से पता करें कि क्या कम है, और केवल अनुशंसित मात्रा ही डालें। फर्टिलाइज़र पेज पर इस फसल की योजना दिखती है।',
        gu: 'તમારા સોઈલ હેલ્થ કાર્ડ કે જમીન ચકાસણીથી જાણો કે શું ઓછું છે, અને ફક્ત ભલામણ કરેલું પ્રમાણ જ આપો. ખાતર પાનામાં આ પાક માટેની યોજના જુઓ.',
      },
      {
        en: 'Groundnut often needs gypsum (calcium and sulphur) around flowering and pegging.',
        hi: 'मूँगफली को फूल और सुइयाँ (पेगिंग) बनते समय अक्सर जिप्सम (कैल्शियम और सल्फर) की ज़रूरत होती है।',
        gu: 'મગફળીને ફૂલ અને સોયા (પેગિંગ) બેસતી વખતે ઘણી વાર જીપ્સમ (કેલ્શિયમ અને સલ્ફર)ની જરૂર પડે છે.',
      },
      FOLLOW_LABEL,
    ],
  },
  { prefix: 'groundnut', keyword: 'healthy', crop: 'Groundnut', id: 'groundnut-healthy', disease: HEALTHY_NAME, severity: 'ok', steps: HEALTHY_STEPS },

  /* cotton */
  {
    prefix: 'cotton',
    keyword: 'bacterialblight',
    crop: 'Cotton',
    id: 'cotton-bacterial-blight',
    disease: { en: 'Bacterial blight', hi: 'जीवाणु झुलसा (बैक्टीरियल ब्लाइट)', gu: 'બેક્ટેરિયલ બ્લાઇટ (જીવાણુજન્ય સુકારો)' },
    severity: 'warn',
    steps: [
      {
        en: 'Remove and destroy badly affected leaves and old crop residue. Do not work in the field while plants are wet.',
        hi: 'ज़्यादा प्रभावित पत्तियाँ और पुराने फसल अवशेष हटाकर नष्ट करें। पौधे गीले हों तो खेत में काम न करें।',
        gu: 'વધુ અસરગ્રસ્ત પાન અને જૂના પાકના અવશેષો કાઢીને નાશ કરો. છોડ ભીના હોય ત્યારે ખેતરમાં કામ ન કરો.',
      },
      COPPER,
      NO_OVERHEAD,
      {
        en: 'Next season use certified, treated seed and avoid very dense planting.',
        hi: 'अगले मौसम में प्रमाणित, उपचारित बीज लें और बहुत घनी बुवाई न करें।',
        gu: 'આવતી સિઝનમાં પ્રમાણિત, માવજત કરેલું બીજ લો અને બહુ ગીચ વાવેતર ન કરો.',
      },
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'cotton',
    keyword: 'curlvirus',
    crop: 'Cotton',
    id: 'cotton-leaf-curl-virus',
    disease: { en: 'Leaf curl virus', hi: 'पत्ती मरोड़ विषाणु (लीफ कर्ल)', gu: 'પાન કોકડવા વાઇરસ (લીફ કર્લ)' },
    severity: 'crit',
    steps: [
      {
        en: 'There is no cure. Pull out and destroy the infected plants early so the virus does not spread.',
        hi: 'इसका कोई इलाज नहीं है। संक्रमित पौधों को जल्दी उखाड़कर नष्ट करें ताकि विषाणु न फैले।',
        gu: 'આનો કોઈ ઈલાજ નથી. રોગવાળા છોડ વહેલા ઉખેડીને નાશ કરો જેથી વાઇરસ ન ફેલાય.',
      },
      {
        en: 'The virus is spread by whiteflies. Put up yellow sticky traps and spray neem oil or an insecticide recommended for whitefly.',
        hi: 'यह विषाणु सफेद मक्खी से फैलता है। पीले चिपचिपे जाल लगाएँ और नीम का तेल या सफेद मक्खी के लिए अनुशंसित कीटनाशक छिड़कें।',
        gu: 'આ વાઇરસ સફેદ માખીથી ફેલાય છે. પીળા ચીકણા ટ્રેપ લગાવો અને લીમડાનું તેલ કે સફેદ માખી માટે ભલામણ કરેલી દવા છાંટો.',
      },
      {
        en: 'Remove weeds around the field where whiteflies live. Next season choose a tolerant variety and sow on time.',
        hi: 'खेत के आसपास के खरपतवार हटाएँ जहाँ सफेद मक्खी रहती है। अगले मौसम में सहनशील किस्म चुनें और समय पर बुवाई करें।',
        gu: 'ખેતર આસપાસનું નીંદણ કાઢો જ્યાં સફેદ માખી રહે છે. આવતી સિઝનમાં સહનશીલ જાત પસંદ કરો અને સમયસર વાવો.',
      },
      FOLLOW_LABEL,
    ],
  },
  { prefix: 'cotton', keyword: 'healthy', crop: 'Cotton', id: 'cotton-healthy', disease: HEALTHY_NAME, severity: 'ok', steps: HEALTHY_STEPS },

  /* wheat */
  {
    prefix: 'wheat',
    keyword: 'brownrust',
    crop: 'Wheat',
    id: 'wheat-brown-rust',
    disease: { en: 'Brown rust (leaf rust)', hi: 'भूरा किट्ट (पत्ती का रतुआ)', gu: 'બદામી ગેરુ (પાનનો ગેરુ)' },
    severity: 'warn',
    steps: [
      {
        en: 'Small round orange-brown pustules on the leaves mean brown rust. Spray a fungicide recommended for rust (for example a propiconazole product) when it first appears.',
        hi: 'पत्तियों पर छोटे गोल नारंगी-भूरे दाने भूरे किट्ट का संकेत हैं। शुरुआत में ही किट्ट के लिए अनुशंसित फफूंदनाशक (जैसे प्रोपिकोनाज़ोल) छिड़कें।',
        gu: 'પાન પર નાના ગોળ નારંગી-બદામી દાણા બદામી ગેરુની નિશાની છે. શરૂઆતમાં જ ગેરુ માટે ભલામણ કરેલી ફૂગનાશક દવા (જેમ કે પ્રોપિકોનાઝોલ) છાંટો.',
      },
      {
        en: 'Tell your KVK or agriculture officer, because rust spreads between farms by wind.',
        hi: 'अपने KVK या कृषि अधिकारी को बताएँ, क्योंकि किट्ट हवा से खेतों के बीच फैलता है।',
        gu: 'તમારા KVK કે ખેતી અધિકારીને જાણ કરો, કારણ કે ગેરુ પવનથી ખેતરો વચ્ચે ફેલાય છે.',
      },
      {
        en: 'Next season choose a rust-resistant variety and sow at the recommended time.',
        hi: 'अगले मौसम में किट्ट-प्रतिरोधी किस्म चुनें और अनुशंसित समय पर बुवाई करें।',
        gu: 'આવતી સિઝનમાં ગેરુ પ્રતિકારક જાત પસંદ કરો અને ભલામણ કરેલા સમયે વાવો.',
      },
      FOLLOW_LABEL,
    ],
  },
  {
    prefix: 'wheat',
    keyword: 'yellowrust',
    crop: 'Wheat',
    id: 'wheat-yellow-rust',
    disease: { en: 'Yellow rust (stripe rust)', hi: 'पीला किट्ट (धारीदार रतुआ)', gu: 'પીળો ગેરુ (પટ્ટાવાળો ગેરુ)' },
    severity: 'crit',
    steps: [
      {
        en: 'Yellow stripes of powder along the leaf veins mean yellow rust. It spreads fast in cool, humid weather, so act within a day or two.',
        hi: 'पत्ती की नसों के साथ पीली धारियों में पाउडर पीले किट्ट का संकेत है। ठंडे, नमी वाले मौसम में यह तेज़ी से फैलता है, इसलिए एक-दो दिन में कदम उठाएँ।',
        gu: 'પાનની નસો સાથે પીળી પટ્ટીઓમાં પાઉડર પીળા ગેરુની નિશાની છે. ઠંડા, ભેજવાળા હવામાનમાં તે ઝડપથી ફેલાય છે, તેથી એક-બે દિવસમાં પગલાં લો.',
      },
      {
        en: 'Spray a fungicide recommended for rust (for example a propiconazole product) on the whole field.',
        hi: 'पूरे खेत में किट्ट के लिए अनुशंसित फफूंदनाशक (जैसे प्रोपिकोनाज़ोल) छिड़कें।',
        gu: 'આખા ખેતરમાં ગેરુ માટે ભલામણ કરેલી ફૂગનાશક દવા (જેમ કે પ્રોપિકોનાઝોલ) છાંટો.',
      },
      {
        en: 'Inform your KVK or agriculture department the same day. Yellow rust can spread across a whole area.',
        hi: 'उसी दिन अपने KVK या कृषि विभाग को सूचना दें। पीला किट्ट पूरे इलाके में फैल सकता है।',
        gu: 'એ જ દિવસે તમારા KVK કે ખેતી વિભાગને જાણ કરો. પીળો ગેરુ આખા વિસ્તારમાં ફેલાઈ શકે છે.',
      },
      FOLLOW_LABEL,
    ],
  },
  { prefix: 'wheat', keyword: 'healthy', crop: 'Wheat', id: 'wheat-healthy', disease: HEALTHY_NAME, severity: 'ok', steps: HEALTHY_STEPS },

  /* capsicum (PlantVillage: "Pepper, bell") */
  { prefix: 'pepper', keyword: 'bacterialspot', crop: 'Capsicum', id: 'capsicum-bacterial-spot', disease: BACTERIAL_SPOT_NAME, severity: 'warn', steps: BACTERIAL_SPOT_STEPS },
  { prefix: 'pepper', keyword: 'healthy', crop: 'Capsicum', id: 'capsicum-healthy', disease: HEALTHY_NAME, severity: 'ok', steps: HEALTHY_STEPS },
]

/** The crops the model knows (the part before "___" in its class names). */
export const SUPPORTED_CROPS = ['Groundnut', 'Cotton', 'Wheat']

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Match a model class name (e.g. "Tomato___Late_blight") to its disease info. */
export function findLeafDisease(label: string): LeafDisease | undefined {
  const n = norm(label).replace(/^maize/, 'cornmaize')
  return LEAF_DISEASES.find((d) => n.startsWith(d.prefix) && n.includes(d.keyword))
}

const LANGS: LanguageCode[] = ['en', 'hi', 'gu']

const CROP_NAMES: Record<string, string> = { 'corn (maize)': 'Maize', 'pepper, bell': 'Capsicum' }

const GENERIC_STEPS: Localized[] = [
  {
    en: 'Remove and destroy the badly affected leaves.',
    hi: 'ज़्यादा प्रभावित पत्तियाँ तोड़कर नष्ट करें।',
    gu: 'વધુ અસરગ્રસ્ત પાન તોડીને નાશ કરો.',
  },
  {
    en: 'Use a spray recommended for this crop and problem, exactly as the product label says (dose and waiting period).',
    hi: 'इस फसल और समस्या के लिए अनुशंसित दवा, लेबल पर लिखी मात्रा और प्रतीक्षा अवधि के अनुसार ही छिड़कें।',
    gu: 'આ પાક અને સમસ્યા માટે ભલામણ કરેલી દવા, લેબલ પર લખેલા પ્રમાણ અને રાહ જોવાના સમય મુજબ જ છાંટો.',
  },
  {
    en: 'Show a fresh leaf to your KVK or agriculture officer to confirm the problem before spending on sprays.',
    hi: 'दवा पर खर्च करने से पहले ताज़ी पत्ती KVK या कृषि अधिकारी को दिखाकर समस्या की पुष्टि करें।',
    gu: 'દવા પર ખર્ચ કરતાં પહેલાં તાજું પાન KVK કે ખેતી અધિકારીને બતાવી સમસ્યાની ખાતરી કરો.',
  },
]

/**
 * For model classes that have no hand-written entry (other PlantVillage crops, or crops added from
 * your own datasets). Class names look like "Apple___Apple_scab" or "Groundnut___Early_leaf_spot".
 * The disease name is shown as written (English) and the advice is general, so it is flagged 'warn'.
 */
export function genericLeafDisease(label: string): LeafDisease | undefined {
  const [rawCrop, rawDisease] = label.split('___')
  if (!rawCrop || !rawDisease) return undefined
  const tidy = (s: string) => s.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim()
  const cropText = tidy(rawCrop)
  const crop = CROP_NAMES[cropText.toLowerCase()] ?? cropText
  const name = tidy(rawDisease)
  if (/healthy/i.test(name)) {
    return { prefix: '', keyword: '', crop, id: `${norm(label)}`, disease: HEALTHY_NAME, severity: 'ok', steps: HEALTHY_STEPS }
  }
  const text = name.charAt(0).toUpperCase() + name.slice(1)
  return { prefix: '', keyword: '', crop, id: norm(label), disease: { en: text, hi: text, gu: text }, severity: 'warn', steps: GENERIC_STEPS }
}

/** Build the DiseaseDiagnosis the Crop Doctor page already knows how to show. */
export function toDiagnosis(d: LeafDisease, confidence: number): DiseaseDiagnosis {
  const pick = (f: (l: LanguageCode) => string) => Object.fromEntries(LANGS.map((l) => [l, f(l)])) as Localized
  return {
    id: d.id,
    crop: d.crop,
    disease: d.disease,
    confidence,
    severity: d.severity,
    treatment: Object.fromEntries(LANGS.map((l) => [l, d.steps.map((s) => s[l])])) as Record<LanguageCode, string[]>,
    voice: pick((l) => `${d.disease[l]}. ${d.steps.map((s) => s[l]).join(' ')}`),
  }
}
