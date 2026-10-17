import React from 'react';
import gameData from '../../constants/gameData.json';
import { SOUND_SLOTS } from '../../modTypes/firearm.js';
import { ComboInput, Field, Section, smallButtonClass } from './EditorParts.js';

const SOUND_HELP = {
  Equip: 'Taking the weapon out.',
  Unequip: 'Putting it away.',
  Reload: 'Reloading with rounds left.',
  ReloadEmpty: 'Reloading from empty.',
  Fire: 'Each shot.',
  ShellDrop: 'Casings hitting the floor.',
  Empty: 'Trying to fire with no ammo.',
};

// Every sound any game weapon uses, so slots can borrow from each other
const ALL_SOUNDS = [...new Set(Object.values(gameData.sounds).flat())].sort();

const MuzzleSoundEditor = ({ form, setForm }) => {
  const flash = form.muzzleFlash || {
    lightTemplate: '',
    tracerTemplate: '',
    flares: [],
  };
  const sounds = form.sounds || {};

  const setFlash = (patch) =>
    setForm((prev) => ({ ...prev, muzzleFlash: { ...flash, ...patch } }));
  const setFlare = (i, value) =>
    setFlash({ flares: flash.flares.map((f, j) => (j === i ? value : f)) });
  const setSound = (slot, value) =>
    setForm((prev) => ({ ...prev, sounds: { ...prev.sounds, [slot]: value } }));

  return (
    <Section
      title="Muzzle flash and sounds"
      help="Names come from the game's own weapons. Type to search; leave a sound empty to have none."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Muzzle light">
          <ComboInput
            value={flash.lightTemplate}
            onChange={(lightTemplate) => setFlash({ lightTemplate })}
            options={gameData.muzzleFlash.lightTemplates}
          />
        </Field>
        <Field label="Tracer">
          <ComboInput
            value={flash.tracerTemplate}
            onChange={(tracerTemplate) => setFlash({ tracerTemplate })}
            options={gameData.muzzleFlash.tracerTemplates}
          />
        </Field>
      </div>

      <Field
        label="Flash effects"
        help="The game picks one of these at random for each shot."
      >
        <div className="space-y-2">
          {flash.flares.map((flare, i) => (
            <div key={i} className="flex gap-2">
              <ComboInput
                value={flare}
                onChange={(value) => setFlare(i, value)}
                options={gameData.muzzleFlash.flares}
              />
              <button
                type="button"
                onClick={() =>
                  setFlash({ flares: flash.flares.filter((_, j) => j !== i) })
                }
                className={`${smallButtonClass} hover:bg-red-700`}
                aria-label="Remove flash effect"
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setFlash({ flares: [...flash.flares, ''] })}
            className={smallButtonClass}
          >
            Add flash effect
          </button>
        </div>
      </Field>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SOUND_SLOTS.map((slot) => (
          <Field key={slot} label={`${slot} sound`} help={SOUND_HELP[slot]}>
            <ComboInput
              value={sounds[slot]}
              onChange={(value) => setSound(slot, value)}
              options={[
                ...(gameData.sounds[slot] || []),
                ...ALL_SOUNDS.filter(
                  (s) => !(gameData.sounds[slot] || []).includes(s),
                ),
              ]}
            />
          </Field>
        ))}
      </div>
    </Section>
  );
};

export default MuzzleSoundEditor;
