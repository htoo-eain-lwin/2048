// The twelve signs, shared by the Western (tropical) and Vedic (sidereal)
// systems. Names in three traditions + the trait tags used for consensus.

import { mod } from './util.js';

const sign = (id, name, glyph, sanskrit, burmese, element, modality, ruler, tags, keywords) => ({
  id, name, glyph: `${glyph}︎`, sanskrit, burmese, element, modality, ruler, tags, keywords,
});

export const SIGNS = [
  sign('aries', 'Aries', '♈', 'Mesha', 'မိဿ', 'fire', 'cardinal', 'mars', ['leader', 'drive', 'passion'], 'bold, pioneering, impatient'),
  sign('taurus', 'Taurus', '♉', 'Vrishabha', 'ပြိဿ', 'earth', 'fixed', 'venus', ['practical', 'loyal', 'prosperity'], 'steady, sensual, stubborn'),
  sign('gemini', 'Gemini', '♊', 'Mithuna', 'မေထုန်', 'air', 'mutable', 'mercury', ['voice', 'mind', 'change'], 'curious, witty, restless'),
  sign('cancer', 'Cancer', '♋', 'Karka', 'ကရကဋ်', 'water', 'cardinal', 'moon', ['heart', 'intuition', 'loyal'], 'nurturing, protective, moody'),
  sign('leo', 'Leo', '♌', 'Simha', 'သိဟ်', 'fire', 'fixed', 'sun', ['leader', 'creative', 'generous'], 'radiant, proud, warm-hearted'),
  sign('virgo', 'Virgo', '♍', 'Kanya', 'ကန်', 'earth', 'mutable', 'mercury', ['practical', 'discipline', 'mind'], 'precise, helpful, self-critical'),
  sign('libra', 'Libra', '♎', 'Tula', 'တူ', 'air', 'cardinal', 'venus', ['harmony', 'voice', 'creative'], 'diplomatic, charming, indecisive'),
  sign('scorpio', 'Scorpio', '♏', 'Vrishchika', 'ဗြိစ္ဆာ', 'water', 'fixed', 'mars', ['passion', 'intuition', 'resilient'], 'intense, loyal, secretive'),
  sign('sagittarius', 'Sagittarius', '♐', 'Dhanu', 'ဓနု', 'fire', 'mutable', 'jupiter', ['freedom', 'spirit', 'generous'], 'adventurous, honest, blunt'),
  sign('capricorn', 'Capricorn', '♑', 'Makara', 'မကာရ', 'earth', 'cardinal', 'saturn', ['discipline', 'drive', 'practical'], 'ambitious, patient, reserved'),
  sign('aquarius', 'Aquarius', '♒', 'Kumbha', 'ကုံ', 'air', 'fixed', 'saturn', ['freedom', 'mind', 'change'], 'original, humane, detached'),
  sign('pisces', 'Pisces', '♓', 'Meena', 'မိန်', 'water', 'mutable', 'jupiter', ['intuition', 'heart', 'spirit'], 'dreamy, compassionate, elusive'),
];

export const ELEMENT_TAGS = { fire: 'passion', earth: 'practical', air: 'mind', water: 'intuition' };

export const signIndex = (longitude) => Math.floor(mod(longitude, 360) / 30);

export const signOf = (longitude) => SIGNS[signIndex(longitude)];

// "Leo 14°" style label.
export const formatPosition = (longitude, names = 'name') => {
  const s = signOf(longitude);
  return `${s[names]} ${Math.floor(mod(longitude, 30))}°`;
};
