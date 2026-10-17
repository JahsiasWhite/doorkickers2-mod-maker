import React, { useState } from 'react';
import gameData from '../../constants/gameData.json';
import {
  ATTACK_TYPES_HELP,
  ATTACK_TYPE_HELP,
} from '../../constants/fieldHelp.js';
import {
  ComboInput,
  Section,
  StatList,
  inputClass,
  smallButtonClass,
} from './EditorParts.js';

const BUILT_IN = new Map(gameData.attackTypes.map((a) => [a.name, a]));
const ATTACK_PARAM_KEYS = Object.keys(ATTACK_TYPE_HELP);
const GUNS_WITH_ATTACKS = gameData.firearms.filter((f) => f.attackTypes.length);

const signed = (n) => (Number(n) > 0 ? `+${n}` : `${n}`);

// One-line summary of what an attack type does
const summary = (params) => {
  if (!params)
    return 'Not a game attack type. Define it below as a new attack type.';
  const p = Object.fromEntries(
    (Array.isArray(params)
      ? params
      : Object.entries(params).map(([label, value]) => ({ label, value }))
    ).map(({ label, value }) => [label, value]),
  );
  const parts = [];
  if (p.minAimTime !== undefined)
    parts.push(`aim ${p.minAimTime}-${p.maxAimTime ?? p.minAimTime}ms`);
  if (p.minShots !== undefined) {
    const max = Number(p.maxShots) === -1 ? 'continuous' : p.maxShots;
    parts.push(`${p.minShots}-${max} shots`);
  }
  if (p.resetTime !== undefined) parts.push(`reset ${p.resetTime}ms`);
  if (p.accuracyAdd !== undefined)
    parts.push(`accuracy ${signed(p.accuracyAdd)}`);
  if (p.followupShotAccuracyAdd)
    parts.push(`recoil ${signed(p.followupShotAccuracyAdd)}/shot`);
  if (p.critChanceAdd && Number(p.critChanceAdd) !== 0)
    parts.push(`crit ${signed(p.critChanceAdd)}%`);
  if (p.roundsPerSecondOverride && Number(p.roundsPerSecondOverride) !== 0)
    parts.push(`${p.roundsPerSecondOverride} rounds/s`);
  return parts.join(' · ');
};

