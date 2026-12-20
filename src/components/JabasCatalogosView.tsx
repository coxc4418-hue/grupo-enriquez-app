import { useMemo, useState } from 'react';
import {
  Boxes,
  Building2,
  CalendarDays,
  Lock,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import type {
  Cliente,
  JabaMovimiento,
  JabaMovimientoTipo,
  Jornada,
  OrigenCamion,
  PesadaItem,
  Sede,
} from '../types/enriquez';
import {
  computeJabasContinuoPorDia,
  fmtInt,
  getLastNDaysPeru,
  todayPeruIso,
} from '../utils/calculations';

interface JabasCatalogosViewProps {
  mode: 'jabas' | 'catalogos';
  isAdmin: boolean;
  jornada: Jornada | null;
  allJornadas: Jornada[];
  sedes: Sede[];
  clientes: Cliente[];
  origenes: OrigenCamion[];
  allPesadas: PesadaItem[];
  allJabasMovs: JabaMovimiento[];
  onAddSede: (nombre: string) => Promise<Sede | null>;
  onDeleteSede: (id: string) => Promise<void>;
  onAddCliente: (nombre: string, zona: string) => Promise<void>;
  onDeleteCliente: (id: string) => Promise<void>;
  onAddOrigen: (placa: string, descripcion: string) => Promise<void>;
  onDeleteOrigen: (id: string) => Promise<void>;
  onAddJabaMov: (data: {
    clienteId: string;
    clienteNombre: string;
    tipo: JabaMovimientoTipo;
    cantidad: number;
    observacion: string;
    fechaDia: string;
  }) => Promise<void>;
  onUpdateJabaMov: (
    id: string,
    patch: { tipo: JabaMovimientoTipo; cantidad: number; observacion: string },
  ) => Promise<void>;
  onDeleteJabaMov: (id: string) => Promise<void>;
}

export function JabasCatalogosView(props: JabasCatalogosViewProps) {
  const { mode, isAdmin, allJornadas, sedes, clientes, origenes, allPesadas, allJabasMovs } = props;

  // Catalog form states
  const [sedeName, setSedeName] = useState('');
  const [clienteName, setClienteName] = useState('');
  const [clienteZona, setClienteZona] = useState('');
  const [placa, setPlaca] = useState('');
  const [placaDesc, setPlacaDesc] = useState('');

  // Jabas continuo states (máx. 3 días en tablet, solo ADM edita)
  const last3Days = useMemo(() => getLastNDaysPeru(3), []);
  const [selectedFechaDia, setSelectedFechaDia] = useState<string>(() => todayPeruIso());
  const [jabaClienteId, setJabaClienteId] = useState(clientes[0]?.id || '');
  const [jabaTipo, setJabaTipo] = useState<JabaMovimientoTipo>('DEVUELTA');
  const [jabaCant, setJabaCant] = useState('');
  const [jabaObs, setJabaObs] = useState('');
  const [savingMov, setSavingMov] = useState(false);

  // Edición de movimiento (solo Admin)
  const [editingMovId, setEditingMovId] = useState<string | null>(null);
  const [editTipo, setEditTipo] = useState<JabaMovimientoTipo>('DEVUELTA');
  const [editCant, setEditCant] = useState('');
  const [editObs, setEditObs] = useState('');

  // En tablet (pesador) forzamos estrictamente máximo los últimos 3 días
  const allowedDayIsos = useMemo(() => new Set(last3Days.map((d) => d.iso)), [last3Days]);
  const effectiveFechaDia =
    !isAdmin && !allowedDayIsos.has(selectedFechaDia) ? last3Days[0].iso : selectedFechaDia;

  const kardex = useMemo(
    () =>
      computeJabasContinuoPorDia(
        effectiveFechaDia,
        allPesadas,
        allJabasMovs,
        allJornadas,
        clientes,
      ),
    [effectiveFechaDia, allPesadas, allJabasMovs, allJornadas, clientes],
  );

  if (mode === 'jabas') {
    const activeCli = clientes.find((c) => c.id === jabaClienteId) || clientes[0];

    return (
      <section className="space-y-5">
        {/* Cabecera + Selector de Días (Máx. 3 días en Tablet) */}
        <div className="glass-panel relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-sky-400 to-emerald-400" />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <Boxes className="h-3.5 w-3.5" />
                  MÓDULO CONTINUO · INDEPENDIENTE DE JORNADA
                </span>
                {isAdmin ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-rose-200">
                    <ShieldCheck className="h-3 w-3" />
                    Edición Solo ADM
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-300">
                    <Lock className="h-3 w-3 text-amber-400" />
                    Solo Lectura · Máx. 3 días en Tablet
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-display text-xl font-extrabold text-white sm:text-2xl">
                Control Continuo de Jabas por Cliente
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                El saldo sigue corriendo día a día aunque se cierre la jornada:{' '}
                <strong className="text-slate-200">
                  Stock Inicial + Venta + Venta Extra − Recojo = Stock Final
                </strong>{' '}
                (el Stock Final de hoy pasa automáticamente como Stock Inicial de mañana).
              </p>
            </div>

            {/* Selector de los últimos 3 días (+ fecha libre opcional solo para Admin) */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#0b101b] p-1">
                {last3Days.map((d) => {
                  const active = effectiveFechaDia === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setSelectedFechaDia(d.iso)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-mono text-xs font-extrabold transition ${
                        active
                          ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      {d.label}
                    </button>
                  );
                })}
              </div>
              {isAdmin && (
                <label className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0b101b] px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
                  <span className="hidden sm:inline text-slate-400">Otra fecha:</span>
                  <input
                    type="date"
                    value={effectiveFechaDia}
                    onChange={(e) => e.target.value && setSelectedFechaDia(e.target.value)}
                    className="bg-transparent font-mono text-xs font-bold text-amber-300 outline-none"
                  />
                </label>
              )}
            </div>
          </div>

          {/* KPI Resumen del Día */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3">
              <p className="font-mono text-[10px] uppercase text-slate-400">Stock Inicial</p>
              <p className="mt-0.5 font-mono text-xl font-extrabold text-slate-100">
                {fmtInt(kardex.totals.stockInicial)}
              </p>
            </div>
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3">
              <p className="font-mono text-[10px] uppercase text-sky-300">Venta (Prog.)</p>
              <p className="mt-0.5 font-mono text-xl font-extrabold text-white">
                +{fmtInt(kardex.totals.venta)}
              </p>
            </div>
            <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3">
              <p className="font-mono text-[10px] uppercase text-violet-300">Venta Extra</p>
              <p className="mt-0.5 font-mono text-xl font-extrabold text-violet-200">
                +{fmtInt(kardex.totals.ventaExtra)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <p className="font-mono text-[10px] uppercase text-emerald-300">Recojo</p>
              <p className="mt-0.5 font-mono text-xl font-extrabold text-emerald-300">
                −{fmtInt(kardex.totals.recojo)}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-amber-400/50 bg-amber-500/15 p-3 sm:col-span-1">
              <p className="font-mono text-[10px] font-bold uppercase text-amber-300">Stock Final</p>
              <p className="mt-0.5 font-mono text-xl font-extrabold text-amber-300">
                {fmtInt(kardex.totals.stockFinal)}
              </p>
            </div>
          </div>

          {/* Formulario de Registro (SOLO ADMINISTRADOR · Funciona aunque la jornada esté cerrada) */}
          {isAdmin && activeCli && (
            <div className="mt-4 rounded-xl border border-amber-400/30 bg-[#0b101b] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Registrar Recojo / Venta Extra / Ajuste Inicial · Fecha {effectiveFechaDia} (Solo ADM)
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  Activo incluso con jornada cerrada
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                <select
                  value={activeCli.id}
                  onChange={(e) => setJabaClienteId(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-[#121929] px-3 py-2.5 text-xs font-semibold text-white outline-none focus:border-amber-400"
                >
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
                <select
                  value={jabaTipo}
                  onChange={(e) => setJabaTipo(e.target.value as JabaMovimientoTipo)}
                  className="rounded-xl border border-slate-700 bg-[#121929] px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-amber-400"
                >
                  <option value="DEVUELTA">Recojo de Jabas (−)</option>
                  <option value="ENTREGADA">Venta Extra de Jabas (+)</option>
                  <option value="AJUSTE_INICIAL">Ajuste Stock Inicial (+ / −)</option>
                </select>
                <input
                  type="number"
                  min={jabaTipo === 'AJUSTE_INICIAL' ? undefined : 1}
                  value={jabaCant}
                  onChange={(e) => setJabaCant(e.target.value)}
                  placeholder={jabaTipo === 'AJUSTE_INICIAL' ? 'Ej. 25 o -5...' : 'Cantidad jabas...'}
                  className="rounded-xl border border-slate-700 bg-[#121929] px-3 py-2.5 font-mono text-xs text-white outline-none focus:border-amber-400"
                />
                <input
                  type="text"
                  value={jabaObs}
                  onChange={(e) => setJabaObs(e.target.value)}
                  placeholder="Nota / chofer (opcional)..."
                  className="rounded-xl border border-slate-700 bg-[#121929] px-3 py-2.5 text-xs text-white outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  disabled={savingMov}
                  onClick={async () => {
                    const n = Math.trunc(Number(jabaCant) || 0);
                    if (jabaTipo === 'AJUSTE_INICIAL' ? n === 0 : n <= 0) return;
                    setSavingMov(true);
                    try {
                      await props.onAddJabaMov({
                        clienteId: activeCli.id,
                        clienteNombre: activeCli.nombre,
                        tipo: jabaTipo,
                        cantidad: n,
                        observacion: jabaObs.trim(),
                        fechaDia: effectiveFechaDia,
                      });
                      setJabaCant('');
                      setJabaObs('');
                    } finally {
                      setSavingMov(false);
                    }
                  }}
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow hover:brightness-110 disabled:opacity-40"
                >
                  {savingMov ? 'Guardando...' : 'Registrar'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Tabla Principal Continua: Stock Inicial | Venta | Venta Extra | Recojo | Stock Final */}
        <div className="glass-panel min-w-0 overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#131b2c] px-4 py-3">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white">
              Kardex de Jabas · {effectiveFechaDia}
            </h2>
            <span className="font-mono text-[10px] text-slate-400">
              {kardex.rows.length} cliente(s) con saldo o movimiento
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px] sm:text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                  <th className="px-3 py-2.5 sm:px-4">Cliente</th>
                  <th className="px-2 py-2.5 text-right text-slate-300 sm:px-3">Stock Inicial</th>
                  <th className="px-2 py-2.5 text-right text-sky-300 sm:px-3">Venta</th>
                  <th className="px-2 py-2.5 text-right text-violet-300 sm:px-3">Venta Extra</th>
                  <th className="px-2 py-2.5 text-right text-emerald-400 sm:px-3">Recojo</th>
                  <th className="px-3 py-2.5 text-right text-amber-300 sm:px-4">Stock Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {kardex.rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center font-sans text-xs text-slate-500">
                      Sin saldos ni movimientos de jabas hasta la fecha {effectiveFechaDia}.
                    </td>
                  </tr>
                ) : (
                  <>
                    {kardex.rows.map((s) => (
                      <tr key={s.clienteNombre} className="hover:bg-slate-800/30">
                        <td className="px-3 py-2.5 font-sans font-semibold text-white sm:px-4">
                          {s.clienteNombre}
                        </td>
                        <td className="px-2 py-2.5 text-right text-slate-200 sm:px-3">
                          {fmtInt(s.stockInicial)}
                        </td>
                        <td className="px-2 py-2.5 text-right text-sky-300 sm:px-3">
                          {s.venta > 0 ? `+${fmtInt(s.venta)}` : '0'}
                        </td>
                        <td className="px-2 py-2.5 text-right text-violet-300 sm:px-3">
                          {s.ventaExtra > 0 ? `+${fmtInt(s.ventaExtra)}` : '0'}
                        </td>
                        <td className="px-2 py-2.5 text-right text-emerald-400 sm:px-3">
                          {s.recojo > 0 ? `−${fmtInt(s.recojo)}` : '0'}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right text-sm font-extrabold sm:px-4 ${
                            s.stockFinal < 0
                              ? 'text-rose-400'
                              : s.stockFinal === 0
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                          }`}
                        >
                          {fmtInt(s.stockFinal)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-amber-500/10 font-extrabold text-white">
                      <td className="px-3 py-2.5 font-sans uppercase sm:px-4">TOTALES ({effectiveFechaDia})</td>
                      <td className="px-2 py-2.5 text-right sm:px-3">{fmtInt(kardex.totals.stockInicial)}</td>
                      <td className="px-2 py-2.5 text-right text-sky-300 sm:px-3">
                        +{fmtInt(kardex.totals.venta)}
                      </td>
                      <td className="px-2 py-2.5 text-right text-violet-300 sm:px-3">
                        +{fmtInt(kardex.totals.ventaExtra)}
                      </td>
                      <td className="px-2 py-2.5 text-right text-emerald-400 sm:px-3">
                        −{fmtInt(kardex.totals.recojo)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-amber-300 sm:px-4">
                        {fmtInt(kardex.totals.stockFinal)}
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Movimientos manuales del día seleccionado (Admin puede Editar y Eliminar · Pesador solo ve historial) */}
        {kardex.movimientosDelDia.length > 0 && (
          <div className="glass-panel min-w-0 overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 bg-[#131b2c] px-4 py-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-200">
                Movimientos Manuales Registrados ({effectiveFechaDia}) · {kardex.movimientosDelDia.length}
              </h3>
              {!isAdmin && (
                <span className="font-mono text-[10px] text-slate-400">Solo lectura</span>
              )}
            </div>
            <div className="divide-y divide-slate-800/70 text-xs">
              {kardex.movimientosDelDia.map((m) => {
                const isEditing = isAdmin && editingMovId === m.id;
                return (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    {isEditing ? (
                      <div className="flex w-full flex-wrap items-center gap-2">
                        <span className="font-bold text-white">{m.clienteNombre}</span>
                        <select
                          value={editTipo}
                          onChange={(e) => setEditTipo(e.target.value as JabaMovimientoTipo)}
                          className="rounded-lg border border-slate-700 bg-[#0b101b] px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="DEVUELTA">Recojo (−)</option>
                          <option value="ENTREGADA">Venta Extra (+)</option>
                          <option value="AJUSTE_INICIAL">Ajuste Inicial</option>
                        </select>
                        <input
                          type="number"
                          value={editCant}
                          onChange={(e) => setEditCant(e.target.value)}
                          className="w-24 rounded-lg border border-amber-400/50 bg-[#0b101b] px-2.5 py-1.5 font-mono text-xs text-white"
                        />
                        <input
                          type="text"
                          value={editObs}
                          onChange={(e) => setEditObs(e.target.value)}
                          placeholder="Observación..."
                          className="min-w-[140px] flex-1 rounded-lg border border-slate-700 bg-[#0b101b] px-2.5 py-1.5 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const n = Math.trunc(Number(editCant) || 0);
                            if (editTipo === 'AJUSTE_INICIAL' ? n === 0 : n <= 0) return;
                            await props.onUpdateJabaMov(m.id, {
                              tipo: editTipo,
                              cantidad: n,
                              observacion: editObs.trim(),
                            });
                            setEditingMovId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMovId(null)}
                          className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                m.tipo === 'DEVUELTA'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : m.tipo === 'ENTREGADA'
                                    ? 'bg-violet-500/20 text-violet-200'
                                    : 'bg-sky-500/20 text-sky-300'
                              }`}
                            >
                              {m.tipo === 'DEVUELTA'
                                ? `RECOJO −${m.cantidad}`
                                : m.tipo === 'ENTREGADA'
                                  ? `VENTA EXTRA +${m.cantidad}`
                                  : `AJUSTE INICIAL ${m.cantidad >= 0 ? `+${m.cantidad}` : m.cantidad}`}
                            </span>
                            <span className="font-semibold text-white">{m.clienteNombre}</span>
                            {m.observacion && (
                              <span className="text-[11px] text-slate-400">· {m.observacion}</span>
                            )}
                          </div>
                          <p className="font-mono text-[10px] text-slate-500">
                            {m.fechaHora} · por {m.pesadorNombre}
                            {m.editadoPor ? ` · editado por ${m.editadoPor} (${m.editadoEn})` : ''}
                          </p>
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMovId(m.id);
                                setEditTipo(m.tipo);
                                setEditCant(String(m.cantidad));
                                setEditObs(m.observacion || '');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/20"
                            >
                              <Pencil className="h-3 w-3" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => props.onDeleteJabaMov(m.id)}
                              className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                              title="Eliminar movimiento"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    );
  }

  // CATALOGOS MAESTROS (Clientes, Orígenes/Camiones, Sedes)
  return (
    <section className="grid min-w-0 gap-4 lg:grid-cols-3">
      {/* Clientes */}
      <div className="glass-panel flex min-w-0 flex-col rounded-2xl p-4">
        <div className="flex items-center gap-2 text-sky-400">
          <Users className="h-4 w-4" />
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
            Clientes / Avícolas ({clientes.length})
          </h2>
        </div>
        <div className="mt-3 space-y-2">
          <input
            type="text"
            value={clienteName}
            onChange={(e) => setClienteName(e.target.value)}
            placeholder="Nombre cliente o avícola..."
            className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={clienteZona}
              onChange={(e) => setClienteZona(e.target.value)}
              placeholder="Zona / Ciudad (ej. Chincha)..."
              className="flex-1 rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={async () => {
                if (!clienteName.trim()) return;
                await props.onAddCliente(clienteName.trim().toUpperCase(), clienteZona.trim());
                setClienteName('');
                setClienteZona('');
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-sky-400"
            >
              <Plus className="h-4 w-4" />
              Agregar
            </button>
          </div>
        </div>
        <div className="mt-3 max-h-80 flex-1 divide-y divide-slate-800/70 overflow-y-auto text-xs">
          {clientes.length === 0 ? (
            <p className="py-6 text-center text-slate-500">Sin clientes registrados aún.</p>
          ) : (
            clientes.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-semibold text-white">{c.nombre}</p>
                  {c.zona && <p className="text-[10px] text-slate-400">{c.zona}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => props.onDeleteCliente(c.id)}
                  className="rounded p-1 text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Orígenes / Camiones */}
      <div className="glass-panel flex flex-col rounded-2xl p-4">
        <div className="flex items-center gap-2 text-amber-400">
          <Truck className="h-4 w-4" />
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
            Orígenes / Camiones ({origenes.length})
          </h2>
        </div>
        <div className="mt-3 space-y-2">
          <input
            type="text"
            value={placa}
            onChange={(e) => setPlaca(e.target.value)}
            placeholder="Placa o código (ej. APH-879, APERTURA)..."
            className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 font-mono text-xs uppercase text-white outline-none focus:border-amber-400"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={placaDesc}
              onChange={(e) => setPlacaDesc(e.target.value)}
              placeholder="Granja / chofer (opcional)..."
              className="flex-1 rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={async () => {
                if (!placa.trim()) return;
                await props.onAddOrigen(placa.trim().toUpperCase(), placaDesc.trim());
                setPlaca('');
                setPlacaDesc('');
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              <Plus className="h-4 w-4" />
              Agregar
            </button>
          </div>
        </div>
        <div className="mt-3 max-h-80 flex-1 divide-y divide-slate-800/70 overflow-y-auto text-xs">
          {origenes.length === 0 ? (
            <p className="py-6 text-center text-slate-500">Sin camiones registrados aún.</p>
          ) : (
            origenes.map((o) => (
              <div key={o.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-mono font-bold text-amber-300">{o.placa}</p>
                  {o.descripcion && <p className="text-[10px] text-slate-400">{o.descripcion}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => props.onDeleteOrigen(o.id)}
                  className="rounded p-1 text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Sedes */}
      <div className="glass-panel flex flex-col rounded-2xl p-4">
        <div className="flex items-center gap-2 text-emerald-400">
          <Building2 className="h-4 w-4" />
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
            Sedes / Plantas Perú ({sedes.length})
          </h2>
        </div>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={sedeName}
            onChange={(e) => setSedeName(e.target.value)}
            placeholder="Ej. Chincha, Cañete, Lima Sur..."
            className="flex-1 rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
          />
          <button
            type="button"
            onClick={async () => {
              if (!sedeName.trim()) return;
              await props.onAddSede(sedeName.trim());
              setSedeName('');
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Agregar
          </button>
        </div>
        <div className="mt-3 max-h-80 flex-1 divide-y divide-slate-800/70 overflow-y-auto text-xs">
          {sedes.length === 0 ? (
            <p className="py-6 text-center text-slate-500">Sin sedes registradas aún.</p>
          ) : (
            sedes.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2">
                <p className="font-semibold text-white">{s.nombre}</p>
                <button
                  type="button"
                  onClick={() => props.onDeleteSede(s.id)}
                  className="rounded p-1 text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
