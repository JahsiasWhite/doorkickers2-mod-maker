// Helpers for pulling values out of parsed game/mod XML

export const children = (el, tag) =>
  Array.from(el?.children || []).filter((c) => !tag || c.tagName === tag);

export const child = (el, tag) => children(el, tag)[0];

// Attributes as checklist pairs: [{ label, value }]
export const attrList = (el) =>
  Array.from(el?.attributes || []).map((a) => ({
    label: a.name,
    value: a.value,
  }));

export const attr = (el, name, fallback = '') =>
  el?.hasAttribute(name) ? el.getAttribute(name) : fallback;

// Serializes the child elements of `el` that aren't in `knownTags`,
// so things the form can't edit yet survive an import -> export round trip
export const unknownChildrenXml = (el, knownTags) => {
  const serializer = new XMLSerializer();
  // Keep each element's original indentation so nested lines line up
  const indentOf = (node) => {
    const before = node.previousSibling;
    if (before?.nodeType !== Node.TEXT_NODE) return '';
    return before.textContent
      .split('\n')
      .pop()
      .replace(/[^ \t]/g, '');
  };
  return children(el)
    .filter((c) => !knownTags.includes(c.tagName))
    .map((c) => indentOf(c) + serializer.serializeToString(c))
    .join('\n');
};
