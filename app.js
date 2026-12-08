// Event-driven user interface.
const STORE = 'medtrack-v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = () => { try { return new Tracker(JSON.parse(localStorage.getItem(STORE)) || {}); } catch { return new Tracker(); } };
const save = () => localStorage.setItem(STORE, JSON.stringify(tracker));
let tracker = load();
const reminded = new Set();
const now = () => new Date();
const nowMin = () => now().getHours() * 60 + now().getMinutes();
const today = () => dateKey(now());

function render() {
  const rows = scheduleFor(tracker.meds, tracker.log, today(), nowMin());
  $('date').textContent = now().toDateString();
  $('schedule').innerHTML = rows.map(r => `
    <li class="dose ${r.status}">
      <time>${r.time}</time>
      <div><b>${esc(r.med.name)}</b><small>${esc(r.med.dose)} · ${r.med.stock} left</small></div>
      <span class="badge">${r.status}</span>
      <button data-key="${r.key}" data-act="taken">Taken</button>
      <button class="ghost" data-key="${r.key}" data-act="skipped">Skip</button>
    </li>`).join('') || '<li class="empty">No doses today. Add a medicine to begin.</li>';

  const week = [...Array(7)].flatMap((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - i);
    return scheduleFor(tracker.meds, tracker.log, dateKey(d), i ? 24 * 60 + 120 : nowMin());
  });
  $('today').textContent = adherence(rows) + '%';
  $('week').textContent = adherence(week) + '%';
  $('taken').textContent = `${rows.filter(r => r.status === 'taken').length}/${rows.length}`;

  $('meds').innerHTML = tracker.meds.map(m => `
    <li class="med">
      <div><b>${esc(m.name)}</b><small>${esc(m.dose)} · ${m.times.join(', ')} · ${m.days} days from ${m.start}</small></div>
      <span class="badge ${m.isLowStock() ? 'missed' : ''}">${m.isLowStock() ? 'low stock: ' : 'stock: '}${m.stock}</span>
      <button class="ghost" data-del="${m.id}">Delete</button>
    </li>`).join('') || '<li class="empty">No medicines added yet.</li>';
}

function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  setTimeout(() => $('toast').classList.remove('show'), 6000);
}

function checkReminders() {
  scheduleFor(tracker.meds, tracker.log, today(), nowMin())
    .filter(r => r.status === 'due' && !reminded.has(r.key))
    .forEach(r => {
      reminded.add(r.key);
      const text = `Time to take ${r.med.name} (${r.med.dose}) - ${r.time}`;
      toast(text);
      if (window.Notification && Notification.permission === 'granted') new Notification('MedTrack reminder', { body: text });
    });
  render();
}

$('form').addEventListener('submit', e => {
  e.preventDefault();
  try {
    tracker.add({
      name: $('name').value, dose: $('dose').value, times: $('times').value.split(',').map(t => t.trim()),
      start: $('start').value || today(), days: $('days').value, stock: $('stock').value
    });
    save(); e.target.reset(); $('start').value = today(); $('error').textContent = ''; checkReminders();
  } catch (err) { $('error').textContent = err.message; }
});

$('schedule').addEventListener('click', e => {
  const { key, act } = e.target.dataset;
  if (!key) return;
  if (!tracker.mark(key, act) && act === 'taken' && tracker.log[key] !== 'taken') toast('Out of stock. Please refill.');
  save(); render();
});

$('meds').addEventListener('click', e => {
  if (e.target.dataset.del && confirm('Delete this medicine and its history?')) { tracker.remove(e.target.dataset.del); save(); render(); }
});

$('notify').addEventListener('click', async () => {
  if (!window.Notification) return toast('This browser has no notifications; in-page reminders still work.');
  toast('Notifications: ' + await Notification.requestPermission());
});

$('export').addEventListener('click', () => {
  const names = Object.fromEntries(tracker.meds.map(m => [m.id, m.name]));
  const csv = ['medicine,date,time,status', ...Object.entries(tracker.log).map(([k, s]) => {
    const [id, d, t] = k.split('|');
    return `"${(names[id] || '').replace(/"/g, '""')}",${d},${t},${s}`;
  })].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'medtrack-history.csv';
  a.click();
});

$('start').value = today();
checkReminders();
setInterval(checkReminders, 30000);
