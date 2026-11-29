import test from 'node:test';
import assert from 'node:assert/strict';
import { toInsight, insightDocId } from '../toInsight.js';

const now = new Date('2026-11-30T01:00:00Z');
const draft = (over = {}) => ({
  pageId: 'a1b2-c3',
  title: 'T',
  summary: 'S',
  categories: ['AI', 'Web'],
  readTime: '4 min',
  markdown: '본문',
  ...over,
});

test('maps a draft to the exact insight document the site reads', () => {
  assert.deepEqual(toInsight(draft(), now), {
    title: 'T',
    summary: 'S',
    content: '본문',
    contentFormat: 'markdown',
    category: ['AI', 'Web'],
    status: 'Live',
    readTime: '4 min',
    date: '2026. 11. 30.',
    createdAt: now,
  });
});

test('insightDocId is notion- plus the page id without dashes', () => {
  assert.equal(insightDocId('a1b2-c3'), 'notion-a1b2c3');
});

test('drops categories outside the allowed set', () => {
  assert.deepEqual(toInsight(draft({ categories: ['AI', 'Cooking'] }), now).category, ['AI']);
});

test('falls back to etc when no allowed category remains', () => {
  assert.deepEqual(toInsight(draft({ categories: [] }), now).category, ['etc']);
  assert.deepEqual(toInsight(draft({ categories: ['Cooking'] }), now).category, ['etc']);
});

test('computes readTime from the content length when it is blank', () => {
  assert.equal(toInsight(draft({ readTime: '', markdown: 'a'.repeat(1200) }), now).readTime, '3 min');
  assert.equal(toInsight(draft({ readTime: '  ', markdown: 'x' }), now).readTime, '1 min');
});

test('sanitizes the markdown before it becomes content', () => {
  const out = toInsight(draft({ markdown: '안녕\n<script>alert(1)</script>' }), now);
  assert.ok(!out.content.includes('<script'));
  assert.ok(out.content.includes('안녕'));
});

test('rejects an empty or whitespace title', () => {
  assert.throws(() => toInsight(draft({ title: '' }), now), /title/);
  assert.throws(() => toInsight(draft({ title: '   ' }), now), /title/);
});

test('rejects a body that is empty, whitespace, or empty after sanitizing', () => {
  assert.throws(() => toInsight(draft({ markdown: '   ' }), now), /content/);
  assert.throws(() => toInsight(draft({ markdown: '<script>alert(1)</script>' }), now), /content/);
});
