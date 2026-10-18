// Core and examples both come from esm.sh so there is a single three.js instance
import * as THREE from 'https://esm.sh/three@0.154.0';
import * as BufferGeometryUtils from 'https://esm.sh/three@0.154.0/examples/jsm/utils/BufferGeometryUtils.js';

import { helperRotation } from './helperPresets.js';

const MAX_NAME = 48;

/**
 * All meshes in `model` as one indexed geometry in world space, with exactly
 * position, normal and uv (GLBs often mix attributes, which can't be merged).
 */
const mergeMeshes = (model) => {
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
      source.getAttribute('uv') ||
        new THREE.Float32BufferAttribute(
          new Float32Array(position.count * 2),
          2,
        ),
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

  writeString(str, length) {
    const bytes = new TextEncoder().encode(str);
    for (let i = 0; i < length; i++) {
      this.buffer.push(bytes[i] || 0x00);
    }
  }

  /**
   * Writes `model` exactly where it is in the scene (its world transform is
   * baked in, nothing is re-centered or re-scaled), plus helpers given as
   * [{ name, position: Vector3 in the same space }].
   */
  writeKHM(model, helpers = []) {
    this.writeHeader();

    const geometry = mergeMeshes(model);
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

    // Indices
    this.writeUint32(index.count);
    for (let i = 0; i < index.count; i++) {
      this.writeUint16(index.array[i]);
    }

    // Face normals (placeholder)
    // TODO
    const faceCount = index.count / 3;
    for (let i = 0; i < faceCount; i++) {
      this.writeFloat32(0);
      this.writeFloat32(1);
      this.writeFloat32(0);
    }

    // Vertex colors (placeholder)
    // TODO
    this.writeUint8(0);

    // TexCoord count
    this.writeUint32(1);
    for (let i = 0; i < uv.count; i++) {
      this.writeFloat32(uv.getX(i));
      this.writeFloat32(uv.getY(i));
    }

    // Skinning
    // TODO
    this.writeUint8(0);

    // Collision data
    // TODO
    this.writeUint32(0);

    // Bounding box (min/max)
    this.writeFloat32(box.min.x);
    this.writeFloat32(box.min.y);
    this.writeFloat32(box.min.z);
    this.writeFloat32(box.max.x);
    this.writeFloat32(box.max.y);
    this.writeFloat32(box.max.z);

    this.writeFloat32(0); // volume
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
