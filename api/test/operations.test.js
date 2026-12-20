import test from 'node:test';
import assert from 'node:assert/strict';
import { operationAlerts } from '../src/operations.js';
import { createPushDesk } from '../src/push.js';
import { createMemorySyncStore } from '../src/syncStore.js';

const cost = yen => [{ month: '2026-12', cap: 1000, yen }];
const now = Date.parse('2026-12-20T00:00:00Z');
const refill = { day: '2026-12-20', at: '2026-12-19T22:00:00Z', ai: 40, added: 24 };
test('operations: budget steps, JST month and disabled limit', () => {
  assert.deepEqual(operationAlerts(cost(899), null, now), []);
  assert.equal(operationAlerts(cost(900), null, now)[0].level, 90);
  assert.equal(operationAlerts(cost(1000), null, now)[0].level, 100);
  assert.deepEqual(operationAlerts(cost(1000), null, Date.parse('2026-12-31T15:00:00Z')), []);
  assert.deepEqual(operationAlerts([{month:'2026-12',cap:0,yen:100}], null, now), []);
});
test('operations: reservation is not a completed refill, no warning during work or on normal limits', () => {
  const alerts = (change, t = now) => operationAlerts([], {...refill,...change}, t);
  assert.deepEqual(alerts({}, now - 1), []);
  assert.match(alerts({})[0].body, /完了の記録/);
  assert.deepEqual(alerts({reason:'today_done'}), []);
  assert.deepEqual(alerts({reason:'',ai:9,added:0}), []);
  assert.match(alerts({reason:'time',ai:10,added:0})[0].body, /0品/);
  assert.deepEqual(alerts({}, now + 86400000), []);
});
test('operations: per-device opt-in, quiet hours, failed send retried, successful alerts suppressed', async () => {
  const store = createMemorySyncStore();
  let t = now - 7200000, yen = 900, fail = true;
  const sent = [];
  const desk = createPushDesk(store, { now: () => t, readOperations: async () => operationAlerts(cost(yen), null, t),
    send: async (sub, payload) => {
      if (fail && sub.endpoint.endsWith('two')) throw new Error('offline');
      sent.push([sub.endpoint.split('/').at(-1), JSON.parse(payload).tag]);
    } });
  const register = (id, operations) => desk.adminSubscribe({operations, subscription:{
    endpoint:'https://fcm.googleapis.com/fcm/send/'+id, keys:{p256dh:'BExampleKey_-',auth:'authKey_-'}}});
  await register('old'); await register('one', true); await register('two', true);
  assert.equal((await desk.adminDevices()).operations, 2);
  await desk.tick(); assert.equal(sent.length, 0);
  t = now; await desk.tick();
  assert.deepEqual(sent, [['one','cost-2026-12-90']]);
  fail = false; t += 900000; await desk.tick();
  assert.deepEqual(sent[1], ['two','cost-2026-12-90']);
  await register('two',false); await register('one',true);
  t += 900000; await desk.tick(); assert.equal(sent.length, 2);
  yen = 1000; t += 900000; await desk.tick();
  assert.deepEqual(sent[2], ['one','cost-2026-12-100']);
  yen = 950; t += 900000; await desk.tick(); assert.equal(sent.length, 3);
});
