import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createMemorySyncStore } from '../src/syncStore.js';
import { createLowSaltDesk, normalizeLowSalt, cleanLowSaltRequest } from '../src/lowSalt.js';
process.env.NODE_ENV = 'test';
const { createApp } = await import('../src/server.js');

const recipe = (extra = {}) => ({
  title: '豚の生姜焼き', videoId: 'abcDEF12345',
  ingredients: [{ name: '豚ロース', amount: '200g' }, { name: 'しょうゆ', amount: '大さじ2' }, { name: 'みりん', amount: '大さじ2' }],
  steps: ['豚肉を焼く', 'タレを絡める'],
  ...extra,
});
const answer = { changes: [{ no: 2, amount: '大さじ1と1/3', why: 'タレなので3割減' }], tips: ['仕上げにしょうがを追加'] };

test('low salt: the AI answer is cut to a fixed shape (numbers in range, short text, no duplicates)', () => {
  const out = normalizeLowSalt({ changes: [{ no: 2, amount: '大さじ1', why: 'x'.repeat(99) }, { no: 2, amount: '小さじ1' }, { no: 9, amount: '小さじ1' }, { no: 0, amount: '小さじ1' }, { no: 1, amount: '' }], tips: ['a', 'b', 'c', 'd', 5], extra: 'leak' }, 3);
  assert.deepEqual(out.changes, [{ no: 2, amount: '大さじ1', why: 'x'.repeat(30) }]);
  assert.deepEqual(out.tips, ['a', 'b', 'c']);
  assert.deepEqual(Object.keys(out), ['changes', 'tips']);
  assert.throws(() => cleanLowSaltRequest({ ingredients: [] }), { code: 'invalid_recipe' });
  assert.equal(cleanLowSaltRequest(recipe({ videoId: '../x' })).videoId, '', 'only an 11-letter video id');
});

test('low salt: the same video is answered from the saved copy (no AI, no daily use); own recipes are not saved', async () => {
  const store = createMemorySyncStore();
  let calls = 0, spent = 0, refunded = 0;
  const tickets = { spend: async () => { spent++; }, refund: async () => { refunded++; } };
  const desk = createLowSaltDesk(store, { propose: async () => { calls++; return answer; }, tickets });
  const first = await desk.convert(recipe(), 'home-0001');
  assert.equal(first.cached, false);
  assert.equal(first.changes[0].amount, '大さじ1と1/3');
  const again = await desk.convert(recipe(), 'home-0002');
  assert.equal(again.cached, true);
  assert.deepEqual([calls, spent], [1, 1], 'the second household reuses the answer');
  await desk.convert(recipe({ ingredients: [{ name: 'しょうゆ', amount: '大さじ3' }] }), 'home-0001');
  assert.equal(calls, 2, 'a different amount is asked again');
  await desk.convert(recipe({ videoId: '' }), 'home-0001');
  await desk.convert(recipe({ videoId: '' }), 'home-0001');
  assert.equal(calls, 4, 'a recipe without a video is never saved on the server');
  const failing = createLowSaltDesk(store, { propose: async () => { throw Object.assign(new Error('down'), { code: 'x' }); }, tickets });
  await assert.rejects(() => failing.convert(recipe({ title: '別の料理' }), 'home-0001'));
  assert.equal(refunded, 1, 'a failed answer gives the daily use back');
});

test('low salt route: only a registered household; the daily limit is counted once per AI call', async (t) => {
  let calls = 0;
  const app = createApp({ DEV_UNLOCK_CODE: 'test-dev' }, { recipeStore: createMemorySyncStore(), syncStore: null, proposeLowSalt: async () => { calls++; return answer; } });
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => new Promise((r) => server.close(r)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { 'Content-Type': 'application/json', 'X-Household': 'house-0001' };
  const post = (body, h = headers) => fetch(`${base}/api/low-salt`, { method: 'POST', headers: h, body: JSON.stringify(body) });
  assert.equal((await post(recipe())).status, 429, 'a household that never opened the app cannot ask');
  await fetch(`${base}/api/tickets`, { headers });
  const ok = await post(recipe());
  assert.equal(ok.status, 200);
  const data = await ok.json();
  assert.equal(data.tickets.used, 1);
  assert.equal(data.changes[0].no, 2);
  const cached = await (await post(recipe())).json();
  assert.equal(cached.cached, true);
  assert.equal(calls, 1);
  const own = await (await post(recipe({ videoId: '' }))).json();
  assert.equal(own.tickets.used, 2);
});
