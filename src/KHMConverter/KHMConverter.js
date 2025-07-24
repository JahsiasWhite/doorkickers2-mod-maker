import React, { useEffect, useRef } from 'react';
import * as THREE from 'https://unpkg.com/three@0.154.0/build/three.module.js';
import { OrbitControls } from 'https://esm.sh/three@0.154.0/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'https://esm.sh/three@0.154.0/examples/jsm/controls/TransformControls.js';
import { GLTFLoader } from 'https://esm.sh/three@0.154.0/examples/jsm/loaders/GLTFLoader.js';
import { DDSLoader } from 'https://esm.sh/three@0.154.0/examples/jsm/loaders/DDSLoader.js';

import { KHMLoader } from './khmModel';
import { KHMWriter } from './khmWriter';

import './KHMConverter.css';
import BackButton from '../components/BackButton';

const OUTPUT = 'output.khm';

let exportRotationY = 0;
let model = null;
let meshMaterial = null;
let currentModel = null;
let previewModel = null;

const KHMConverter = ({ setSelectedOption }) => {
  const canvasRef = useRef();
  const vertexHandles = useRef([]);
  const scene = useRef(new THREE.Scene());
  const camera = useRef();
  const renderer = useRef();
  const controls = useRef();
  const transform = useRef();

  useEffect(() => {
    initScene();

    window.addEventListener('pointerdown', onPointerDown);

    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  const initScene = () => {
    // Setup camera, renderer, controls
    camera.current = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    camera.current.position.set(0, 1, 2);

    renderer.current = new THREE.WebGLRenderer({
      antialias: true,
      canvas: canvasRef.current,
    });
    renderer.current.setSize(window.innerWidth, window.innerHeight);

    controls.current = new OrbitControls(
      camera.current,
      renderer.current.domElement
    );

    transform.current = new TransformControls(
      camera.current,
      renderer.current.domElement
    );
    transform.current.addEventListener('dragging-changed', (e) => {
      controls.current.enabled = !e.value;
    });
    scene.current.add(transform.current);

    const light = new THREE.DirectionalLight(0xffffff, 0.3);
    light.position.set(5, 10, 5);
    scene.current.add(light);
    scene.current.add(new THREE.AmbientLight(0xffffff, 0.3));

    transform.current.addEventListener('objectChange', () => {
      const obj = transform.current.object;
      if (!obj || !obj.userData.isHelper) return;

      // console.log(`🟢 "${obj.name}" moved to`, obj.position, previewModel);
      updateGLBHelperRotation();
    });

    animate();
  };

  const animate = () => {
    requestAnimationFrame(animate);
    controls.current.update();
    renderer.current.render(scene.current, camera.current);
  };

  const handleLoadModel = async (e) => {
    if (e.target.files.length === 0) return;

    // Reset current KHM model
    if (currentModel) {
      // Cleanup helper orbs
      // transform.detach(); // needed? removes controls from the orb
      helperColorMap = {}; // reset color map for helpers
      renderHelperLegend({});
      removeHelperOrbs(); // TODO: Why does it not remove all in one call??
      removeHelperOrbs();
      removeHelperOrbs();

      scene.current.remove(currentModel);
      currentModel.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material)
          Array.isArray(child.material)
            ? child.material.forEach((m) => m.dispose())
            : child.material.dispose();
      });
      currentModel = null;
    }
    if (previewModel) scene.current.remove(previewModel); // Remove the GLB model if it exists

    const buffer = await e.target.files[0].arrayBuffer();
    const loader = new KHMLoader(buffer);
    const result = loader.loadModel();
    model = result.model;

    const geo = new THREE.BufferGeometry();
    const verts = [];
    for (const v of model.pMesh.pVertices) {
      verts.push(v[0], v[1], v[2]);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(model.pMesh.pIndices);

    if (model.pMesh.pColors.length > 0) {
      const colors = model.pMesh.pColors.flatMap((rgba) => {
        const r = ((rgba >> 16) & 0xff) / 255;
        const g = ((rgba >> 8) & 0xff) / 255;
        const b = (rgba & 0xff) / 255;
        return [r, g, b];
      });
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }

    if (model.pMesh.pTexCoords[0].length > 0) {
      const uvs = [];
      for (const uv of model.pMesh.pTexCoords[0]) {
        uvs.push(uv[0], uv[1]);
      }
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    }

    geo.computeVertexNormals();

    meshMaterial = new THREE.MeshStandardMaterial({ flatShading: false });
    const mesh = new THREE.Mesh(geo, meshMaterial);
    currentModel = mesh;
    scene.current.add(mesh);

    // const position = geo.getAttribute('position');
    // const box = new THREE.Box3().setFromBufferAttribute(position);
    // const center = box.getCenter(new THREE.Vector3());
    // const size = new THREE.Vector3();
    // box.getSize(size);
    // const maxDim = Math.max(size.x, size.y, size.z);
    // const scale = 1.0 / maxDim;
    // geo.translate(-center.x, -center.y, -center.z);
    // geo.scale(scale, scale, scale);

    addVisualHelpers(model, meshMaterial);

    // Add a bounding box helper around the model
    const box = new THREE.Box3().setFromObject(currentModel);
    const boxHelper = new THREE.Box3Helper(box, 0xffff00); // yellow wireframe
    scene.current.add(boxHelper);
  };

  const applyDDSTexture = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const arrayBuffer = await file.arrayBuffer();
    const ddsLoader = new DDSLoader();
    const dds = ddsLoader.parse(arrayBuffer, true);

    const texture = new THREE.CompressedTexture(
      dds.mipmaps,
      dds.width,
      dds.height,
      dds.format
    );
    texture.minFilter = THREE.LinearMipMapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    meshMaterial.map = texture;
    meshMaterial.needsUpdate = true;
  };

  let previewGroup = new THREE.Group();
  const handlePreviewGLB = async (e) => {
    if (e.target.files.length === 0) return;

    if (previewModel) scene.current.remove(previewModel);
    if (previewGroup) scene.current.remove(previewGroup);
    if (currentModel) {
      scene.current.remove(currentModel);

      helperColorMap = {}; // reset color map for helpers
      renderHelperLegend();
      removeHelperOrbs(); // TODO: Why does it not remove all in one call??
      removeHelperOrbs();
      removeHelperOrbs();
    }

    const file = e.target.files[0];
    const arrayBuffer = await file.arrayBuffer();
    const blobURL = URL.createObjectURL(new Blob([arrayBuffer]));

    const loader = new GLTFLoader();
    loader.load(blobURL, (gltf) => {
      previewModel = gltf.scene;

      const box = new THREE.Box3().setFromObject(previewModel);
      const size = new THREE.Vector3();
      const center = box.getCenter(new THREE.Vector3());
      box.getSize(size);
      const scale = 1.0 / Math.max(size.x, size.y, size.z);
      previewModel.scale.set(scale, scale, scale);
      previewModel.position.sub(center.multiplyScalar(scale));
      // scene.current.add(previewModel);

      previewGroup.add(previewModel);

      const box2 = new THREE.Box3().setFromObject(previewModel);
      const boxHelper = new THREE.Box3Helper(box2, 0xffff00); // yellow wireframe
      previewGroup.add(boxHelper);

      scene.current.add(previewGroup);
    });
  };

  const handleRotate = (dir) => {
    if (previewGroup) {
      exportRotationY += (dir * Math.PI) / 2;
      // previewModel.rotation.y = exportRotationY;
      previewGroup.rotation.y = exportRotationY;
      updateGLBHelperRotation();
    }
  };

  const exportKHM = async () => {
    if (!previewModel) {
      alert('Please select a GLB file first.');
      return;
    }

    const writer = new KHMWriter(previewModel);
    writer.writeKHM(previewModel);
    // Export texture as a png to be converted to .dds later
    // The user will have to convert it manually
    previewModel.traverse((child) => {
      if (child.isMesh) {
        // console.log('vertexColors', child.material.vertexColors); // If this is true, is a different conversion required?

        const texture = child.material.map;
        // TODO: Can I return if no texture here or will that break too early?
        if (texture) {
          const canvas = extractTextureCanvasFromMap(texture);
          if (canvas) {
            downloadCanvasAsDDSPlaceholder(canvas, 'diffuse.png'); // manually convert to .dds
          }
        }
      }
    });

    const blob = new Blob([new Uint8Array(writer.buffer)], {
      type: 'application/octet-stream',
    });

    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = OUTPUT;
    link.click();
  };
  function downloadCanvasAsDDSPlaceholder(canvas, filename = 'diffuse.png') {
    canvas.toBlob((blob) => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename; // .png for now, convert to .dds later
      link.click();
    }, 'image/png');
  }
  function extractTextureCanvasFromMap(map) {
    const bitmap = map.source?.data;
    if (!(bitmap instanceof ImageBitmap)) {
      console.warn('No image bitmap found in texture source');
      return null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);

    return canvas;
  }

  const onPointerDown = (e) => {
    const mouse = new THREE.Vector2(
      (e.clientX / window.innerWidth) * 2 - 1,
      -(e.clientY / window.innerHeight) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera.current);
    const intersects = raycaster.intersectObjects(vertexHandles.current);
    if (intersects.length > 0) {
      transform.current.attach(intersects[0].object);
    }
  };

  function addVisualHelpers(model, material) {
    if (model.lHelpers && model.lHelpers.length > 0) {
      for (const helper of model.lHelpers) {
        const matrix = new THREE.Matrix4()
          .fromArray(Array.from(helper.matGlobal))
          .transpose();

        // Generate a color for each helper based on its name
        const hash = [...helper.szName].reduce(
          (acc, c) => acc + c.charCodeAt(0),
          0
        );
        const hue = (hash * 37) % 360;
        const color = new THREE.Color(`hsl(${hue}, 100%, 50%)`);
        helperColorMap[helper.szName] = color.getStyle(); // store for legend

        const blob = new THREE.Mesh(
          new THREE.SphereGeometry(0.02),
          new THREE.MeshBasicMaterial({ color })
        );
        blob.applyMatrix4(matrix);
        blob.name = helper.szName;
        blob.userData.isHelper = true;
        scene.current.add(blob);

        renderHelperLegend(helperColorMap);
      }
    }
  }

  // Shows what colors belong to what helpers
  let helperColorMap = {};
  function renderHelperLegend(colorMap, documentId = 'helperLegend') {
    const legend = document.getElementById(documentId);
    if (!legend) return;

    legend.style.display = 'block'; // show when helpers exist
    legend.innerHTML = ``;
    for (const [name, color] of Object.entries(colorMap)) {
      legend.innerHTML += `
       <div>
         <span style="background:${color};"></span>${name}
       </div>
     `;
    }
  }

  function removeHelperOrbs() {
    scene.current.children.forEach((obj) => {
      if (obj.isMesh && obj.geometry?.type === 'SphereGeometry') {
        scene.current.remove(obj);

        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      }
    });
  }

  const glbHelpers = []; // track manually added helper objects
  // document.getElementById('addHelperBtn').addEventListener('click', () => {
  const handleAddHelper = () => {
    if (!previewModel) {
      alert('Load a GLB model first.');
      return;
    }

    const helperName = prompt(
      'Enter helper name (e.g., muzzle, optics_socket, optics_socket_pistol, IKHandL, silencer_socket, underbarrel):'
    );
    if (!helperName) return;

    // Create sphere helper
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.02),
      new THREE.MeshBasicMaterial({ color: 0xff00ff }) // pick any starter color
    );

    // Start at model center
    const box = new THREE.Box3().setFromObject(previewModel);
    const center = box.getCenter(new THREE.Vector3());
    sphere.position.copy(center);

    sphere.name = helperName;
    sphere.userData.isHelper = true;
    glbHelpers.push(sphere);

    previewGroup.add(sphere);
    transform.current.attach(sphere); // auto-attach for placement

    console.log(`🟣 Helper "${helperName}" added at`, sphere.position);

    const color = sphere.material.color.getStyle();
    renderHelperLegend(
      Object.fromEntries(glbHelpers.map((h) => [h.name, color])),
      'helperLegendGLB'
    );

    previewModel.helpers = glbHelpers;
  };

  function updateGLBHelperRotation() {
    const helperData = glbHelpers.map((h, i) => {
      const matGlobal = h.matrixWorld.clone(); // world transform
      const matLocal = h.matrix.clone(); // local to parent

      return {
        helper: h,
        szName: h.name,
        uiId: i,
        uiParentId: glbHelpers.length,
        matLocal: Array.from(matLocal.elements),
        matGlobal: Array.from(matGlobal.elements),
      };
    });
    previewModel.helpers = helperData;
  }

  return (
    <div style={{ height: '100%', overflow: 'hidden', background: '#000' }}>
      {/* <div style={{ zIndex: '1', position: 'relative' }}>
        <BackButton setEquipmentType={setSelectedOption} />
      </div> */}

      <canvas ref={canvasRef} id="threeCanvas" />

      <div className="ui-container">
        <div className="ui-warning">
          <span style={{ color: 'red' }}>
            ⚠️ Rotating the GLB model will cause issues. {` `}
          </span>
          Helpers do not rotate correctly with the model, so I recommend placing
          them only after you're done rotating. Additionally, helper placement
          may need to be mirrored. For example, if you rotate the model 180° to
          the right, place the helper on the left side to appear on the right.
          This tool is still a work in progress, so expect some bugs.
        </div>

        {/* KHM Panel */}
        <div className="ui-panel" id="khmPanel">
          <h2>KHM Viewer</h2>
          <label htmlFor="fileInput">KHM File</label>
          <input
            type="file"
            id="fileInput"
            accept=".khm"
            onChange={handleLoadModel}
          />
          <div id="helperLegend" className="helperLegend"></div>
          <label htmlFor="ddsInput">DDS Texture</label>
          <input
            type="file"
            id="ddsInput"
            accept=".dds"
            onChange={applyDDSTexture}
          />
        </div>

        {/* GLB Panel */}
        <div className="ui-panel" id="glbPanel">
          <h2>GLB Tools</h2>
          <label htmlFor="glbPreviewInput">GLB Preview</label>
          <input
            type="file"
            id="glbPreviewInput"
            accept=".glb"
            onChange={handlePreviewGLB}
          />
          <button onClick={() => handleRotate(-1)}>Rotate Left 90°</button>
          <button onClick={() => handleRotate(1)}>Rotate Right 90°</button>
          <button onClick={handleAddHelper} id="addHelperBtn">
            + Add Helper
          </button>
          <div id="helperLegendGLB" className="helperLegend"></div>
          <button onClick={exportKHM}>Export GLB to KHM</button>
        </div>
      </div>
    </div>
  );
};

export default KHMConverter;
