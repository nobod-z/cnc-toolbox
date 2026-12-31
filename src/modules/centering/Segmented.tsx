import { useId } from 'react';

interface SegmentedProps<T> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Native radio buttons drawn as one bar, so arrow keys work without extra code. */
export function Segmented<T extends string | number | null>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className="ctr-segmented">
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <label key={option.label}>
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className="ctr-option">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
