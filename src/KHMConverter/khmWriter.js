// Core and examples both come from the same three package so there is a single three.js instance
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { helperRotation } from './helperPresets.js';

const MAX_NAME = 48;
const COLLISION_BOX = 1;
const MIN_HALF_EXTENT = 0.001;

// The mesh's UVs, with U moved into its slot of a combined texture
const meshUvs = (source, count, region) => {
  const uv = source.getAttribute('uv');
  const out = new Float32Array(count * 2);
  if (!uv) return new THREE.Float32BufferAttribute(out, 2);
  const { offset, scale } = region || { offset: 0, scale: 1 };
  for (let i = 0; i < count; i++) {
    out[i * 2] = offset + uv.getX(i) * scale;
    out[i * 2 + 1] = uv.getY(i);
  }
  return new THREE.Float32BufferAttribute(out, 2);
};

/**
 * All meshes in `model` as one indexed geometry in world space, with exactly
 * position, normal and uv (GLBs often mix attributes, which can't be merged).
 * uvRegion(mesh) can return { offset, scale } to move a mesh's U.
 */
const mergeMeshes = (model, uvRegion) => {
  model.updateWorldMatrix(true, true); // include parent transforms
  const parts = [];
  model.traverse((child) => {
    if (!child.isMesh) return;
    const source = child.geometry.clone();
    source.applyMatrix4(child.matrixWorld);
    const geo = new THREE.BufferGeometry();
    const position = source.getAttribute('position');
    geo.setAttribute('position', position);
    geo.setAttribute(
      'uv',
      meshUvs(source, position.count, uvRegion && uvRegion(child)),
    );
    geo.setIndex(
      source.index
        ? Array.from(source.index.array)
        : [...Array(position.count).keys()],
    );
    if (source.getAttribute('normal')) {
      geo.setAttribute('normal', source.getAttribute('normal'));
    } else {
      geo.computeVertexNormals();
    }
    parts.push(geo);
  });
  if (parts.length === 0) throw new Error('The GLB has no meshes.');
  return parts.length === 1
    ? parts[0]
    : BufferGeometryUtils.mergeGeometries(parts, false);
};

export class KHMWriter {
  constructor(model) {
    this.model = model;
    this.buffer = [];
    // Things the export left out, to show the user
    this.warnings = [];
  }

  writeUint8(v) {
    this.buffer.push(v & 0xff);
  }
  writeUint16(v) {
    this.buffer.push(...new Uint8Array(new Uint16Array([v]).buffer));
  }
  writeUint32(v) {
    this.buffer.push(...new Uint8Array(new Uint32Array([v]).buffer));
  }
  writeFloat32(v) {
    this.buffer.push(...new Uint8Array(new Float32Array([v]).buffer));
  }

  // Fixed-size, always null-terminated (longer names are cut)
  writeString(str, length) {
    const bytes = new TextEncoder().encode(str).slice(0, length - 1);
    for (let i = 0; i < length; i++) {
      this.buffer.push(bytes[i] || 0x00);
    }
  }

  /**
   * Writes `model` exactly where it is in the scene (its world transform is
   * baked in, nothing is re-centered or re-scaled), plus helpers given as
   * [{ name, position: Vector3 in the same space }]. `uvRegion` comes from
   * planAtlas when the model's textures are combined into one.
   */
  writeKHM(model, helpers = [], { uvRegion } = {}) {
    if (helpers.length > 255) {
      throw new Error('A KHM file holds at most 255 helpers.');
    }
    let skinned = false;
    model.traverse((child) => {
      if (child.isSkinnedMesh) skinned = true;
    });
    if (skinned) {
      this.warnings.push(
        'The model is rigged; it was exported in its rest pose without bones or animation.',
      );
    }

    this.writeHeader();

    const geometry = mergeMeshes(model, uvRegion);
    const position = geometry.getAttribute('position');
    if (position.count > 65535) {
      throw new Error(
        `The model has ${position.count.toLocaleString()} vertices; KHM files hold at most 65,535. Simplify it first.`,
      );
    }
    const box = new THREE.Box3().setFromBufferAttribute(position);

    this.writeBones();
    this.writeHelpers(helpers);
    // the game numbers helpers 0..n-1 and gives the mesh the next id
    this.writeMeshes(new THREE.Mesh(geometry), position, box, helpers.length);
    this.writeAnimation();
    this.writeAnimationMask();
  }

