interface Props {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
}

export default function NumField({ label, value, onChange, step = 1 }: Props) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        step={step}
        value={Number.isInteger(value) ? value : Number(value.toFixed(3))}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          onChange(Number.isNaN(v) ? 0 : v);
        }}
      />
    </label>
  );
}
