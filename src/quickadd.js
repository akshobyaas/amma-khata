// One-box quick add: "tea 40", "40 tea", "petrol 500 full 4.5L", "dinner 1200 split 4"
// → { name, amount, litres?, fullTank?, share? }. share is his part of a bill split 2–20 ways.
export function parseQuick(text) {
  let s = ' ' + String(text || '').replace(/₹/g, ' ').trim() + ' ';
  const out = {};
  const litres = s.match(/\s(\d+(?:\.\d+)?)\s*(?:l|L|ltr|litres?)(?=\s)/);
  if (litres) { out.litres = Number(litres[1]); s = s.replace(litres[0], ' '); }
  if (/\sfull(?:\s+tank)?\s/i.test(s)) { out.fullTank = true; s = s.replace(/\sfull(?:\s+tank)?(?=\s)/i, ' '); }
  s = s.replace(/\s(?:rs\.?|inr)(?=\s)/gi, ' ');
  let ways = null;
  const split = s.match(/\ssplit\s+(\d+)(?=\s)/i);
  if (split) { ways = Number(split[1]); s = s.replace(split[0], ' '); }
  const nums = [...s.matchAll(/\s(\d+(?:\.\d+)?)(?=\s)/g)];
  if (!nums.length) return null;
  const last = nums[nums.length - 1];
  const amount = Number(last[1]);
  if (!(amount > 0)) return null;
  const rest = (s.slice(0, last.index) + ' ' + s.slice(last.index + last[0].length)).replace(/\s+/g, ' ').trim();
  const name = rest ? rest[0].toUpperCase() + rest.slice(1).toLowerCase() : 'Expense';
  if (ways >= 2 && ways <= 20) out.share = Math.round(amount / ways * 100) / 100;
  return { name, amount, ...out };
}