  writeMeshes(mesh, position, box, meshId) {
    // Mesh present
    this.writeUint8(1);

    // sObjectBase
    this.writeString(mesh.name || 'mesh', MAX_NAME);
    this.writeUint32(meshId); // id
    this.writeUint32(4294967295); // parent id

    for (let i = 0; i < 16; i++)
      this.writeFloat32(i === 0 || i === 5 || i === 10 || i === 15 ? 1 : 0); // mat local
    for (let i = 0; i < 16; i++)
      this.writeFloat32(i === 0 || i === 5 || i === 10 || i === 15 ? 1 : 0); // mat global

    // Geometry
    const geometry = mesh.geometry;
    this.writeGeometry(geometry, position, box);
  }

  writeGeometry(geometry, position, box) {
    const normal = geometry.getAttribute('normal');
    const uv = geometry.getAttribute('uv');
    const index = geometry.index;

    this.writeUint32(position.count); // num verts

    // Positions
    for (let i = 0; i < position.count; i++) {
      this.writeFloat32(position.getX(i));
      this.writeFloat32(position.getY(i));
      this.writeFloat32(position.getZ(i));
    }

    // Normals
    for (let i = 0; i < normal.count; i++) {
      this.writeFloat32(normal.getX(i));
      this.writeFloat32(normal.getY(i));
      this.writeFloat32(normal.getZ(i));
    }

    // Indices (16-bit, which is why writeKHM caps the vertex count)
    this.writeUint32(index.count);
    for (let i = 0; i < index.count; i++) {
      this.writeUint16(index.getX(i));
    }

    // Face normals: one per triangle, normalize((b - a) x (c - a)), the same
    // winding the game's own files use
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let i = 0; i + 2 < index.count; i += 3) {
      a.fromBufferAttribute(position, index.getX(i));
      b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
      c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
      b.cross(c).normalize(); // a degenerate triangle stays (0, 0, 0)
      this.writeFloat32(b.x);
      this.writeFloat32(b.y);
      this.writeFloat32(b.z);
    }

    // Vertex colors: none (only a handful of game models use them)
    this.writeUint8(0);

    // TexCoord count
    this.writeUint32(1);
    for (let i = 0; i < uv.count; i++) {
      this.writeFloat32(uv.getX(i));
      this.writeFloat32(uv.getY(i));
    }

    // Skinning: none, the model is written as a static mesh
    this.writeUint8(0);

    this.writeCollision(box);

    // Bounding box (min/max). Nothing follows it in the mesh block.
    this.writeFloat32(box.min.x);
    this.writeFloat32(box.min.y);
    this.writeFloat32(box.min.z);
    this.writeFloat32(box.max.x);
    this.writeFloat32(box.max.y);
    this.writeFloat32(box.max.z);
  }

  /**
   * One box collision shape around the whole model, like the game gives
   * nearly every weapon: a row-major transform with the box center as its
   * translation, then the box's half extents.
   */
  writeCollision(box) {
    const center = box.getCenter(new THREE.Vector3());
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);

    this.writeUint32(1); // number of shapes
    this.writeUint32(COLLISION_BOX);
    [1, 0, 0, center.x, 0, 1, 0, center.y, 0, 0, 1, center.z, 0, 0, 0, 1].forEach(
      (value) => this.writeFloat32(value),
    );
    // a flat model would get a zero-thickness box
    this.writeFloat32(Math.max(half.x, MIN_HALF_EXTENT));
    this.writeFloat32(Math.max(half.y, MIN_HALF_EXTENT));
    this.writeFloat32(Math.max(half.z, MIN_HALF_EXTENT));
  }

  /* KHM + version */
  writeHeader() {
    this.writeUint8('K'.charCodeAt(0));
    this.writeUint8('H'.charCodeAt(0));
    this.writeUint8('M'.charCodeAt(0));

    this.writeUint8(0x00);
    this.writeUint32(101);
  }

  writeBones() {
    this.writeUint8(0);
  }

  writeHelpers(helpers) {
    this.writeUint8(helpers.length);

    helpers.forEach(({ name, position }, id) => {
      this.writeString(name, MAX_NAME); // name string, fixed length
      this.writeUint32(id);
      this.writeUint32(helpers.length); // parent: the mesh

      // The game's standard rotation for this helper, at its position.
      // Stored row-major; the mesh has no transform, so local == global.
      const r = helperRotation(name);
      const matrix = [
        r[0],
        r[1],
        r[2],
        position.x,
        r[3],
        r[4],
        r[5],
        position.y,
        r[6],
        r[7],
        r[8],
        position.z,
        0,
        0,
        0,
        1,
      ];
      for (let i = 0; i < 2; i++) {
        matrix.forEach((value) => this.writeFloat32(value));
      }
    });
  }

  writeAnimation() {
    this.writeUint8(0);
  }

  writeAnimationMask() {
    this.writeUint8(0);
  }
}
