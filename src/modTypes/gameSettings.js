import { el, render } from '../xml/builder.js';
import { attrList, children } from '../xml/read.js';

// Game settings each override one file in data/gameplay_settings.
// Values are checklist pairs: [{ label, value }]

export const humanParams = {
  type: 'humanParams',
  label: 'Human Parameters',
  workshopTag: 'Other',
  pluralLabel: 'human params',
  importTag: 'HumanParams',
  initial: { type: 'humanParams', humanParams: [] },
  generate: (form) => render(el('HumanParams', form.humanParams)),
  outputPath: () => 'gameplay_settings/human_params.xml',
  assets: () => [],
  fromXml: async (node) => ({ humanParams: attrList(node) }),
};

export const soundRanges = {
  type: 'soundRanges',
  label: 'Sound Ranges',
  workshopTag: 'Other',
  pluralLabel: 'sound ranges',
  importTag: 'SoundsRangeMeters',
  initial: { type: 'soundRanges', soundRanges: [] },
  generate: (form) => render(el('SoundsRangeMeters', form.soundRanges)),
  outputPath: () => 'gameplay_settings/sound_ranges.xml',
  assets: () => [],
  fromXml: async (node) => ({ soundRanges: attrList(node) }),
};

export const xpTables = {
  type: 'xpTables',
  label: 'XP Tables',
  workshopTag: 'Other',
  pluralLabel: 'XP tables',
  importTag: 'XPGainTable',
  initial: { type: 'xpTables', xpTables: [] },
  generate: (form) =>
    render(
      el(
        'XPTables',
        null,
        el(
          'XPGainTable',
          null,
          form.xpTables.map((stat) =>
            el('Stat', { name: stat.label, xpPerUnit: stat.value }),
          ),
        ),
      ),
    ),
  outputPath: () => 'gameplay_settings/xp_tables.xml',
  assets: () => [],
  fromXml: async (node) => ({
    xpTables: children(node, 'Stat').map((stat) => ({
      label: stat.getAttribute('name'),
      value: stat.getAttribute('xpPerUnit'),
    })),
  }),
};
