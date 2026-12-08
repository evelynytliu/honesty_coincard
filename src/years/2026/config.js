import cardAFront from './card_a_front.png';
import cardABack from './card_a_back.png';
import cardBFront from './card_b_front.png';
import cardBBack from './card_b_back.png';
import printAFront from './print_a_front.png';
import printBFront from './print_b_front.png';
import heroImg from './hero.png';

export default {
  year: 2026,
  theme: 'theme-2026',
  heroImg,
  heroAlt: '2026 Year of the Horse',
  heroTitle: '2026 金馬呈祥',
  introDropCap: '迎',
  introText: '接充滿希望的 2026 馬年，讓我們以「金馬呈祥」與「馬上有錢」這兩款一元賀歲小卡，表達對夥伴與客戶最真摯的祝福。',
  deadline: new Date('2026-01-23T17:00:00+08:00'),
  deadlineLabel: '2026/1/23 (五) 17:00',
  groupName: '群英通訊處',
  // Orders placed in this window count toward this year.
  season: { from: null, to: '2026-06-01T00:00:00+08:00' },
  settingsKey: 'is_booking_forced_open',
  pricingTiers: [
    { min: 1500, price: 4.5 },
    { min: 1000, price: 5.0 },
    { min: 500, price: 6.0 },
    { min: 300, price: 7.0 },
    { min: 200, price: 9.0 },
    { min: 0, price: 9.0 },
  ],
  highlights: ['🖨️ 雙面彩色印刷', '✉️ 包含小卡及OPP袋', '💰 包含一元硬幣'],
  notes: [
    '為維持團購之最高 CP 值，圖像採擬真印刷漸層色，非實際金屬燙金。',
    '圖中的一元硬幣為示意圖。',
  ],
  cards: [
    { id: 'a', label: 'Design A', name: '金馬呈祥', short: '金馬', front: cardAFront, back: cardABack, print: printAFront },
    { id: 'b', label: 'Design B', name: '馬上有錢', short: '馬上', front: cardBFront, back: cardBBack, print: printBFront },
  ],
};
