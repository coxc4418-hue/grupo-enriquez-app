import { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Eye,
  Lock,
  Pencil,
  PlayCircle,
  Plus,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import type { Jornada, Sede, UserAccount } from '../types/enriquez';

function todayPeruIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

interface JornadasViewProps {
  jornadas: Jornada[];
  selectedJornadaId: string | null;
  sedes: Sede[];
  user: UserAccount;
  onSelectJornada: (id: string) => void;
  onOpenJornada: (sede: Sede, fechaDespachoIso?: string) => Promise<void>;
  onCloseJornada: (jornada: Jornada) => Promise<void>;
  onReactivateJornada: (jornada: Jornada) => Promise<void>;
  onUpdateJornada: (jornada: Jornada, patch: { fechaDespachoIso: string; sede: Sede }) => Promise<void>;
  onAddSedeQuick: (nombre: string) => Promise<Sede | null>;
}

export function JornadasView({
  jornadas,
  selectedJornadaId,
  sedes,
  user,
  onSelectJornada,
  onOpenJornada,
  onCloseJornada,
  onReactivateJornada,
  onUpdateJornada,
  onAddSedeQuick,
}: JornadasViewProps) {
  const [sedeId, setSedeId] = useState(sedes[0]?.id || '');
  const [fechaDespacho, setFechaDespacho] = useState(todayPeruIso);
  const [nuevaSede, setNuevaSede] = useState('');
  const [busy, setBusy] = useState(false);

  // Modificar Jornada modal state
  const [editingJornada, setEditingJornada] = useState<Jornada | null>(null);
  const [editFecha, setEditFecha] = useState('');
  const [editSedeId, setEditSedeId] = useState('');

  const openJornada = jornadas.find((j) => j.estado === 'A') || null;
  const activeSede = sedes.find((s) => s.id === sedeId) || sedes[0] || null;

  const handleCreateSede = async () => {
    const clean = nuevaSede.trim();
    if (!clean) return;
    setBusy(true);
    try {
      const created = await onAddSedeQuick(clean);
      if (created) {
        setSedeId(created.id);
        setNuevaSede('');
      }
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (j: Jornada) => {
    setEditingJornada(j);
    setEditFecha((j.fechaRegistro || todayPeruIso()).replace(/\//g, '-'));
    setEditSedeId(j.sedeId || sedes[0]?.id || '');
  };

  const handleSaveEdit = async () => {
    if (!editingJornada) return;
    const sede = sedes.find((s) => s.id === editSedeId) || sedes[0];
    if (!sede) return;
    setBusy(true);
    try {
      await onUpdateJornada(editingJornada, { fechaDespachoIso: editFecha, sede });
      setEditingJornada(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5">
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-400">
              CONTROL DE TURNOS Y ZONAS · PERÚ
            </span>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-white">
              Gestión de Jornadas
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Abre la jornada con la fecha de despacho y zona (código automático), o reactiva / modifica
              cualquier jornada cuando necesites ajustar el registro.
            </p>
          </div>
          {openJornada && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => startEdit(openJornada)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Pencil className="h-4 w-4" />
                Modificar Fecha/Zona
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onCloseJornada(openJornada);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/45 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                Cerrar Jornada ({openJornada.codigo})
              </button>
            </div>
          )}
        </div>

        {/* Open New Jornada Form */}
        <div className="mt-5 rounded-xl border border-slate-800 bg-[#0b101b] p-4">
          {openJornada ? (
            <div className="flex items-start gap-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <p className="font-bold text-white">
                  Jornada activa: {openJornada.codigo} · Fecha {openJornada.fechaRegistro} · Zona {openJornada.sedeNombre}
                </p>
                <p className="mt-0.5 text-slate-400">
                  Puedes modificar su fecha/zona arriba o cerrarla para abrir una nueva jornada (y reactivarla
                  en cualquier momento desde el historial).
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-4 md:items-end">
              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-amber-300">
                  Fecha de Despacho (Modificable)
                </label>
                <input
                  type="date"
                  value={fechaDespacho}
                  onChange={(e) => setFechaDespacho(e.target.value)}
                  className="w-full rounded-xl border border-amber-400/40 bg-[#121929] px-3 py-2.5 font-mono text-sm font-bold text-white outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-400">
                  Zona / Sede (Código automático)
                </label>
                {sedes.length > 0 ? (
                  <select
                    value={activeSede?.id || ''}
                    onChange={(e) => setSedeId(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#121929] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                  >
                    {sedes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200">
                    Crea tu primera zona al costado (ej. Chincha).
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-400">
                  Crear Zona Rápida
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nuevaSede}
                    onChange={(e) => setNuevaSede(e.target.value)}
                    placeholder="Ej. Chincha, Cañete, Lima..."
                    className="flex-1 rounded-xl border border-slate-700 bg-[#121929] px-3 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    disabled={busy || !nuevaSede.trim()}
                    onClick={handleCreateSede}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={busy || !activeSede}
                onClick={async () => {
                  if (!activeSede) return;
                  setBusy(true);
                  try {
                    await onOpenJornada(activeSede, fechaDespacho);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-600 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:brightness-110 disabled:opacity-40"
              >
                <PlayCircle className="h-4 w-4" />
                Abrir Jornada ({user.nombre.split(' ')[0]})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* History List with Reactivar + Modificar */}
      <div className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#131b2c] px-4 py-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-white">
            <CalendarClock className="h-4 w-4 text-amber-400" />
            Historial de Jornadas ({jornadas.length})
          </h2>
          <span className="font-mono text-[10px] text-slate-400">EXPLORAR · MODIFICAR · REACTIVAR</span>
        </div>

        {jornadas.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            Aún no hay jornadas registradas. Abre tu primera jornada arriba para comenzar a operar.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {jornadas.map((j) => {
              const isSelected = j.id === selectedJornadaId;
              return (
                <div
                  key={j.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition ${
                    isSelected ? 'bg-amber-500/10' : 'hover:bg-slate-800/35'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          j.estado === 'A'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {j.estado === 'A' ? 'ABIERTA' : 'CERRADA'}
                      </span>
                      <span className="font-mono text-sm font-bold text-white">{j.codigo}</span>
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                        Fecha {j.fechaRegistro}
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                        Zona {j.sedeNombre}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      Inicio: {j.fechaInicio} {j.fechaFin ? `· Fin: ${j.fechaFin}` : ''} · Responsable:{' '}
                      <strong className="text-slate-200">{j.pesadorNombre}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEdit(j)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Modificar
                    </button>

                    {j.estado === 'C' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await onReactivateJornada(j);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reactivar
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectJornada(j.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        isSelected
                          ? 'bg-amber-400 text-slate-950'
                          : 'border border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/50'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          En Vista
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Explorar
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Modificar Fecha de Despacho y Zona */}
      {editingJornada && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
          onClick={() => setEditingJornada(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-400/40 bg-[#0f172a] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 bg-[#131c31] px-5 py-3.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase text-amber-400">
                  MODIFICAR JORNADA
                </p>
                <h3 className="font-display text-base font-extrabold text-white">
                  {editingJornada.codigo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingJornada(null)}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <label className="block">
                <span className="mb-1 block font-mono text-[10px] font-bold uppercase text-amber-300">
                  Fecha de Despacho
                </span>
                <input
                  type="date"
                  value={editFecha}
                  onChange={(e) => setEditFecha(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2.5 font-mono text-sm font-bold text-white outline-none focus:border-amber-400"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-400">
                  Zona / Sede
                </span>
                <select
                  value={editSedeId}
                  onChange={(e) => setEditSedeId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2.5 text-sm font-semibold text-white outline-none focus:border-amber-400"
                >
                  {sedes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingJornada(null)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busy || !editFecha || sedes.length === 0}
                  onClick={handleSaveEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
                >
                  <Save className="h-4 w-4" />
                  Guardar Cambios
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
