# Writing the app in English and Tamil

Every customer-facing text is bilingual. In components: `const t = useT()` (lib/client/language.ts) and
`t('English', 'தமிழ்')`; outside React use `tr(en, ta)`. Garment names: `useCategoryName()` /
`useSourceName()` (lib/client/categoryNames.ts), never `categoryLabel` on screens. Text with markup: a ternary on
`useLanguage() === 'ta'`. Admin screens (/admin) are English only.

Style: simple, polite spoken Tamil a 50-year-old shopper in Tamil Nadu understands; "நீங்கள்" forms; short buttons.
Keep brand and app names as they are: PottuPaarkalaam, Plus, UPI, UTR, WhatsApp, Google, OpenAI, PhonePe, Paytm, Google Pay, BHIM.

Glossary: picture (AI result) = படம்; photo = புகைப்படம்; Try on = அணிந்து பார்; credits = கிரெடிட்கள் (one: கிரெடிட்);
free credits = இலவச கிரெடிட்கள்; Recharge = ரீசார்ஜ்; My pictures = என் படங்கள்; Sign in = உள்நுழை; Sign out = வெளியேறு;
Save = சேமி; Share = பகிர்; Delete = நீக்கு; Cancel = ரத்து; Back = பின்செல்; Next = அடுத்து; Done = முடிந்தது;
mobile number = மொபைல் எண்; account = கணக்கு; family = குடும்பம்; family member = குடும்ப உறுப்பினர்;
tailor = தையல்காரர்; blouse = ரவிக்கை; saree = புடவை; fabric = துணி; design = வடிவமைப்பு; neck = கழுத்து;
sleeves = கைகள்; gallery = கேலரி; plan = திட்டம்; pack = தொகுப்பு; days = நாட்கள்; valid until = வரை செல்லும்;
HD quality = HD தரம்; renew = புதுப்பி.
