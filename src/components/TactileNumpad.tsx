import { Delete, CornerDownLeft } from 'lucide-react';

interface TactileNumpadProps {
  value: string;
  label: string;
  unit?: string;
  allowDecimal?: boolean;
  onChange: (next: string) => void;
  onConfirm: () => void;
  confirmLabel?: string;
  disabled?: boolean;
}

export function TactileNumpad({
  value,
  label,
  unit = '',
  allowDecimal = true,
  onChange,
  onConfirm,
  confirmLabel = 'REGISTRAR',
  disabled = false,
}: TactileNumpadProps) {
  const press = (digit: string) => {
    if (digit === '.') {
      if (!allowDecimal || value.includes('.')) return;
      onChange(value ? `${value}.` : '0.');
      return;
    }
    if (value === '0' && digit !== '.') {
      onChange(digit);
      return;
    }
    if (value.length >= 9) return;
    onChange(`${value}${digit}`);
  };

  const backspace = () => {
    onChange(value.slice(0, -1));
  };

  const clear = () => {
    onChange('');
  };

  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3'];

  return (
    <div className="glass-panel rounded-2xl p-3.5 sm:p-4">
      {/* Digital Scale Display */}
      <div className="mb-3 rounded-xl border border-amber-500/30 bg-[#070b13] px-4 py-3 shadow-inner">
        <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-widest text-amber-400/90">
          <span>{label}</span>
          <span>BALANZA DIGITAL</span>
        </div>
        <div className="mt-1 flex items-baseline justify-end gap-2">
          <span className="font-mono text-3xl font-bold tracking-tight text-emerald-400 sm:text-4xl">
            {value || '0'}
          </span>
          {unit && <span className="font-mono text-sm font-bold text-slate-400">{unit}</span>}
        </div>
      </div>

      {/* Keypad Grid */}
      <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
        <div className="col-span-3 grid grid-cols-3 gap-2 sm:gap-2.5">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => press(k)}
              className="numpad-key flex h-12 items-center justify-center rounded-xl font-mono text-xl font-bold text-white sm:h-14 md:h-16 md:text-2xl"
            >
              {k}
            </button>
          ))}
          <button
            type="button"
            onClick={() => press('0')}
            className="numpad-key col-span-2 flex h-12 items-center justify-center rounded-xl font-mono text-xl font-bold text-white sm:h-14 md:h-16 md:text-2xl"
          >
            0
          </button>
          <button
            type="button"
            disabled={!allowDecimal}
            onClick={() => press('.')}
            className="numpad-key flex h-12 items-center justify-center rounded-xl font-mono text-2xl font-bold text-amber-300 disabled:opacity-30 sm:h-14 md:h-16"
          >
            .
          </button>
        </div>

        {/* Right Action Column */}
        <div className="flex flex-col gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={backspace}
            className="numpad-key flex h-12 items-center justify-center rounded-xl text-amber-300 sm:h-14 md:h-16"
            aria-label="Borrar último dígito"
          >
            <Delete className="h-5 w-5 md:h-6 md:w-6" />
          </button>
          <button
            type="button"
            onClick={clear}
            className="numpad-key flex h-12 items-center justify-center whitespace-nowrap rounded-xl font-mono text-sm font-bold text-rose-400 sm:h-14 md:h-16 md:text-base"
          >
            CLR
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onConfirm}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-1 font-display text-xs font-extrabold tracking-wide text-slate-950 shadow-[0_8px_24px_-6px_rgba(16,185,129,0.65)] transition hover:brightness-110 active:scale-95 disabled:opacity-45 md:text-sm"
          >
            <CornerDownLeft className="h-5 w-5 md:h-6 md:w-6" />
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
