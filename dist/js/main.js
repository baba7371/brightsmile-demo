/**
 * BrightSmile Dental Care — Main JavaScript
 * Features:
 *  - Live Open/Closed status badge (computed in clinic timezone)
 *  - 3-question "Find your treatment" helper (non-diagnostic)
 *  - Synced time-slot chips -> form + WhatsApp pre-filled messages
 *  - One-tap EN | हिंदी toggle (updates lang attr, no layout shift)
 *  - Accessible mobile menu focus trap + inert, FAQ, click-to-load map
 *  - Demo link modal interceptor, obfuscated emails, hardened form submit
 */

(function () {
  'use strict';

  const CONFIG = window.__SITE_CONFIG__ || {
    demoMode: true,
    brandName: 'BrightSmile Dental Care',
    waIsPlaceholder: true,
    phoneIsPlaceholder: true,
    whatsappNumber: '[YOUR NUMBER]',
    whatsappGreeting: 'Hi, I want to book a dental appointment',
    mapEmbedUrl: '',
    hours: { timezone: 'Asia/Kolkata', schedule: {} },
    timeSlots: [],
    form: { provider: 'netlify', action: '/', name: 'appointment' },
  };

  document.documentElement.classList.add('js-enabled');

  let currentLang = 'en-IN';
  let selectedSlotValue = '';

  /* ------------------------------------------------------------------------
     I18N Dictionary (Key UI Labels — EN / हिंदी)
     ------------------------------------------------------------------------ */
  const I18N = {
    'en-IN': {
      navHome: 'Home',
      navServices: 'Services',
      navHelper: 'Guide',
      navAbout: 'About',
      navFaq: 'FAQ',
      navContact: 'Contact',
      navBook: 'Book Visit',
      heroTitle: 'Healthy smiles, <em>cared for gently.</em>',
      heroSubtitle:
        'Calm, modern dentistry for every generation—explained clearly before any treatment begins. Request a slot in under a minute.',
      heroCtaWa: 'Book on WhatsApp',
      heroCtaCall: 'Call Now',
      callShort: 'Call',
      trust1: 'Sterilised tools',
      trust2: 'Digital X-ray',
      trust3: 'Family-friendly',
      servicesKicker: 'Treatments',
      servicesHeading: 'Complete dental care, thoughtfully paced.',
      servicesLead:
        'Clear, unhurried care for children, adults, and seniors—with consultation estimates shared upfront.',
      servicesNote:
        'Consultation fees and written estimates are shared upfront before any procedure begins. UPI, cards, bank transfer & cash accepted.',
      svc1Title: 'General Check-up and Cleaning',
      svc1Desc: 'Routine oral exams and scaling to help keep teeth and gums clean and healthy.',
      svc2Title: 'Teeth Whitening',
      svc2Desc: 'In-clinic brightening options designed to refresh your natural tooth shade.',
      svc3Title: 'Braces and Aligners',
      svc3Desc: 'Modern orthodontic options for teens and adults to guide teeth into alignment.',
      svc4Title: 'Root Canal Treatment',
      svc4Desc: 'Care focused on addressing tooth discomfort and preserving your natural tooth.',
      svc5Title: 'Dental Implants',
      svc5Desc: 'Planned replacement options for missing teeth and everyday chewing comfort.',
      svc6Title: 'Kids Dentistry',
      svc6Desc: 'Unhurried visits that help children build confident daily brushing habits.',
      askWa: 'Ask on WhatsApp',
      reqSlot: 'Request slot',
      helperKicker: 'Quick Enquiry Helper',
      helperHeading: 'Find your treatment in 3 taps.',
      helperLead:
        'Not sure which consultation to ask for? Answer three short questions to generate a ready-to-send WhatsApp message—no medical diagnosis, just faster scheduling.',
      helperDisclaimer:
        'This helper only organizes your enquiry message. It does not diagnose conditions or offer medical advice.',
      aboutKicker: 'Our Studio',
      aboutHeading: 'Clear, unhurried dental care built around your family.',
      standardsKicker: 'Clinical Housekeeping',
      standardsHeading: 'Our hygiene and care standards',
      reviewsKicker: 'Demo preview only',
      reviewsHeading: 'Sample Patient Notes',
      reviewsLead:
        'Illustrative layout preview only. On live Indian dentist sites, publishing testimonials may be restricted under NDC/DCI rules — link to Google Business Profile instead.',
      faqKicker: 'Questions',
      faqHeading: 'Before your first visit',
      contactKicker: 'Request a Callback',
      contactHeading: 'Book your preferred slot.',
      contactLead:
        'Leave your name and phone number—our team confirms availability during clinic hours.',
      labelPhone: 'Phone',
      labelEmail: 'Email',
      labelHours: 'Clinic Hours',
      msgWa: 'Message on WhatsApp',
      formName: 'Full Name',
      formPhone: 'Phone Number',
      formTime: 'Preferred Time',
      formDate: 'Preferred Date',
      formService: 'Service',
      formMessage: 'Message',
      formSubmit: 'Request Callback',
      slot_morning: 'Morning',
      slot_afternoon: 'Afternoon',
      slot_evening: 'Evening',
      locKicker: 'Visit Us',
      locHeading: 'Find ' + CONFIG.brandName,
      getDirections: 'Get Directions',
      loadMap: 'Load Interactive Map',
      openMaps: 'Open in Maps',
      statsNote: 'Illustrative sample figures for demo preview only.',
      demoRibbon: '<strong>Demo preview:</strong> Sample clinic data &amp; illustrated avatar. Switch off via <code>SHOW_DEMO_RIBBON: false</code> in config.',
      heroCapTitle: 'Mon–Sat, 10 AM – 8 PM',
      heroCapSub: 'Sunday visits by prior appointment',
      docName: 'Dr. Aarav Mehta',
      docCred: 'BDS, MDS — Lead Dentist',
      docReg: 'Reg. No: [STATE]-XXXXX (sample placeholder)',
      docSpec: 'Focus: General & Preventive Care (sample)',
      docLang: 'Languages: English, Hindi (edit per clinic)',
      docNote: 'Fictional sample profile & illustrated avatar for demo purposes',
      aboutBody: CONFIG.brandName + ' focuses on making routine dental visits straightforward and easy to understand. From a child’s first check-up to ongoing care for older adults, we listen first and discuss options before starting treatment.',
      val1Title: 'Comfort',
      val1Desc: 'Unhurried pacing and breaks whenever you need them.',
      val2Title: 'Hygiene',
      val2Desc: 'Structured sterilisation steps and freshly prepared operatories between visits.',
      val3Title: 'Clear Explanations',
      val3Desc: 'Written treatment options reviewed with you before you decide.',
      standardsLead: 'Factual protocols we follow during every visit—consistent housekeeping and transparent communication.',
      std1Title: 'Instrument sterilisation',
      std1Desc: 'Reusable hand instruments go through cleaning, ultrasonic rinsing, and sterilisation pouches before each appointment.',
      std2Title: 'Single-use essentials',
      std2Desc: 'Gloves, masks, suction tips, and drinking cups are disposed of after every patient and replaced fresh.',
      std3Title: 'Digital imaging',
      std3Desc: 'Digital X-rays are taken only when clinically helpful and displayed chairside to help explain findings clearly.',
      std4Title: 'Written estimates',
      std4Desc: 'Treatment steps, approximate visit counts, and fee estimates are discussed before any elective procedure begins.',
      howKicker: 'How It Works',
      howHeading: 'Three calm steps to your visit.',
      step1Title: 'Book',
      step1Desc: 'Send a pre-filled WhatsApp message, call us, or leave your name and phone number below.',
      step2Title: 'Consult',
      step2Desc: 'Meet the dentist for a check-up, digital X-ray if needed, and clear options explained upfront.',
      step3Title: 'Treat',
      step3Desc: 'Proceed at your own pace with scheduled treatment visits and practical aftercare instructions.',
      statVal1: '10+',
      statLbl1: 'years experience',
      statVal2: '5,000+',
      statLbl2: 'happy patients',
      statVal3: '6',
      statLbl3: 'core services',
      statVal4: 'Mon–Sat',
      statLbl4: 'clinic hours',
      rev1Text: '“Sample note: clear explanations before the check-up and a quiet, spotless room made the visit easy to navigate.”',
      rev1Name: 'Priya S. (sample)',
      rev1Meta: 'Routine Check-up',
      rev2Text: '“Sample note: our child’s first check-up felt calm and unhurried, with practical brushing guidance for home.”',
      rev2Name: 'Rohan K. (sample)',
      rev2Meta: 'Kids Dentistry',
      rev3Text: '“Sample note: evening timings after work and quick WhatsApp scheduling saved phone back-and-forth.”',
      rev3Name: 'Ananya N. (sample)',
      rev3Meta: 'Teeth Cleaning',
      faqLead: 'Quick answers about timings, payments, emergencies, and children’s check-ups. Still unsure? <a href="https://wa.me/' + encodeURIComponent(CONFIG.whatsappNumber || '[YOUR NUMBER]') + '?text=' + encodeURIComponent(CONFIG.whatsappGreeting) + '" data-contact-kind="whatsapp" data-wa-base="' + CONFIG.whatsappGreeting + '" target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>.',
      faq1Q: 'What happens during my first visit?',
      faq1A: 'Your first visit includes a relaxed conversation about your goals, a thorough check-up of your teeth and gums, digital X-rays only if needed, and a clear walkthrough of any recommended next steps.',
      faq2Q: 'What should I bring to my appointment?',
      faq2A: 'Please bring a list of any current medications, previous dental X-rays or reports if you have them, and your photo ID or insurance details if you plan to submit a claim.',
      faq3Q: 'Do you handle dental emergencies?',
      faq3A: 'We try to accommodate urgent toothaches, swelling, or chipped teeth on the same day during clinic hours. Please call or message on WhatsApp so we can guide you quickly.',
      faq4Q: 'At what age should children visit the dentist?',
      faq4A: 'We welcome kids from their very first tooth or around their first birthday. Early, friendly check-ups help children feel comfortable and let us share simple brushing tips with parents.',
      faq5Q: 'What payment and insurance options do you accept?',
      faq5A: 'We accept UPI, debit/credit cards, bank transfers, and cash. If you have dental insurance, we provide detailed receipts and treatment notes to support reimbursement claims—check with your provider for coverage details.',
      faq6Q: 'How long does a routine cleaning take?',
      faq6A: 'Most check-up and cleaning appointments take about 30 to 45 minutes, depending on how long it has been since your last visit and whether you have questions to discuss.',
      hoursSummary: 'Mon–Sat: 10 AM – 8 PM · Sun: By appointment',
      hoursDay1: 'Monday – Saturday',
      hoursTime1: '10:00 AM – 8:00 PM',
      hoursDay2: 'Sunday',
      hoursTime2: 'By appointment',
      optTag: '(optional)',
      optAny: 'Any / Not sure yet',
      optOther: 'Consultation / Other',
      phName: 'e.g., Priya Sharma',
      phPhone: '10-digit mobile number',
      phMessage: 'Share any scheduling note—please avoid entering sensitive medical history.',
      consentLabel: 'I agree to ' + (CONFIG.brandShort || 'BrightSmile') + ' using my name and phone number solely to contact me about this enquiry, as explained in the <a href="privacy.html">Privacy Policy</a>.',
      formCallback: 'Typical callback during clinic hours (Mon–Sat).',
      formNote: 'Do not submit sensitive medical details. Read our <a href="privacy.html">Privacy Policy</a>.',
      locLead: 'Located in ' + (CONFIG.areaCity || '[AREA], [CITY]') + '. Load the interactive map on demand or launch directions directly.',
      mapPrivacy: 'To keep the page fast and protect your privacy, Google Maps loads only when you click below.',
      footerTagline: 'Calm, modern dental care for the whole family. Serving families in ' + (CONFIG.areaCity || '[AREA], [CITY]') + '.',
      footerLinksHeading: 'Quick Links',
      footerHoursHeading: 'Hours',
      footerContactHeading: 'Contact',
      privacyLink: 'Privacy Policy',
      rightsReserved: 'All rights reserved.',
      creditLabel: 'Sample demo website by',
      dialogGoForm: 'Go to Booking Form',
      dialogClose: 'Close',
      skipLink: 'Skip to main content',
      waShort: 'WhatsApp',
      optSvc1: 'Check-up & Cleaning',
      optSvc3: 'Braces & Aligners',
      locStreet: 'Shop 12, Sample Medical Plaza, Main Road',
      locLandmark: 'Near Placeholder Landmark',
    },
    'hi-IN': {
      navHome: 'होम',
      navServices: 'सेवाएँ',
      navHelper: 'गाइड',
      navAbout: 'परिचय',
      navFaq: 'सवाल',
      navContact: 'संपर्क',
      navBook: 'बुक करें',
      heroTitle: 'स्वस्थ मुस्कान, <em>सौम्य देखभाल।</em>',
      heroSubtitle:
        'हर उम्र के लिए शांत, आधुनिक दंत चिकित्सा—इलाज से पहले हर विकल्प स्पष्ट रूप से समझाया जाता है।',
      heroCtaWa: 'व्हाट्सएप बुक',
      heroCtaCall: 'कॉल करें',
      callShort: 'कॉल',
      trust1: 'संक्रमण-मुक्त उपकरण',
      trust2: 'डिजिटल एक्स-रे',
      trust3: 'परिवार अनुकूल',
      servicesKicker: 'सेवाएँ',
      servicesHeading: 'संपूर्ण दंत देखभाल, आरामदायक अनुभव।',
      servicesLead: 'बच्चों, वयस्कों और बुज़ुर्गों के लिए स्पष्ट और भरोसेमंद परामर्श।',
      servicesNote:
        'किसी भी प्रक्रिया से पहले परामर्श शुल्क और अनुमान स्पष्ट बताए जाते हैं। UPI, कार्ड व नकद स्वीकार्य।',
      svc1Title: 'जाँच एवं सफाई',
      svc1Desc: 'दाँतों और मसूड़ों को स्वस्थ रखने के लिए नियमित जाँच व स्केलिंग।',
      svc2Title: 'दाँत सफ़ेद करना',
      svc2Desc: 'प्राकृतिक मुस्कान की चमक लौटाने हेतु क्लिनिक-आधारित देखभाल।',
      svc3Title: 'ब्रेसेस एवं अलाइनर्स',
      svc3Desc: 'किशोरों और वयस्कों के लिए दाँतों को सीध में लाने के विकल्प।',
      svc4Title: 'रूट कैनाल उपचार',
      svc4Desc: 'दाँत की तकलीफ कम करने और प्राकृतिक दाँत को बचाने पर केंद्रित।',
      svc5Title: 'डेंटल इम्प्लांट्स',
      svc5Desc: 'छूटे हुए दाँतों के लिए सुनियोजित प्रतिस्थापन विकल्प।',
      svc6Title: 'बच्चों की दंत देखभाल',
      svc6Desc: 'बच्चों में आत्मविश्वास से ब्रश करने की आदत के लिए सहज मुलाकात।',
      askWa: 'व्हाट्सएप पर पूछें',
      reqSlot: 'स्लॉट चुनें',
      helperKicker: 'त्वरित सहायता',
      helperHeading: '3 टैप में परामर्श चुनें।',
      helperLead:
        'समझ नहीं आ रहा कौन-सा परामर्श लें? 3 छोटे सवालों के जवाब दें और तैयार व्हाट्सएप संदेश भेजें—यह निदान नहीं करता।',
      helperDisclaimer:
        'यह गाइड केवल आपके संदेश को तैयार करता है। यह चिकित्सकीय सलाह या निदान नहीं है।',
      aboutKicker: 'हमारा क्लिनिक',
      aboutHeading: 'आपके परिवार के लिए शांत, स्पष्ट दंत देखभाल।',
      standardsKicker: 'स्वच्छता मानक',
      standardsHeading: 'हमारे स्वच्छता एवं देखभाल मानक',
      reviewsKicker: 'केवल डेमो पूर्वावलोकन',
      reviewsHeading: 'नमूना प्रतिक्रियाएँ (डेमो)',
      reviewsLead:
        'यह केवल लेआउट डेमो है। वास्तविक डेंटिस्ट वेबसाइट पर NDC/DCI नियमों के अनुसार Google प्रोफ़ाइल लिंक का उपयोग करें।',
      faqKicker: 'सामान्य प्रश्न',
      faqHeading: 'पहली मुलाकात से पहले',
      contactKicker: 'कॉल-बैक अनुरोध',
      contactHeading: 'अपना पसंदीदा समय चुनें।',
      contactLead: 'अपना नाम और फ़ोन नंबर छोड़ें—क्लिनिक समय में हमारी टीम संपर्क करेगी।',
      labelPhone: 'फ़ोन',
      labelEmail: 'ईमेल',
      labelHours: 'समय',
      msgWa: 'व्हाट्सएप पर संदेश भेजें',
      formName: 'पूरा नाम',
      formPhone: 'मोबाइल नंबर',
      formTime: 'पसंदीदा समय',
      formDate: 'पसंदीदा तारीख',
      formService: 'सेवा',
      formMessage: 'संदेश',
      formSubmit: 'कॉल-बैक अनुरोध भेजें',
      slot_morning: 'सुबह',
      slot_afternoon: 'दोपहर',
      slot_evening: 'शाम',
      locKicker: 'पता',
      locHeading: CONFIG.brandName + ' तक पहुँचें',
      getDirections: 'दिशा-निर्देश',
      loadMap: 'मानचित्र लोड करें',
      openMaps: 'Maps में खोलें',
      statsNote: 'डेमो पूर्वावलोकन हेतु केवल नमूना आँकड़े।',
      demoRibbon: '<strong>डेमो पूर्वावलोकन:</strong> नमूना क्लिनिक जानकारी और चित्रित अवतार। बंद करने हेतु <code>SHOW_DEMO_RIBBON: false</code> सेट करें।',
      heroCapTitle: 'सोम–शनि, सुबह 10 – रात 8',
      heroCapSub: 'रविवार: पूर्व अपॉइंटमेंट पर',
      docName: 'डॉ. आरव मेहता',
      docCred: 'BDS, MDS — प्रमुख दंत चिकित्सक',
      docReg: 'पंजीकरण संख्या: [STATE]-XXXXX (नमूना)',
      docSpec: 'फोकस: सामान्य एवं निवारक देखभाल (नमूना)',
      docLang: 'भाषाएँ: हिंदी, अंग्रेज़ी (क्लिनिक अनुसार बदलें)',
      docNote: 'डेमो हेतु काल्पनिक प्रोफ़ाइल और चित्रित अवतार',
      aboutBody: CONFIG.brandName + ' नियमित दंत जाँच को सरल, शांत और समझने में आसान बनाने पर केंद्रित है। बच्चे की पहली जाँच से लेकर बुज़ुर्गों की देखभाल तक, हम पहले आपकी बात सुनते हैं और इलाज शुरू करने से पहले सभी विकल्प समझाते हैं।',
      val1Title: 'आराम',
      val1Desc: 'बिना जल्दबाज़ी की प्रक्रिया और आवश्यकतानुसार विराम।',
      val2Title: 'स्वच्छता',
      val2Desc: 'प्रत्येक मरीज के बीच तय स्टेरीलाइज़ेशन चरण और साफ़ कमरा।',
      val3Title: 'स्पष्ट जानकारी',
      val3Desc: 'निर्णय लेने से पहले लिखित उपचार विकल्पों पर चर्चा।',
      standardsLead: 'हर मुलाकात में अपनाई जाने वाली व्यावहारिक प्रक्रियाएँ—नियमित स्वच्छता और पारदर्शी संवाद।',
      std1Title: 'उपकरण स्टेरीलाइज़ेशन',
      std1Desc: 'पुन: उपयोग किए जाने वाले उपकरण हर अपॉइंटमेंट से पहले सफाई, अल्ट्रासोनिक रिंस और स्टेरीलाइज़ेशन पाउच से गुज़रते हैं।',
      std2Title: 'सिंगल-यूज़ सामग्री',
      std2Desc: 'दस्ताने, मास्क, सक्शन टिप्स और कप हर मरीज के बाद बदल दिए जाते हैं।',
      std3Title: 'डिजिटल इमेजिंग',
      std3Desc: 'डिजिटल एक्स-रे केवल चिकित्सकीय आवश्यकता होने पर लिए जाते हैं और चेयरसाइड पर स्पष्ट समझाए जाते हैं।',
      std4Title: 'लिखित अनुमान',
      std4Desc: 'किसी भी वैकल्पिक प्रक्रिया से पहले चरण, अनुमानित विज़िट और शुल्क की जानकारी दी जाती है।',
      howKicker: 'कैसे काम करता है',
      howHeading: 'आपकी मुलाकात, तीन सरल चरणों में।',
      step1Title: 'बुक करें',
      step1Desc: 'व्हाट्सएप संदेश भेजें, कॉल करें या नीचे अपना नाम और फ़ोन नंबर छोड़ें।',
      step2Title: 'परामर्श',
      step2Desc: 'जाँच, आवश्यकतानुसार डिजिटल एक्स-रे और स्पष्ट विकल्पों की जानकारी लें।',
      step3Title: 'उपचार',
      step3Desc: 'निर्धारित विज़िट और सरल देखभाल निर्देशों के साथ अपनी गति से आगे बढ़ें।',
      statVal1: '10+',
      statLbl1: 'वर्षों का अनुभव',
      statVal2: '5,000+',
      statLbl2: 'संतुष्ट मरीज़',
      statVal3: '6',
      statLbl3: 'प्रमुख सेवाएँ',
      statVal4: 'सोम–शनि',
      statLbl4: 'क्लिनिक समय',
      rev1Text: '“नमूना टिप्पणी: जाँच से पहले हर बात स्पष्ट बताई गई और साफ़, शांत माहौल ने भरोसा दिलाया।”',
      rev1Name: 'प्रिया एस. (नमूना)',
      rev1Meta: 'नियमित जाँच',
      rev2Text: '“नमूना टिप्पणी: बच्चे की पहली जाँच बहुत शांत और सहज रही और घर के लिए उपयोगी ब्रशिंग टिप्स मिले।”',
      rev2Name: 'रोहन के. (नमूना)',
      rev2Meta: 'बच्चों की देखभाल',
      rev3Text: '“नमूना टिप्पणी: काम के बाद शाम का समय और व्हाट्सएप से बुकिंग से काफी समय बचा।”',
      rev3Name: 'अनन्या एन. (नमूना)',
      rev3Meta: 'दाँतों की सफाई',
      faqLead: 'समय, भुगतान, इमरजेंसी और बच्चों की जाँच से जुड़े त्वरित उत्तर। और सवाल हों? <a href="https://wa.me/' + encodeURIComponent(CONFIG.whatsappNumber || '[YOUR NUMBER]') + '?text=' + encodeURIComponent(CONFIG.whatsappGreeting) + '" data-contact-kind="whatsapp" data-wa-base="' + CONFIG.whatsappGreeting + '" target="_blank" rel="noopener noreferrer">व्हाट्सएप पर पूछें</a>।',
      faq1Q: 'पहली मुलाकात में क्या होता है?',
      faq1A: 'पहली मुलाकात में आपकी ज़रूरतों पर शांत चर्चा, दाँतों और मसूड़ों की पूरी जाँच, ज़रूरत होने पर डिजिटल एक्स-रे और आगे के विकल्पों की स्पष्ट जानकारी शामिल होती है।',
      faq2Q: 'अपॉइंटमेंट पर क्या साथ लाना चाहिए?',
      faq2A: 'कृपया अपनी चल रही दवाइयों की सूची, पुराने डेंटल एक्स-रे/रिपोर्ट (यदि हों) और क्लेम हेतु फ़ोटो आईडी या बीमा विवरण साथ लाएँ।',
      faq3Q: 'क्या आप डेंटल इमरजेंसी देखते हैं?',
      faq3A: 'क्लिनिक समय के दौरान अचानक दाँत दर्द, सूजन या टूटे दाँत के मामलों में उसी दिन समय देने का प्रयास किया जाता है। कृपया कॉल या व्हाट्सएप करें।',
      faq4Q: 'बच्चों को किस उम्र में डेंटिस्ट के पास लाना चाहिए?',
      faq4A: 'पहले दाँत आने पर या पहले जन्मदिन के आसपास बच्चों को लाया जा सकता है। शुरुआती सहज मुलाकात से अच्छी आदतें बनती हैं।',
      faq5Q: 'भुगतान और बीमा के कौन-से विकल्प उपलब्ध हैं?',
      faq5A: 'हम UPI, डेबिट/क्रेडिट कार्ड, बैंक ट्रांसफ़र और नकद स्वीकार करते हैं। बीमा प्रतिपूर्ति (reimbursement) हेतु विस्तृत रसीदें दी जाती हैं।',
      faq6Q: 'नियमित सफाई में कितना समय लगता है?',
      faq6A: 'अधिकतर जाँच और सफाई विज़िट में लगभग 30 से 45 मिनट लगते हैं।',
      hoursSummary: 'सोम–शनि: सुबह 10 – रात 8 · रवि: अपॉइंटमेंट पर',
      hoursDay1: 'सोमवार – शनिवार',
      hoursTime1: 'सुबह 10:00 – रात 8:00',
      hoursDay2: 'रविवार',
      hoursTime2: 'अपॉइंटमेंट पर',
      optTag: '(वैकल्पिक)',
      optAny: 'कोई भी / निश्चित नहीं',
      optOther: 'सामान्य परामर्श / अन्य',
      phName: 'जैसे: प्रिया शर्मा',
      phPhone: '10 अंकों का मोबाइल नंबर',
      phMessage: 'समय से जुड़ा कोई नोट लिखें—कृपया संवेदनशील चिकित्सा जानकारी न लिखें।',
      consentLabel: 'मैं सहमत हूँ कि ' + (CONFIG.brandShort || 'BrightSmile') + ' मेरा नाम और फ़ोन नंबर केवल इस पूछताछ के लिए उपयोग करे, जैसा कि <a href="privacy.html">गोपनीयता नीति</a> में बताया गया है।',
      formCallback: 'क्लिनिक समय (सोम–शनि) में कॉल-बैक।',
      formNote: 'संवेदनशील चिकित्सा जानकारी दर्ज न करें। हमारी <a href="privacy.html">गोपनीयता नीति</a> पढ़ें।',
      locLead: (CONFIG.areaCity || '[AREA], [CITY]') + ' में स्थित। इंटरैक्टिव मानचित्र लोड करें या सीधे दिशा-निर्देश खोलें।',
      mapPrivacy: 'पेज को तेज़ और सुरक्षित रखने के लिए Google Maps केवल आपके क्लिक करने पर लोड होता है।',
      footerTagline: 'पूरे परिवार के लिए शांत, आधुनिक दंत देखभाल। ' + (CONFIG.areaCity || '[AREA], [CITY]') + ' में सेवारत।',
      footerLinksHeading: 'त्वरित लिंक',
      footerHoursHeading: 'समय',
      footerContactHeading: 'संपर्क',
      privacyLink: 'गोपनीयता नीति',
      rightsReserved: 'सर्वाधिकार सुरक्षित।',
      creditLabel: 'नमूना डेमो वेबसाइट निर्माण:',
      dialogGoForm: 'बुकिंग फ़ॉर्म पर जाएँ',
      dialogClose: 'बंद करें',
      skipLink: 'मुख्य सामग्री पर जाएँ',
      waShort: 'व्हाट्सएप',
      optSvc1: 'जाँच एवं सफाई',
      optSvc3: 'ब्रेसेस एवं अलाइनर्स',
      locStreet: 'दुकान 12, सैंपल मेडिकल प्लाज़ा, मुख्य मार्ग',
      locLandmark: 'उदाहरण लैंडमार्क के पास',
    },
  };

  /* ------------------------------------------------------------------------
     1. Live Open/Closed Status Badge (timezone-aware)
     ------------------------------------------------------------------------ */
  function formatTime12h(hhmm) {
    const parts = String(hhmm).split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1] || '0', 10);
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return m === 0 ? h12 + ' ' + period : h12 + ':' + String(m).padStart(2, '0') + ' ' + period;
  }

  function formatTimeHindi(hhmm) {
    const parts = String(hhmm).split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1] || '0', 10);
    const period = h < 12 ? 'सुबह' : h < 17 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात';
    const h12 = h % 12 || 12;
    return period + ' ' + h12 + (m === 0 ? '' : ':' + String(m).padStart(2, '0')) + ' बजे';
  }

  function updateLiveStatus() {
    const pills = document.querySelectorAll('[data-live-status]');
    if (!pills.length) return;

    const tz = (CONFIG.hours && CONFIG.hours.timezone) || 'Asia/Kolkata';
    const schedule = (CONFIG.hours && CONFIG.hours.schedule) || {};

    let weekdayIdx = 1;
    let minutesNow = 720;
    try {
      const now = new Date();
      const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const parts = fmt.formatToParts(now);
      const wkMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const wk = (parts.find(function (p) { return p.type === 'weekday'; }) || {}).value;
      const hr = parseInt((parts.find(function (p) { return p.type === 'hour'; }) || {}).value, 10) % 24;
      const mn = parseInt((parts.find(function (p) { return p.type === 'minute'; }) || {}).value, 10);
      weekdayIdx = wkMap[wk] !== undefined ? wkMap[wk] : now.getDay();
      minutesNow = hr * 60 + mn;
    } catch (_) {
      const d = new Date();
      weekdayIdx = d.getDay();
      minutesNow = d.getHours() * 60 + d.getMinutes();
    }

    const toMins = function (str) {
      const sp = str.split(':');
      return parseInt(sp[0], 10) * 60 + parseInt(sp[1] || '0', 10);
    };

    const todaySlot = schedule[String(weekdayIdx)];
    let isOpen = false;
    let textEn = 'By appointment';
    let textHi = 'अपॉइंटमेंट पर';

    if (todaySlot && todaySlot.open && todaySlot.close) {
      const openM = toMins(todaySlot.open);
      const closeM = toMins(todaySlot.close);
      if (minutesNow >= openM && minutesNow < closeM) {
        isOpen = true;
        textEn = 'Open now · Closes ' + formatTime12h(todaySlot.close);
        textHi = 'अभी खुला · ' + formatTimeHindi(todaySlot.close) + ' तक';
      } else if (minutesNow < openM) {
        textEn = 'Closed · Opens today ' + formatTime12h(todaySlot.open);
        textHi = 'बंद · आज ' + formatTimeHindi(todaySlot.open) + ' खुलेगा';
      }
    }

    if (!isOpen && textEn === 'By appointment') {
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const dayNamesHi = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
      for (let i = 1; i <= 7; i += 1) {
        const nextIdx = (weekdayIdx + i) % 7;
        const nextSlot = schedule[String(nextIdx)];
        if (nextSlot && nextSlot.open) {
          const dayLabel = i === 1 ? 'tomorrow' : dayNames[nextIdx];
          const dayLabelHi = i === 1 ? 'कल' : dayNamesHi[nextIdx];
          textEn = 'Closed · Opens ' + dayLabel + ' ' + formatTime12h(nextSlot.open);
          textHi = 'बंद · ' + dayLabelHi + ' ' + formatTimeHindi(nextSlot.open) + ' खुलेगा';
          break;
        }
      }
    }

    pills.forEach(function (pill) {
      pill.classList.toggle('is-open', isOpen);
      pill.classList.toggle('is-closed', !isOpen);
      const span = pill.querySelector('[data-live-status-text]');
      if (span) span.textContent = currentLang === 'hi-IN' ? textHi : textEn;
    });
  }

  /* ------------------------------------------------------------------------
     2. Synced Time-Slot Chips -> Form + WhatsApp Pre-filled Links
     ------------------------------------------------------------------------ */
  function buildWaUrl(baseMsg, extra) {
    const num = encodeURIComponent(CONFIG.whatsappNumber || '[YOUR NUMBER]');
    const parts = [baseMsg || CONFIG.whatsappGreeting];
    if (extra) parts.push(extra);
    if (selectedSlotValue) parts.push('Preferred slot: ' + selectedSlotValue + '.');
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(parts.join(' '));
  }

  function refreshWhatsAppLinks() {
    document.querySelectorAll('a[data-wa-base]').forEach(function (a) {
      const base = a.getAttribute('data-wa-base');
      a.setAttribute('href', buildWaUrl(base));
    });
    const note = document.getElementById('slot-wa-note');
    if (note) {
      if (selectedSlotValue) {
        note.hidden = false;
        note.textContent =
          currentLang === 'hi-IN'
            ? 'व्हाट्सएप संदेश में शामिल: ' + selectedSlotValue
            : 'Pre-filled into your WhatsApp links: ' + selectedSlotValue;
      } else {
        note.hidden = true;
      }
    }
  }

  function initTimeSlotSync() {
    document.querySelectorAll('input[name="preferred-time"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        selectedSlotValue = radio.checked ? radio.value : '';
        refreshWhatsAppLinks();
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. "Find Your Treatment" 3-Question Helper (Non-Diagnostic)
     ------------------------------------------------------------------------ */
  function initTreatmentHelper() {
    const stage = document.getElementById('helper-stage');
    const stepLabel = document.getElementById('helper-step-label');
    const slotBadge = document.getElementById('helper-slot-badge');
    if (!stage || !stepLabel) return;

    const answers = { reason: null, who: null, when: null };
    let step = 0;

    const steps = [
      {
        key: 'reason',
        qEn: 'What brings you in?',
        qHi: 'आप किस कारण से दिखाना चाहते हैं?',
        options: [
          { id: 'checkup', en: 'Routine check-up / cleaning', hi: 'नियमित जाँच / सफाई', service: 'General Check-up and Cleaning' },
          { id: 'discomfort', en: 'Tooth sensitivity / discomfort', hi: 'दाँत में संवेदनशीलता / तकलीफ', service: 'Root Canal Treatment' },
          { id: 'align', en: 'Spacing, braces or whitening', hi: 'दाँतों की सीध या सफ़ेदी', service: 'Braces and Aligners' },
          { id: 'missing', en: 'Missing tooth options', hi: 'छूटे हुए दाँत के विकल्प', service: 'Dental Implants' },
          { id: 'child', en: 'Child’s check-up', hi: 'बच्चे की दंत जाँच', service: 'Kids Dentistry' },
          { id: 'unsure', en: 'General consultation / not sure', hi: 'सामान्य परामर्श', service: 'General Consultation / Other' },
        ],
      },
      {
        key: 'who',
        qEn: 'Who is this visit for?',
        qHi: 'यह मुलाकात किसके लिए है?',
        options: [
          { id: 'self', en: 'Myself', hi: 'मेरे लिए' },
          { id: 'child', en: 'A child', hi: 'बच्चे के लिए' },
          { id: 'senior', en: 'A senior family member', hi: 'बुज़ुर्ग सदस्य के लिए' },
          { id: 'family', en: 'Multiple family members', hi: 'परिवार के कई सदस्य' },
        ],
      },
      {
        key: 'when',
        qEn: 'Which time works best?',
        qHi: 'कौन-सा समय सुविधाजनक रहेगा?',
        options: [
          { id: 'morning', en: 'Morning (10 AM – 1 PM)', hi: 'सुबह (10–1)', slotValue: 'Morning (10 AM - 1 PM)' },
          { id: 'afternoon', en: 'Afternoon (1 PM – 5 PM)', hi: 'दोपहर (1–5)', slotValue: 'Afternoon (1 PM - 5 PM)' },
          { id: 'evening', en: 'Evening (5 PM – 8 PM)', hi: 'शाम (5–8)', slotValue: 'Evening (5 PM - 8 PM)' },
          { id: 'any', en: 'Any available slot', hi: 'कोई भी उपलब्ध समय', slotValue: '' },
        ],
      },
    ];

    const render = function () {
      const hi = currentLang === 'hi-IN';
      stage.textContent = '';

      if (slotBadge) {
        slotBadge.textContent = selectedSlotValue
          ? (hi ? 'स्लॉट चुना गया' : 'Slot synced')
          : (hi ? 'गैर-निदानात्मक' : 'Non-diagnostic');
      }

      if (step < steps.length) {
        const s = steps[step];
        stepLabel.textContent = hi
          ? 'चरण ' + (step + 1) + ' / 3'
          : 'Step ' + (step + 1) + ' of 3';

        const q = document.createElement('p');
        q.className = 'helper-step__q';
        q.textContent = hi ? s.qHi : s.qEn;
        stage.appendChild(q);

        const list = document.createElement('div');
        list.className = 'helper-options';

        s.options.forEach(function (opt) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'helper-opt';

          const label = document.createElement('span');
          label.textContent = hi ? opt.hi : opt.en;
          btn.appendChild(label);

          const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          arrow.setAttribute('viewBox', '0 0 24 24');
          arrow.setAttribute('fill', 'none');
          arrow.setAttribute('stroke', 'currentColor');
          arrow.setAttribute('stroke-width', '2');
          arrow.setAttribute('aria-hidden', 'true');
          const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          p.setAttribute('d', 'M5 12h14M13 6l6 6-6 6');
          arrow.appendChild(p);
          btn.appendChild(arrow);

          btn.addEventListener('click', function () {
            answers[s.key] = opt;
            if (opt.slotValue !== undefined) {
              selectedSlotValue = opt.slotValue;
              document.querySelectorAll('input[name="preferred-time"]').forEach(function (r) {
                r.checked = Boolean(opt.slotValue) && r.value === opt.slotValue;
              });
              refreshWhatsAppLinks();
            }
            step += 1;
            render();
          });
          list.appendChild(btn);
        });

        stage.appendChild(list);

        if (step > 0) {
          const backBtn = document.createElement('button');
          backBtn.type = 'button';
          backBtn.className = 'helper-reset';
          backBtn.textContent = hi ? 'पिछला सवाल' : 'Back';
          backBtn.addEventListener('click', function () {
            step -= 1;
            render();
          });
          stage.appendChild(backBtn);
        }
        return;
      }

      // Result View — strictly enquiry formatting, NO diagnosis
      stepLabel.textContent = hi ? 'आपका संदेश तैयार है' : 'Ready to send';
      const suggestedService =
        answers.who && answers.who.id === 'child'
          ? 'Kids Dentistry'
          : (answers.reason && answers.reason.service) || 'General Consultation / Other';
      const reasonLabel = (answers.reason && (hi ? answers.reason.hi : answers.reason.en)) || '';
      const whoLabel = (answers.who && (hi ? answers.who.hi : answers.who.en)) || '';
      const whenLabel = (answers.when && (hi ? answers.when.hi : answers.when.en)) || '';

      const tag = document.createElement('span');
      tag.className = 'helper-result__tag';
      tag.textContent = hi ? 'सुझाया गया परामर्श' : 'Suggested consultation to request';

      const title = document.createElement('h3');
      title.className = 'helper-result__title';
      title.textContent = suggestedService;

      const summary = document.createElement('p');
      summary.className = 'helper-result__summary';
      summary.textContent =
        reasonLabel + ' · ' + whoLabel + ' · ' + whenLabel;

      const msgText =
        'Hi, I would like to ask about ' +
        suggestedService +
        ' (' +
        ((answers.who && answers.who.en) || 'consultation') +
        ').';

      const actions = document.createElement('div');
      actions.className = 'helper-result__actions';

      const waBtn = document.createElement('a');
      waBtn.className = 'btn btn--whatsapp';
      waBtn.href = buildWaUrl(msgText);
      waBtn.target = '_blank';
      waBtn.rel = 'noopener noreferrer';
      waBtn.setAttribute('data-contact-kind', 'whatsapp');
      waBtn.setAttribute('data-wa-base', msgText);
      waBtn.textContent = hi ? 'व्हाट्सएप पर भेजें' : 'Send on WhatsApp';

      const formBtn = document.createElement('a');
      formBtn.className = 'btn btn--outline';
      formBtn.href = '#contact';
      formBtn.textContent = hi ? 'फ़ॉर्म भरें' : 'Pre-fill callback form';
      formBtn.addEventListener('click', function () {
        const svc = document.getElementById('service');
        const msg = document.getElementById('message');
        if (svc) svc.value = suggestedService;
        if (msg && !msg.value.trim()) {
          msg.value = 'Enquiry for: ' + suggestedService + ' (' + ((answers.who && answers.who.en) || '') + ')';
        }
        const nameInput = document.getElementById('name');
        if (nameInput) window.setTimeout(function () { nameInput.focus({ preventScroll: true }); }, 400);
      });

      actions.appendChild(waBtn);
      actions.appendChild(formBtn);

      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'helper-reset';
      reset.textContent = hi ? 'फिर से शुरू करें' : 'Start over';
      reset.addEventListener('click', function () {
        step = 0;
        render();
      });

      stage.appendChild(tag);
      stage.appendChild(title);
      stage.appendChild(summary);
      stage.appendChild(actions);
      stage.appendChild(reset);
    };

    window.__rerenderHelper__ = render;
    render();
  }

  /* ------------------------------------------------------------------------
     4. One-Tap EN | हिंदी Language Toggle (no layout shift)
     ------------------------------------------------------------------------ */
  function applyLanguage(lang) {
    currentLang = lang === 'hi-IN' ? 'hi-IN' : 'en-IN';
    document.documentElement.setAttribute('lang', currentLang);
    const dict = I18N[currentLang];

    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lang-btn') === currentLang));
    });

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-i18n');
      if (dict && dict[key]) el.textContent = dict[key];
    });

    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-html');
      if (dict && dict[key]) el.innerHTML = dict[key];
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict && dict[key]) el.setAttribute('placeholder', dict[key]);
    });

    updateLiveStatus();
    refreshWhatsAppLinks();
    if (typeof window.__rerenderHelper__ === 'function') window.__rerenderHelper__();
  }

  function initLangToggle() {
    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyLanguage(btn.getAttribute('data-lang-btn'));
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Accessible Demo Notice Dialog (placeholder WA / Call links)
     ------------------------------------------------------------------------ */
  function initDemoLinkInterceptor() {
    const dialog = document.getElementById('demo-dialog');
    const titleEl = document.getElementById('demo-dialog-title');
    const bodyEl = document.getElementById('demo-dialog-body');
    const closeBtn = document.getElementById('demo-dialog-close');
    const formLink = document.getElementById('demo-dialog-form-link');
    let lastTrigger = null;
    if (!dialog) return;

    const closeDialog = function () {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      else dialog.removeAttribute('open');
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    };

    if (closeBtn) closeBtn.addEventListener('click', closeDialog);
    if (formLink) {
      formLink.addEventListener('click', function () {
        if (typeof dialog.close === 'function' && dialog.open) dialog.close();
        else dialog.removeAttribute('open');
      });
    }
    dialog.addEventListener('cancel', function () {
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    });

    document.addEventListener('click', function (event) {
      const link = event.target.closest('a[data-contact-kind]');
      if (!link) return;
      const kind = link.getAttribute('data-contact-kind');
      const isWaBlocked = kind === 'whatsapp' && CONFIG.waIsPlaceholder;
      const isPhoneBlocked = kind === 'phone' && CONFIG.phoneIsPlaceholder;
      if (!isWaBlocked && !isPhoneBlocked) return;

      event.preventDefault();
      lastTrigger = link;
      if (titleEl) {
        titleEl.textContent = kind === 'whatsapp' ? 'Demo WhatsApp Button' : 'Demo Call Button';
      }
      if (bodyEl) {
        const slotNote = selectedSlotValue ? ' (Pre-filled slot: ' + selectedSlotValue + '.)' : '';
        bodyEl.textContent =
          kind === 'whatsapp'
            ? 'This sample demo uses a placeholder WhatsApp number ([YOUR NUMBER]). On a live clinic website, this opens WhatsApp with your pre-filled message' + slotNote
            : 'This sample demo uses a placeholder phone number ([YOUR NUMBER]). On a live clinic website, this dials the clinic directly.';
      }
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    });
  }

  /* ------------------------------------------------------------------------
     6. Obfuscated Email Hydration
     ------------------------------------------------------------------------ */
  function initObfuscatedEmails() {
    document.querySelectorAll('a[data-obf-user][data-obf-domain]').forEach(function (a) {
      const user = a.getAttribute('data-obf-user');
      const domain = a.getAttribute('data-obf-domain');
      if (!user || !domain) return;
      const addr = user + '@' + domain;
      a.setAttribute('href', 'mailto:' + addr);
      a.textContent = addr;
    });
  }

  /* ------------------------------------------------------------------------
     7. Sticky Header Shadow + Mobile Menu Focus Trap & inert
     ------------------------------------------------------------------------ */
  function initHeaderAndNav() {
    const header = document.getElementById('site-header');
    const toggle = document.getElementById('nav-toggle');
    const nav = document.getElementById('site-nav');
    const main = document.getElementById('main-content');
    const footer = document.querySelector('.site-footer');

    if (header) {
      const onScroll = function () {
        header.classList.toggle('is-scrolled', window.scrollY > 12);
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    if (!toggle || !nav) return;

    const getFocusable = function () {
      return [toggle].concat(Array.from(nav.querySelectorAll('a[href], button:not([disabled])')));
    };

    const setBackgroundInert = function (shouldInert) {
      [main, footer].forEach(function (el) {
        if (!el) return;
        if (shouldInert) {
          el.setAttribute('inert', '');
          el.setAttribute('aria-hidden', 'true');
        } else {
          el.removeAttribute('inert');
          el.removeAttribute('aria-hidden');
        }
      });
    };

    const setMenuOpen = function (isOpen, restoreFocus) {
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
      nav.classList.toggle('is-open', isOpen);
      setBackgroundInert(isOpen);
      if (!isOpen && restoreFocus) toggle.focus();
    };

    toggle.addEventListener('click', function () {
      setMenuOpen(toggle.getAttribute('aria-expanded') !== 'true', false);
    });

    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        if (window.innerWidth < 1024) setMenuOpen(false, false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (!nav.classList.contains('is-open')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false, true);
        return;
      }
      if (event.key === 'Tab') {
        const focusable = getFocusable();
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    document.addEventListener('click', function (event) {
      if (nav.classList.contains('is-open') && !nav.contains(event.target) && !toggle.contains(event.target)) {
        setMenuOpen(false, false);
      }
    });

    window.addEventListener(
      'resize',
      function () {
        if (window.innerWidth >= 1024 && nav.classList.contains('is-open')) setMenuOpen(false, false);
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------------
     8. Active Nav + Scroll Reveal (transform + opacity only)
     ------------------------------------------------------------------------ */
  function initActiveNav() {
    const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
    if (!navLinks.length || !('IntersectionObserver' in window)) return;
    const sectionMap = new Map();
    navLinks.forEach(function (link) {
      const s = document.getElementById(link.getAttribute('href').slice(1));
      if (s) sectionMap.set(s, link);
    });
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            navLinks.forEach(function (l) { l.classList.remove('is-active'); });
            const active = sectionMap.get(entry.target);
            if (active) active.classList.add('is-active');
          }
        });
      },
      { rootMargin: '-38% 0px -52% 0px', threshold: 0 }
    );
    sectionMap.forEach(function (_, section) { observer.observe(section); });
  }

  function initScrollReveal() {
    const elements = document.querySelectorAll('.reveal');
    if (!elements.length) return;
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      elements.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    const revealAbove = function () {
      const viewBottom = window.innerHeight + 120;
      elements.forEach(function (el) {
        if (!el.classList.contains('is-visible') && el.getBoundingClientRect().top < viewBottom) {
          el.classList.add('is-visible');
        }
      });
    };
    const observer = new IntersectionObserver(
      function (entries, obs) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px 100px 0px', threshold: 0.04 }
    );
    elements.forEach(function (el) { observer.observe(el); });
    revealAbove();
    window.addEventListener('hashchange', function () { window.setTimeout(revealAbove, 120); });
    window.addEventListener('scroll', revealAbove, { passive: true });
  }

  /* ------------------------------------------------------------------------
     9. Service Preselect, FAQ Accordion & Click-to-Load Map Facade
     ------------------------------------------------------------------------ */
  function initServicePreselect() {
    const serviceSelect = document.getElementById('service');
    const nameInput = document.getElementById('name');
    if (!serviceSelect) return;
    document.querySelectorAll('a[data-select-service]').forEach(function (link) {
      link.addEventListener('click', function () {
        const value = link.getAttribute('data-select-service');
        if (value) serviceSelect.value = value;
        if (nameInput) window.setTimeout(function () { nameInput.focus({ preventScroll: true }); }, 400);
      });
    });
  }

  function initAccordion() {
    const triggers = Array.from(document.querySelectorAll('.faq-trigger'));
    if (!triggers.length) return;
    triggers.forEach(function (trigger, index) {
      trigger.addEventListener('click', function () {
        const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
        const panel = document.getElementById(trigger.getAttribute('aria-controls'));
        triggers.forEach(function (other) {
          if (other !== trigger) {
            other.setAttribute('aria-expanded', 'false');
            const otherPanel = document.getElementById(other.getAttribute('aria-controls'));
            if (otherPanel) {
              otherPanel.setAttribute('aria-hidden', 'true');
              otherPanel.hidden = true;
            }
          }
        });
        trigger.setAttribute('aria-expanded', String(!isExpanded));
        if (panel) {
          panel.hidden = isExpanded;
          panel.setAttribute('aria-hidden', String(isExpanded));
        }
      });
      trigger.addEventListener('keydown', function (event) {
        let next = null;
        if (event.key === 'ArrowDown') next = (index + 1) % triggers.length;
        else if (event.key === 'ArrowUp') next = (index - 1 + triggers.length) % triggers.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = triggers.length - 1;
        if (next !== null) {
          event.preventDefault();
          triggers[next].focus();
        }
      });
    });
  }

  function initMapFacade() {
    const container = document.getElementById('map-container');
    const loadBtn = document.getElementById('load-map-btn');
    if (!container || !loadBtn) return;
    loadBtn.addEventListener('click', function () {
      const src = container.getAttribute('data-map-src') || CONFIG.mapEmbedUrl;
      const title = container.getAttribute('data-map-title') || 'Clinic location map';
      if (!src) return;
      const iframe = document.createElement('iframe');
      iframe.src = src;
      iframe.title = title;
      iframe.width = '600';
      iframe.height = '400';
      iframe.loading = 'eager';
      iframe.referrerPolicy = 'no-referrer-when-downgrade';
      iframe.allowFullscreen = true;
      container.textContent = '';
      container.appendChild(iframe);
    });
  }

  /* ------------------------------------------------------------------------
     10. Hardened Form Validation & Submit
     ------------------------------------------------------------------------ */
  function initContactForm() {
    const form = document.getElementById('appointment-form');
    if (!form) return;
    const statusEl = document.getElementById('form-status');
    const submitBtn = document.getElementById('form-submit');
    const dateInput = document.getElementById('preferred-date');
    const dateHint = document.getElementById('preferred-date-hint');
    let isSubmitting = false;

    const fmtIso = function (d) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    };

    if (dateInput) {
      const today = new Date();
      const maxD = new Date(today.getTime());
      maxD.setDate(maxD.getDate() + 90);
      dateInput.min = fmtIso(today);
      dateInput.max = fmtIso(maxD);
      dateInput.addEventListener('change', function () {
        if (!dateHint) return;
        if (!dateInput.value) { dateHint.textContent = ''; return; }
        const picked = new Date(dateInput.value + 'T00:00:00');
        dateHint.textContent = picked.getDay() === 0
          ? 'Sunday visits are by prior appointment — we will confirm availability.'
          : '';
      });
    }

    const validators = {
      name: function (v) {
        const t = v.trim();
        if (!t) return 'Please enter your full name.';
        if (t.length < 2) return 'Please enter at least 2 characters.';
        if (t.length > 80) return 'Name must be 80 characters or fewer.';
        return '';
      },
      phone: function (v) {
        const cleaned = v.trim().replace(/[\s()-]/g, '');
        if (!cleaned) return 'Please enter your phone or WhatsApp number.';
        const digits = cleaned.replace(/\D/g, '');
        if (/^(\d)\1+$/.test(digits)) return 'Please enter a valid mobile number (not repeated digits).';
        if (!/^(?:\+91|91|0)?[6-9]\d{9}$/.test(cleaned)) return 'Please enter a valid 10-digit Indian mobile number.';
        return '';
      },
      'preferred-date': function (v) {
        if (!v) return '';
        if (dateInput && dateInput.min && v < dateInput.min) return 'Please choose today or a future date.';
        if (dateInput && dateInput.max && v > dateInput.max) return 'Please choose a date within the next 90 days.';
        return '';
      },
      consent: function () {
        const box = document.getElementById('consent');
        return box && box.checked ? '' : 'Please tick the box to consent to us contacting you about this enquiry.';
      },
    };

    const setErr = function (id, msg) {
      const inp = document.getElementById(id);
      const err = document.getElementById(id + '-error');
      if (!inp || !err) return;
      if (msg) { inp.setAttribute('aria-invalid', 'true'); err.textContent = msg; }
      else { inp.removeAttribute('aria-invalid'); err.textContent = ''; }
    };

    const showStatus = function (type, heading, message) {
      if (!statusEl) return;
      statusEl.hidden = false;
      statusEl.className = 'form-status form-status--' + type;
      statusEl.textContent = '';
      const s = document.createElement('strong');
      s.textContent = heading;
      const b = document.createElement('span');
      b.textContent = message;
      statusEl.appendChild(s);
      statusEl.appendChild(b);
      statusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      statusEl.focus({ preventScroll: true });
    };

    Object.keys(validators).forEach(function (id) {
      const inp = document.getElementById(id);
      if (!inp) return;
      inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'blur', function () {
        setErr(id, validators[id](inp.value));
      });
      if (inp.type !== 'checkbox') {
        inp.addEventListener('input', function () {
          if (inp.getAttribute('aria-invalid') === 'true') setErr(id, validators[id](inp.value));
        });
      }
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (isSubmitting) return;
      const hp = form.querySelector('[name="bot-field"]');
      if (hp && hp.value.trim() !== '') {
        form.reset();
        showStatus('success', 'Thank you! Request received.', 'We have noted your enquiry.');
        return;
      }
      if (statusEl) statusEl.hidden = true;
      let firstInvalid = null;
      let valid = true;
      Object.keys(validators).forEach(function (id) {
        const inp = document.getElementById(id);
        if (!inp) return;
        const msg = validators[id](inp.value);
        setErr(id, msg);
        if (msg) { valid = false; if (!firstInvalid) firstInvalid = inp; }
      });
      if (!valid) {
        if (firstInvalid) firstInvalid.focus();
        showStatus('error', 'Please check the highlighted fields', 'Please review the errors above and try again.');
        return;
      }
      isSubmitting = true;
      const orig = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending request…'; }
      const actionUrl = (CONFIG.form && CONFIG.form.action) || form.getAttribute('action') || '/';
      fetch(actionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      })
        .then(function (r) {
          if (!r.ok) throw new Error('Submission failed');
          form.reset();
          selectedSlotValue = '';
          refreshWhatsAppLinks();
          if (dateHint) dateHint.textContent = '';
          Object.keys(validators).forEach(function (id) { setErr(id, ''); });
          showStatus('success', 'Thank you! Request received.', 'Our clinic team will contact you during clinic hours to confirm availability.');
        })
        .catch(function () {
          showStatus('error', 'Could not send online right now', 'Please try again shortly or reach the clinic directly using Call or WhatsApp above.');
        })
        .finally(function () {
          isSubmitting = false;
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = orig; }
        });
    });
  }

  function setCurrentYear() {
    const el = document.getElementById('current-year');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  updateLiveStatus();
  window.setInterval(updateLiveStatus, 60000);
  initTimeSlotSync();
  initTreatmentHelper();
  initLangToggle();
  initDemoLinkInterceptor();
  initObfuscatedEmails();
  initHeaderAndNav();
  initActiveNav();
  initScrollReveal();
  initServicePreselect();
  initAccordion();
  initMapFacade();
  initContactForm();
  setCurrentYear();
})();
