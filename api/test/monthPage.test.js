import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createMemorySyncStore } from '../src/syncStore.js';
import { createMonthPages, cleanMonthPage, newPageId, MONTH_PAGE_MAX_IMAGE } from '../src/monthPage.js';
process.env.NODE_ENV = 'test';
const { createApp } = await import('../src/server.js');

const body = (extra = {}) => ({
  month: '2026-11', title: '11月のわたしの食卓',
  days: [
    { date: '2026-11-20', items: [{ title: '肉じゃが', url: 'https://example.com/v/a', author: '料理家A', img: 'assets/illust/starter-51.webp', ratings: ['weekly', 'bad', 'tomorrow'], thumb: 'abcDEF12345', memo: 'ひみつ', family: ['なまえ'] }] },
    { date: '2026-11-02', items: [{ title: '親子丼', url: 'javascript:alert(1)', img: 'data:image/webp;base64,AAAA' }, { title: '<b>x</b>', img: 'https://evil.example/x.png', thumb: 'x/../evil' }] },
  ],
  ...extra,
});

test('month page: cleaned to a fixed shape; unknown fields, bad links and outside images are dropped', () => {
  const page = cleanMonthPage(body({ household: 'leak' }));
  assert.deepEqual(Object.keys(page), ['month', 'title', 'days']);
  assert.deepEqual(page.days.map((d) => d.date), ['2026-11-02', '2026-11-20'], 'in date order');
  assert.deepEqual(page.days[1].items[0], { title: '肉じゃが', url: 'https://example.com/v/a', author: '料理家A', img: 'assets/illust/starter-51.webp', thumb: 'abcDEF12345', ratings: ['tomorrow', 'weekly'] }, 'family ratings without names, best first');
  assert.equal(page.days[0].items[0].url, '', 'only http(s) links');
  assert.equal(page.days[0].items[1].img, '', 'no outside images');
  assert.equal(page.days[0].items[1].thumb, '', 'only an 11-letter video id');
  assert.throws(() => cleanMonthPage(body({ month: '2026-13' })), { code: 'invalid_month' });
  assert.throws(() => cleanMonthPage({ month: '2026-11', days: [{ date: '2026-12-01', items: [{ title: 'x' }] }] }), { code: 'invalid_days' });
  assert.throws(() => cleanMonthPage({ month: '2026-11', days: [] }), { code: 'invalid_days' });
  assert.throws(() => cleanMonthPage({ month: '2026-11', days: [{ date: '2026-11-01', items: [{ title: 'x', img: `data:image/webp;base64,${'A'.repeat(MONTH_PAGE_MAX_IMAGE)}` }] }] }), { code: 'image_too_large' });
  assert.equal(cleanMonthPage({ month: '2026-11', days: [{ date: '2026-11-01', items: [{ title: 'x', img: 'assets/../../x.webp' }] }] }).days[0].items[0].img, '', 'no climbing out of assets/');
});

test('month page: a 16-letter id that cannot be guessed; same household and month keep the same URL; only the owner can stop it', async () => {
  assert.match(newPageId(), /^[A-Za-z0-9]{16}$/);
  assert.notEqual(newPageId(), newPageId());
  const store = createMemorySyncStore();
  const pages = createMonthPages(store);
  const a = await pages.publish(body(), 'home-1');
  assert.match(a.id, /^[A-Za-z0-9]{16}$/);
  const again = await pages.publish(body({ title: '11月（更新）' }), 'home-1');
  assert.equal(again.id, a.id, 'same URL after updating');
  const seen = await pages.read(a.id);
  assert.equal(seen.title, '11月（更新）');
  assert.equal(seen.household, undefined, 'the household id is never shown');
  const other = await pages.publish(body(), 'home-2');
  assert.notEqual(other.id, a.id);
  assert.deepEqual(await pages.remove('2026-11', 'home-2'), { removed: true });
  assert.equal((await pages.read(a.id)).title, '11月（更新）', 'another household cannot stop my page');
  await assert.rejects(pages.read(other.id), { code: 'page_not_found' });
  await assert.rejects(pages.read('../x'), { code: 'page_not_found' });
  await assert.rejects(pages.publish(body(), ''), { code: 'household_required' });
});

test('month page route: only a registered household can publish; anyone with the URL can read', async (t) => {
  const app = createApp({}, { recipeStore: createMemorySyncStore(), syncStore: null });
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => new Promise((r) => server.close(r)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { 'Content-Type': 'application/json', 'X-Household': 'house-0001' };
  const post = () => fetch(`${base}/api/month-page`, { method: 'POST', headers, body: JSON.stringify(body()) });
  assert.equal((await post()).status, 429, 'a household that never opened the app cannot publish');
  await fetch(`${base}/api/tickets`, { headers });
  const ok = await post();
  assert.equal(ok.status, 200);
  const { id } = await ok.json();
  const read = await fetch(`${base}/api/month-page/${id}`);
  assert.equal(read.status, 200);
  assert.equal(read.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await read.json()).days.length, 2);
  const stop = await fetch(`${base}/api/month-page/stop`, { method: 'POST', headers, body: JSON.stringify({ month: '2026-11' }) });
  assert.deepEqual(await stop.json(), { removed: true });
  assert.equal((await fetch(`${base}/api/month-page/${id}`)).status, 404);
});
