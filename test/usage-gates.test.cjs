const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const plusSource = fs.readFileSync(path.join(__dirname, '../plus.js'), 'utf8');

function loadPlus(extra = {}) {
  const store = { ...(extra.initialStorage || {}) };
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const tracked = [];
  let saved = 0;
  let rendered = 0;
  const fixedToday = extra.today || '2026-10-08';
  const context = vm.createContext({
    console,
    URL,
    URLSearchParams,
    Date,
    setTimeout,
    clearTimeout,
    localStorage,
    document: { querySelector: () => null, querySelectorAll: () => [] },
    APP_VERSION: '20261214-test',
    API_BASE_URL: 'https://api.test',
    state: {
      onboarded: true,
      trialFrom: fixedToday,
      trialServer: null,
      experienceEvents: [],
      family: ['自分', '家族'],
      recipes: [{ id: 'r1' }],
      view: 'plan',
    },
    account: { email: 'hana@example.com' },
    authToken: () => 'tok-1',
    authHeaders: () => ({ Authorization: 'Bearer tok-1' }),
    isViewer: () => false,
    syncEnabled: () => false,
    paywallPreview: () => false,
    today: () => fixedToday,
    addDays: (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10),
    daysBetween: (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000),
    dow: (d) => new Date(`${d}T00:00:00Z`).getUTCDay(),
    trialPlan: (from) => ({ start: from, end: from }),
    trackDaily: (name, detail = {}) => {
      tracked.push({ name, detail });
      context.state.experienceEvents.push({ name, at: `${fixedToday}T09:00:00`, ...detail });
    },
    saveState: () => { saved += 1; },
    render: () => { rendered += 1; },
    showToast: () => {},
    fetchWithTimeout: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    ...extra.globals,
  });
  vm.runInContext(plusSource, context);
  return {
    context,
    tracked,
    store,
    counts: () => ({ saved, rendered }),
    run: (code) => vm.runInContext(code, context),
  };
}

test('plus.js: GATING_LIVE stays false and usageSummary aggregates plus_intent, plan_days, and trial_started without PII', () => {
  const { context, run } = loadPlus({ today: '2026-10-29' });
  assert.equal(run('GATING_LIVE'), false, 'GATING_LIVE must remain false');
  context.state.trialFrom = '2026-10-08';
  context.state.experienceEvents = [
    { name: 'plus_intent', at: '2026-10-29T10:00:00', plan: 'year', from: 'locked' },
    { name: 'paywall_start', at: '2026-10-29T10:00:01', plan: 'year', from: '' },
    { name: 'plan_days', at: '2026-10-29T11:00:00', days: 3 },
    { name: 'plan_days', at: '2026-10-29T12:00:00', count: 2 },
    { name: 'plan_days', at: '2026-10-29T12:30:00' },
    { name: 'plan_days', at: '2026-10-29T12:40:00', days: 0 },
    { name: 'plan_days', at: '2026-10-29T12:50:00', days: -2 },
    { name: 'plan_confirmed', at: '2026-10-29T11:00:00', days: 3 },
    { name: 'trial_started', at: '2026-10-29T09:00:00', source: 'server' },
    { name: 'plan_days', at: '2026-10-28T11:00:00', days: 4 },
  ];

  const summary = JSON.parse(run('JSON.stringify(usageSummary("2026-10-29"))'));
  assert.equal(summary.day, '2026-10-29');
  assert.equal(summary.n, 21);
  assert.deepEqual(summary.events, {
    plus_intent: 1,
    plan_days: 6,
    plan_confirmed: 1,
    trial_started: 1,
  });
  assert.deepEqual(Object.keys(summary).sort(), ['anon', 'day', 'events', 'members', 'n', 'recipes', 'synced', 'v']);
  assert.equal(JSON.stringify(summary).includes('hana@example.com'), false);
});

