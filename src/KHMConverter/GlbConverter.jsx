import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KHMLoader } from './khmModel';
import { KHMWriter } from './khmWriter';
import { drawAtlas, planAtlas } from './textureAtlas.js';
import { buildMesh, helperOrbs } from './khmMesh.js';
import {
  HELPER_PRESETS,
  PRESET_NAMES,
  WEAPON_KINDS,
  disposeObject,
  helperColor,
  kindForCategory,
} from './helperPresets.js';
import { Dot, NumberField, frameObject } from './ConverterParts.jsx';
import { useGameFolder } from '../gameFolder/GameFolderContext.jsx';

const OUTPUT = 'output.khm';
const CUSTOM = '__custom__';
const HELPER_RADIUS = 0.01; // meters, on screen
const round = (n) => Math.round(n * 1000) / 1000;
const AXES = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
};

const download = (blob, fileName) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
};

const TEXTURE_OUTPUT = 'diffuse.png';

const worldBox = (object) => {
  object.updateWorldMatrix(true, true); // parents too: the group moves it
  return new THREE.Box3().setFromObject(object);
};

/**
 * Convert tab: load a GLB, size and orient it like the game's weapons, place
 * the helpers the game needs, and export a .khm.
 *
 * Game weapons are in meters, point the muzzle along +X with +Y up, and have
 * their origin near the grip. The GLB sits inside `group`, whose rotation,
 * scale and position put it into that space; export bakes them in. Helper
 * spheres live in the group too, so they move with the model, but the panel
 * shows and edits their positions in game space (meters).
 */
