import test from "node:test";
import assert from "node:assert/strict";
import { getSyncRoom, putSyncRoom } from "../src/sync.js";
import { createMemorySyncStore } from "../src/syncStore.js";

const ROOM_ID = "a".repeat(64);

function payload(overrides = {}) {
  return {
    version: 1,
    family: ["ママ", "パパ"],
    servingCount: 2,
    recipes: [],
    evaluations: [],
    tombstones: { recipes: {}, evaluations: {} },
    planOverrides: {},
    ...overrides
  };
}

test("returns found:false for an empty room", async () => {
  const store = createMemorySyncStore();
  assert.deepEqual(await getSyncRoom(store, ROOM_ID), { found: false });
});

test("rejects malformed room ids", async () => {
  const store = createMemorySyncStore();
  await assert.rejects(getSyncRoom(store, "short"), (error) => error.code === "invalid_room_id");
  await assert.rejects(getSyncRoom(store, "Z".repeat(64)), (error) => error.code === "invalid_room_id");
});

test("returns 503 when the store is not configured", async () => {
  await assert.rejects(getSyncRoom(null, ROOM_ID), (error) => error.status === 503 && error.code === "sync_not_configured");
  await assert.rejects(putSyncRoom(null, ROOM_ID, { data: payload() }), (error) => error.status === 503);
});

test("stores and returns a room payload", async () => {
  const store = createMemorySyncStore();
  const data = payload({ recipes: [{ id: "r1", title: "テスト" }] });
  const saved = await putSyncRoom(store, ROOM_ID, { data, baseRevision: "" });
  assert.ok(saved.revision);
  assert.ok(saved.updatedAt);

  const fetched = await getSyncRoom(store, ROOM_ID);
  assert.equal(fetched.found, true);
  assert.equal(fetched.revision, saved.revision);
  assert.deepEqual(fetched.data, data);
});

test("rejects invalid sync data", async () => {
  const store = createMemorySyncStore();
  await assert.rejects(putSyncRoom(store, ROOM_ID, {}), (error) => error.code === "invalid_sync_data");
  await assert.rejects(putSyncRoom(store, ROOM_ID, { data: [] }), (error) => error.code === "invalid_sync_data");
  await assert.rejects(
    putSyncRoom(store, ROOM_ID, { data: { recipes: "x", evaluations: [] } }),
    (error) => error.code === "invalid_sync_data"
  );
});

test("rejects writes with a stale base revision", async () => {
  const store = createMemorySyncStore();
  const first = await putSyncRoom(store, ROOM_ID, { data: payload(), baseRevision: "" });
  await putSyncRoom(store, ROOM_ID, { data: payload({ servingCount: 3 }), baseRevision: first.revision });

  await assert.rejects(
    putSyncRoom(store, ROOM_ID, { data: payload({ servingCount: 4 }), baseRevision: first.revision }),
    (error) => error.status === 409 && error.code === "sync_conflict"
  );
});

test("rejects a second create into the same empty room", async () => {
  const store = createMemorySyncStore();
  await putSyncRoom(store, ROOM_ID, { data: payload(), baseRevision: "" });
  await assert.rejects(
    putSyncRoom(store, ROOM_ID, { data: payload(), baseRevision: "" }),
    (error) => error.status === 409
  );
});

test("memory store enforces generation preconditions", async () => {
  const store = createMemorySyncStore();
  const envelope = { revision: "rev-1", updatedAt: "2026-07-06T00:00:00.000Z", data: payload() };
  assert.deepEqual(await store.put(ROOM_ID, envelope, { ifGeneration: 0 }), { generation: 1 });
  assert.equal(await store.put(ROOM_ID, envelope, { ifGeneration: 0 }), null);
  assert.deepEqual(await store.put(ROOM_ID, envelope, { ifGeneration: 1 }), { generation: 2 });
});

test("an unchanged room is answered without its data", async () => {
  const store = createMemorySyncStore();
  const saved = await putSyncRoom(store, ROOM_ID, { data: payload({ recipes: [{ id: "r1" }] }), baseRevision: "" });
  const same = await getSyncRoom(store, ROOM_ID, { since: saved.revision });
  assert.equal(same.unchanged, true); assert.equal(same.data, undefined);
  assert.deepEqual((await getSyncRoom(store, ROOM_ID, { since: "old" })).data.recipes, [{ id: "r1" }]);
});

test("photos are stored once per room under their SHA-256 and checked", async () => {
  const { createHash } = await import("node:crypto");
  const { putSyncPhoto, getSyncPhoto } = await import("../src/sync.js");
  const store = createMemorySyncStore();
  const data = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  const hash = createHash("sha256").update(data).digest("hex");
  await putSyncPhoto(store, ROOM_ID, hash, { data });
  await putSyncPhoto(store, ROOM_ID, hash, { data });
  assert.equal((await getSyncPhoto(store, ROOM_ID, hash)).data, data);
  await assert.rejects(putSyncPhoto(store, ROOM_ID, "b".repeat(64), { data }), { code: "invalid_photo" });
  await assert.rejects(putSyncPhoto(store, ROOM_ID, hash, { data: "javascript:alert(1)" }), { code: "invalid_photo" });
  await assert.rejects(getSyncPhoto(store, ROOM_ID, "c".repeat(64)), { code: "photo_not_found" });
});

