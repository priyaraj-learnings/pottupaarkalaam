# PottuPaarkalaam advertising pack (November 2026)

Ready-made ads in English and Tamil, scripts for what needs shooting or recording, and the rules every ad must follow.

## The idea

**"வாங்கும் முன், உங்கள் மேல் பாருங்கள்" — See it on you before you buy.**
Every saree, blouse or dhoti purchase in Tamil Nadu comes with the same worry: *will it suit me?* PottuPaarkalaam answers
it in a minute, from a photo of the fabric and a selfie, for free. Show the doubt, then the answer.

Who to reach first: women 22–55 in Tamil Nadu buying for weddings, functions and festivals; mothers buying for daughters;
people sending fabric to a tailor. Secondary: men buying veshti / shirts for functions.

## Ready to use (this folder)

| File | Where to use |
|---|---|
| `pottupaarkalaam-ad-square-en.png` / `-ta.png` (1080×1080) | Instagram / Facebook feed, WhatsApp |
| `pottupaarkalaam-ad-story-en.png` / `-ta.png` (1080×1920) | Instagram / Facebook Stories, **WhatsApp Status**, print A4 poster |
| `pottupaarkalaam-ad-wide-en.png` / `-ta.png` (1200×628) | Facebook link ads, Google Display, website banners |
| `pottupaarkalaam-reel-15s-en.mp4` / `-ta.mp4` (1080×1920, 15 s, silent) | Instagram Reels, YouTube Shorts, WhatsApp Status, Facebook |

The reels are silent on purpose: add a song from the Instagram / YouTube music library when you post (those are licensed
for the platform). Do not add film songs yourself.

The QR code opens `https://pp.inaivuit.com/?utm_source=ad`. For a shop's poster, use **/admin → Settings → Models &
shops → Print poster** instead: it carries that shop's own code.

To change the words or swap the picture: edit `source/ad.html` / `source/scene.html`, replace `source/before.jpg` and
`source/after.jpg`, then run `node render.cjs` and `node scenes.cjs` in `source/` (needs Playwright) and the ffmpeg
command in this file's history.

> **Before paying to promote these:** the example picture (the mannequin saree and the woman wearing it) came from the
> UduthiPaar demo. Confirm you have the right to use that woman's likeness in PottuPaarkalaam ads, or swap in your own
> before / after: a real fabric photo and a picture the app made of you, a family member or a customer **who agreed in
> writing** to appear in ads. Your own real result is also more convincing.

## Scripts to shoot or record

### 1. 30-second film (Instagram, YouTube, Facebook) — "அம்மா, இது எனக்கு நல்லா இருக்குமா?"

