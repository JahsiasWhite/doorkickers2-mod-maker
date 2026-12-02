/**
 * A KHM is one mesh with one diffuse texture, but a GLB can give each part
 * its own. When it uses several, they're drawn side by side into one
 * texture (a single row, so only U changes) and each part's UVs are moved
 * into its slot.
 */

// Wide enough for two 2048px textures; more get smaller slots
export const MAX_ATLAS_WIDTH = 4096;
const UV_TOLERANCE = 0.001;

const meshMaterial = (mesh) =>
  Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;

// The texture's image, shared by every texture made from the same picture
const textureKey = (texture) => texture.source || texture.image;

/**
 * Size of each slot and of the whole texture for images of `sizes`
 * ([{ width, height }]). One image keeps its own size; several each get a
 * square, power-of-two slot no bigger than the largest image.
 */
export const atlasLayout = (sizes) => {
  if (sizes.length === 0) return null;
  if (sizes.length === 1) {
    const { width, height } = sizes[0];
    return { count: 1, cell: null, width, height };
  }
  const count = sizes.length;
  const largest = Math.max(...sizes.flatMap((s) => [s.width, s.height]));
  let cell = 1;
  while (cell * 2 <= largest && cell * 2 * count <= MAX_ATLAS_WIDTH) cell *= 2;
  return { count, cell, width: cell * count, height: cell };
};

/**
 * Works out the combined texture for `model` without drawing it.
 * Returns { textures, layout, uvRegion(mesh), warnings } where uvRegion
 * gives { offset, scale } to apply to the mesh's U, or null to leave it.
 */
export const planAtlas = (model) => {
  const textures = [];
  const indexByKey = new Map();
  const indexByMesh = new Map();

  model.traverse((child) => {
    if (!child.isMesh) return;
    const map = meshMaterial(child)?.map;
    if (!map?.image) return;
    const key = textureKey(map);
    if (!indexByKey.has(key)) {
      indexByKey.set(key, textures.length);
      textures.push(map);
    }
    indexByMesh.set(child, indexByKey.get(key));
  });

  const layout = atlasLayout(textures.map((t) => t.image));
  const warnings = [];
  const count = textures.length;

  if (count > 1) {
    // Parts whose UVs leave 0..1 repeat their texture, and in a combined
    // texture they'd run into the neighbouring image
    let repeating = 0;
    indexByMesh.forEach((_, mesh) => {
      const uv = mesh.geometry.getAttribute('uv');
      if (!uv) return;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        if (u < -UV_TOLERANCE || u > 1 + UV_TOLERANCE) {
          repeating++;
          return;
        }
      }
    });
    if (repeating > 0) {
      warnings.push(
        repeating === 1
          ? '1 part repeats its texture, so it may show the wrong image now that the textures are combined. Check it in the game.'
          : `${repeating} parts repeat their texture, so they may show the wrong image now that the textures are combined. Check them in the game.`,
      );
    }
  }

  const uvRegion = (mesh) => {
    if (count < 2 || !indexByMesh.has(mesh)) return null;
    return { offset: indexByMesh.get(mesh) / count, scale: 1 / count };
  };

  return { textures, layout, uvRegion, warnings };
};

/**
 * Draws the planned texture and resolves to a PNG blob (or null when the
 * model has no textures). Browser only: needs a canvas.
 */
export const drawAtlas = ({ textures, layout }) =>
  new Promise((resolve, reject) => {
    if (!layout) return resolve(null);
    const canvas = document.createElement('canvas');
    canvas.width = layout.width;
    canvas.height = layout.height;
    const context = canvas.getContext('2d');
    textures.forEach((texture, i) => {
      if (layout.count === 1) {
        context.drawImage(texture.image, 0, 0);
      } else {
        context.drawImage(
          texture.image,
          i * layout.cell,
          0,
          layout.cell,
          layout.cell,
        );
      }
    });
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error('Could not save the texture')),
      'image/png',
    );
  });
