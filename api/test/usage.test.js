import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemorySyncStore } from '../src/syncStore.js';
import { createUsageBook } from '../src/usage.js';

test('usage: one anonymous row a day per device, merged, only known events; the report shows who comes back and what they do', async () => {
  const now = Date.parse('2026-10-08T03:00:00Z');
  const book = createUsageBook(createMemorySyncStore(), { now: () => now });
  await book.record({ anon: 'aaaaaaaa1', day: '2026-10-08', n: 0, events: { plan_confirmed: 1, secret: 5 }, members: 2, recipes: 3 });
  await book.record({ anon: 'aaaaaaaa1', day: '2026-10-08', n: 0, events: { meal_cooked: 1, plan_confirmed: 1 } });
  await book.record({ anon: 'bbbbbbbb2', day: '2026-10-08', n: 7, events: { meal_cooked: 1, meal_rated: 2 }, synced: true });
  await assert.rejects(book.record({ anon: 'Bad Id', day: '2026-10-08' }), { code: 'invalid_usage' });
  await assert.rejects(book.record({ anon: 'cccccccc3', day: '2026-01-01' }), { code: 'invalid_usage' });
  const r = await book.report('2026-10-08', '2026-10-08');
  assert.deepEqual(r.byDay[0], { day: '2026-10-08', users: 2, synced: 1, cooked: 100, rated: 50, decided: 50, replanned: 0 });
  assert.deepEqual(r.byAge.d0, { users: 1, cooked: 1, rated: 0, decided: 1 }, 'events of the day are merged');
  assert.deepEqual(r.byAge['d7-13'], { users: 1, cooked: 1, rated: 1, decided: 0 });
  await assert.rejects(book.report('2026-10-09', '2026-10-08'), { code: 'invalid_range' });
});

test('usage: the dining-policy talk is counted by number only (started / follow-up / fixed / saved)', async () => {
  const now = Date.parse('2026-10-08T03:00:00Z');
  const store = createMemorySyncStore();
  const book = createUsageBook(store, { now: () => now });
  await book.record({ anon: 'dddddddd4', day: '2026-10-08', n: 0, events: { talk_started: 1, talk_followup: 2, talk_fixed: 1, talk_saved: 1, talk_text: 3 } });
  const row = (await store.get('usage/2026-10-08')).envelope.users.dddddddd4;
  assert.deepEqual(row.e, { talk_started: 1, talk_followup: 2, talk_fixed: 1, talk_saved: 1 }, 'unknown keys (and any text) are dropped');
});

test('usage: "cook it again" from a record is counted by number only (meal_replanned, PR 6c)', async () => {
  const now = Date.parse('2026-10-08T03:00:00Z');
  const store = createMemorySyncStore();
  const book = createUsageBook(store, { now: () => now });
  await book.record({ anon: 'eeeeeeee5', day: '2026-10-08', n: 3, events: { meal_replanned: 2, recipe_title: 1 } });
  await book.record({ anon: 'ffffffff6', day: '2026-10-08', n: 3, events: { meal_cooked: 1 } });
  assert.deepEqual((await store.get('usage/2026-10-08')).envelope.users.eeeeeeee5.e, { meal_replanned: 2 });
  assert.equal((await book.report('2026-10-08', '2026-10-08')).byDay[0].replanned, 50);
});

test('weekly: distinct devices, cooking days, retention and privacy', async () => {
  const store = createMemorySyncStore();
  const book = createUsageBook(store, { now: () => Date.parse('2026-12-20') });
  const row = { n: 1, e: { meal_cooked: 4, shopping_completed: 2, plan_confirmed: 1 } };
  for (const day of [5, 6, 12, 13, 14, 19]) {
    const users = { device111: row };
    if (day === 5 || day === 12) users['extra' + day] = row;
    if (day === 19) users.device222 = row;
    await store.put('usage/2026-12-' + String(day).padStart(2, '0'), { users });
  }
  const report = await book.report('2026-12-01', '2026-12-19');
  assert.deepEqual(report.weekly.current, { active: 2, decided: 2, shopped: 2, cooked: 2, rated: 0, regular: 1 });
  assert.equal(report.weekly.retention, 50);
  assert.equal(report.weekly.returned, 1);
  assert.ok(!JSON.stringify(report).includes('device111'));
  assert.equal((await book.report('2026-12-07', '2026-12-19')).weekly, null);
  assert.equal((await book.report('2026-11-01', '2026-11-14')).weekly.retention, null);
});

