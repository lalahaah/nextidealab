import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../publish-insights.js';

const SECRET = 'cron-secret-value';

function fakeRes() {
  const res = { statusCode: undefined, body: undefined };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  return res;
}

function setup({ env = { CRON_SECRET: SECRET }, listApproved } = {}) {
  const calls = { list: 0, deps: 0 };
  const notion = {
    listApproved: async () => {
      calls.list++;
      return listApproved ? listApproved() : [];
    },
    markPublished: async () => {},
    markFailed: async () => {},
  };
  const handler = createHandler({
    env,
    getDeps: () => {
      calls.deps++;
      return { notion, db: { collection: () => ({ doc: () => ({ set: async () => {} }) }) }, appId: 'app1' };
    },
  });
  return { handler, calls };
}

test('rejects a request without an Authorization header', async () => {
  const { handler, calls } = setup();
  const res = fakeRes();
  await handler({ headers: {} }, res);
  assert.equal(res.statusCode, 401);
  assert.equal(calls.list, 0);
  assert.equal(calls.deps, 0);
});

test('rejects a wrong secret', async () => {
  const { handler, calls } = setup();
  const res = fakeRes();
  await handler({ headers: { authorization: 'Bearer nope' } }, res);
  assert.equal(res.statusCode, 401);
  assert.equal(calls.list, 0);
});

test('rejects every request when CRON_SECRET is not configured', async () => {
  const { handler, calls } = setup({ env: {} });
  for (const authorization of ['Bearer undefined', 'Bearer ', 'Bearer']) {
    const res = fakeRes();
    await handler({ headers: { authorization } }, res);
    assert.equal(res.statusCode, 401);
  }
  assert.equal(calls.list, 0);
});

test('runs the publisher and returns the result for the correct secret', async () => {
  const { handler, calls } = setup();
  const res = fakeRes();
  await handler({ headers: { authorization: `Bearer ${SECRET}` } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { published: [], failed: [] });
  assert.equal(calls.list, 1);
});

test('returns a generic 500 without leaking details when the run itself fails', async () => {
  const { handler } = setup({
    listApproved: () => {
      throw new Error('Notion POST failed: 401 secret-detail');
    },
  });
  const res = fakeRes();
  await handler({ headers: { authorization: `Bearer ${SECRET}` } }, res);
  assert.equal(res.statusCode, 500);
  assert.ok(!JSON.stringify(res.body).includes('secret-detail'));
});
