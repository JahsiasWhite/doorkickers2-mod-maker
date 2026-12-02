/**
 * @jest-environment node
 */
import * as THREE from 'three';
import { atlasLayout, planAtlas, MAX_ATLAS_WIDTH } from './textureAtlas.js';
import { KHMWriter } from './khmWriter.js';
import { KHMLoader } from './khmModel.js';

const texture = (width = 1024, height = 1024) => {
  const t = new THREE.Texture({ width, height });
  return t;
};

const part = (map, x = 0) => {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshStandardMaterial({ map }),
  );
  mesh.position.x = x;
  return mesh;
};

describe('atlasLayout', () => {
  it('keeps a single texture at its own size', () => {
    expect(atlasLayout([{ width: 2048, height: 1024 }])).toEqual({
      count: 1,
      cell: null,
      width: 2048,
      height: 1024,
    });
  });

  it('puts several side by side in square slots', () => {
    expect(
      atlasLayout([
        { width: 2048, height: 2048 },
        { width: 1024, height: 1024 },
      ]),
    ).toEqual({ count: 2, cell: 2048, width: 4096, height: 2048 });
  });

  it('shrinks the slots so the texture stays a sensible width', () => {
    const layout = atlasLayout(
      Array(5).fill({ width: 4096, height: 4096 }),
    );
    expect(layout.cell).toBe(512);
    expect(layout.width).toBeLessThanOrEqual(MAX_ATLAS_WIDTH);
  });

  it('has nothing to draw without textures', () => {
    expect(atlasLayout([])).toBeNull();
  });
});

describe('planAtlas', () => {
  it('counts a texture shared by many parts once', () => {
    const shared = texture();
    const model = new THREE.Group();
    for (let i = 0; i < 56; i++) model.add(part(shared, i));
    const plan = planAtlas(model);
    expect(plan.textures).toHaveLength(1);
    expect(plan.layout.count).toBe(1);
    // one texture: UVs stay as they are
    expect(plan.uvRegion(model.children[0])).toBeNull();
  });

  it('gives each texture its own slot', () => {
    const [a, b] = [texture(), texture()];
    const model = new THREE.Group();
    model.add(part(a), part(b), part(a));
    const plan = planAtlas(model);
    expect(plan.textures).toEqual([a, b]);
    expect(plan.uvRegion(model.children[0])).toEqual({
      offset: 0,
      scale: 0.5,
    });
    expect(plan.uvRegion(model.children[1])).toEqual({
      offset: 0.5,
      scale: 0.5,
    });
    expect(plan.uvRegion(model.children[2])).toEqual({
      offset: 0,
      scale: 0.5,
    });
    expect(plan.warnings).toEqual([]);
  });

  it('treats textures made from the same image as one', () => {
    const a = texture();
    const b = a.clone(); // e.g. same picture, different settings
    const model = new THREE.Group();
    model.add(part(a), part(b));
    expect(planAtlas(model).textures).toHaveLength(1);
  });

  it('leaves untextured parts alone', () => {
    const model = new THREE.Group();
    const plain = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1));
    model.add(part(texture()), part(texture()), plain);
    expect(planAtlas(model).uvRegion(plain)).toBeNull();
  });

  it('warns about parts that repeat their texture', () => {
    const tiled = part(texture());
    const uv = tiled.geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 4);
    const model = new THREE.Group();
    model.add(tiled, part(texture()));
    expect(planAtlas(model).warnings.join(' ')).toMatch(/1 part repeats/);
  });
});

describe('writing a model with combined textures', () => {
  it('moves each part into its slot of the texture', () => {
    const [a, b] = [texture(), texture()];
    const model = new THREE.Group();
    model.add(part(a, 0), part(b, 1));
    const plan = planAtlas(model);

    const writer = new KHMWriter(model);
    writer.writeKHM(model, [], { uvRegion: plan.uvRegion });
    const { model: read } = new KHMLoader(
      new Uint8Array(writer.buffer).buffer,
    ).loadModel();

    const uvs = read.pMesh.pTexCoords[0];
    const first = uvs.slice(0, 24).map((uv) => uv[0]);
    const second = uvs.slice(24).map((uv) => uv[0]);
    expect(Math.min(...first)).toBeCloseTo(0);
    expect(Math.max(...first)).toBeCloseTo(0.5);
    expect(Math.min(...second)).toBeCloseTo(0.5);
    expect(Math.max(...second)).toBeCloseTo(1);
    // V is untouched
    expect(Math.max(...uvs.map((uv) => uv[1]))).toBeCloseTo(1);
  });
});
