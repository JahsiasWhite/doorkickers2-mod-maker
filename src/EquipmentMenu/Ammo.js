import React from 'react';
import ammo, { isSilenced } from '../modTypes/ammo.js';
import usePersistentForm from '../hooks/usePersistentForm.js';
import FormToolbar from '../components/FormToolbar.js';

import SingleInput from '../components/SingleInput.js';
import XmlPreview from '../components/XmlPreview.js';
import FileUpload from '../components/FileUpload.js';
import BackButton from '../components/BackButton.js';
import FirearmsDisplay from '../components/FirearmsDisplay.js';

const Ammo = () => {
  const [equipmentForm, setEquipmentForm, draft] = usePersistentForm(
    ammo.type,
    ammo.initial,
  );

  return (
    <div className="p-8 bg-gray-900">
      <BackButton text={'Equipment Types'} />

      <h2 className="text-lg font-semibold mb-4 text-white">Create New Ammo</h2>

      <FormToolbar type="ammo" draft={draft} />
      <form key={draft.version} className="space-y-4">
        <SingleInput
          title={'Name'}
          value={equipmentForm.name}
          onChange={(e) =>
            setEquipmentForm({ ...equipmentForm, name: e.target.value })
          }
        />
        <SingleInput
          title={'Tool Tip'}
          value={equipmentForm.tooltip}
          onChange={(e) =>
            setEquipmentForm({ ...equipmentForm, tooltip: e.target.value })
          }
        />
        <SingleInput
          title={'Description'}
          value={equipmentForm.description}
          onChange={(e) =>
            setEquipmentForm({ ...equipmentForm, description: e.target.value })
          }
        />

        {/* Bind to Firearms */}
        <FirearmsDisplay
          equipmentForm={equipmentForm}
          setEquipmentForm={setEquipmentForm}
        />

        <div className="columns-2">
          <SingleInput
            title={'Rounds Per Second'}
            value={equipmentForm.rps}
            onChange={(e) =>
              setEquipmentForm({ ...equipmentForm, rps: e.target.value })
            }
          />
          <SingleInput
            title={'Audible Sound Radius'}
            value={equipmentForm.soundRadius}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                soundRadius: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Physics Impact Force'}
            value={equipmentForm.impactForce}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                impactForce: e.target.value,
              })
            }
          />
          <label className="flex items-center space-x-2 pt-3 text-gray-300 break-inside-avoid">
            <input
              type="checkbox"
              checked={isSilenced(equipmentForm.silenced)}
              onChange={(e) =>
                setEquipmentForm({
                  ...equipmentForm,
                  silenced: e.target.checked,
                })
              }
              className="rounded cursor-pointer border-gray-500 bg-transparent"
            />
            <span>Silent shooting</span>
          </label>

          <SingleInput
            title={'Damage Start'}
            value={equipmentForm.dmgStart}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                dmgStart: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Damage Start Distance'}
            value={equipmentForm.dmgStartDist}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                dmgStartDist: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Damage End'}
            value={equipmentForm.dmgEnd}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                dmgEnd: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Damage End Distance'}
            value={equipmentForm.dmgEndDist}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                dmgEndDist: e.target.value,
              })
            }
          />

          <SingleInput
            title={'Crit Chance Percent Start'}
            value={equipmentForm.critChanceStart}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                critChanceStart: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Crit Chance Percent Start Distance'}
            value={equipmentForm.critChanceStartDist}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                critChanceStartDist: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Crit Chance Percent End'}
            value={equipmentForm.critChanceEnd}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                critChanceEnd: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Crit Chance Percent End Distance'}
            value={equipmentForm.critChanceEndDist}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                critChanceEndDist: e.target.value,
              })
            }
          />

          <SingleInput
            title={'Armor Penetration Start'}
            value={equipmentForm.armorPenStart}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                armorPenStart: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Armor Penetration Start Distance'}
            value={equipmentForm.armorPenStartDist}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                armorPenStartDist: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Armor Penetration End'}
            value={equipmentForm.armorPenEnd}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                armorPenEnd: e.target.value,
              })
            }
          />
          <SingleInput
            title={'Armor Penetration End Distance'}
            value={equipmentForm.armorPenEndDist}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                armorPenEndDist: e.target.value,
              })
            }
          />
        </div>

        {/* DDS File Upload */}
        <FileUpload
          equipmentForm={equipmentForm}
          setEquipmentForm={setEquipmentForm}
        />

        {/* XML Preview */}
        <XmlPreview equipmentForm={equipmentForm} />
      </form>
    </div>
  );
};

export default Ammo;
