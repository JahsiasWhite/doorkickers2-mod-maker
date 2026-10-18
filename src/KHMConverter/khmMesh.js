import * as THREE from 'https://esm.sh/three@0.154.0';
import { helperColor } from './helperPresets.js';

// Builds a three.js mesh from a parsed KHM model
export const buildMesh = (model, material) => {
  const geo = new THREE.BufferGeometry();
  const verts = [];
  for (const v of model.pMesh.pVertices) verts.push(v[0], v[1], v[2]);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(model.pMesh.pIndices);

  if (model.pMesh.pColors.length > 0) {
    const colors = model.pMesh.pColors.flatMap((rgba) => [
      ((rgba >> 16) & 0xff) / 255,
      ((rgba >> 8) & 0xff) / 255,
      (rgba & 0xff) / 255,
    ]);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }

  if (model.pMesh.pTexCoords[0].length > 0) {
    const uvs = [];
    for (const uv of model.pMesh.pTexCoords[0]) uvs.push(uv[0], uv[1]);
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  }

  geo.computeVertexNormals();
  return new THREE.Mesh(
    geo,
    material || new THREE.MeshStandardMaterial({ flatShading: false }),
  );
};

export const helperName = (helper) =>
  String(helper.szName).replace(/\0.*$/, '');

// The helper's position and rotation as a three.js matrix
export const helperMatrix = (helper) =>
  new THREE.Matrix4().fromArray(Array.from(helper.matGlobal)).transpose();

// A colored sphere at each helper of a parsed KHM model
export const helperOrbs = (model, radius = 0.012, opacity = 1) =>
  (model.lHelpers || []).map((helper) => {
    const name = helperName(helper);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(radius),
      new THREE.MeshBasicMaterial({
        color: helperColor(name),
        depthTest: false,
        transparent: opacity < 1,
        opacity,
      }),
    );
    orb.renderOrder = 1; // always visible through the model
    orb.applyMatrix4(helperMatrix(helper));
    orb.name = name;
    return orb;
  });
