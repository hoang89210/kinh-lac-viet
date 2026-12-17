/**
 * Daily 5-point lesson and confuse-pair quiz.
 * Same calendar day always returns the same five points.
 */

export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

/**
 * @param {Array<{ code: string, meridian: string, order: number, modeled: boolean }>} points
 */
export function buildDailyLesson(points, date = new Date()) {
  const groups = new Map();
  for (const point of points) {
    if (!point.modeled) continue;
    if (!groups.has(point.meridian)) groups.set(point.meridian, []);
    groups.get(point.meridian).push(point);
  }
  const packs = [...groups.values()]
    .map((list) => list.slice().sort((a, b) => a.order - b.order))
    .filter((list) => list.length >= 5)
    .sort((a, b) => a[0].meridian.localeCompare(b[0].meridian, 'zh'));
  if (!packs.length) return [];
  const n = dayNumber(date);
  const pack = packs[n % packs.length];
  const start = n % (pack.length - 4);
  return pack.slice(start, start + 5).map((point) => point.code);
}

export function buildConfuseDeck(codes, links, modeledCodes) {
  const modeled = modeledCodes instanceof Set ? modeledCodes : new Set(modeledCodes);
  const questions = [];
  for (const code of codes) {
    const distractor = (links[code]?.confuse || []).find((item) => modeled.has(item) && item !== code);
    if (distractor) questions.push({ target: code, distractor });
  }
  return questions;
}
