import { comment, el, raw, render } from './builder.js';
import { parseXml, validateXml } from './xmlUtils.js';

describe('xml builder', () => {
  it('escapes attribute values', () => {
    const xml = render(el('Item', { name: `Bob's "Vest" <IV> & co` }));
    expect(xml).toBe(
      '<Item name="Bob\'s &quot;Vest&quot; &lt;IV&gt; &amp; co"/>',
    );
    expect(validateXml(xml)).toBeNull();
    expect(parseXml(xml).documentElement.getAttribute('name')).toBe(
      `Bob's "Vest" <IV> & co`,
    );
  });

  it('leaves out empty, null and undefined attributes but keeps 0', () => {
    expect(render(el('A', { a: '', b: null, c: undefined, d: 0 }))).toBe(
      '<A d="0"/>',
    );
  });

  it('accepts checklist pairs as attributes', () => {
    expect(
      render(
        el('M', [
          { label: 'x', value: 1 },
          { label: 'y', value: '-2' },
        ]),
      ),
    ).toBe('<M x="1" y="-2"/>');
  });

  it('puts many attributes on their own lines', () => {
    expect(render(el('A', { a: 1, b: 2, c: 3, d: 4 }))).toBe(
      '<A\n  a="1"\n  b="2"\n  c="3"\n  d="4"\n/>',
    );
  });

  it('nests children and skips falsy ones', () => {
    expect(
      render(el('Root', null, false, el('Child', { a: 1 }), null, [el('B')])),
    ).toBe('<Root>\n  <Child a="1"/>\n  <B/>\n</Root>');
  });

  it('renders comments', () => {
    expect(render(el('R', null, comment('hi')))).toBe(
      '<R>\n  <!-- hi -->\n</R>',
    );
  });

  it('re-indents raw XML', () => {
    const preserved = '\t\t<A>\n\t\t\t<B/>\n\t\t</A>';
    expect(render(el('R', null, raw(preserved)))).toBe(
      '<R>\n  <A>\n    <B/>\n  </A>\n</R>',
    );
    expect(raw('   ')).toBeNull();
  });

  it('reports malformed XML', () => {
    expect(validateXml('<A b=1/>')).not.toBeNull();
    expect(validateXml('<A b="1"/>')).toBeNull();
  });
});
