// One-time: adds the unpaid items (13, 21 and 28 Nov 2026) to Lekka.
// Run addOpenList once. Running it again skips items that are already there.
function addOpenList() {
  var items = [
    ['2026-11-13', 'Petrol', 'ಪೆಟ್ರೋಲ್', 1750],
    ['2026-11-13', 'Bangalore trip', 'ಬೆಂಗಳೂರು ಪ್ರಯಾಣ', 1540],
    ['2026-11-13', 'Socks', 'ಸಾಕ್ಸ್', 320],
    ['2026-11-13', 'Kerchief', 'ಕರವಸ್ತ್ರ', 200],
    ['2026-11-13', 'Body wash', 'ಬಾಡಿ ವಾಶ್', 675],
    ['2026-11-13', 'Face wash', 'ಫೇಸ್ ವಾಶ್', 328],
    ['2026-11-13', 'Body lotion', 'ಬಾಡಿ ಲೋಷನ್', 215],
    ['2026-11-21', 'Salt', 'ಉಪ್ಪು', 8],
    ['2026-11-21', 'Rice', 'ಅಕ್ಕಿ', 500],
    ['2026-11-28', 'Rent + water', 'ಬಾಡಿಗೆ + ನೀರು', 3750],
    ['2026-11-28', 'Aunty cook', 'ಅಡುಗೆ ಆಂಟಿ', 2000],
    ['2026-11-28', 'Milk', 'ಹಾಲು', 877],
    ['2026-11-28', 'Wifi', 'ವೈಫೈ', 972]
  ];
  var io = realIo_();
  var have = io.list('expenses').filter(function (e) { return e.paidBy == null; })
    .map(function (e) { return e.date + '|' + String(e.item).toLowerCase() + '|' + e.amount; });
  var now = Date.now(), added = 0, total = 0;
  var writes = [];
  items.forEach(function (x, i) {
    var key = x[0] + '|' + x[1].toLowerCase() + '|' + x[3];
    if (have.indexOf(key) >= 0) { console.log('Already there: ' + x[1]); return; }
    writes.push({ col: 'expenses', id: io.newId(), op: 'create', data: {
      item: x[1], itemKn: x[2], amount: x[3], date: x[0],
      createdAt: now + i, notifiedAt: null, paidBy: null } });
    added++; total += x[3];
  });
  if (writes.length) io.commit(writes);
  console.log('Added ' + added + ' items, ₹' + total);
}
