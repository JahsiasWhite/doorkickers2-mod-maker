import React, { useId } from 'react';

/**
 * Small building blocks for the item editors.
 */

export const inputClass =
  'w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent';

export const smallButtonClass =
  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-200 bg-gray-700 hover:bg-gray-600 text-gray-100';

export const Section = ({ title, help, children }) => (
  <section className="p-4 rounded-lg bg-gray-800 border border-gray-700 space-y-4 text-gray-300">
    <div>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      {help && <p className="text-sm text-gray-400 mt-1">{help}</p>}
    </div>
    {children}
  </section>
);

export const Field = ({ label, help, children }) => (
  <label className="block space-y-1">
    <span className="block text-sm font-medium text-gray-300">{label}</span>
    {children}
    {help && <span className="block text-xs text-gray-400">{help}</span>}
  </label>
);

/**
 * Text input with suggestions. options: strings or { value, text }.
 * Free text is still allowed, for custom values.
 */
export const ComboInput = ({ value, onChange, options, placeholder }) => {
  const listId = useId();
  return (
    <>
      <input
        type="text"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        list={listId}
        placeholder={placeholder}
        className={inputClass}
      />
      <datalist id={listId}>
        {options.map((option) => {
          const optionValue =
            typeof option === 'string' ? option : option.value;
          const text = typeof option === 'string' ? undefined : option.text;
          return (
            <option key={optionValue} value={optionValue}>
              {text}
            </option>
          );
        })}
      </datalist>
    </>
  );
};

export const Select = ({ value, onChange, options }) => (
  <select
    value={value ?? ''}
    onChange={(e) => onChange(e.target.value)}
    className={inputClass}
  >
    {options.map((option) => {
      const optionValue = typeof option === 'string' ? option : option.value;
      const text = typeof option === 'string' ? option : option.text;
      return (
        <option key={optionValue} value={optionValue}>
          {text}
        </option>
      );
    })}
  </select>
);

const rangeText = (stat) => {
  if (!stat) return '';
  if (stat.min !== undefined) {
    return stat.min === stat.max
      ? `Game weapons use ${stat.min}`
      : `Game weapons: ${stat.min} to ${stat.max}, typically ${stat.median}`;
  }
  return '';
};

/**
 * A list of optional numeric/text parameters stored as [{ label, value }].
 * Shows help, the range the game's own items use, and the value of the item
 * it was cloned from (baseline) when that differs.
 */
export const StatList = ({
  pairs,
  onChange,
  keys,
  help = {},
  stats = {},
  baseline,
}) => {
  const current = pairs || [];
  const allKeys = [
    ...keys,
    ...current.map((p) => p.label).filter((k) => !keys.includes(k)),
  ];
  const valueOf = (key) => current.find((p) => p.label === key)?.value;
  const baselineOf = (key) => baseline?.find((p) => p.label === key)?.value;

  const toggle = (key) => {
    if (valueOf(key) !== undefined) {
      onChange(current.filter((p) => p.label !== key));
    } else {
      const stat = stats[key];
      const start = baselineOf(key) ?? stat?.median ?? stat?.values?.[0] ?? '';
      onChange([...current, { label: key, value: String(start) }]);
    }
  };

  const setValue = (key, value) =>
    onChange(current.map((p) => (p.label === key ? { ...p, value } : p)));

  return (
    <div className="divide-y divide-gray-700 rounded-lg bg-gray-900/40 border border-gray-700">
      {allKeys.map((key) => {
        const value = valueOf(key);
        const enabled = value !== undefined;
        const was = baselineOf(key);
        const changed =
          enabled && was !== undefined && String(was) !== String(value);
        return (
          <div key={key} className="flex flex-wrap items-start gap-3 px-3 py-2">
            <input
              type="checkbox"
              checked={enabled}
              onChange={() => toggle(key)}
              aria-label={`Set ${key}`}
              className="mt-1 rounded cursor-pointer border-gray-500 bg-transparent"
            />
            <div className="flex-1 min-w-[12rem]">
              <div className={enabled ? 'text-white' : 'text-gray-400'}>
                {key}
              </div>
              {help[key] && (
                <div className="text-xs text-gray-400">{help[key]}</div>
              )}
              {rangeText(stats[key]) && (
                <div className="text-xs text-gray-500">
                  {rangeText(stats[key])}
                </div>
              )}
            </div>
            {enabled && (
              <div className="flex items-center gap-2">
                {changed && (
                  <span className="text-xs text-yellow-400">was {was}</span>
                )}
                <input
                  type="text"
                  value={value}
                  onChange={(e) => setValue(key, e.target.value)}
                  aria-label={key}
                  className="w-28 px-2 py-1 bg-gray-700 border border-gray-600 rounded text-gray-100 text-sm"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
