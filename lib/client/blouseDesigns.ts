// The blouse designs a saree or lehenga picture can be made with (the codes of
// lib/prompts.ts BLOUSE_DESIGNS, which stays on the server). '' = the tailor's
// choice: the AI keeps the blouse as the clothes suggest.

export type BlouseNeck = 'BOAT' | 'HIGH' | 'ROUND' | 'V' | 'SWEETHEART' | 'COLLAR' | 'DEEP_BACK'
export type BlouseSleeve = 'NONE' | 'SHORT' | 'PUFF' | 'ELBOW' | 'THREE_QUARTER' | 'FULL'

export type BlouseDesign = { code: string; en: string; ta: string; neck: BlouseNeck; sleeve: BlouseSleeve }

export const BLOUSE_DESIGNS: readonly BlouseDesign[] = [
  { code: 'BOAT_NECK_ELBOW', en: 'Boat neck, elbow sleeves', ta: 'படகுக் கழுத்து, முழங்கை வரை கைகள்', neck: 'BOAT', sleeve: 'ELBOW' },
  { code: 'HIGH_NECK_FULL', en: 'High neck, full sleeves', ta: 'உயர்ந்த கழுத்து, முழுக் கைகள்', neck: 'HIGH', sleeve: 'FULL' },
  { code: 'ROUND_NECK_SHORT', en: 'Round neck, short sleeves', ta: 'வட்டக் கழுத்து, சிறிய கைகள்', neck: 'ROUND', sleeve: 'SHORT' },
  { code: 'V_NECK_ELBOW', en: 'V neck, elbow sleeves', ta: 'V கழுத்து, முழங்கை வரை கைகள்', neck: 'V', sleeve: 'ELBOW' },
  { code: 'SWEETHEART_SLEEVELESS', en: 'Sweetheart neck, sleeveless', ta: 'ஸ்வீட்ஹார்ட் கழுத்து, கைகள் இல்லை', neck: 'SWEETHEART', sleeve: 'NONE' },
  { code: 'PUFF_SLEEVE', en: 'Round neck, puff sleeves', ta: 'வட்டக் கழுத்து, பஃப் கைகள்', neck: 'ROUND', sleeve: 'PUFF' },
  { code: 'COLLAR_NECK', en: 'Collar neck, 3/4 sleeves', ta: 'காலர் கழுத்து, முக்கால் கைகள்', neck: 'COLLAR', sleeve: 'THREE_QUARTER' },
  { code: 'DEEP_BACK_SHORT', en: 'Deep U back, short sleeves', ta: 'ஆழமான U முதுகு, சிறிய கைகள்', neck: 'DEEP_BACK', sleeve: 'SHORT' },
]

export const TAILORS_CHOICE = { en: "Tailor's choice", ta: 'தையல்காரர் விருப்பம்' }

// The outfits that have a blouse: a saree, a lehenga, or a blouse photo of its own.
export const BLOUSE_CATEGORIES: readonly string[] = ['SAREE', 'LEHENGA', 'BLOUSE']

export const hasBlouse = (categories: readonly string[]) => categories.some(category => BLOUSE_CATEGORIES.includes(category))

export function blouseDesign(code: string | null | undefined) {
  return BLOUSE_DESIGNS.find(design => design.code === code) ?? null
}

// The design's name in the chosen language (t from useT(), or tr); '' / unknown: the tailor's choice.
export function blouseDesignName(code: string | null | undefined, t: (en: string, ta: string) => string) {
  const design = blouseDesign(code)
  return design ? t(design.en, design.ta) : t(TAILORS_CHOICE.en, TAILORS_CHOICE.ta)
}
