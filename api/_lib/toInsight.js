import { sanitizeMarkdown } from './sanitizeMarkdown.js';

// Same list as CATEGORIES in src/presentation/views/AdminDashboard.jsx
const CATEGORIES = ['AI', 'Web', 'Android', 'iOS', 'Blockchain', 'Robotics', 'Engineering', 'Design', 'Data Science', 'etc'];

export function insightDocId(pageId) {
  return `notion-${String(pageId).replace(/-/g, '')}`;
}

export function toInsight(draft, now) {
  const title = String(draft.title ?? '').trim();
  if (!title) throw new Error('title is empty');

  const content = sanitizeMarkdown(draft.markdown).trim();
  if (!content) throw new Error('content is empty');

  const allowed = (draft.categories ?? []).filter((c) => CATEGORIES.includes(c));
  const readTime =
    String(draft.readTime ?? '').trim() ||
    `${Math.max(1, Math.ceil(String(draft.markdown ?? "").length / 500))} min`;

  return {
    title,
    summary: String(draft.summary ?? '').trim(),
    content,
    contentFormat: 'markdown',
    category: allowed.length ? allowed : ['etc'],
    status: 'Live',
    readTime,
    date: now.toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }),
    createdAt: now,
  };
}