test('plus.js: refreshPlusTrial fires trial_started only when server trial/start succeeds for the same account', async () => {
  // 1) Server has no trial yet -> trial/start succeeds -> fires trial_started once before saveState
  const ok = loadPlus({
    today: '2026-10-08',
    globals: {
      fetchWithTimeout: async (url) => {
        if (url.endsWith('/status')) return { ok: true, status: 200, json: async () => ({ trial: null, canExtend: false }) };
        if (url.endsWith('/trial/start')) return { ok: true, status: 200, json: async () => ({ trial: { start: '2026-10-08', end: '2026-10-25', extended: false }, canExtend: false }) };
        throw new Error(`unexpected ${url}`);
      },
    },
  });
  await ok.run('refreshPlusTrial()');
  assert.deepEqual(JSON.parse(JSON.stringify(ok.tracked)), [{ name: 'trial_started', detail: { source: 'server' } }]);
  assert.equal(JSON.parse(ok.run('JSON.stringify(usageSummary("2026-10-08"))')).events.trial_started, 1);

  // 2) Server already has a trial on status -> does NOT fire trial_started
  const existing = loadPlus({
    today: '2026-10-08',
    globals: {
      fetchWithTimeout: async (url) => {
        if (url.endsWith('/status')) return { ok: true, status: 200, json: async () => ({ trial: { start: '2026-10-08', end: '2026-10-25', extended: false }, canExtend: false }) };
        throw new Error(`unexpected ${url}`);
      },
    },
  });
  await existing.run('refreshPlusTrial()');
  assert.deepEqual(existing.tracked, []);

  // 3) trial/start fails -> does NOT fire trial_started
  const failed = loadPlus({
    today: '2026-10-08',
    globals: {
      fetchWithTimeout: async (url) => {
        if (url.endsWith('/status')) return { ok: true, status: 200, json: async () => ({ trial: null, canExtend: false }) };
        if (url.endsWith('/trial/start')) return { ok: false, status: 500, json: async () => ({ error: { message: 'err' } }) };
        throw new Error(`unexpected ${url}`);
      },
    },
  });
  await failed.run('refreshPlusTrial()');
  assert.deepEqual(failed.tracked, []);

  // 4) Account changes mid-flight -> does NOT fire trial_started or save trialServer
  let switched;
  switched = loadPlus({
    today: '2026-10-08',
    globals: {
      fetchWithTimeout: async (url) => {
        if (url.endsWith('/status')) return { ok: true, status: 200, json: async () => ({ trial: null, canExtend: false }) };
        if (url.endsWith('/trial/start')) {
          switched.context.account = { email: 'taro@example.com' };
          return { ok: true, status: 200, json: async () => ({ trial: { start: '2026-10-08', end: '2026-10-25', extended: false }, canExtend: false }) };
        }
        throw new Error(`unexpected ${url}`);
      },
    },
  });
  await switched.run('refreshPlusTrial()');
  assert.deepEqual(switched.tracked, []);
  assert.equal(switched.context.state.trialServer, null);
});

test('plus.js -> api/src/usage.js end-to-end: daily anonymous summaries feed billing gate report', async () => {
  const { createMemorySyncStore } = await import('../api/src/syncStore.js');
  const { createUsageBook } = await import('../api/src/usage.js');
  const store = createMemorySyncStore();
  let fakeNow = Date.parse('2026-10-05T03:00:00Z');
  const book = createUsageBook(store, { now: () => fakeNow });

  const env = loadPlus({
    today: '2026-10-05',
    initialStorage: { 'ripigochi-anon': 'e2edevice001' },
  });

  // Day 0 (Monday 2026-10-05): trial_started + 1st shopping + plus_intent
  env.context.state.trialFrom = '2026-10-05';
  env.context.state.experienceEvents = [
    { name: 'trial_started', at: '2026-10-05T09:00:00' },
    { name: 'shopping_completed', at: '2026-10-05T15:00:00' },
    { name: 'plus_intent', at: '2026-10-05T20:00:00' },
  ];
  await book.record(JSON.parse(env.run('JSON.stringify(usageSummary("2026-10-05"))')));

  // Day 7 (2026-10-12): 2nd shopping during trial
  fakeNow = Date.parse('2026-10-12T03:00:00Z');
  env.context.state.experienceEvents = [
    { name: 'shopping_completed', at: '2026-10-12T15:00:00' },
  ];
  await book.record(JSON.parse(env.run('JSON.stringify(usageSummary("2026-10-12"))')));

  // Day 21 (2026-10-26, week 4): 3 confirmed meals via plan_days
  fakeNow = Date.parse('2026-10-26T03:00:00Z');
  env.context.state.experienceEvents = [
    { name: 'plan_days', at: '2026-10-26T18:00:00', days: 3 },
  ];
  await book.record(JSON.parse(env.run('JSON.stringify(usageSummary("2026-10-26"))')));

  fakeNow = Date.parse('2026-11-02T03:00:00Z');
  const report = await book.report('2026-10-05', '2026-11-01');
  assert.equal(report.gates.week4Plan3.met, true);
  assert.equal(report.gates.trialShop2.met, true);
  assert.equal(report.gates.plusIntent.met, true);
  assert.equal(report.gates.ready, true);
});