const AttackTypesEditor = ({ form, setForm }) => {
  const [copyFrom, setCopyFrom] = useState('');
  const rows = form.attackTypes || [];
  const custom = form.customAttackTypes || [];
  const customByName = new Map(custom.map((c) => [c.name, c]));

  const options = [
    ...custom
      .filter((c) => c.name)
      .map((c) => ({ value: c.name, text: 'New in this mod' })),
    ...gameData.attackTypes.map((a) => ({
      value: a.name,
      text: a.usedBy
        ? `Used by ${a.usedBy} game weapons`
        : 'Unused in the game',
    })),
  ];

  const setRows = (next) => setForm((prev) => ({ ...prev, attackTypes: next }));
  const setRow = (i, patch) =>
    setRows(rows.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const moveRow = (i, delta) => {
    const next = [...rows];
    const [row] = next.splice(i, 1);
    next.splice(i + delta, 0, row);
    setRows(next);
  };

  const setCustom = (next) =>
    setForm((prev) => ({ ...prev, customAttackTypes: next }));
  const setCustomAt = (i, patch) =>
    setCustom(custom.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const copyAttackTypes = () => {
    const gun = GUNS_WITH_ATTACKS.find((f) => f.name === copyFrom);
    if (!gun) return;
    if (
      rows.length &&
      !window.confirm(`Replace these attack types with the ${gun.name}'s?`)
    )
      return;
    setRows(
      gun.attackTypes.map((at) => ({
        name: at.name,
        rangeMeters: at.rangeMeters,
        ...(at.disabled ? { disabled: true } : {}),
      })),
    );
  };

  const addCustom = () => {
    const base = BUILT_IN.get(rows[0]?.name);
    setCustom([
      ...custom,
      {
        name: `${form.name || 'MyWeapon'}_Fire${custom.length + 1}`.replace(
          /\s+/g,
          '',
        ),
        params: Object.entries(base?.params || {}).map(([label, value]) => ({
          label,
          value,
        })),
      },
    ]);
  };

  return (
    <Section title="Attack types" help={ATTACK_TYPES_HELP}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">Copy from a game weapon:</span>
        <div className="flex-1 min-w-[14rem] max-w-md">
          <ComboInput
            value={copyFrom}
            onChange={setCopyFrom}
            options={GUNS_WITH_ATTACKS.map((f) => ({
              value: f.name,
              text: f.category,
            }))}
            placeholder="e.g. MP5A"
          />
        </div>
        <button
          type="button"
          onClick={copyAttackTypes}
          className={smallButtonClass}
        >
          Copy
        </button>
      </div>

      <div className="space-y-2">
        {rows.map((row, i) => (
          <div
            key={i}
            className="p-3 rounded-lg bg-gray-900/40 border border-gray-700 space-y-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[16rem]">
                <ComboInput
                  value={row.name}
                  onChange={(name) => setRow(i, { name })}
                  options={options}
                  placeholder="Attack type"
                />
              </div>
              <label className="flex items-center gap-1 text-sm">
                up to
                <input
                  type="text"
                  value={row.rangeMeters ?? ''}
                  onChange={(e) => setRow(i, { rangeMeters: e.target.value })}
                  className="w-20 px-2 py-1 bg-gray-700 border border-gray-600 rounded text-gray-100"
                  aria-label="Range in meters"
                />
                m
              </label>
              <label className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(row.disabled)}
                  onChange={(e) => setRow(i, { disabled: e.target.checked })}
                  className="rounded border-gray-500 bg-transparent"
                />
                off by default
              </label>
              <button
                type="button"
                disabled={i === 0}
                onClick={() => moveRow(i, -1)}
                className={smallButtonClass}
                aria-label="Move up"
              >
                ↑
              </button>
              <button
                type="button"
                disabled={i === rows.length - 1}
                onClick={() => moveRow(i, 1)}
                className={smallButtonClass}
                aria-label="Move down"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => setRows(rows.filter((_, j) => j !== i))}
                className={`${smallButtonClass} hover:bg-red-700`}
                aria-label="Remove"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-gray-400">
              {summary(
                customByName.get(row.name)?.params ||
                  BUILT_IN.get(row.name)?.params,
              )}
            </p>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setRows([...rows, { name: '', rangeMeters: '9999' }])}
          className={smallButtonClass}
        >
          Add attack type
        </button>
      </div>

      <div className="space-y-3 pt-2">
        <div>
          <h4 className="font-semibold text-white">New attack types</h4>
          <p className="text-sm text-gray-400">
            Define your own fire mode, then pick it in a row above. A new one
            starts as a copy of the first row's attack type.
          </p>
        </div>
        {custom.map((at, i) => (
          <div
            key={i}
            className="p-3 rounded-lg bg-gray-900/40 border border-gray-700 space-y-2"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={at.name}
                onChange={(e) =>
                  setCustomAt(i, { name: e.target.value.replace(/\s+/g, '') })
                }
                className={inputClass}
                aria-label="Attack type name"
              />
              <button
                type="button"
                onClick={() => setCustom(custom.filter((_, j) => j !== i))}
                className={`${smallButtonClass} hover:bg-red-700`}
              >
                Remove
              </button>
            </div>
            {BUILT_IN.has(at.name) && (
              <p className="text-xs text-yellow-400">
                This name is already a game attack type and would replace it for
                every weapon.
              </p>
            )}
            <StatList
              pairs={at.params}
              onChange={(params) => setCustomAt(i, { params })}
              keys={ATTACK_PARAM_KEYS}
              help={ATTACK_TYPE_HELP}
              stats={gameData.firearmStats.attackTypeParams}
            />
          </div>
        ))}
        <button type="button" onClick={addCustom} className={smallButtonClass}>
          New attack type
        </button>
      </div>
    </Section>
  );
};

export default AttackTypesEditor;
