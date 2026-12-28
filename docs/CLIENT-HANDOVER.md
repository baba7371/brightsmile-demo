# Dental Clinic Website — Handover Guide

> **Regulatory note:** Content and website wording must be checked and approved by the clinic's dentist before launch (**verify with State Dental Council / National Dental Commission**). This guide is not legal advice.

---

## English Version (Plain & Simple)

### What Is Enabled on This Site
- **WhatsApp button:** Visitors tap and message the clinic WhatsApp directly (for appointments and general information only — no diagnosis or medicine advice).
- **Call button:** Visitors dial the clinic reception number directly.
- **Appointment request form:** Submissions are saved in **Netlify Forms** (backup storage) and sent to the clinic reception email (**default alert channel**, including the optional short scheduling note). The clinic never needs to log into Netlify.
- **Printable A5 clinic card (`clinic-card.html`):** Name, credentials, timings, address, and QR code to your site URL.
- **Click-to-load Google Maps:** Loads only when a visitor taps **Load Map**.
- **Optional (only if enabled for your clinic):** Google Sheet log (`Appointment Requests` tab), Telegram desk alert, or cookie-free analytics. Check `privacy.html` on the live site to confirm exactly which services are active.

### Dentist Pre-Launch Confirmation (Required)
- Confirm the clinic name, address, timings, holidays (ISO dates `YYYY-MM-DD`), fees, and services list.
- Confirm your **National Dental Commission / State Dental Council** registration council and registration number (**verify with State Dental Council**).
- **Confirm `registerUrl`:** Verify that the `"Verify on the official register"` link in `site.dental.config.json` / `clients/<slug>.json` points to the current official National Dental Commission or State Dental Council register URL.
- Confirm and record `approval.contentApproved = true`, `approval.approvedBy`, `approval.approvedOn`, and `approval.version`.

### Responding to Appointment Requests
- During clinic hours, respond promptly to new appointment requests received by email, phone, or WhatsApp.
- If the optional Google Sheet (`Appointment Requests` tab) is enabled for your clinic, use the **Status** dropdown: `New`, `Called`, `Booked`, `Not interested`.
- The optional scheduling note is sent in the clinic email only — it is not written to application logs or the optional Sheet.

### Updates, Ownership & Exit
- To update timings, fees, holidays, services, or dentist details, contact your site maintainer.
- Your domain stays in **your own registrar account**. If you choose to stop the service, you receive the static website files and an export of stored appointment requests.

---

## हिंदी संस्करण (संक्षिप्त मार्गदर्शिका)

> **सूचना:** वेबसाइट की सभी जानकारी और शब्दावली को लाइव करने से पहले दंत चिकित्सक द्वारा जाँचना और स्वीकृत करना आवश्यक है (**राज्य दंत परिषद / राष्ट्रीय दंत आयोग से सत्यापित करें**)।

### इस वेबसाइट पर सक्रिय सुविधाएँ
- **व्हाट्सएप बटन:** आगंतुक सीधे क्लिनिक व्हाट्सएप पर अपॉइंटमेंट और सामान्य जानकारी के लिए संदेश भेजते हैं (निदान या दवा सलाह नहीं)।
- **कॉल बटन:** आगंतुक सीधे क्लिनिक रिसेप्शन नंबर पर कॉल करते हैं।
- **अपॉइंटमेंट अनुरोध फ़ॉर्म:** हर अनुरोध **Netlify Forms** में सुरक्षित रहता है और आपके क्लिनिक ईमेल पर भेजा जाता है (संक्षिप्त समय नोट केवल ईमेल में जाता है; लॉग या शीट में नहीं)। आपको Netlify में लॉगिन करने की ज़रूरत नहीं है।
- **प्रिंट करने योग्य क्लिनिक कार्ड (`clinic-card.html`):** नाम, पंजीकरण विवरण, समय, पता और QR कोड।
- **वैकल्पिक सुविधाएँ (केवल सक्षम होने पर):** Google Sheet (`Appointment Requests` टैब) या Telegram सूचना। सक्रिय सेवाओं की पुष्टि के लिए लाइव `privacy.html` देखें।

### लाइव करने से पहले पुष्टि करें
- क्लिनिक का नाम, पता, समय, अवकाश की तारीख़ें, शुल्क और सेवाएँ जाँच लें।
- **National Dental Commission / State Dental Council** परिषद नाम और पंजीकरण संख्या की पुष्टि करें (**State Dental Council से सत्यापित करें**)।
- **`registerUrl` की पुष्टि करें:** जाँच लें कि आधिकारिक रजिस्टर का लिंक सही और चालू सरकारी पेज पर जाता है।

### बदलाव और मालिकाना हक़
समय, शुल्क, अवकाश या सेवाओं में बदलाव के लिए अपने वेबसाइट रखरखाव संपर्क को संदेश भेजें। आपका **डोमेन** हमेशा आपके अपने खाते में रहता है। सेवा बंद करने पर पूरी वेबसाइट फ़ाइलें और सहेजे गए अपॉइंटमेंट अनुरोध एक्सपोर्ट आपको दे दिए जाते हैं।
