import { el, render } from '../xml/builder.js';

const MOD_XML_HELP = `<!--
"title" uniquely identifies the mod name in Steam Workshop. Once published to workshop, the mod name can no longer be changed.
"description" can be whatever
"author" creator(s)
"tags" only show up in Steam Workshop. comma-separated values. preferably one of:
	Missions,Campaign,New Unit,UI,Equipment,Sound,Translation,Total Conversion,Other
"gameVersion" game version with which the mod is compatible (if the game says we're at 0.35 gameVersion="35". If the game says 1.24 gameVersion="124")
"changeNotes" only used when updating an already published mod, redundant otherwise
"languageMod" should only be valid if this adds a new language to the game, in which case it will show up in the Languages options list
-->`;

// The mod.xml every mod needs at its root
export const generateModXml = ({ title, description, author }, tags = []) =>
  `${MOD_XML_HELP}\n${render(
    el('Mod', [
      { label: 'title', value: title },
      { label: 'description', value: description },
      { label: 'author', value: author },
      { label: 'tags', value: tags.join(',') },
      { label: 'gameVersion', value: '100' },
    ]),
  )}\n`;
