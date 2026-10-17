import { esc } from './xmlUtils.js';

/**
 * Tiny XML builder so generators describe structure, not string formatting.
 * All attribute values are escaped here, so generators never need to.
 *
 *   render(el('Equipment', {}, el('Bind', { eqp: 'M4' }, el('to', { name: 'Rangers' }))))
 */

// attrs can be an object or a list of { label, value } pairs (checklist format).
// null / undefined / '' values are left out.
const normalizeAttrs = (attrs) => {
  if (!attrs) return [];
  const entries = Array.isArray(attrs)
    ? attrs.map((a) => [a.label, a.value])
    : Object.entries(attrs);
  return entries.filter(
    ([key, value]) =>
      key && value !== undefined && value !== null && value !== '',
  );
};

// Use as an attribute value to write an empty attribute (e.g. text="")
// instead of leaving it out
export const EMPTY = Object.freeze({ toString: () => '' });

export const el = (tag, attrs, ...children) => ({
  kind: 'element',
  tag,
  attrs: normalizeAttrs(attrs),
  children: children.flat(Infinity).filter(Boolean),
});

export const comment = (text) => ({ kind: 'comment', text });

// Pre-serialized XML (e.g. elements preserved from an imported file)
export const raw = (xml) => (xml && xml.trim() ? { kind: 'raw', xml } : null);

// Elements with more attributes than this put one attribute per line
const INLINE_ATTR_LIMIT = 3;

const renderRaw = (xml, indent) => {
  // game files indent with tabs; match the builder's two spaces
  const lines = xml
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/^[ \t]+/, (ws) => ws.replace(/\t/g, '  ')));
  // strip the common leading whitespace, then re-indent
  const nonEmpty = lines.filter((l) => l.trim());
  const common = Math.min(...nonEmpty.map((l) => l.match(/^[ \t]*/)[0].length));
  return lines
    .map((l) => l.slice(common).replace(/\s+$/, ''))
    .filter((l, i, all) => l || (i > 0 && i < all.length - 1))
    .map((l) => (l ? indent + l : ''))
    .join('\n');
};

const renderNode = (node, indent) => {
  if (node.kind === 'comment') return `${indent}<!-- ${node.text} -->`;
  if (node.kind === 'raw') return renderRaw(node.xml, indent);

  const attrs = node.attrs.map(([k, v]) => `${k}="${esc(v)}"`);
  let open;
  if (attrs.length === 0) {
    open = `${indent}<${node.tag}`;
  } else if (attrs.length <= INLINE_ATTR_LIMIT) {
    open = `${indent}<${node.tag} ${attrs.join(' ')}`;
  } else {
    open = `${indent}<${node.tag}\n${attrs
      .map((a) => `${indent}  ${a}`)
      .join('\n')}\n${indent}`;
  }

  if (node.children.length === 0) return `${open}/>`;

  const inner = node.children
    .map((c) => renderNode(c, indent + '  '))
    .join('\n');
  return `${open}>\n${inner}\n${indent}</${node.tag}>`;
};

export const render = (node) => renderNode(node, '');
