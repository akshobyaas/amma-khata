// One-box quick add: "tea 40", "40 tea", "petrol 500 full 4.5L" → { name, amount, litres?, fullTank? }.
export function parseQuick(text) {
  let s = ' ' + String(text || '').replace(/₹/g, ' ').trim() + ' ';
  const out = {};
  const litres = s.match(/\s(\d+(?:\.\d+)?)\s*(?:l|L|ltr|litres?)(?=\s)/);
  if (litres) { out.litres = Number(litres[1]); s = s.replace(litres[0], ' '); }
  if (/\sfull(?:\s+tank)?\s/i.test(s)) { out.fullTank = true; s = s.replace(/\sfull(?:\s+tank)?(?=\s)/i, ' '); }
  s = s.replace(/\s(?:rs\.?|inr)(?=\s)/gi, ' ');
  const nums = [...s.matchAll(/\s(\d+(?:\.\d+)?)(?=\s)/g)];
  if (!nums.length) return null;
  const last = nums[nums.length - 1];
  const amount = Number(last[1]);
  if (!(amount > 0)) return null;
  const rest = (s.slice(0, last.index) + ' ' + s.slice(last.index + last[0].length)).replace(/\s+/g, ' ').trim();
  const name = rest ? rest[0].toUpperCase() + rest.slice(1).toLowerCase() : 'Expense';
  return { name, amount, ...out };
}
