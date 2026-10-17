import { el, render } from '../xml/builder.js';
import { attr, child } from '../xml/read.js';
import {
  displayTextFiles,
  bindToFirearms,
  commonFromXml,
  commonInitial,
  equipmentOutputPath,
  firearmsBoundTo,
  iconAssets,
  iconFilesFromXml,
  itemAttrs,
  modifierInitial,
  modifierNodes,
  modifiersFromXml,
  paramModifierNodes,
} from './equipmentShared.js';

const scope = {
  type: 'scope',
  label: 'Scope',
  pluralLabel: 'scopes',
  importTag: 'Scope',
  requiresName: true,
  workshopTag: 'Equipment',

  initial: {
    type: 'scope',
    ...commonInitial,
    ...modifierInitial,
    inventoryBinding: 'PrimaryWeaponScope',
    bindTo: [], // firearms it can be mounted on
    renderObject3D: null, // { model, attachSlot, diffuseTex } from an imported scope
  },

  generate(form) {
    const render3D = form.renderObject3D?.model
      ? el('RenderObject3D', {
          model: form.renderObject3D.model,
          attachSlot: form.renderObject3D.attachSlot,
          skipGOSSAO: 'true',
          diffuseTex: form.renderObject3D.diffuseTex,
        })
      : null;
    const paramChildren = paramModifierNodes(form).filter(Boolean);

    return render(
      el(
        'Equipment',
        null,
        bindToFirearms(form.name, form.bindTo),
        el(
          'Scope',
          itemAttrs(form),
          render3D,
          modifierNodes(form),
          paramChildren.length > 0 && el('Params', null, paramChildren),
        ),
      ),
    );
  },

  outputPath: equipmentOutputPath,
  assets: iconAssets,
  extraFiles: displayTextFiles,

  async fromXml(item, ctx) {
    const render3D = child(item, 'RenderObject3D');
    return {
      ...commonFromXml(item, ctx),
      ...modifiersFromXml(item),
      bindTo: firearmsBoundTo(ctx.binds, item.getAttribute('name')),
      renderObject3D: render3D
        ? {
            model: attr(render3D, 'model'),
            attachSlot: attr(render3D, 'attachSlot'),
            diffuseTex: attr(render3D, 'diffuseTex'),
          }
        : null,
      ...(await iconFilesFromXml(item, ctx)),
    };
  },
};

export default scope;
