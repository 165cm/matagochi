import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemorySyncStore } from '../src/syncStore.js';
import { USAGE_EVENTS, createUsageBook, summarizeUsageGates } from '../src/usage.js';

const DAY = 86_400_000;
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

async function seedRow(store, day, anon, row) {
  const key = `usage/${day}`;
  const entry = await store.get(key);
  const users = { ...(entry?.envelope.users || {}), [anon]: row };
  await store.put(key, { users }, { ifGeneration: entry?.generation ?? 0 });
}

test('usage events: plus_intent, plan_days, and trial_started are allowlisted, merged, capped, and free of PII', async () => {
  assert.ok(USAGE_EVENTS.includes('plus_intent'));
  assert.ok(USAGE_EVENTS.includes('plan_days'));
  assert.ok(USAGE_EVENTS.includes('trial_started'));

  const now = Date.parse('2026-10-08T03:00:00Z');
  const store = createMemorySyncStore();
  const book = createUsageBook(store, { now: () => now });

  await book.record({
    anon: 'device0001',
    day: '2026-10-08',
    n: 0,
    events: {
      plus_intent: 1,
      plan_days: 3,
      trial_started: 1,
      paywall_start: 5,
      email: 1,
      plan_name: 2,
    },
  });
  await book.record({
    anon: 'device0001',
    day: '2026-10-08',
    n: 0,
    events: {
      plus_intent: 2,
      plan_days: 150,
      trial_started: 1,
    },
  });

  const stored = (await store.get('usage/2026-10-08')).envelope.users.device0001;
  assert.deepEqual(stored.e, { plus_intent: 2, plan_days: 99, trial_started: 1 });
  assert.deepEqual(Object.keys(stored).sort(), ['e', 'm', 'n', 'r', 's', 'v']);
});

test('usage gates: empty or unmeasured data is never treated as met/ready', async () => {
  const store = createMemorySyncStore();
  const book = createUsageBook(store, { now: () => Date.parse('2026-11-05T03:00:00Z') });

  const empty = await book.report('2026-10-01', '2026-10-28');
  assert.equal(empty.gates.ready, false);
  assert.equal(empty.gates.week4Plan3.eligible, 0);
  assert.equal(empty.gates.week4Plan3.rate, null);
  assert.equal(empty.gates.week4Plan3.met, false);
  assert.equal(empty.gates.week4Plan3.status, 'unmeasured');
  assert.equal(empty.gates.trialShop2.eligible, 0);
  assert.equal(empty.gates.trialShop2.rate, null);
  assert.equal(empty.gates.trialShop2.met, false);
  assert.equal(empty.gates.trialShop2.status, 'unmeasured');
  assert.equal(empty.gates.plusIntent.eligible, 0);
  assert.equal(empty.gates.plusIntent.rate, null);
  assert.equal(empty.gates.plusIntent.met, false);
  assert.equal(empty.gates.plusIntent.status, 'unmeasured');

  // Legacy data without plan_days / trial_started / plus_intent:
  // plan_confirmed, shopping_completed, plus_view, paywall_view, feedback_sent must NOT fake success.
  for (const id of ['legacy0001', 'legacy0002']) {
    await seedRow(store, '2026-10-01', id, {
      n: 0,
      e: { plan_confirmed: 3, shopping_completed: 2, plus_view: 2, paywall_view: 2, feedback_sent: 1 },
      s: 0, m: 2, r: 10, v: 'old',
    });
    await seedRow(store, '2026-10-22', id, {
      n: 21,
      e: { plan_confirmed: 5, shopping_completed: 3, plus_view: 1 },
      s: 0, m: 2, r: 10, v: 'old',
    });
  }

  const legacy = await book.report('2026-10-01', '2026-10-28');
  assert.equal(legacy.gates.ready, false);
  assert.equal(legacy.gates.week4Plan3.eligible, 2);
  assert.equal(legacy.gates.week4Plan3.qualified, 0);
  assert.equal(legacy.gates.week4Plan3.measured, false);
  assert.equal(legacy.gates.week4Plan3.met, false);
  assert.equal(legacy.gates.week4Plan3.status, 'unmeasured');

  assert.equal(legacy.gates.trialShop2.eligible, 0);
  assert.equal(legacy.gates.trialShop2.measured, false);
  assert.equal(legacy.gates.trialShop2.met, false);
  assert.equal(legacy.gates.trialShop2.status, 'unmeasured');

  assert.equal(legacy.gates.plusIntent.eligible, 2);
  assert.equal(legacy.gates.plusIntent.qualified, 0);
  assert.equal(legacy.gates.plusIntent.rate, 0);
  assert.equal(legacy.gates.plusIntent.met, false);
});