test('first week: requires day zero, counts independent actions through day seven, separates pending', async () => {
  const store = createMemorySyncStore();
  const book = createUsageBook(store, { now: () => Date.parse('2026-12-20') });
  const start = { n: 0, e: { plan_confirmed: 3 } };
  await store.put('usage/2026-12-01', { users: { a: start, b: start, c: { n: 2, e: {} }, d: { n: 0, e: { meal_cooked: 1 } } } });
  await store.put('usage/2026-12-07', { users: { a: { n: 6, e: { meal_cooked: 2, shopping_completed: 3, meal_rated: 1, plan_confirmed: 1 } }, c: start } });
  await store.put('usage/2026-12-08', { users: { b: { n: 7, e: { meal_cooked: 1 } }, pending: start } });
  const r = await book.report('2026-12-01', '2026-12-13');
  assert.deepEqual(r.firstWeek, { eligible: 3, pending: 1, returned: 1, decided: 2, shopped: 1, cooked: 2, rated: 1, decidedWithoutCooking: 1 });
});

test('sharing: counts how often recipes were sent and how many devices started from one', async () => {
  const store = createMemorySyncStore();
  const book = createUsageBook(store, { now: () => Date.parse('2026-12-20') });
  await store.put('usage/2026-12-01', { users: { a: { n: 3, e: { recipe_shared: 2 } }, b: { n: 0, e: { shared_joined: 1 } } } });
  await store.put('usage/2026-12-02', { users: { b: { n: 1, e: { recipe_shared: 1 } } } });
  assert.deepEqual((await book.report('2026-12-01', '2026-12-13')).share, { sent: 3, joined: 1 });
});

test('landing page: counts devices that started, per button and 45s PV milestones; unknown buttons are dropped', async () => {
  const store = createMemorySyncStore();
  const book = createUsageBook(store, { now: () => Date.parse('2026-12-26T03:00:00Z') });
  await book.record({ anon: 'aaaaaaaa1', day: '2026-12-26', n: 0, events: { lp_start_hero: 1 } });
  await book.record({ anon: 'aaaaaaaa1', day: '2026-12-26', n: 0, events: { lp_start_hero: 1, meal_cooked: 1 } });
  await book.record({ anon: 'bbbbbbbb2', day: '2026-12-26', n: 0, events: { lp_start_skill: 1 } });
  await book.record({ anon: 'cccccccc3', day: '2026-12-26', n: 0, events: { lp_start_unknown: 1 } });
  await book.record({ anon: 'dddddddd4', day: '2026-12-26', n: 5, events: { meal_cooked: 1 } });
  await book.record({ anon: 'eeeeeeee5', day: '2026-12-26', n: 0, events: { lp_start_pv: 1, lp_pv_play: 1, lp_pv_15: 1, lp_pv_30: 1, lp_pv_45: 1, plan_confirmed: 1 } });
  const { lp } = await book.report('2026-12-26', '2026-12-26');
  assert.equal(lp.started, 3);
  assert.equal(lp.newDevices, 4);
  assert.equal(lp.buttons.hero, 1);
  assert.equal(lp.buttons.skill, 1);
  assert.equal(lp.buttons.pv, 1);
  assert.equal(lp.buttons.final, 0);
  assert.deepEqual(lp.pv, { play: 1, s15: 1, s30: 1, s45: 1, decided: 1 });
});
