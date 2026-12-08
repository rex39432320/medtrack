const assert = require('assert');
const { Medicine, Tracker, scheduleFor, adherence, statusOf } = require('./logic.js');
const base = { id: 'a', name: 'Metformin', times: ['20:00', '08:00'], start: '2026-12-01', days: 10, stock: 7 };
const cases = [
  ['Times are sorted', () => assert.deepStrictEqual(new Medicine(base).times, ['08:00', '20:00'])],
  ['Empty name is rejected', () => assert.throws(() => new Medicine({ ...base, name: ' ' }), /name/)],
  ['Invalid time is rejected', () => assert.throws(() => new Medicine({ ...base, times: ['25:00'] }), /time/)],
  ['Zero-day course is rejected', () => assert.throws(() => new Medicine({ ...base, days: 0 }), /Course/)],
  ['Course start and end dates respected', () => { const m = new Medicine(base); assert(m.isActiveOn('2026-12-01') && m.isActiveOn('2026-12-10') && !m.isActiveOn('2026-12-11') && !m.isActiveOn('2026-11-30')); }],
  ['Dose is upcoming before its time', () => assert.strictEqual(statusOf(undefined, '08:00', 470), 'upcoming')],
  ['Dose is due within one hour', () => assert.strictEqual(statusOf(undefined, '08:00', 510), 'due')],
  ['Dose is missed after one hour', () => assert.strictEqual(statusOf(undefined, '08:00', 541), 'missed')],
  ['Taking a dose reduces stock once', () => { const t = new Tracker({ meds: [base] }); t.mark('a|2026-12-02|08:00', 'taken'); t.mark('a|2026-12-02|08:00', 'taken'); assert.strictEqual(t.meds[0].stock, 6); }],
  ['Changing taken to skipped restores stock', () => { const t = new Tracker({ meds: [base] }); t.mark('a|2026-12-02|08:00', 'taken'); t.mark('a|2026-12-02|08:00', 'skipped'); assert.strictEqual(t.meds[0].stock, 7); }],
  ['Cannot take with no stock', () => { const t = new Tracker({ meds: [{ ...base, stock: 0 }] }); assert.strictEqual(t.mark('a|2026-12-02|08:00', 'taken'), false); }],
  ['Low stock is flagged', () => assert(new Medicine({ ...base, stock: 6 }).isLowStock() && !new Medicine(base).isLowStock())],
  ['Adherence ignores upcoming doses', () => assert.strictEqual(adherence([{ status: 'taken' }, { status: 'missed' }, { status: 'upcoming' }]), 50)],
  ['Schedule is ordered by time', () => assert.deepStrictEqual(scheduleFor([new Medicine(base)], {}, '2026-12-02', 0).map(r => r.time), ['08:00', '20:00'])],
  ['Deleting a medicine removes its history', () => { const t = new Tracker({ meds: [base] }); t.mark('a|2026-12-02|08:00', 'taken'); t.remove('a'); assert.deepStrictEqual(t.toJSON(), { meds: [], log: {} }); }]
];
let ok = 0;
cases.forEach(([name, run], i) => { try { run(); ok++; console.log(`PASS ${i + 1}. ${name}`); } catch (e) { console.log(`FAIL ${i + 1}. ${name}: ${e.message}`); } });
console.log(`${ok}/${cases.length} passed`);
process.exit(ok === cases.length ? 0 : 1);