test('端末時計が進んでいても未来の記録を合格判定に含めない', () => {
  const result = summarizeUsageGates([
    { day: '2026-10-28', users: { device0001: { n: 27, e: { plan_days: 3, plus_intent: 1 } } } },
  ], { from: '2026-10-01', to: '2026-10-31', today: '2026-10-27' });
  assert.equal(result.week4Plan3.eligible, 0);
  assert.equal(result.plusIntent.eligible, 0);
});

test('usage gates: insufficient period (short range, unfinished trial, future to) is never treated as met', async () => {
  const store = createMemorySyncStore();
  // Monday 2026-10-05: trialEndOf('2026-10-05') = '2026-10-18' (14 days), week4 ends '2026-11-01' (28 days).
  await seedRow(store, '2026-10-05', 'fast00001', {
    n: 0,
    e: { trial_started: 1, shopping_completed: 2, plan_days: 5, plus_intent: 1 },
    s: 0, m: 2, r: 10, v: 'v1',
  });

  // Only 13 days elapsed: trial ends 2026-10-18 > 2026-10-17, week 4 ends 2026-11-01 > 2026-10-17
  const book13 = createUsageBook(store, { now: () => Date.parse('2026-10-17T03:00:00Z') });
  const r13 = await book13.report('2026-10-05', '2026-10-17');
  assert.equal(r13.gates.ready, false);
  assert.equal(r13.gates.trialShop2.eligible, 0);
  assert.equal(r13.gates.trialShop2.pending, 1);
  assert.equal(r13.gates.trialShop2.rate, null);
  assert.equal(r13.gates.trialShop2.met, false);
  assert.equal(r13.gates.trialShop2.status, 'insufficient_period');
  assert.equal(r13.gates.week4Plan3.eligible, 0);
  assert.equal(r13.gates.week4Plan3.pending, 1);
  assert.equal(r13.gates.week4Plan3.rate, null);
  assert.equal(r13.gates.week4Plan3.met, false);
  assert.equal(r13.gates.week4Plan3.status, 'insufficient_period');

  // Calling report with a future `to` when `now` is still 2026-10-17 must still cap effectiveTo at 2026-10-17.
  const rFuture = await book13.report('2026-10-05', '2026-11-05');
  assert.equal(rFuture.gates.window.effectiveTo, '2026-10-17');
  assert.equal(rFuture.gates.trialShop2.eligible, 0);
  assert.equal(rFuture.gates.trialShop2.status, 'insufficient_period');
  assert.equal(rFuture.gates.week4Plan3.eligible, 0);
  assert.equal(rFuture.gates.week4Plan3.status, 'insufficient_period');
  assert.equal(rFuture.gates.ready, false);

  // At 2026-10-18 (14 days): Monday trial is complete, but Week 4 is still incomplete.
  const book14 = createUsageBook(store, { now: () => Date.parse('2026-10-18T03:00:00Z') });
  const r14 = await book14.report('2026-10-05', '2026-10-18');
  assert.equal(r14.gates.trialShop2.eligible, 1);
  assert.equal(r14.gates.trialShop2.qualified, 1);
  assert.equal(r14.gates.trialShop2.rate, 100);
  assert.equal(r14.gates.trialShop2.met, true);
  assert.equal(r14.gates.week4Plan3.eligible, 0);
  assert.equal(r14.gates.week4Plan3.status, 'insufficient_period');
  assert.equal(r14.gates.week4Plan3.met, false);
  assert.equal(r14.gates.ready, false);
});

