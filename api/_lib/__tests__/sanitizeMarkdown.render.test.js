import test from 'node:test';
import assert from 'node:assert/strict';
import { marked } from 'marked';
import { sanitizeMarkdown } from '../sanitizeMarkdown.js';

// The site renders content with marked and no sanitizer, so the property that
// matters is: nothing active survives sanitize -> marked.
const render = (md) => marked.parse(sanitizeMarkdown(md));
const ACTIVE = /<script|<img|<svg|<iframe|\son\w+\s*=|href="\s*(?:javascript|data|vbscript):/i;

const attacks = {
  'nested tag rebuilds a script tag': '<<b>script>alert(1)</script>',
  'nested tag rebuilds an img tag': '<<b>img src=x onerror=alert(1)>',
  'whitespace before a javascript: destination': '[x]( javascript:alert(1))',
  'reference definition with destination on the next line': '[x][1]\n\n[1]:\n javascript:alert(1)',
  'code span spanning a blank line hides html': '`a\n\n<script>alert(1)</script> b`',
  'escaped backticks do not form a code span': '\\`<script>alert(1)\\`',
  'escaped backticks around an event handler': '\\`<img src=x onerror=alert(1)>\\`',
};

for (const [name, input] of Object.entries(attacks)) {
  test(`no active content survives: ${name}`, () => {
    const html = render(input);
    assert.ok(!ACTIVE.test(html), html);
  });
}

test('real inline code and fenced code still show their html literally', () => {
  assert.match(render('쓰는 법: `<b>굵게</b>`'), /<code>&lt;b&gt;굵게&lt;\/b&gt;<\/code>/);
  assert.match(render('```html\n<script>x</script>\n```'), /&lt;script&gt;x&lt;\/script&gt;/);
});

test('an even number of backslashes before a backtick still leaves a real code span', () => {
  assert.match(render('경로 \\\\`<b>x</b>`'), /<code>&lt;b&gt;x&lt;\/b&gt;<\/code>/);
});
