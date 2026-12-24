// Hindi. The English text is the key in data/hi.json, so the machine files and the code stay in English.
// A number in the text is '#' in the key: one entry covers every value. In the Hindi, #1 and #2 change the order.
let words = null;
export const missed = new Set(); // development: texts with no Hindi yet

export async function loadLanguage(lang) {
  document.documentElement.lang = lang;
  if (lang === 'hi') words = (await import('../data/hi.json')).default;
}

const fill = (text, values) => { let n = 0; return text.replace(/#(\d?)/g, (_, i) => values[i ? i - 1 : n++]); };
function find(text) {
  if (words[text]) return words[text];
  const numbers = [], key = text.replace(/\d+(?:[.,]\d+)*/g, (v) => { numbers.push(v); return '#'; });
  return numbers.length && words[key] ? fill(words[key], numbers) : null;
}

// tr('Open: #', name) puts names, themselves translated, in place of each #
export function tr(text, ...names) {
  if (names.length) return fill(words?.[text] ?? text, names.map((n) => tr(n)));
  if (!words || typeof text !== 'string' || !/[a-z]{2}/i.test(text) || /[ऀ-ॿ]/.test(text)) return text; // nothing to translate, or done already
  const bare = text.trim(), whole = find(bare);
  if (whole) return text.replace(bare, () => whole);
  // The same text with a list number in front, or a full stop, colon or space after it
  const [, before, inner, after] = text.match(/^(\s*(?:\d+\. )?)(.*?)([.:]?\s*)$/s), found = find(inner);
  if (found) return before + found + after.replace('.', '।');
  if (import.meta.env.DEV) missed.add(text);
  return text;
}
