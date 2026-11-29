import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeMarkdown } from '../sanitizeMarkdown.js';

test('removes script tags together with their content', () => {
  const out = sanitizeMarkdown('앞\n<script>alert(1)</script>\n뒤');
  assert.ok(!out.includes('<script'));
  assert.ok(!out.includes('alert(1)'));
  assert.ok(out.includes('앞') && out.includes('뒤'));
});

test('removes style blocks together with their content', () => {
  const out = sanitizeMarkdown('<style>body{display:none}</style>본문');
  assert.ok(!out.includes('display:none'));
  assert.ok(out.includes('본문'));
});

test('removes raw html tags including event handler attributes', () => {
  const out = sanitizeMarkdown('<img src=x onerror=alert(1)> 그림');
  assert.ok(!out.includes('<img'));
  assert.ok(!out.includes('onerror'));
});

test('removes html comments', () => {
  assert.ok(!sanitizeMarkdown('a <!-- 숨김 --> b').includes('숨김'));
});

test('drops javascript: links but keeps the link text', () => {
  const out = sanitizeMarkdown('[누르세요](javascript:alert(1))');
  assert.ok(!out.includes('javascript:'));
  assert.ok(out.includes('누르세요'));
});

test('drops data: images but keeps the alt text', () => {
  const out = sanitizeMarkdown('![대체](data:text/html;base64,AAAA)');
  assert.ok(!out.includes('data:'));
  assert.ok(out.includes('대체'));
});

test('drops reference-style javascript: link definitions', () => {
  const out = sanitizeMarkdown('[x][1]\n\n[1]: javascript:alert(1)');
  assert.ok(!out.includes('javascript:'));
});

test('keeps http autolinks and drops javascript autolinks', () => {
  assert.ok(sanitizeMarkdown('<https://example.com>').includes('<https://example.com>'));
  assert.ok(!sanitizeMarkdown('<javascript:alert(1)>').includes('javascript:'));
});

test('keeps html tags inside fenced code blocks and inline code', () => {
  const fenced = '```html\n<div>hi</div>\n```';
  assert.equal(sanitizeMarkdown(fenced), fenced);
  assert.equal(sanitizeMarkdown('쓰는 법: `<b>굵게</b>`'), '쓰는 법: `<b>굵게</b>`');
});

test('leaves ordinary markdown unchanged', () => {
  const md = '## 제목\n\n- 항목 **굵게** [링크](https://example.com)';
  assert.equal(sanitizeMarkdown(md), md);
});

test('an unterminated tag is neutralised instead of left as markup', () => {
  const out = sanitizeMarkdown('앞 <img src=x onerror=alert(1) 뒤');
  assert.ok(!out.includes('<img'));
  assert.ok(out.includes('앞') && out.includes('뒤'));
});

test('no tag-like "<" survives outside code, autolinks and fences', () => {
  const out = sanitizeMarkdown('`<i>` <https://a.b> <<b>script>x</script> <div');
  assert.ok(!/<(?![i>]|\/i>|https:\/\/a\.b>)[a-zA-Z/!?]/.test(out), out);
  assert.ok(out.includes('`<i>`') && out.includes('<https://a.b>'));
});
