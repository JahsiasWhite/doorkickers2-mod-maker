import { useEffect, useRef, useState } from 'react';
import * as THREE from 'https://esm.sh/three@0.154.0';
import { OrbitControls } from 'https://esm.sh/three@0.154.0/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'https://esm.sh/three@0.154.0/examples/jsm/controls/TransformControls.js';
import { disposeObject } from './helperPresets.js';

/**
 * The 3D view both converter tabs draw into: scene, camera, orbit controls and
 * a move gizmo. Fills the container below the site header, follows window
 * resizes, and frees everything when the page closes.
 *
 * Returns null until ready, then { scene, camera, canvas, transform }.
 */
const useThreeStage = (containerRef, canvasRef) => {
  const stageRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 1000);
    camera.position.set(0, 1, 2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, canvas });
    const controls = new OrbitControls(camera, canvas);
    const transform = new TransformControls(camera, canvas);
    transform.addEventListener('dragging-changed', (e) => {
      controls.enabled = !e.value;
    });
    scene.add(transform);

    const light = new THREE.DirectionalLight(0xffffff, 0.3);
    light.position.set(5, 10, 5);
    scene.add(light);
    scene.add(new THREE.AmbientLight(0xffffff, 0.3));

    const resize = () => {
      const top = container.getBoundingClientRect().top + window.scrollY;
      const height = Math.max(300, window.innerHeight - top);
      container.style.height = `${height}px`;
      const width = container.clientWidth;
      renderer.setSize(width, height);

      // On wide screens, center the scene in the area right of the controls
      // column by rendering part of a wider view
      const panel = container.querySelector('.ui-container');
      const inset = panel ? panel.offsetWidth + 16 : 0;
      const shift = width > inset * 2.2 ? inset : 0;
      camera.aspect = (width + shift) / height;
      if (shift)
        camera.setViewOffset(width + shift, height, 0, 0, width, height);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };

    let frame;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };

    resize();
    animate();
    window.addEventListener('resize', resize);

    stageRef.current = { scene, camera, canvas, transform, controls };
    setReady(true);

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(frame);
      transform.detach();
      transform.dispose();
      controls.dispose();
      disposeObject(scene);
      scene.clear();
      renderer.dispose();
      stageRef.current = null;
      setReady(false);
    };
  }, [containerRef, canvasRef]);

  return ready ? stageRef.current : null;
};

export default useThreeStage;
