/**
 * @jest-environment node
 */
// (node has TextEncoder/TextDecoder, which jsdom lacks)
import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { KHMWriter } from './khmWriter.js';
import { KHMLoader } from './khmModel.js';

const toArrayBuffer = (bytes) => new Uint8Array(bytes).buffer;

// Writes `model` and reads it back with the same reader the viewer uses
const roundTrip = (model, helpers = []) => {
  const writer = new KHMWriter(model);
  writer.writeKHM(model, helpers);
  const loader = new KHMLoader(toArrayBuffer(writer.buffer));
  const result = loader.loadModel();
  return { writer, loader, result, size: writer.buffer.length };
};

const boxModel = () => {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.2, 0.04),
    new THREE.MeshBasicMaterial(),
  );
  mesh.position.set(0.1, -0.02, 0);
  group.add(mesh);
  return group;
};

describe('KHMWriter', () => {
  it('writes a file the reader parses to the last byte', () => {
    const { loader, result, size } = roundTrip(boxModel(), [
      { name: 'muzzle', position: new THREE.Vector3(0.4, 0, 0) },
    ]);
    expect(result).not.toBeNull();
    expect(result.header.isValid()).toBe(true);
    // no stray bytes after the mesh (there is no volume field)
    expect(loader.offset).toBe(size);
  });

  it('keeps the geometry, helpers and ids', () => {
    const { result } = roundTrip(boxModel(), [
      { name: 'muzzle', position: new THREE.Vector3(0.4, 0, 0) },
      { name: 'hand_l', position: new THREE.Vector3(0, -0.05, 0) },
    ]);
    const { model } = result;
    expect(model.numHelpers).toBe(2);
    expect(model.lHelpers.map((h) => h.szName)).toEqual(['muzzle', 'hand_l']);
    expect(model.lHelpers.map((h) => h.uiParentId)).toEqual([2, 2]);
    expect(model.pMesh.uiId).toBe(2);
    expect(model.pMesh.numVertices).toBe(24);
    expect(model.pMesh.numIndices).toBe(36);
    // helper position is in the row-major matrix's last column
    expect(model.lHelpers[0].matGlobal[3]).toBeCloseTo(0.4);
  });

  it('writes real face normals', () => {
    const { result } = roundTrip(boxModel());
    const mesh = result.model.pMesh;
    for (let f = 0; f < mesh.numIndices / 3; f++) {
      const [a, b, c] = [0, 1, 2].map(
        (k) => new THREE.Vector3(...mesh.pVertices[mesh.pIndices[f * 3 + k]]),
      );
      const expected = b.sub(a).cross(c.sub(a)).normalize();
      const actual = new THREE.Vector3(...mesh.pFaceNormals[f]);
      expect(actual.dot(expected)).toBeCloseTo(1, 5);
    }
  });

  it('adds a box collision around the model, like game weapons have', () => {
    const { result } = roundTrip(boxModel());
    const mesh = result.model.pMesh;
    expect(mesh.pCollisions).toHaveLength(1);
    const [col] = mesh.pCollisions;
    expect(col.type).toBe(1);
    expect(col.params.extents[0]).toBeCloseTo(0.3);
    expect(col.params.extents[1]).toBeCloseTo(0.1);
    expect(col.params.extents[2]).toBeCloseTo(0.02);
    // centered on the mesh's bounding box
    expect(col.transform[3]).toBeCloseTo(0.1);
    expect(col.transform[7]).toBeCloseTo(-0.02);
    expect(Array.from(mesh.min)[0]).toBeCloseTo(-0.2);
    expect(Array.from(mesh.max)[0]).toBeCloseTo(0.4);
  });

  it('gives a flat model a box with some thickness', () => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1)));
    const { result } = roundTrip(group);
    expect(
      result.model.pMesh.pCollisions[0].params.extents[2],
    ).toBeGreaterThan(0);
  });

  it('merges several meshes, with their transforms, into one', () => {
    const group = boxModel();
    const second = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1));
    second.position.set(1, 0, 0);
    group.add(second);
    const { result } = roundTrip(group);
    expect(result.model.pMesh.numVertices).toBe(48);
    expect(result.model.pMesh.max[0]).toBeCloseTo(1.05);
  });

  it('cuts long names so they stay null-terminated', () => {
    const { result } = roundTrip(boxModel(), [
      { name: 'x'.repeat(60), position: new THREE.Vector3() },
    ]);
    expect(result.model.lHelpers[0].szName).toBe('x'.repeat(47));
  });

  it('warns that a rigged model loses its bones', () => {
    const geometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const count = geometry.getAttribute('position').count;
    geometry.setAttribute(
      'skinIndex',
      new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4),
    );
    geometry.setAttribute(
      'skinWeight',
      new THREE.Float32BufferAttribute(
        new Float32Array(count * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)),
        4,
      ),
    );
    const skinned = new THREE.SkinnedMesh(geometry);
    const bone = new THREE.Bone();
    skinned.add(bone);
    skinned.bind(new THREE.Skeleton([bone]));
    const group = new THREE.Group();
    group.add(skinned);

    const { writer, result } = roundTrip(group);
    expect(writer.warnings.join(' ')).toMatch(/rigged/);
    expect(result.model.pMesh.pSkinWeights).toHaveLength(0);
  });

  it('refuses models too big for 16-bit indices', () => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.SphereGeometry(1, 400, 200)));
    expect(() => new KHMWriter(group).writeKHM(group)).toThrow(/65,535/);
  });
});

// The game's own models, when a copy of its data folder is in the project
const GAME_MODELS = path.join(__dirname, '..', '..', 'data', 'models');
const gameModels = [];
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.toLowerCase().endsWith('.khm')) gameModels.push(full);
  });
if (fs.existsSync(GAME_MODELS)) walk(GAME_MODELS);

(gameModels.length ? describe : describe.skip)('KHMLoader on game files', () => {
  it('reads every game model to the last byte', () => {
    const failures = gameModels.filter((file) => {
      const bytes = fs.readFileSync(file);
      const loader = new KHMLoader(toArrayBuffer(bytes));
      try {
        return !loader.loadModel() || loader.offset !== bytes.length;
      } catch {
        return true;
      }
    });
    expect(failures.map((f) => path.relative(GAME_MODELS, f))).toEqual([]);
  });
});