const GlbConverter = ({ stage }) => {
  // { group, model, box, helpers: [sphere meshes] } for the loaded GLB
  const glbRef = useRef(null);
  // { mesh, orbs } for the optional reference model
  const referenceRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [referenceName, setReferenceName] = useState('');
  const [modelInfo, setModelInfo] = useState(null); // { length, size, offset }
  const [helpers, setHelpers] = useState([]); // [{ name, position }] in meters
  const [selected, setSelected] = useState(null);
  const [kind, setKind] = useState('rifle');
  const [choice, setChoice] = useState('muzzle');
  const [customName, setCustomName] = useState('');
  const [message, setMessage] = useState('');

  const [referenceKey, setReferenceKey] = useState(''); // picked game weapon

  const kindInfo = WEAPON_KINDS[kind];

  // With the game connected, references come from its weapons of this kind.
  // Several guns can share a model, so each model is listed once.
  const game = useGameFolder();
  const gameConnected = game.status === 'ready' && Boolean(game.library);
  const gameWeapons = useMemo(() => {
    if (!gameConnected) return [];
    const byModel = new Map();
    game.library.entries
      .filter(
        (e) =>
          e.type === 'firearm' &&
          e.model &&
          kindForCategory(e.category) === kind,
      )
      .forEach((e) => {
        if (!byModel.has(e.model.toLowerCase())) byModel.set(e.model.toLowerCase(), e);
      });
    return [...byModel.values()].sort((a, b) =>
      (a.display || a.name).localeCompare(b.display || b.name),
    );
  }, [gameConnected, game.library, kind]);

  /* ---------- Keeping the panel in sync with the 3D objects ---------- */

  const syncHelpers = () => {
    const glb = glbRef.current;
    setHelpers(
      (glb?.helpers || []).map((h) => ({
        name: h.name,
        position: h.getWorldPosition(new THREE.Vector3()).toArray().map(round),
      })),
    );
  };

  const syncModel = () => {
    const glb = glbRef.current;
    if (!glb) return setModelInfo(null);
    const box = worldBox(glb.model);
    const size = box.getSize(new THREE.Vector3());
    glb.box.update();
    // keep helper spheres the same size on screen whatever the model's scale
    glb.helpers.forEach((h) => h.scale.setScalar(1 / glb.group.scale.x));
    setModelInfo({
      length: round(size.x),
      size: size.toArray().map(round),
      offset: glb.group.position.toArray().map(round),
    });
    syncHelpers();
  };

  /* ---------- Clearing ---------- */

  const clearReference = () => {
    const ref = referenceRef.current;
    if (ref) {
      [ref.mesh, ...ref.orbs].forEach((obj) => {
        stage.scene.remove(obj);
        disposeObject(obj);
      });
    }
    referenceRef.current = null;
    setReferenceName('');
    setReferenceKey('');
  };

  const clear = () => {
    const glb = glbRef.current;
    if (glb) {
      stage.transform.detach();
      [glb.group, glb.box, glb.axes].forEach((obj) => {
        stage.scene.remove(obj);
        disposeObject(obj);
      });
    }
    glbRef.current = null;
    setFileName('');
    setModelInfo(null);
    setHelpers([]);
    setSelected(null);
  };

  useEffect(() => {
    // Dragging a helper with the gizmo updates its row
    const onMove = () => syncHelpers();
    stage.transform.addEventListener('objectChange', onMove);

    // Click a helper in the 3D view to select it
    const onPointerDown = (e) => {
      const spheres = glbRef.current?.helpers || [];
      if (spheres.length === 0) return;
      const rect = stage.canvas.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, stage.camera);
      const hit = raycaster.intersectObjects(spheres)[0];
      if (hit) select(hit.object.name);
    };
    stage.canvas.addEventListener('pointerdown', onPointerDown);

    return () => {
      stage.transform.removeEventListener('objectChange', onMove);
      stage.canvas.removeEventListener('pointerdown', onPointerDown);
      // leaving the tab removes these models from the shared view
      clear();
      clearReference();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- Model: load, orient, size, place ---------- */

  // Moves the model so it sits like game weapons of this kind: the rear at
  // rearX * length (origin near the grip), centered up/down and side to side
  const autoPlace = (placeKind = kind) => {
    const glb = glbRef.current;
    if (!glb) return;
    const box = worldBox(glb.model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    glb.group.position.add(
      new THREE.Vector3(
        WEAPON_KINDS[placeKind].rearX * size.x - box.min.x,
        -center.y,
        -center.z,
      ),
    );
    syncModel();
  };

  const loadGlb = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    clear();
    setMessage('');

    let gltf;
    try {
      gltf = await new GLTFLoader().parseAsync(await file.arrayBuffer(), '');
    } catch (err) {
      console.error(err);
      setMessage(`Couldn't read ${file.name} as a GLB model.`);
      return;
    }

    const model = gltf.scene;
    const group = new THREE.Group();
    group.add(model);
    stage.scene.add(group);

    // Point the longest side along +X, like the game's weapons
    const native = worldBox(model).getSize(new THREE.Vector3());
    if (native.z > native.x && native.z >= native.y) group.rotateY(Math.PI / 2);
    else if (native.y > native.x && native.y > native.z)
      group.rotateZ(-Math.PI / 2);

    // Keep the size if it already looks like meters, otherwise use a
    // typical length for the weapon kind
    const longest = Math.max(native.x, native.y, native.z);
    const looksLikeMeters = longest >= 0.05 && longest <= 3;
    if (!looksLikeMeters && longest > 0) {
      group.scale.setScalar(kindInfo.length / longest);
    }

    const box = new THREE.BoxHelper(model, 0xffff00);
    const axes = new THREE.AxesHelper(0.15);
    axes.renderOrder = 1;
    stage.scene.add(box, axes);

    glbRef.current = { group, model, box, axes, helpers: [] };
    autoPlace();
    frameObject(stage, model);
    setFileName(file.name);
    setMessage(
      looksLikeMeters
        ? `Kept the model's size (${round(longest)} m).`
        : `Scaled to ${kindInfo.length} m, a typical ${kindInfo.label.toLowerCase()} length.`,
    );
  };

  const rotate = (axis, degrees) => {
    const glb = glbRef.current;
    if (!glb) return setMessage('Load a GLB model first.');
    glb.group.rotateOnWorldAxis(AXES[axis], THREE.MathUtils.degToRad(degrees));
    autoPlace(); // rotating swings the model around the origin; put it back
  };

  const setLength = (length) => {
    const glb = glbRef.current;
    if (!glb || !(length > 0)) return;
    const current = worldBox(glb.model).getSize(new THREE.Vector3()).x;
    if (current > 0) glb.group.scale.multiplyScalar(length / current);
    autoPlace();
  };

  const setOffset = (axis, value) => {
    const glb = glbRef.current;
    if (!glb) return;
    glb.group.position.setComponent(axis, value);
    syncModel();
  };

  /* ---------- Reference model ---------- */

  const loadReference = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) await showReference(file, file.name);
  };

  // Shows a game weapon's model, read from the connected game folder
  const loadGameReference = async (key) => {
    const entry = gameWeapons.find((w) => w.key === key);
    if (!entry) return clearReference();
    let file;
    try {
      file = await game.readGameFile(entry.model);
    } catch (err) {
      console.error(err);
      setMessage(`Couldn't find ${entry.model} in the game folder.`);
      return;
    }
    if (await showReference(file, entry.display || entry.name)) {
      setReferenceKey(key);
    }
  };

  const showReference = async (file, label) => {
    clearReference();

    let model;
    try {
      model = new KHMLoader(await file.arrayBuffer()).loadModel().model;
    } catch (err) {
      console.error(err);
      setMessage(`Couldn't read ${file.name} as a KHM model.`);
      return false;
    }

    const mesh = buildMesh(
      model,
      new THREE.MeshBasicMaterial({
        color: 0x61dafb,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
    );
    const orbs = helperOrbs(model, 0.008, 0.6);
    stage.scene.add(mesh, ...orbs);
    referenceRef.current = { mesh, orbs };
    setReferenceName(label);
    if (!glbRef.current) frameObject(stage, mesh);
    return true;
  };

  // Places a helper of each name the reference has, at the same spot
  const copyReferenceHelpers = () => {
    const ref = referenceRef.current;
    if (!ref || !glbRef.current) return;
    ref.orbs.forEach((orb) => {
      const sphere = sphereNamed(orb.name) || createHelper(orb.name);
      setWorldPosition(sphere, orb.position);
    });
    syncHelpers();
    setMessage(`Copied ${ref.orbs.length} helpers from ${referenceName}.`);
  };

  /* ---------- Helpers ---------- */

  const sphereNamed = (name) =>
    glbRef.current?.helpers.find((h) => h.name === name);

  const setWorldPosition = (sphere, world) => {
    const glb = glbRef.current;
    glb.group.updateWorldMatrix(true, true);
    sphere.position.copy(glb.group.worldToLocal(world.clone()));
  };

  const select = (name) => {
    const sphere = sphereNamed(name);
    setSelected(sphere ? name : null);
    if (sphere) stage.transform.attach(sphere);
    else stage.transform.detach();
  };

  const createHelper = (name) => {
    const glb = glbRef.current;
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(HELPER_RADIUS),
      new THREE.MeshBasicMaterial({
        color: helperColor(name),
        depthTest: false,
      }),
    );
    sphere.renderOrder = 1; // always visible through the model
    sphere.name = name;
    sphere.scale.setScalar(1 / glb.group.scale.x);
    glb.group.add(sphere);
    glb.helpers.push(sphere);
    setWorldPosition(
      sphere,
      worldBox(glb.model).getCenter(new THREE.Vector3()),
    );
    return sphere;
  };

  const addHelper = (name) => {
    const glb = glbRef.current;
    if (!glb) return setMessage('Load a GLB model first.');
    name = name.trim();
    if (!name) return setMessage('Give the helper a name.');
    if (sphereNamed(name)) {
      return setMessage(`There's already a helper named ${name}.`);
    }

    createHelper(name);
    setMessage('');
    setCustomName('');
    // Move the picker on to the next preset that isn't placed yet
    const placed = glb.helpers.map((h) => h.name);
    if (choice === name) {
      setChoice(PRESET_NAMES.find((p) => !placed.includes(p)) || CUSTOM);
    }
    syncHelpers();
    select(name);
  };

  // Returns false (keeping the old name) if the new one is empty or taken
  const renameHelper = (oldName, newName) => {
    const sphere = sphereNamed(oldName);
    newName = newName.trim();
    if (!sphere || newName === oldName) return true;
    if (!newName || sphereNamed(newName)) {
      setMessage(
        newName
          ? `There's already a helper named ${newName}.`
          : 'Helpers need a name.',
      );
      return false;
    }
    sphere.name = newName;
    sphere.material.color.copy(helperColor(newName));
    if (selected === oldName) setSelected(newName);
    setMessage('');
    syncHelpers();
    return true;
  };

  const moveHelper = (name, axis, value) => {
    const sphere = sphereNamed(name);
    if (!sphere) return;
    const world = sphere.getWorldPosition(new THREE.Vector3());
    world.setComponent(axis, value);
    setWorldPosition(sphere, world);
    syncHelpers();
  };

  const deleteHelper = (name) => {
    const glb = glbRef.current;
    const sphere = sphereNamed(name);
    if (!sphere) return;
    if (stage.transform.object === sphere) stage.transform.detach();
    glb.group.remove(sphere);
    disposeObject(sphere);
    glb.helpers = glb.helpers.filter((h) => h !== sphere);
    if (selected === name) setSelected(null);
    syncHelpers();
  };

  /* ---------- Export ---------- */

  const exportKhm = () => {
    const glb = glbRef.current;
    if (!glb) return setMessage('Load a GLB model first.');

    // Rotation, size and position are baked into the model; helpers are
    // written at their game-space positions with the game's rotations
    glb.group.updateWorldMatrix(true, true);
    const helperData = glb.helpers.map((h) => ({
      name: h.name,
      position: h.getWorldPosition(new THREE.Vector3()),
    }));

    // All of the model's textures as one, which the UVs are written to match
    const atlas = planAtlas(glb.model);

    let writer;
    try {
      writer = new KHMWriter(glb.model);
      writer.writeKHM(glb.model, helperData, { uvRegion: atlas.uvRegion });
    } catch (err) {
      console.error(err);
      setMessage(`Export failed: ${err.message}`);
      return;
    }
    download(
      new Blob([new Uint8Array(writer.buffer)], {
        type: 'application/octet-stream',
      }),
      OUTPUT,
    );

    const { layout } = atlas;
    const textureNote = !layout
      ? 'The model has no texture.'
      : layout.count === 1
        ? `Saved its texture as ${TEXTURE_OUTPUT}.`
        : `Combined its ${layout.count} textures into one ${TEXTURE_OUTPUT} (${layout.width}×${layout.height}).`;
    const summary = [
      `Exported ${OUTPUT}: ${modelInfo?.length} m long with ${helperData.length} helpers.`,
      textureNote,
      ...atlas.warnings,
      ...writer.warnings,
    ].join(' ');
    setMessage(summary);

    drawAtlas(atlas)
      .then((blob) => blob && download(blob, TEXTURE_OUTPUT))
      .catch((err) => {
        console.error(err);
        setMessage(`${summary} The texture couldn't be saved: ${err.message}`);
      });
  };

  /* ---------- Panel ---------- */

  const names = helpers.map((h) => h.name);
  const pickName = choice === CUSTOM ? customName : choice;
  const customUnknown =
    choice === CUSTOM &&
    customName.trim() &&
    !PRESET_NAMES.includes(customName.trim());
  const [minLength, maxLength] = kindInfo.lengthRange;

  return (
    <>
      {message && <div className="ui-warning">{message}</div>}

      <div className="ui-panel" id="glbPanel">
        <h2>Convert GLB to KHM</h2>
        <label htmlFor="weaponKind">Weapon kind</label>
        <select
          id="weaponKind"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          {Object.entries(WEAPON_KINDS).map(([key, k]) => (
            <option key={key} value={key}>
              {k.label}
            </option>
          ))}
        </select>

        <label htmlFor="glbPreviewInput">GLB model</label>
        <input
          type="file"
          id="glbPreviewInput"
          accept=".glb"
          onChange={loadGlb}
        />
        {fileName && <p className="loaded-file">Showing {fileName}</p>}

        {modelInfo && (
          <>
            <h3>Orientation</h3>
            <p className="panel-hint">
              Muzzle along the red arrow, top along green.
            </p>
            <div className="button-grid">
              <button type="button" onClick={() => rotate('y', 90)}>
                Turn 90°
              </button>
              <button type="button" onClick={() => rotate('y', 180)}>
                Turn 180°
              </button>
              <button type="button" onClick={() => rotate('x', 90)}>
                Roll 90°
              </button>
              <button type="button" onClick={() => rotate('z', 90)}>
                Tilt 90°
              </button>
            </div>

            <h3>Size</h3>
            <NumberField
              label="Length (m)"
              value={modelInfo.length}
              onChange={setLength}
            />
            <p className="panel-hint">
              Game {kindInfo.label.toLowerCase()}s are {minLength} to{' '}
              {maxLength} m long, typically {kindInfo.length} m. Now{' '}
              {modelInfo.size.join(' × ')} m.
            </p>

            <h3>Origin</h3>
            <p className="panel-hint">
              Where the weapon attaches to the hand, near the grip.
            </p>
            <div className="helper-xyz">
              {['X', 'Y', 'Z'].map((axis, i) => (
                <NumberField
                  key={axis}
                  label={axis}
                  value={modelInfo.offset[i]}
                  onChange={(v) => setOffset(i, v)}
                />
              ))}
            </div>
            <div className="button-row">
              <button type="button" onClick={() => autoPlace()}>
                Auto-place like a game{' '}
                {kindInfo.label.split(' ')[0].toLowerCase()}
              </button>
            </div>
          </>
        )}

        <h3>Reference model</h3>
        <p className="panel-hint">
          Optional: a game weapon to line yours up against.
        </p>
        {gameConnected ? (
          <select
            id="referenceSelect"
            aria-label="Reference weapon"
            value={
              gameWeapons.some((w) => w.key === referenceKey)
                ? referenceKey
                : ''
            }
            onChange={(e) => loadGameReference(e.target.value)}
          >
            <option value="">
              {gameWeapons.length
                ? `Pick a game ${kindInfo.label.split(' ')[0].toLowerCase()}…`
                : 'No game weapons of this kind'}
            </option>
            {gameWeapons.map((w) => (
              <option key={w.key} value={w.key}>
                {w.display || w.name}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="file"
            id="referenceInput"
            accept=".khm"
            onChange={loadReference}
          />
        )}
        {referenceName && (
          <>
            <p className="loaded-file">Reference {referenceName}</p>
            <div className="button-row">
              <button
                type="button"
                onClick={copyReferenceHelpers}
                disabled={!modelInfo}
              >
                Copy its helpers
              </button>
              <button type="button" onClick={clearReference}>
                Remove
              </button>
            </div>
          </>
        )}

        <h3>Helpers</h3>
        <p className="panel-hint">
          Pick one, then drag it into place or type its position.
        </p>

        <div className="add-helper">
          <select
            value={choice}
            onChange={(e) => setChoice(e.target.value)}
            aria-label="Helper to add"
          >
            {HELPER_PRESETS.map((p) => (
              <option
                key={p.name}
                value={p.name}
                disabled={names.includes(p.name)}
              >
                {p.name}
                {names.includes(p.name) ? ' (added)' : ''}
              </option>
            ))}
            <option value={CUSTOM}>Custom name…</option>
          </select>
          {choice === CUSTOM && (
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="helper name"
              aria-label="Custom helper name"
            />
          )}
          <button
            type="button"
            id="addHelperBtn"
            onClick={() => addHelper(pickName)}
          >
            + Add helper
          </button>
        </div>
        <p className="panel-hint">
          {choice === CUSTOM
            ? 'The game only uses names it knows.'
            : HELPER_PRESETS.find((p) => p.name === choice)?.description}
        </p>
        {customUnknown && (
          <p className="panel-warning">
            "{customName.trim()}" isn't used by any game weapon, so the game may
            ignore it.
          </p>
        )}

        <ul className="helper-list">
          {helpers.map((h) => (
            <li
              key={h.name}
              className={`helper-card ${selected === h.name ? 'selected' : ''}`}
            >
              <div className="helper-card-top">
                <Dot color={helperColor(h.name).getStyle()} />
                <input
                  type="text"
                  defaultValue={h.name}
                  onBlur={(e) => {
                    if (!renameHelper(h.name, e.target.value))
                      e.target.value = h.name;
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
                  aria-label="Helper name"
                  className="helper-rename"
                />
                <button type="button" onClick={() => select(h.name)}>
                  {selected === h.name ? 'Selected' : 'Select'}
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => deleteHelper(h.name)}
                  aria-label={`Delete ${h.name}`}
                >
                  ✕
                </button>
              </div>
              {!PRESET_NAMES.includes(h.name) && (
                <p className="panel-warning">
                  Not a name the game's weapons use.
                </p>
              )}
              <div className="helper-xyz">
                {['X', 'Y', 'Z'].map((axis, i) => (
                  <NumberField
                    key={axis}
                    label={axis}
                    value={h.position[i]}
                    onChange={(v) => moveHelper(h.name, i, v)}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>

        <div className="recommend">
          <p className="panel-hint">
            Game {kindInfo.label.toLowerCase()}s usually have:
          </p>
          <ul>
            {Object.entries(kindInfo.helpers).map(([name, count]) => (
              <li key={name}>
                <span className={names.includes(name) ? 'done' : ''}>
                  {names.includes(name) ? '✓' : '○'} {name}
                </span>
                <span className="count">
                  {count} of {kindInfo.models}
                </span>
                {!names.includes(name) && (
                  <button
                    type="button"
                    onClick={() => addHelper(name)}
                    disabled={!modelInfo}
                  >
                    Add
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        <button type="button" className="primary" onClick={exportKhm}>
          Export GLB to KHM
        </button>
      </div>
    </>
  );
};

export default GlbConverter;
