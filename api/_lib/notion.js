import { BLOG_DRAFTS_DATA_SOURCE_ID } from './config.js';

const API = 'https://api.notion.com';
const NOTION_VERSION = '2026-03-11';
const RICH_TEXT_LIMIT = 2000;

const plain = (richText) => (richText ?? []).map((t) => t.plain_text ?? t.text?.content ?? '').join('');
const richText = (value) => (value ? [{ text: { content: value } }] : []);

export function createNotionClient({ token, fetchImpl = fetch }) {
  async function request(method, path, body) {
    const res = await fetchImpl(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Notion ${method} ${path.split('?')[0]} failed: ${res.status}`);
    return res.json();
  }

  async function queryApproved() {
    const pages = [];
    let cursor;
    do {
      const body = { filter: { property: '상태', select: { equals: '승인' } }, page_size: 100 };
      if (cursor) body.start_cursor = cursor;
      const data = await request('POST', `/v1/data_sources/${BLOG_DRAFTS_DATA_SOURCE_ID}/query`, body);
      pages.push(...data.results);
      cursor = data.has_more ? data.next_cursor : undefined;
    } while (cursor);
    return pages;
  }

  async function toDraft(page) {
    const p = page.properties;
    const draft = {
      pageId: page.id,
      title: plain(p['제목']?.title),
      summary: plain(p['요약']?.rich_text),
      categories: (p['카테고리']?.multi_select ?? []).map((o) => o.name),
      readTime: plain(p['읽는 시간']?.rich_text),
      markdown: '',
    };
    try {
      const md = await request('GET', `/v1/pages/${page.id}/markdown?markdown_version=v2`);
      draft.markdown = md.markdown ?? '';
    } catch (err) {
      draft.loadError = err.message;
    }
    return draft;
  }

  return {
    async listApproved() {
      const pages = await queryApproved();
      return Promise.all(pages.map(toDraft));
    },

    async markPublished(pageId, docId, publishedAt) {
      await request('PATCH', `/v1/pages/${pageId}`, {
        properties: {
          상태: { select: { name: '게시됨' } },
          '게시 문서 ID': { rich_text: richText(docId) },
          게시일: { date: { start: publishedAt.toISOString() } },
          '오류 메모': { rich_text: [] },
        },
      });
    },

    async markFailed(pageId, message) {
      await request('PATCH', `/v1/pages/${pageId}`, {
        properties: { '오류 메모': { rich_text: richText(String(message).slice(0, RICH_TEXT_LIMIT)) } },
      });
    },
  };
}
