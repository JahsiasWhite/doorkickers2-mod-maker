import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'https://esm.sh/three@0.154.0';
import { DDSLoader } from 'https://esm.sh/three@0.154.0/examples/jsm/loaders/DDSLoader.js';
import { KHMLoader } from './khmModel';
import { disposeObject, PRESET_NAMES } from './helperPresets.js';
import { buildMesh, helperOrbs } from './khmMesh.js';
import { Dot, Toggle, formatMeters, frameObject } from './ConverterParts.js';

const round = (n) => Math.round(n * 1000) / 1000;

/**
 * View KHM tab: inspect a game (or exported) model, its texture and helpers.
 */
const KhmViewer = ({ stage }) => {
  // { mesh, box, orbs } of the loaded model
  const loadedRef = useRef(null);
  const [info, setInfo] = useState(null); // { fileName, texture, stats, helpers }
  const [show, setShow] = useState({
    helpers: true,
    box: true,
    wireframe: false,
  });
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState('');

  const clear = () => {
    const loaded = loadedRef.current;
    if (loaded) {
      [loaded.mesh, loaded.box, ...loaded.orbs].forEach((obj) => {
        stage.scene.remove(obj);
        disposeObject(obj);
      });
    }
    loadedRef.current = null;
    setInfo(null);
    setSelected(null);
  };

  // Leaving the tab removes this model from the shared 3D view
  useEffect(() => clear, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Apply the display toggles and the highlighted helper
  useEffect(() => {
    const loaded = loadedRef.current;
    if (!loaded) return;
    loaded.box.visible = show.box;
    loaded.mesh.material.wireframe = show.wireframe;
    loaded.orbs.forEach((orb) => {
      orb.visible = show.helpers;
      orb.scale.setScalar(orb.name === selected ? 2.5 : 1);
    });
  }, [show, selected, info]);

  const loadKhm = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // picking the same file again still reloads it
    if (!file) return;
    clear();
    setMessage('');

    let model;
    try {
      model = new KHMLoader(await file.arrayBuffer()).loadModel().model;
    } catch (err) {
      console.error(err);
      setMessage(`Couldn't read ${file.name} as a KHM model.`);
      return;
    }

    const mesh = buildMesh(model);
    stage.scene.add(mesh);

    const orbs = helperOrbs(model);
    orbs.forEach((orb) => stage.scene.add(orb));

    const bounds = new THREE.Box3().setFromObject(mesh);
    const box = new THREE.Box3Helper(bounds, 0xffff00);
    stage.scene.add(box);
    frameObject(stage, mesh);

    const size = bounds.getSize(new THREE.Vector3());
    loadedRef.current = { mesh, box, orbs };
    setInfo({
      fileName: file.name,
      texture: '',
      stats: {
        vertices: model.pMesh.pVertices.length,
        triangles: model.pMesh.pIndices.length / 3,
        size,
      },
      helpers: orbs.map((orb) => ({
        name: orb.name,
        color: orb.material.color.getStyle(),
        position: orb.position.toArray().map(round),
        known: PRESET_NAMES.includes(orb.name),
      })),
    });
  };

  const loadTexture = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const loaded = loadedRef.current;
    if (!loaded) {
      setMessage('Load a KHM model before its texture.');
      return;
    }

    let dds;
    try {
      dds = new DDSLoader().parse(await file.arrayBuffer(), true);
    } catch (err) {
      console.error(err);
      setMessage(`Couldn't read ${file.name} as a DDS texture.`);
      return;
    }

    const texture = new THREE.CompressedTexture(
      dds.mipmaps,
      dds.width,
      dds.height,
      dds.format,
    );
    texture.minFilter = THREE.LinearMipMapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;

    const material = loaded.mesh.material;
    material.map?.dispose();
    material.map = texture;
    material.needsUpdate = true;
    setMessage('');
    setInfo((prev) => ({ ...prev, texture: file.name }));
  };

  return (
    <>
      {message && <div className="ui-warning">{message}</div>}

      <div className="ui-panel" id="khmPanel">
        <h2>View a KHM model</h2>
        <p className="panel-hint">
          Open a model from the game's data/models folder (or one you exported)
          to check its size and helpers.
        </p>
        <label htmlFor="fileInput">KHM file</label>
        <input type="file" id="fileInput" accept=".khm" onChange={loadKhm} />
        {info && <p className="loaded-file">Showing {info.fileName}</p>}

        <label htmlFor="ddsInput">DDS texture</label>
        <input type="file" id="ddsInput" accept=".dds" onChange={loadTexture} />
        {info?.texture && <p className="loaded-file">Texture {info.texture}</p>}

        {info && (
          <>
            <dl className="stats">
              <dt>Size</dt>
              <dd>
                {formatMeters(info.stats.size.x)} ×{' '}
                {formatMeters(info.stats.size.y)} ×{' '}
                {formatMeters(info.stats.size.z)}
              </dd>
              <dt>Vertices</dt>
              <dd>{info.stats.vertices.toLocaleString()}</dd>
              <dt>Triangles</dt>
              <dd>{info.stats.triangles.toLocaleString()}</dd>
            </dl>

            <div className="toggles">
              <Toggle
                checked={show.helpers}
                onChange={(helpers) => setShow({ ...show, helpers })}
              >
                Helpers
              </Toggle>
              <Toggle
                checked={show.box}
                onChange={(box) => setShow({ ...show, box })}
              >
                Bounding box
              </Toggle>
              <Toggle
                checked={show.wireframe}
                onChange={(wireframe) => setShow({ ...show, wireframe })}
              >
                Wireframe
              </Toggle>
            </div>

            <h3>Helpers ({info.helpers.length})</h3>
            {info.helpers.length === 0 && (
              <p className="panel-hint">This model has no helpers.</p>
            )}
            <ul className="helper-list">
              {info.helpers.map((h) => (
                <li key={h.name}>
                  <button
                    type="button"
                    className={`helper-row ${selected === h.name ? 'selected' : ''}`}
                    onClick={() =>
                      setSelected(selected === h.name ? null : h.name)
                    }
                  >
                    <Dot color={h.color} />
                    <span className="helper-name">{h.name}</span>
                    {!h.known && <span className="helper-tag">custom</span>}
                    <span className="helper-pos">{h.position.join(', ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
};

export default KhmViewer;
