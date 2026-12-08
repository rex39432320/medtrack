// Domain model (object-oriented) and pure helpers (functional).
(function (root) {
  const pad = n => String(n).padStart(2, '0');
  const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const minutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

  class Medicine {
    constructor({ id, name, dose, times, start, days, stock }) {
      if (!name || !name.trim()) throw new Error('Medicine name is required');
      const list = [...new Set(times || [])].filter(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)).sort();
      if (!list.length) throw new Error('Add at least one valid time');
      if (!(Number(days) >= 1)) throw new Error('Course length must be at least 1 day');
      this.id = id || `m${Date.now()}${Math.floor(Math.random() * 1000)}`;
      this.name = name.trim();
      this.dose = (dose || '1 tablet').trim();
      this.times = list;
      this.start = start;
      this.days = Number(days);
      this.stock = Math.max(0, Number(stock) || 0);
    }
    isActiveOn(key) {
      const diff = Math.round((Date.parse(key) - Date.parse(this.start)) / 86400000);
      return diff >= 0 && diff < this.days;
    }
    isLowStock() { return this.stock <= this.times.length * 3; }
  }

  const keyOf = (id, date, time) => `${id}|${date}|${time}`;

  // Pure: status of one dose from the log and the current time.
  function statusOf(entry, time, nowMin, grace = 60) {
    if (entry) return entry;
    const diff = nowMin - minutes(time);
    if (diff < 0) return 'upcoming';
    return diff <= grace ? 'due' : 'missed';
  }

  const scheduleFor = (meds, log, date, nowMin) => meds
    .filter(m => m.isActiveOn(date))
    .flatMap(m => m.times.map(time => ({
      med: m, time, key: keyOf(m.id, date, time),
      status: statusOf(log[keyOf(m.id, date, time)], time, nowMin)
    })))
    .sort((a, b) => a.time.localeCompare(b.time) || a.med.name.localeCompare(b.med.name));

  // Pure: taken / (taken + skipped + missed). Upcoming and due doses are not counted.
  function adherence(rows) {
    const done = rows.filter(r => ['taken', 'skipped', 'missed'].includes(r.status));
    const taken = done.filter(r => r.status === 'taken').length;
    return done.length ? Math.round(100 * taken / done.length) : 100;
  }

  class Tracker {
    constructor(data = {}) {
      this.meds = (data.meds || []).map(m => new Medicine(m));
      this.log = data.log || {};
    }
    add(fields) { const m = new Medicine(fields); this.meds.push(m); return m; }
    remove(id) {
      this.meds = this.meds.filter(m => m.id !== id);
      this.log = Object.fromEntries(Object.entries(this.log).filter(([k]) => !k.startsWith(id + '|')));
    }
    mark(key, status) {
      const med = this.meds.find(m => key.startsWith(m.id + '|'));
      if (!med) return false;
      const before = this.log[key];
      if (before === status) return false;
      if (status === 'taken') {
        if (med.stock === 0) return false;
        med.stock -= 1;
      } else if (before === 'taken') med.stock += 1;
      this.log[key] = status;
      return true;
    }
    toJSON() { return { meds: this.meds, log: this.log }; }
  }

  const api = { Medicine, Tracker, scheduleFor, adherence, statusOf, dateKey, minutes, keyOf };
  if (typeof module !== 'undefined') module.exports = api; else Object.assign(root, api);
})(this);
