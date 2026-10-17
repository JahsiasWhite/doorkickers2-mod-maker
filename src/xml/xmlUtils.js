// Escapes a value so it is safe inside an XML attribute or text node
export const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

// Parses an XML string. Game files sometimes have several top-level elements,
// so if a strict parse fails we retry with everything wrapped in a root element.
export const parseXml = (text) => {
  const parser = new DOMParser();
  const strict = parser.parseFromString(text, 'application/xml');
  if (!strict.querySelector('parsererror')) return strict;

  const body = text.replace(/<\?xml[^>]*\?>/, '');
  const loose = parser.parseFromString(
    `<Root>${body}</Root>`,
    'application/xml',
  );
  if (!loose.querySelector('parsererror')) return loose;

  return null;
};

// Returns null if the XML is well formed, otherwise a short error message
export const validateXml = (text) => {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const error = doc.querySelector('parsererror');
  if (!error) return null;
  return (error.textContent || 'Invalid XML').split('\n')[0];
};

// Number-ish field is set and not zero (negative values are valid)
export const isNonZero = (value) =>
  value !== '' && value !== null && value !== undefined && Number(value) !== 0;
