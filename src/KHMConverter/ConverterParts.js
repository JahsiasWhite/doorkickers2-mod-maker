import React, { useEffect, useState } from 'react';
import * as THREE from 'https://esm.sh/three@0.154.0';

// Points the camera at an object, at a distance that fits it on screen
export const frameObject = (stage, object) => {
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length() || 1;
  stage.controls.target.copy(center);
  stage.camera.position
    .copy(center)
    .add(new THREE.Vector3(0, size * 0.4, size * 1.2));
  stage.camera.updateProjectionMatrix();
};

export const formatMeters = (n) => `${n.toFixed(2)} m`;

export const Dot = ({ color }) => (
  <span className="helper-dot" style={{ background: color }} />
);

/**
 * Number input that lets you type freely (e.g. "-0.") and only reports
 * complete numbers. Shows the latest value from outside when not focused.
 */
export const NumberField = ({ value, onChange, label }) => {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);

  return (
    <label className="number-field">
      <span>{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={text}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          setText(e.target.value);
          const n = parseFloat(e.target.value);
          if (!Number.isNaN(n)) onChange(n);
        }}
        aria-label={label}
      />
    </label>
  );
};

export const Toggle = ({ checked, onChange, children }) => (
  <label className="toggle">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
    />
    {children}
  </label>
);
