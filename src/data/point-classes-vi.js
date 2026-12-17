/**
 * Study filters for five-shu, front-mu, back-shu, and eight influential points.
 * Standard teaching sets. Not a treatment list.
 */

const fiveShu = {
  jing: ['LU11', 'LI1', 'ST45', 'SP1', 'HT9', 'SI1', 'BL67', 'KI1', 'PC9', 'TE1', 'GB44', 'LR1'],
  ying: ['LU10', 'LI2', 'ST44', 'SP2', 'HT8', 'SI2', 'BL66', 'KI2', 'PC8', 'TE2', 'GB43', 'LR2'],
  shu: ['LU9', 'LI3', 'ST43', 'SP3', 'HT7', 'SI3', 'BL65', 'KI3', 'PC7', 'TE3', 'GB41', 'LR3'],
  jingRiver: ['LU8', 'LI5', 'ST41', 'SP5', 'HT4', 'SI5', 'BL60', 'KI7', 'PC5', 'TE6', 'GB38', 'LR4'],
  he: ['LU5', 'LI11', 'ST36', 'SP9', 'HT3', 'SI8', 'BL40', 'KI10', 'PC3', 'TE10', 'GB34', 'LR8'],
};

const mu = ['LU1', 'ST25', 'CV12', 'LR13', 'CV14', 'CV4', 'CV3', 'GB25', 'CV17', 'CV5', 'GB24', 'LR14'];
const backShu = ['BL13', 'BL25', 'BL21', 'BL20', 'BL15', 'BL27', 'BL28', 'BL23', 'BL14', 'BL22', 'BL19', 'BL18'];
const bahui = ['BL11', 'GB34', 'LR13', 'CV12', 'CV17', 'BL17', 'GB39', 'LU9'];

export const pointClassFilters = [
  { id: 'all', label: 'Tất cả' },
  { id: 'wushu', label: 'Ngũ du' },
  { id: 'jing', label: 'Tỉnh' },
  { id: 'ying', label: 'Huỳnh' },
  { id: 'shu', label: 'Du' },
  { id: 'jingRiver', label: 'Kinh huyệt' },
  { id: 'he', label: 'Hợp' },
  { id: 'mu', label: 'Mộ' },
  { id: 'backShu', label: 'Bối du' },
  { id: 'mudu', label: 'Mộ du' },
  { id: 'bahui', label: 'Bát hội' },
];

const sets = {
  jing: fiveShu.jing,
  ying: fiveShu.ying,
  shu: fiveShu.shu,
  jingRiver: fiveShu.jingRiver,
  he: fiveShu.he,
  wushu: [...fiveShu.jing, ...fiveShu.ying, ...fiveShu.shu, ...fiveShu.jingRiver, ...fiveShu.he],
  mu,
  backShu,
  mudu: [...mu, ...backShu],
  bahui,
};

export function getPointClassCodes(id) {
  if (!id || id === 'all') return null;
  return new Set(sets[id] || []);
}

export function pointClassLabel(id) {
  return pointClassFilters.find((item) => item.id === id)?.label || '';
}