test('usage gates: week4Plan3 sums plan_days only in n=21..27 and excludes pre-window cohorts (no survivorship bias)', async () => {
  const store = createMemorySyncStore();
  const start = '2026-10-01'; // week 4 = 2026-10-22 (n=21) .. 2026-10-28 (n=27)

  // dev1: 3 meals split across 3 days in week 4 -> qualified
  await seedRow(store, start, 'week4dev01', { n: 0, e: { plan_days: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, addDays(start, 21), 'week4dev01', { n: 21, e: { plan_days: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, addDays(start, 24), 'week4dev01', { n: 24, e: { plan_days: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, addDays(start, 27), 'week4dev01', { n: 27, e: { plan_days: 1 }, s: 0, m: 2, r: 5, v: 'v1' });

  // dev2: 3 meals confirmed in one batch during week 4 -> qualified
  await seedRow(store, start, 'week4dev02', { n: 0, e: {}, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, addDays(start, 22), 'week4dev02', { n: 22, e: { plan_days: 3 }, s: 0, m: 2, r: 5, v: 'v1' });

  // dev3: only 2 meals in week 4, plus 5 meals in week 3 (n=20) and 5 in week 5 (n=28) -> NOT qualified
  await seedRow(store, start, 'week4dev03', { n: 0, e: {}, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, addDays(start, 20), 'week4dev03', { n: 20, e: { plan_days: 5 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, addDays(start, 23), 'week4dev03', { n: 23, e: { plan_days: 2 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, addDays(start, 28), 'week4dev03', { n: 28, e: { plan_days: 5 }, s: 0, m: 2, r: 5, v: 'v1' });

  // dev4: churned after day 0 -> eligible, NOT qualified
  await seedRow(store, start, 'week4dev04', { n: 0, e: {}, s: 0, m: 2, r: 5, v: 'v1' });

  // devOld: started BEFORE report `from` (2026-09-25) and shows up on 2026-10-16 (n=21) -> excluded from cohort
  await seedRow(store, '2026-10-16', 'week4old05', { n: 21, e: { plan_days: 5 }, s: 0, m: 2, r: 5, v: 'v1' });

  const book = createUsageBook(store, { now: () => Date.parse('2026-11-05T03:00:00Z') });
  const r = await book.report('2026-10-01', '2026-10-29');

  assert.equal(r.gates.week4Plan3.eligible, 4);
  assert.equal(r.gates.week4Plan3.qualified, 2);
  assert.equal(r.gates.week4Plan3.rate, 50);
  assert.equal(r.gates.week4Plan3.met, true);
  assert.equal(r.gates.week4Plan3.status, 'met');

  // If only 1 of 4 qualified (or a short 27-day window), it must NOT pass.
  const rShort = await book.report('2026-10-01', '2026-10-27');
  assert.equal(rShort.gates.week4Plan3.eligible, 0);
  assert.equal(rShort.gates.week4Plan3.pending, 4);
  assert.equal(rShort.gates.week4Plan3.met, false);
  assert.equal(rShort.gates.week4Plan3.status, 'insufficient_period');
});

test('usage gates: trialShop2 counts shopping_completed only from earliest trial_started through trialEndOf', async () => {
  const store = createMemorySyncStore();
  // Thursday 2026-10-01 -> next Monday 2026-10-05 -> trialEndOf = 2026-10-18.
  const tStart = '2026-10-01';

  // tr1: trial_started on Oct 1 + duplicate trial_started on Oct 5 (e.g. server sync), shops Oct 2 and Oct 18 -> qualified
  await seedRow(store, tStart, 'trialdev01', { n: 0, e: { trial_started: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, '2026-10-02', 'trialdev01', { n: 1, e: { shopping_completed: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, '2026-10-05', 'trialdev01', { n: 4, e: { trial_started: 1 }, s: 1, m: 2, r: 5, v: 'v1' });
  await seedRow(store, '2026-10-18', 'trialdev01', { n: 17, e: { shopping_completed: 1 }, s: 1, m: 2, r: 5, v: 'v1' });

  // tr2: shops once BEFORE trial_started (Oct 1), starts trial Oct 3, shops once during trial (Oct 10) -> only 1 after start -> NOT qualified
  await seedRow(store, '2026-10-01', 'trialdev02', { n: 0, e: { shopping_completed: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, '2026-10-03', 'trialdev02', { n: 2, e: { trial_started: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, '2026-10-10', 'trialdev02', { n: 9, e: { shopping_completed: 1 }, s: 0, m: 2, r: 5, v: 'v1' });

  // tr3: starts trial Oct 1, shops once during trial (Oct 10) and once AFTER trial ended (Oct 19) -> only 1 during trial -> NOT qualified
  await seedRow(store, tStart, 'trialdev03', { n: 0, e: { trial_started: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, '2026-10-10', 'trialdev03', { n: 9, e: { shopping_completed: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  await seedRow(store, '2026-10-19', 'trialdev03', { n: 18, e: { shopping_completed: 1 }, s: 0, m: 2, r: 5, v: 'v1' });

  // tr4 & tr5: start trial Oct 1 and shop twice during trial -> qualified
  for (const id of ['trialdev04', 'trialdev05']) {
    await seedRow(store, tStart, id, { n: 0, e: { trial_started: 1, shopping_completed: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
    await seedRow(store, '2026-10-12', id, { n: 11, e: { shopping_completed: 1 }, s: 0, m: 2, r: 5, v: 'v1' });
  }

  const book = createUsageBook(store, { now: () => Date.parse('2026-10-25T03:00:00Z') });
  const r = await book.report('2026-10-01', '2026-10-20');
  assert.equal(r.gates.trialShop2.eligible, 5);
  assert.equal(r.gates.trialShop2.qualified, 3);
  assert.equal(r.gates.trialShop2.rate, 60);
  assert.equal(r.gates.trialShop2.met, true);
  assert.equal(r.gates.trialShop2.status, 'met');
});

test('usage gates: all three criteria passing sets ready=true; exact threshold comparison avoids rounding false positives', async () => {
  const store = createMemorySyncStore();
  const start = '2026-10-05'; // Monday -> trialEndOf = 2026-10-18, week4 = 2026-10-26..2026-11-01

  // 5 devices:
  // - 3 qualify week4Plan3 (60% >= 50%)
  // - 3 qualify trialShop2 (60% >= 60%)
  // - 1 qualifies plusIntent (20% >= 20%, even if clicking multiple times across days)
  for (let i = 1; i <= 5; i++) {
    const id = `cohort000${i}`;
    await seedRow(store, start, id, {
      n: 0,
      e: { trial_started: 1, shopping_completed: i <= 3 ? 1 : 0, ...(i === 1 ? { plus_intent: 2 } : {}) },
      s: 0, m: 2, r: 10, v: 'v1',
    });
    if (i <= 3) {
      await seedRow(store, '2026-10-12', id, {
        n: 7,
        e: { shopping_completed: 1, ...(i === 1 ? { plus_intent: 3 } : {}) },
        s: 0, m: 2, r: 10, v: 'v1',
      });
      await seedRow(store, '2026-10-26', id, {
        n: 21,
        e: { plan_days: 3 },
        s: 0, m: 2, r: 10, v: 'v1',
      });
    }
  }

  const book = createUsageBook(store, { now: () => Date.parse('2026-11-02T03:00:00Z') });
  const pass = await book.report('2026-10-05', '2026-11-01');
  assert.equal(pass.gates.week4Plan3.rate, 60);
  assert.equal(pass.gates.week4Plan3.met, true);
  assert.equal(pass.gates.trialShop2.rate, 60);
  assert.equal(pass.gates.trialShop2.met, true);
  assert.equal(pass.gates.plusIntent.eligible, 5);
  assert.equal(pass.gates.plusIntent.qualified, 1);
  assert.equal(pass.gates.plusIntent.rate, 20);
  assert.equal(pass.gates.plusIntent.met, true);
  assert.equal(pass.gates.ready, true);

  // Add a 6th device without plus_intent: 1/6 = 16.7% < 20% -> ready becomes false
  await seedRow(store, start, 'cohort0006', { n: 0, e: { trial_started: 1 }, s: 0, m: 2, r: 10, v: 'v1' });
  const fail = await book.report('2026-10-05', '2026-11-01');
  assert.equal(fail.gates.plusIntent.rate, 16.7);
  assert.equal(fail.gates.plusIntent.met, false);
  assert.equal(fail.gates.trialShop2.rate, 50);
  assert.equal(fail.gates.trialShop2.met, false);
  assert.equal(fail.gates.ready, false);

  // Exact integer comparison check: 499 / 1000 (49.9%) must NOT round up to pass 50%
  const usersDay0 = {};
  const usersDay21 = {};
  for (let i = 0; i < 1000; i++) {
    const id = `dev${String(i).padStart(6, '0')}`;
    usersDay0[id] = { n: 0, e: {} };
    if (i < 499) usersDay21[id] = { n: 21, e: { plan_days: 3 } };
  }
  const exact = summarizeUsageGates(
    [{ day: '2026-10-01', users: usersDay0 }, { day: '2026-10-22', users: usersDay21 }],
    { from: '2026-10-01', to: '2026-10-28', today: '2026-10-28' },
  );
  assert.equal(exact.week4Plan3.rate, 49.9);
  assert.equal(exact.week4Plan3.met, false);
});
