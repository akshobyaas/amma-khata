// Picks a category for a spend: what Akshobya taught it first, then built-in words, else untagged (null).
// Kept free of imports so the Gmail script can use an identical copy (apps-script/categorise.gs).
var CATEGORY_WORDS = {
  'Bike-Fuel': ['petrol', 'fuel', 'diesel', 'indian oil', 'iocl', 'hpcl', 'hp petrol', 'bharat petroleum', 'bpcl', 'shell', 'nayara'],
  'Bike-Service': ['service', 'servicing', 'oil change', 'mechanic', 'garage', 'bike wash', 'water wash', 'puncture', 'tyre', 'alignment'],
  'Bike-Parts': ['route95', 'cable', 'mirror', 'mount', 'handlebar', 'headlight', 'spares', 'royal enfield'],
  'Riding gear': ['helmet', 'gloves', 'riding jacket', 'boots', 'balaclava'],
  'Food': ['swiggy', 'zomato', 'tea', 'chai', 'coffee', 'cafe', 'hotel', 'restaurant', 'lunch', 'dinner', 'breakfast', 'snacks', 'dosa', 'biryani', 'juice', 'bakery', 'darshini'],
  'Groceries': ['grocery', 'groceries', 'blinkit', 'zepto', 'instamart', 'bigbasket', 'dmart', 'vegetables', 'milk', 'rice', 'more supermarket'],
  'Travel': ['ola', 'uber', 'rapido', 'auto', 'bus', 'ksrtc', 'train', 'irctc', 'redbus', 'metro', 'flight', 'toll', 'fastag', 'parking'],
  'Shopping': ['amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'decathlon', 'shopping', 'shirt', 'shoes', 'socks'],
  'Bills & recharge': ['jio', 'airtel', 'vi recharge', 'recharge', 'electricity', 'bescom', 'cesc', 'wifi', 'broadband', 'rent', 'gas', 'water bill'],
  'Health': ['pharmacy', 'medical', 'medicine', 'hospital', 'clinic', 'apollo', 'medplus', 'doctor', 'tablets'],
  'College': ['college', 'fees', 'xerox', 'print', 'stationery', 'books', 'exam'],
  'Fun': ['movie', 'pvr', 'inox', 'bookmyshow', 'netflix', 'spotify', 'prime', 'hotstar', 'game', 'steam'],
};

function catKey(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }

function categorise(name, learned) {
  var k = catKey(name);
  if (!k) return null;
  if (learned && learned[k]) return learned[k];
  var padded = ' ' + k.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  for (var cat in CATEGORY_WORDS) {
    var words = CATEGORY_WORDS[cat];
    for (var i = 0; i < words.length; i++) if (padded.indexOf(' ' + words[i] + ' ') >= 0) return cat;
  }
  return null;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { categorise: categorise, catKey: catKey, CATEGORY_WORDS: CATEGORY_WORDS };
export { categorise, catKey, CATEGORY_WORDS };
