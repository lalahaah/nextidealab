import test from 'node:test';
import assert from 'node:assert/strict';
import { publishApproved } from '../publisher.js';

const APP_ID = 'app1';
const now = new Date('2026-11-30T01:00:00Z');

function fakeDb() {
  const docs = new Map();
  return {
    docs,
    collection: (path) => ({
      doc: (id) => ({ set: async (data) => void docs.set(`${path}/${id}`, data) }),
    }),
  };
}

const draft = (pageId, over = {}) => ({
  pageId,
  title: `제목 ${pageId}`,
  summary: '요약',
  categories: ['AI'],
  readTime: '1 min',
  markdown: `본문 ${pageId}`,
  ...over,
});

function fakeNotion(drafts, over = {}) {
  const calls = { published: [], failed: [] };
  return {
    calls,
    listApproved: async () => drafts,
    markPublished: async (pageId, docId, at) => void calls.published.push({ pageId, docId, at }),
    markFailed: async (pageId, message) => void calls.failed.push({ pageId, message }),
    ...over,
  };
}

test('publishes every approved draft as notion-<id> documents and marks them published', async () => {
  const db = fakeDb();
  const notion = fakeNotion([draft('a-1'), draft('b-2')]);

  const result = await publishApproved({ notion, db, appId: APP_ID, now });

  assert.deepEqual(result.published, ['notion-a1', 'notion-b2']);
  assert.deepEqual(result.failed, []);
  assert.equal(db.docs.size, 2);
  const stored = db.docs.get(`artifacts/${APP_ID}/public/data/insights/notion-a1`);
  assert.equal(stored.contentFormat, 'markdown');
  assert.equal(stored.status, 'Live');
  assert.equal(notion.calls.published.length, 2);
  assert.deepEqual(notion.calls.published[0], { pageId: 'a-1', docId: 'notion-a1', at: now });
});

test('a Notion update failing after the write does not create a duplicate on the next run', async () => {
  const db = fakeDb();
  let attempts = 0;
  const notion = fakeNotion([draft('a-1')], {
    markPublished: async () => {
      if (attempts++ === 0) throw new Error('notion down');
    },
  });

  const first = await publishApproved({ notion, db, appId: APP_ID, now });
  assert.equal(first.failed.length, 1);
  assert.equal(db.docs.size, 1);

  const second = await publishApproved({ notion, db, appId: APP_ID, now });
  assert.deepEqual(second.published, ['notion-a1']);
  assert.equal(db.docs.size, 1);
});

test('a draft with an empty body is marked failed and does not block the others', async () => {
  const db = fakeDb();
  const notion = fakeNotion([draft('bad-1', { markdown: '   ' }), draft('ok-2')]);

  const result = await publishApproved({ notion, db, appId: APP_ID, now });

  assert.deepEqual(result.published, ['notion-ok2']);
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].pageId, 'bad-1');
  assert.equal(notion.calls.failed.length, 1);
  assert.match(notion.calls.failed[0].message, /content/);
  assert.equal(db.docs.size, 1);
});

test('a draft whose body failed to load is marked failed and never written', async () => {
  const db = fakeDb();
  const notion = fakeNotion([draft('a-1', { markdown: '', loadError: 'Notion GET failed: 404' }), draft('b-2')]);

  const result = await publishApproved({ notion, db, appId: APP_ID, now });

  assert.deepEqual(result.published, ['notion-b2']);
  assert.match(notion.calls.failed[0].message, /404/);
  assert.equal(db.docs.size, 1);
});

test('a Firestore write error is reported for that draft only', async () => {
  const docs = new Map();
  const db = {
    collection: () => ({
      doc: (id) => ({
        set: async (data) => {
          if (id === 'notion-a1') throw new Error('permission denied');
          docs.set(id, data);
        },
      }),
    }),
  };
  const notion = fakeNotion([draft('a-1'), draft('b-2')]);

  const result = await publishApproved({ notion, db, appId: APP_ID, now });

  assert.deepEqual(result.published, ['notion-b2']);
  assert.equal(result.failed[0].pageId, 'a-1');
  assert.match(result.failed[0].error, /permission denied/);
});

test('if marking a failure also fails, the run still completes', async () => {
  const db = fakeDb();
  const notion = fakeNotion([draft('bad-1', { markdown: '' }), draft('ok-2')], {
    markFailed: async () => {
      throw new Error('notion down');
    },
  });

  const result = await publishApproved({ notion, db, appId: APP_ID, now });

  assert.deepEqual(result.published, ['notion-ok2']);
  assert.equal(result.failed.length, 1);
});
