import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotionClient } from '../notion.js';
import { BLOG_DRAFTS_DATA_SOURCE_ID } from '../config.js';

const json = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  text: async () => JSON.stringify(body),
});

const text = (t) => [{ plain_text: t, text: { content: t } }];

const page = (id, over = {}) => ({
  id,
  properties: {
    제목: { title: text('제목 ' + id) },
    요약: { rich_text: text('요약 ' + id) },
    카테고리: { multi_select: [{ name: 'AI' }, { name: 'Web' }] },
    '읽는 시간': { rich_text: text('4 min') },
    ...over,
  },
});

function stub(routes) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const call = { url, method: init.method ?? 'GET', headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined };
    calls.push(call);
    for (const [match, respond] of routes) {
      if (match(call)) return respond(call);
    }
    throw new Error(`unexpected request ${call.method} ${url}`);
  };
  return { calls, fetchImpl };
}

const isQuery = (c) => c.method === 'POST' && c.url.includes(`/v1/data_sources/${BLOG_DRAFTS_DATA_SOURCE_ID}/query`);
const isMarkdown = (c) => c.method === 'GET' && c.url.includes('/markdown');
const isPatch = (c) => c.method === 'PATCH' && c.url.includes('/v1/pages/');

test('listApproved queries 상태 = 승인 and maps pages to drafts', async () => {
  const { calls, fetchImpl } = stub([
    [isQuery, () => json({ results: [page('p1')], has_more: false })],
    [isMarkdown, () => json({ markdown: '## 본문', truncated: false })],
  ]);
  const drafts = await createNotionClient({ token: 'tok', fetchImpl }).listApproved();

  const query = calls.find(isQuery);
  assert.deepEqual(query.body.filter, { property: '상태', select: { equals: '승인' } });
  assert.deepEqual(drafts, [
    { pageId: 'p1', title: '제목 p1', summary: '요약 p1', categories: ['AI', 'Web'], readTime: '4 min', markdown: '## 본문' },
  ]);
  assert.ok(calls.find(isMarkdown).url.includes('markdown_version=v2'));
});

test('listApproved follows pagination', async () => {
  let n = 0;
  const { calls, fetchImpl } = stub([
    [isQuery, (c) => (n++ === 0
      ? json({ results: [page('p1')], has_more: true, next_cursor: 'c2' })
      : json({ results: [page('p2')], has_more: false }))],
    [isMarkdown, () => json({ markdown: 'x' })],
  ]);
  const drafts = await createNotionClient({ token: 'tok', fetchImpl }).listApproved();
  assert.deepEqual(drafts.map((d) => d.pageId), ['p1', 'p2']);
  assert.equal(calls.filter(isQuery)[1].body.start_cursor, 'c2');
});

test('a body that fails to load becomes a draft with loadError and does not block the others', async () => {
  const { fetchImpl } = stub([
    [isQuery, () => json({ results: [page('p1'), page('p2')], has_more: false })],
    [(c) => isMarkdown(c) && c.url.includes('p1'), () => json({ message: 'nope' }, 404)],
    [isMarkdown, () => json({ markdown: '정상' })],
  ]);
  const drafts = await createNotionClient({ token: 'tok', fetchImpl }).listApproved();
  assert.equal(drafts.length, 2);
  assert.match(drafts[0].loadError, /404/);
  assert.equal(drafts[1].markdown, '정상');
  assert.equal(drafts[1].loadError, undefined);
});

test('listApproved throws when the query itself fails', async () => {
  const { fetchImpl } = stub([[isQuery, () => json({ message: 'unauthorized' }, 401)]]);
  await assert.rejects(createNotionClient({ token: 'tok', fetchImpl }).listApproved(), /401/);
});

test('markPublished sets 상태, 게시 문서 ID, 게시일 and clears 오류 메모', async () => {
  const { calls, fetchImpl } = stub([[isPatch, () => json({})]]);
  const at = new Date('2026-11-30T01:00:00Z');
  await createNotionClient({ token: 'tok', fetchImpl }).markPublished('p1', 'notion-p1', at);

  const patch = calls[0];
  assert.ok(patch.url.endsWith('/v1/pages/p1'));
  assert.deepEqual(patch.body.properties, {
    상태: { select: { name: '게시됨' } },
    '게시 문서 ID': { rich_text: [{ text: { content: 'notion-p1' } }] },
    게시일: { date: { start: at.toISOString() } },
    '오류 메모': { rich_text: [] },
  });
});

test('markFailed writes only 오류 메모 and leaves 상태 untouched', async () => {
  const { calls, fetchImpl } = stub([[isPatch, () => json({})]]);
  await createNotionClient({ token: 'tok', fetchImpl }).markFailed('p1', 'boom');
  assert.deepEqual(calls[0].body.properties, { '오류 메모': { rich_text: [{ text: { content: 'boom' } }] } });
});

test('markFailed truncates messages to the Notion rich text limit', async () => {
  const { calls, fetchImpl } = stub([[isPatch, () => json({})]]);
  await createNotionClient({ token: 'tok', fetchImpl }).markFailed('p1', 'x'.repeat(5000));
  assert.equal(calls[0].body.properties['오류 메모'].rich_text[0].text.content.length, 2000);
});

test('every request carries the bearer token and Notion-Version', async () => {
  const { calls, fetchImpl } = stub([
    [isQuery, () => json({ results: [page('p1')], has_more: false })],
    [isMarkdown, () => json({ markdown: 'x' })],
    [isPatch, () => json({})],
  ]);
  const client = createNotionClient({ token: 'secret-tok', fetchImpl });
  await client.listApproved();
  await client.markFailed('p1', 'm');
  assert.equal(calls.length, 3);
  for (const c of calls) {
    assert.equal(c.headers.Authorization, 'Bearer secret-tok');
    assert.ok(c.headers['Notion-Version']);
  }
});

test('a failed update throws an error without leaking the token', async () => {
  const { fetchImpl } = stub([[isPatch, () => json({ message: 'conflict' }, 409)]]);
  await assert.rejects(
    createNotionClient({ token: 'secret-tok', fetchImpl }).markFailed('p1', 'm'),
    (err) => /409/.test(err.message) && !err.message.includes('secret-tok'),
  );
});