test("an old app that does not know sharedPolicies keeps the room's value; a new app replaces it", async () => {
  const store = createMemorySyncStore();
  const shared = { わたし: { on: false, items: [], updatedAt: "2026-09-30T00:00:00Z", by: "dev-A" } };
  const first = await putSyncRoom(store, ROOM_ID, { data: payload({ sharedPolicies: shared }), baseRevision: "" });
  // 古い版：項目ごとない
  const old = await putSyncRoom(store, ROOM_ID, { data: payload({ recipes: [{ id: "r1", title: "古い版" }] }), baseRevision: first.revision });
  const afterOld = await getSyncRoom(store, ROOM_ID);
  assert.deepEqual(afterOld.data.sharedPolicies, shared, "the stop record survives");
  assert.equal(afterOld.data.recipes[0].title, "古い版", "the rest of the old app's write is stored");
  // 新しい版：空でも送れば、そのまま入る
  await putSyncRoom(store, ROOM_ID, { data: payload({ sharedPolicies: {} }), baseRevision: old.revision });
  assert.deepEqual((await getSyncRoom(store, ROOM_ID)).data.sharedPolicies, {});
});

test("an old app that does not know the shopping memory fields keeps itemPrefs, pantryMeta and shopUndone (review 2026-11-03 #5)", async () => {
  const store = createMemorySyncStore();
  const itemPrefs = { みりん: { action: "sub", subText: "砂糖＋酒", updatedAt: "2026-11-01T00:00:00Z" } };
  const pantryMeta = { しょうゆ: { boughtAt: "2026-10-20", cycleDays: 30, updatedAt: "2026-10-20T00:00:00Z" } };
  const shopUndone = { "2026-11-02": "2026-11-02T10:00:00Z" };
  const first = await putSyncRoom(store, ROOM_ID, { data: payload({ itemPrefs, pantryMeta, shopUndone }), baseRevision: "" });
  // #219 より前の版：3つとも知らないので送らない
  const old = await putSyncRoom(store, ROOM_ID, { data: payload({ recipes: [{ id: "r1", title: "古い版" }] }), baseRevision: first.revision });
  const afterOld = await getSyncRoom(store, ROOM_ID);
  assert.deepEqual(afterOld.data.itemPrefs, itemPrefs);
  assert.deepEqual(afterOld.data.pantryMeta, pantryMeta);
  assert.deepEqual(afterOld.data.shopUndone, shopUndone);
  assert.equal(afterOld.data.recipes[0].title, "古い版");
  // 新しい版：空で送れば、そのまま空になる
  await putSyncRoom(store, ROOM_ID, { data: payload({ itemPrefs: {}, pantryMeta: {}, shopUndone: {} }), baseRevision: old.revision });
  const afterNew = await getSyncRoom(store, ROOM_ID);
  assert.deepEqual([afterNew.data.itemPrefs, afterNew.data.pantryMeta, afterNew.data.shopUndone], [{}, {}, {}]);
});

test('older clients cannot drop conflict-aware plan data after a room upgrades', async () => {
 const store=createMemorySyncStore();
 const first=await putSyncRoom(store,ROOM_ID,{data:payload({planProtocol:1,planDrafts:{}})});
 await assert.rejects(putSyncRoom(store,ROOM_ID,{baseRevision:first.revision,data:payload()}),e=>e.code==='sync_upgrade_required');
 assert.equal((await getSyncRoom(store,ROOM_ID)).revision,first.revision);
});

test("an old app that does not know the low-salt versions keeps lowSalt (Codex review #283)", async () => {
  const store = createMemorySyncStore();
  const lowSalt = { "v:abcDEF12345": { on: true, changes: [{ i: 1, name: "しょうゆ", from: "大さじ2", amount: "大さじ1と1/3" }], tips: [], source: "ai", updatedAt: "2026-12-10T00:00:00Z" } };
  const first = await putSyncRoom(store, ROOM_ID, { data: payload({ lowSalt }), baseRevision: "" });
  const old = await putSyncRoom(store, ROOM_ID, { data: payload(), baseRevision: first.revision });
  assert.deepEqual((await getSyncRoom(store, ROOM_ID)).data.lowSalt, lowSalt);
  await putSyncRoom(store, ROOM_ID, { data: payload({ lowSalt: {} }), baseRevision: old.revision });
  assert.deepEqual((await getSyncRoom(store, ROOM_ID)).data.lowSalt, {});
});

test("an old app that does not know 'one more dish' keeps shopExtras", async () => {
  const store = createMemorySyncStore();
  const shopExtras = { "extra-abc12": { recipe: { id: "r1", title: "ポテトサラダ", ingredients: [{ name: "じゃがいも", amount: "2個" }] }, servings: 2, addedAt: "2026-12-13T00:00:00Z", updatedAt: "2026-12-13T00:00:00Z" } };
  const first = await putSyncRoom(store, ROOM_ID, { data: payload({ shopExtras }), baseRevision: "" });
  const old = await putSyncRoom(store, ROOM_ID, { data: payload(), baseRevision: first.revision });
  assert.deepEqual((await getSyncRoom(store, ROOM_ID)).data.shopExtras, shopExtras);
  await putSyncRoom(store, ROOM_ID, { data: payload({ shopExtras: {} }), baseRevision: old.revision });
  assert.deepEqual((await getSyncRoom(store, ROOM_ID)).data.shopExtras, {});
});
