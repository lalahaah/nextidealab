// The site renders insight content with marked + dangerouslySetInnerHTML and no
// sanitizer, so everything written by the publish function is cleaned here first.
// Code fences and inline code are kept verbatim; elsewhere raw HTML is removed and
// link destinations are allow-listed.

const NUL = '\u0000';

const SAFE_DEST = /^(?:https?:|mailto:|#|\/|\.{1,2}\/)/i;

// A destination is safe if it is an allow-listed scheme/path, or a plain relative
// path with no ':' (scheme) and no '&' (entity-encoded scheme such as &#106;avascript:).
function isSafeDest(raw) {
  const dest = raw.trim().replace(/^<|>$/g, '').trim();
  if (dest === '') return true;
  if (SAFE_DEST.test(dest)) return true;
  return !/[:&\\]/.test(dest);
}

function splitFences(md) {
  const segments = [];
  let current = { code: false, lines: [] };
  let fence = null;
  for (const line of md.split('\n')) {
    if (!fence) {
      const open = /^ {0,3}(`{3,}|~{3,})/.exec(line);
      if (open) {
        if (current.lines.length) segments.push(current);
        current = { code: true, lines: [line] };
        fence = { char: open[1][0], len: open[1].length };
        continue;
      }
      current.lines.push(line);
    } else {
      current.lines.push(line);
      const close = new RegExp(`^ {0,3}\\${fence.char}{${fence.len},}\\s*$`);
      if (close.test(line)) {
        segments.push(current);
        current = { code: false, lines: [] };
        fence = null;
      }
    }
  }
  if (current.lines.length) segments.push(current);
  return segments;
}

function cleanProse(text) {
  const kept = [];
  const keep = (value) => {
    kept.push(value);
    return `${NUL}${kept.length - 1}${NUL}`;
  };

  // Inline code is protected only when it is certainly code for the renderer too:
  // one line, and the opening backtick is not backslash-escaped (even backslash count).
  let out = text.replace(/(?<=(?<!\\)(?:\\\\)*)(`+)(?!`)[^\n]*?[^`\n]\1(?!`)/g, keep);

  // Removing a tag can assemble a new one (<<b>script>), so repeat until stable.
  for (let pass = 0; pass < 20; pass++) {
    const before = out;
    out = out
      .replace(/<script\b[\s\S]*?(?:<\/script\s*>|$)/gi, '')
      .replace(/<style\b[\s\S]*?(?:<\/style\s*>|$)/gi, '')
      .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
      .replace(/<(?:javascript|data|vbscript):[^>]*>/gi, '')
      .replace(/<(?:https?:\/\/|mailto:)[^>\s]+>/gi, keep)
      .replace(/<[!?][^>]*>/g, '')
      .replace(/<\/?[a-zA-Z][^>]*>/g, '')
      .replace(
        /(!?)\[([^\]]*)\]\(\s*(<[^>]*>|(?:[^()\s]|\([^()]*\))*)(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g,
        (match, _bang, label, dest) => (isSafeDest(dest) ? match : label),
      )
      .replace(/^ {0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)[^\n]*(?:\n|$)/gm, (match, dest) =>
        isSafeDest(dest) ? match : '',
      );
    if (out === before) break;
  }

  // Whatever still looks like the start of a tag (e.g. an unterminated one) is shown as text.
  // Escaping cannot assemble a new tag, so this is the guarantee the loop above only approaches.
  out = out.replace(/<(?=[a-zA-Z/!?])/g, '&lt;');

  const restore = new RegExp(`${NUL}(\\d+)${NUL}`, 'g');
  return out.replace(restore, (_m, i) => kept[Number(i)]);
}

export function sanitizeMarkdown(md) {
  const input = String(md ?? '').split(NUL).join('');
  return splitFences(input)
    .map((seg) => (seg.code ? seg.lines.join('\n') : cleanProse(seg.lines.join('\n'))))
    .join('\n');
}
