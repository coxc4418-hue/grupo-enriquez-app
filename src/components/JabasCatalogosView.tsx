import { useState } from 'react';
import { Boxes, Building2, Plus, Trash2, Truck, Users } from 'lucide-react';
import type {
  Cliente,
  JabaMovimiento,
  Jornada,
  OrigenCamion,
  PesadaItem,
  Sede,
} from '../types/enriquez';
import { computeJabasSaldo } from '../utils/calculations';

interface JabasCatalogosViewProps {
  mode: 'jabas' | 'catalogos';
  jornada: Jornada | null;
  sedes: Sede[];
  clientes: Cliente[];
  origenes: OrigenCamion[];
  pesadas: PesadaItem[];
  jabasMovs: JabaMovimiento[];
  onAddSede: (nombre: string) => Promise<Sede | null>;
  onDeleteSede: (id: string) => Promise<void>;
  onAddCliente: (nombre: string, zona: string) => Promise<void>;
  onDeleteCliente: (id: string) => Promise<void>;
  onAddOrigen: (placa: string, descripcion: string) => Promise<void>;
  onDeleteOrigen: (id: string) => Promise<void>;
  onAddJabaMov: (data: {
    clienteId: string;
    clienteNombre: string;
    tipo: 'ENTREGADA' | 'DEVUELTA';
    cantidad: number;
    observacion: string;
  }) => Promise<void>;
}

export function JabasCatalogosView(props: JabasCatalogosViewProps) {
  const { mode, jornada, sedes, clientes, origenes, pesadas, jabasMovs } = props;

  // Catalog form states
  const [sedeName, setSedeName] = useState('');
  const [clienteName, setClienteName] = useState('');
  const [clienteZona, setClienteZona] = useState('');
  const [placa, setPlaca] = useState('');
  const [placaDesc, setPlacaDesc] = useState('');

  // Jabas form states
  const [jabaClienteId, setJabaClienteId] = useState(clientes[0]?.id || '');
  const [jabaTipo, setJabaTipo] = useState<'DEVUELTA' | 'ENTREGADA'>('DEVUELTA');
  const [jabaCant, setJabaCant] = useState('');
  const [jabaObs, setJabaObs] = useState('');

  if (mode === 'jabas') {
    const saldos = computeJabasSaldo(pesadas, jabasMovs);
    const activeCli = clientes.find((c) => c.id === jabaClienteId) || clientes[0];

    return (
      <section className="space-y-5">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-amber-400">
            <Boxes className="h-5 w-5" />
            <h1 className="font-display text-xl font-extrabold text-white">
              Control de Jabas (Entregadas y Devueltas)
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Lleva el saldo exacto de jabas entregadas en cada despacho y registra las jabas vacías
            que devuelve cada cliente.
          </p>

          {jornada && activeCli && jornada.estado === 'A' && (
            <div className="mt-4 grid gap-3 rounded-xl border border-slate-800 bg-[#0b101b] p-4 sm:grid-cols-4">
              <select
                value={activeCli.id}
                onChange={(e) => setJabaClienteId(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#121929] px-3 py-2 text-xs text-white outline-none"
              >
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
              <select
                value={jabaTipo}
                onChange={(e) => setJabaTipo(e.target.value as 'DEVUELTA' | 'ENTREGADA')}
                className="rounded-xl border border-slate-700 bg-[#121929] px-3 py-2 text-xs font-bold text-white outline-none"
              >
                <option value="DEVUELTA">Cliente Devuelve Jabas (-)</option>
                <option value="ENTREGADA">Entrega Extra de Jabas (+)</option>
              </select>
              <input
                type="number"
                min="1"
                value={jabaCant}
                onChange={(e) => setJabaCant(e.target.value)}
                placeholder="Cantidad jabas..."
                className="rounded-xl border border-slate-700 bg-[#121929] px-3 py-2 font-mono text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  const n = Number(jabaCant) || 0;
                  if (n <= 0 || !activeCli) return;
                  await props.onAddJabaMov({
                    clienteId: activeCli.id,
                    clienteNombre: activeCli.nombre,
                    tipo: jabaTipo,
                    cantidad: n,
                    observacion: jabaObs.trim(),
                  });
                  setJabaCant('');
                  setJabaObs('');
                }}
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
              >
                Registrar Movimiento
              </button>
            </div>
          )}
        </div>

        <div className="glass-panel min-w-0 overflow-hidden rounded-2xl">
          <div className="border-b border-slate-800 bg-[#131b2c] px-4 py-3 font-display text-sm font-bold uppercase text-white">
            Saldo de Jabas por Cliente
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px] sm:text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                  <th className="px-2.5 py-2 sm:px-4">Cliente</th>
                  <th className="px-1.5 py-2 text-right sm:px-3">Desp.</th>
                  <th className="px-1.5 py-2 text-right sm:px-3">Ext.</th>
                  <th className="px-1.5 py-2 text-right text-emerald-400 sm:px-3">Dev.</th>
                  <th className="px-2.5 py-2 text-right text-amber-300 sm:px-4">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {saldos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center font-sans text-xs text-slate-500">
                      Sin movimientos de jabas en esta jornada.
                    </td>
                  </tr>
                ) : (
                  saldos.map((s) => (
                    <tr key={s.clienteNombre}>
                      <td className="px-4 py-2.5 font-sans font-semibold text-white">
                        {s.clienteNombre}
                      </td>
                      <td className="px-3 py-2.5 text-right">{s.entregadasDespacho}</td>
                      <td className="px-3 py-2.5 text-right">{s.entregadasManual}</td>
                      <td className="px-3 py-2.5 text-right text-emerald-400">{s.devueltas}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-amber-300">{s.saldo}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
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