| Time | Picture | Words (Tamil) | (English meaning) |
|---|---|---|---|
| 0–4 s | A textile shop. Daughter holds a silk saree against herself, unsure. Mother frowns. | **மகள்:** "அம்மா, இது எனக்கு நல்லா இருக்குமா?" | "Amma, will this suit me?" |
| 4–8 s | Mother takes out her phone, photographs the saree on the counter. | **அம்மா:** "யோசிக்க வேண்டாம். போட்டுப் பார்க்கலாம்!" | "Don't guess. Let's try it on!" |
| 8–13 s | Phone screen: the PottuPaarkalaam app, saree photo added, daughter's selfie added, taps ✨ அணிந்து பார். | (sound of a tap) | |
| 13–20 s | The picture appears: the daughter wearing that saree, "AI-generated" label visible. Both smile. | **மகள்:** "வாவ்! இதுதான்!" | "Wow! This is the one!" |
| 20–25 s | They send it to the family WhatsApp group with "Help me choose"; replies "2!" "2!" pop in. | **அம்மா:** "எல்லாரும் 2-தான் சொல்றாங்க!" | "Everyone says number 2!" |
| 25–30 s | End card (use the reel's last scene). | **Voice:** "வாங்கும் முன், உங்கள் மேல் பாருங்கள். PottuPaarkalaam. மாதந்தோறும் இலவசப் படங்கள்." | "See it on you before you buy. Free pictures every month." |

On screen at the end, small: *"With a verified mobile number. Pictures are AI-made previews; real clothes may look
different."* Shoot with people who sign a release (name, photo, ads, all platforms, duration). Show the real app.

### 2. 6-second bumper (YouTube, Reels)
Saree on a counter → *snap* → the same saree on her (AI label visible) → "PottuPaarkalaam: வாங்கும் முன் பாருங்கள்."

### 3. 20-second radio / FM / auto announcement (Tamil)
> "புது புடவை வாங்கப் போறீங்களா? 'எனக்கு நல்லா இருக்குமா'ன்னு கவலையா? இனி கவலை வேண்டாம்!
> PottuPaarkalaam-ல துணியை ஒரு போட்டோ எடுங்க, உங்க செல்ஃபியைச் சேருங்க — ஒரு நிமிஷத்துல நீங்களே அதைக்
> கட்டியிருக்கிற மாதிரி பாருங்க! மாசா மாசம் இலவசப் படங்கள். pp.inaivuit.com. PottuPaarkalaam — வாங்கும் முன்,
> உங்கள் மேல் பாருங்கள்!"

(Say "AI மூலம் உருவாக்கப்படும் முன்னோட்டப் படம்" if the station asks for a disclaimer line.)

### 4. WhatsApp Status — one a day for a week
1. Story image (Tamil). 2. Reel (Tamil). 3. "இந்தப் புடவையா, அந்தப் புடவையா? 🤔" + two of your own pictures → "PottuPaarkalaam-ல பார்த்தேன்!"
4. Story image (English). 5. "Invite a friend: you both get 2 free pictures" + your invite link (account menu → Invite friends).
6. A real customer's picture (with their written OK). 7. Reel (English).

## Ad text to paste

**Meta (Instagram / Facebook)**
- Primary text (TA): "வாங்கும் முன், புடவை உங்கள் மேல் எப்படி இருக்கும் என்று பாருங்கள்! துணியைப் படம் எடுங்கள், செல்ஃபியைச் சேருங்கள் — ஒரு நிமிடத்தில் நீங்கள் அணிந்திருப்பதைப் பாருங்கள். மாதந்தோறும் இலவசப் படங்கள் (சரிபார்த்த மொபைல் எண்ணுடன்)."
- Primary text (EN): "Will that saree suit you? Photograph the fabric, add your selfie, and see yourself wearing it in about a minute. Free pictures every month with your mobile number."
- Headline: "See it on you before you buy" / "வாங்கும் முன் பாருங்கள்" · Button: **Learn more** or **Sign up** · Link: `https://pp.inaivuit.com/?utm_source=meta&utm_campaign=launch`

**Google (Search, responsive ads)** — headlines (≤30 characters):
"Try Sarees On Your Photo" · "See It On You Before Buying" · "Virtual Saree Try-On" · "Free Pictures Every Month" · "Blouse & Saree Try-On App" · "In Tamil and English" · "Photo of Fabric + Your Selfie"
Descriptions (≤90): "Photograph the fabric, add your selfie and see yourself wearing it in about a minute." · "Sarees, blouses, chudidhar, lehenga, dhoti. AI preview pictures. Free with your mobile number."
Keywords: virtual saree try on, saree try on app, blouse design try on, புடவை டிரை, saree trial online, how will this saree look on me.

## Launch plan (first month)

- **Budget:** start ₹300–500 a day on Meta (Reels + Stories placements, Tamil Nadu, women 22–55, Tamil and English
  ad sets), ₹200 a day on Google Search with the keywords above. After 7 days keep the better language / creative.
- **Timing:** Thai-month weddings and **Pongal (14 January 2027)**: start Pongal ads from 1 January with the Pongal
  background (Try on → Background → Pongal) in your own example pictures.
- **Offline:** shop QR posters (Models & shops), so you can see which shops bring customers.
- **Measure:** /admin → Overview funnel (visitors → started a try-on → signed up → paid) and the `utm_source` of each link.
- **Turn on before ads run:** the starter pack (Settings → Prices & features), the Google review link, and the monthly email.

## Rules every ad must follow

- **AI label:** every picture made by the app keeps its "AI-generated · PottuPaarkalaam" label in ads (IT Rules 2021,
  rule 3(3)). Never crop it out or present a picture as a real photo.
- **Honest claims (ASCI Code; Consumer Protection Act 2019):** "free" always with "with a verified mobile number";
  say pictures are previews and real clothes may look different; no "100% accurate", no fake reviews or made-up
  customers; show only real results the app actually made.
- **People in ads:** written consent from everyone shown (models, customers, family), covering ads on all platforms;
  never children; never famous people.
- **No dark patterns (CCPA Guidelines 2023):** no fake countdowns or "only today" offers unless true.
- **Music and fonts:** only platform-licensed music; the Noto Sans Tamil font used here is free for ads (OFL).
- **Platform policies:** Meta and Google allow before / after clothing pictures; keep the AI label and avoid body-shape
  claims ("look slimmer").
