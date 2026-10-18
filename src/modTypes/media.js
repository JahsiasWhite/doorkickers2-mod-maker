import { comment, el, render } from '../xml/builder.js';

/**
 * Main menu background. bgImages[0] is a placeholder layer; uploaded layers
 * start at index 1:
 *   { bgFile, bgPath, xLoc, yLoc, xSpeed, ySpeed, anim, animSpeed, animX, animY }
 */
export const textures = {
  type: 'textures',
  label: 'Main Menu Background',
  workshopTag: 'UI',
  initial: {
    type: 'textures',
    parallaxSpeedX: 0.0,
    parallaxSpeedY: 0.0,
    mouseScaleX: 0.0,
    mouseScaleY: 0.0,
    bgImages: [
      {
        xLoc: 0,
        yLoc: 0,
        xSpeed: 0.0,
        ySpeed: 0.0,
        bgFile: '',
        bgPath: '',
        anim: false,
        animSpeed: -0.01,
        animX: 1,
        animY: 0,
      },
    ],
  },

  generate(form) {
    const layerSpeed = (layer) =>
      el('Item', {
        name: '#parallax_layer_speed',
        origin: `${layer.xSpeed} ${layer.ySpeed}`,
      });

    const uploaded = form.bgImages.slice(1);
    const layers =
      uploaded.length === 0
        ? [
            el(
              'Item',
              null,
              el(
                'StaticImage',
                { origin: '0 0' },
                el('RenderObject2D', { texture: form.bgImages[0].bgPath }),
                layerSpeed(form.bgImages[0]),
              ),
            ),
          ]
        : uploaded.map((layer) =>
            el(
              'Item',
              null,
              el(
                'StaticImage',
                { origin: `${layer.xLoc} ${layer.yLoc}` },
                el('RenderObject2D', {
                  texture: `data/textures/gui/${layer.bgPath}`,
                }),
                layer.anim &&
                  el('ImageAnim', {
                    type: 'scroll',
                    speed: layer.animSpeed,
                    direction: `${layer.animX} ${layer.animY}`,
                  }),
                comment(
                  "'origin' for these is a multiplier for the movement speed of each layer, gets multiplied by #parallax_speed",
                ),
                layerSpeed(layer),
              ),
            ),
          );

    return render(
      el(
        'GUIItems',
        null,
        el(
          'Item',
          { name: 'Menu_Main_Blurred_Background', hidden: 'true' },
          el(
            'OnOpen',
            null,
            el('Action', {
              type: 'MoveToBackground',
              target: 'Menu_Main_Blurred_Background',
            }),
          ),
          comment(
            'name is Menu_Main_Background_## , where the game tries to match the unit name as ## ; if not found, it will fall back to Rangers',
          ),
          el(
            'Item',
            { name: 'Menu_Main_Background_Rangers' },
            comment(
              'global speed with which the layers move around in their default animation',
            ),
            el('Item', {
              name: '#parallax_speed',
              origin: `${form.parallaxSpeedX} ${form.parallaxSpeedY}`,
            }),
            comment(
              'multiplier for how much the screen moves with the mouse horizontally/vertically',
            ),
            el('Item', {
              name: '#parallax_mouse_scale',
              origin: `${form.mouseScaleX} ${form.mouseScaleY}`,
            }),
            el('Item', { name: '#parallax_elements' }, layers),
          ),
        ),
      ),
    );
  },

  outputPath: () => 'gui/main_menu_background.xml',

  assets: (form) =>
    form.bgImages
      .slice(1)
      .filter((layer) => layer.bgFile)
      .map((layer) => ({
        path: `textures/gui/${layer.bgFile.name}`,
        file: layer.bgFile,
      })),
};

/**
 * Music. Files must be .ogg. Each entry is { file, filePath }.
 *   files.mainMenuMusic - one entry
 *   files.soundtracks / winSounds / loseSounds - lists (max 9 in-game tracks)
 */
const MUSIC_DIR = 'sounds/music';

const SOUNDTRACK_SECTIONS = [
  ['soundtracks', 'music_ingame'],
  ['winSounds', 'music_win'],
  ['loseSounds', 'music_fail'],
];

const soundNode = (id, entries) =>
  el(
    'Sound',
    { ID: id, channel: 'music', stream: 'true', preload: 'true' },
    entries.map((entry) =>
      el('Path', { name: `data/${MUSIC_DIR}/${entry.filePath}` }),
    ),
  );

export const soundtrack = {
  type: 'soundtrack',
  label: 'Music',
  workshopTag: 'Sound',
  initial: {
    type: 'soundtrack',
    files: {
      mainMenuMusic: { file: '', filePath: '' },
      soundtracks: [],
      winSounds: [],
      loseSounds: [],
    },
  },

  generate(form) {
    const { files } = form;
    return render(
      el(
        'Sounds',
        null,
        files.mainMenuMusic?.filePath &&
          soundNode('music_main_menu', [files.mainMenuMusic]),
        SOUNDTRACK_SECTIONS.map(([key, id]) => {
          // lists are kept by upload slot, so some slots may be empty
          const entries = (files[key] || []).filter((e) => e?.filePath);
          return entries.length > 0 && soundNode(id, entries);
        }),
      ),
    );
  },

  outputPath: () => 'sounds/soundtrack_library.xml',

  assets: (form) =>
    [
      form.files.mainMenuMusic,
      ...SOUNDTRACK_SECTIONS.flatMap(([key]) => form.files[key] || []),
    ]
      .filter((entry) => entry?.file)
      .map((entry) => ({
        path: `${MUSIC_DIR}/${entry.filePath}`,
        file: entry.file,
      })),
};
