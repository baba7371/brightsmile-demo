# Manual Real-Device Test Checklist

Run before every live client launch (tick each item once tested on a real device):

## Android Chrome (mid-range phone over mobile data / throttled 3G)
- [ ] Hero headline, status badge, CTAs, and arch photo load cleanly above the fold
- [ ] `EN | हिंदी` toggle switches all text smoothly with no sideways jump
- [ ] Reload remembers chosen language (`localStorage`)
- [ ] Sticky mobile `Call` + `WhatsApp` bar never overlaps footer text
- [ ] Tapping `WhatsApp` opens app with pre-filled text matching chosen language
- [ ] Tapping `Call` opens dialer with exact clinic number
- [ ] Tapping `Get Directions` opens Google Maps app to exact pin
- [ ] `"Load Interactive Map"` loads map only after tap
- [ ] Form submit validates empty, `0000000000`, unchecked consent, and Sunday hint
- [ ] Successful submit shows `"Also message us on WhatsApp"` button with name + slot only

## Samsung Internet
- [ ] Header, language toggle, and mobile drawer open/close smoothly
- [ ] Consent checkbox stays `22×22px` beside readable label text
- [ ] Date picker and time-slot chips work cleanly

## iPhone Safari (iOS)
- [ ] Safe-area bottom padding keeps sticky bar clean above home indicator
- [ ] `tel:` and `wa.me` links launch native Phone / WhatsApp apps
- [ ] Date picker displays cleanly and allows optional submission
- [ ] No horizontal scroll/bounce on 390px/375px screens

## Accessibility & Edge Layouts
- [ ] **200% browser zoom** (desktop Chrome/Firefox): no clipped text or broken overlaps
- [ ] **Landscape phone (`~640×360`)**: header scrolls away cleanly and bottom bar hides
- [ ] **Keyboard-only navigation**: Tab wraps inside open mobile menu; Escape closes it; visible focus rings on dark & light buttons
- [ ] **End-to-end live lead test**: appears in Netlify Forms, Google Sheet row, and owner alert
