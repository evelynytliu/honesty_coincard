import cardAFront from './card_a_front.jpg';
import cardABack from './card_a_back.jpg';
import cardBFront from './card_b_front.jpg';
import cardBBack from './card_b_back.jpg';
import heroImg from './hero.jpg';

export default {
  year: 2027,
  theme: 'theme-2027',
  heroImg,
  heroAlt: '2027 Year of the Goat',
  heroTitle: '2027 三陽開泰',
  introDropCap: '迎',
  introText: '接 2027 丁未羊年，今年推出「三陽開泰」與「好運綿綿」兩款一元賀歲小卡，一款典雅、一款可愛，把滿滿的好運送給夥伴與客戶。',
  // TODO: confirm the deadline with Henry
  deadline: new Date('2027-01-08T17:00:00+08:00'),
  deadlineLabel: '2027/1/8 (五) 17:00',
  groupName: '群英通訊處',
  season: { from: '2026-06-01T00:00:00+08:00', to: '2027-06-01T00:00:00+08:00' },
  settingsKey: 'is_booking_forced_open_2027',
  // TODO: confirm pricing with Henry (same tiers as 2026 for now)
  pricingTiers: [
    { min: 1500, price: 4.5 },
    { min: 1000, price: 5.0 },
    { min: 500, price: 6.0 },
    { min: 300, price: 7.0 },
    { min: 200, price: 9.0 },
    { min: 0, price: 9.0 },
  ],
  highlights: ['🖨️ 雙面彩色印刷', '✨ 霧膜＋局部上光', '✉️ 包含小卡及OPP袋', '💰 包含一元硬幣'],
  notes: [
    '正面採霧膜加局部上光，圖案部分會有亮面光澤。',
    '金色為印刷色，非實際金屬燙金。',
    '圖中的一元硬幣為示意圖。',
  ],
  cards: [
    {
      id: 'a', label: 'Design A', name: '三陽開泰', short: '三陽', front: cardAFront, back: cardABack, print: cardAFront,
      desc: '一元硬幣就是正中央的太陽，三隻金羊迎著暖陽，祝福否極泰來、萬事亨通。',
    },
    {
      id: 'b', label: 'Design B', name: '好運綿綿', short: '綿綿', front: cardBFront, back: cardBBack, print: cardBFront,
      desc: '圓滾滾的小綿羊把硬幣抱在懷裡，身旁有梅花、燈籠和彩色毛線球，好運就像毛線一樣綿綿不絕。',
    },
  ],
};
