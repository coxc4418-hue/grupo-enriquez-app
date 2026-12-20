import { Bird, Layers, PackageCheck, Users } from 'lucide-react';
import type { AppConfig, Jornada, PesadaItem } from '../types/enriquez';
import { computePedidoGlobalAvance, fmtInt } from '../utils/calculations';

interface PedidoGlobalBoardProps {
  jornada: Jornada | null;
  pesadas: PesadaItem[];
  config: AppConfig;
  compact?: boolean;
  isAdmin?: boolean;
  onConfigureClick?: () => void;
}

function ProgressBar({ done, total, color }: { done: number; total: number; color: 'amber' | 'emerald' | 'sky' | 'pink' }) {
  const pct = total > 0 ? Math.min(100, Math.max(0, Math.round((done / total) * 100))) : 0;
  const over = total > 0 && done > total;
  const barClass = over
    ? 'bg-rose-500'
    : color === 'amber'
      ? 'bg-amber-400'
      : color === 'emerald'
        ? 'bg-emerald-400'
        : color === 'sky'
          ? 'bg-sky-400'
          : 'bg-pink-400';

  return (
    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
      <div className={`h-full rounded-full transition-all duration-300 ${barClass}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function PedidoGlobalBoard({
  jornada,
  pesadas,
  config,
  compact = false,
  isAdmin = false,
  onConfigureClick,
}: PedidoGlobalBoardProps) {
  if (!jornada) return null;

  const av = computePedidoGlobalAvance(jornada, pesadas, config);

  if (!av.configured) {
    return (
      <div className="glass-panel rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="font-display text-sm font-extrabold text-amber-200">
                Pedido Global del Día pendiente de configurar
              </p>
              <p className="text-xs text-slate-400">
                {isAdmin
                  ? 'Ingresa el pedido total (jabas Macho/Hembra) y cuántas van a Vivo para calcular automáticamente las unidades de Beneficiado y descontarlas en vivo.'
                  : 'El Administrador aún no ha cargado el Pedido Global de hoy. Apenas lo cargue, verás aquí el avance en vivo.'}
              </p>
            </div>
          </div>
          {isAdmin && onConfigureClick && (
            <button
              type="button"
              onClick={onConfigureClick}
              className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              Configurar Pedido Global
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="glass-panel relative overflow-hidden rounded-2xl border border-amber-400/35 bg-[#0e1628]/95 p-4 shadow-xl">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-sky-400 to-emerald-400" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <PackageCheck className="h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-white sm:text-base">
              Pedido Global · Avance en Tiempo Real
            </h2>
            <p className="font-mono text-[11px] text-slate-400">
              Total Disponible:{' '}
              <strong className="text-sky-300">{fmtInt(av.totalJabasMacho)} j. Macho</strong> ·{' '}
              <strong className="text-pink-300">{fmtInt(av.totalJabasHembra)} j. Hembra</strong>{' '}
              <span className="text-slate-500">
                ({av.avesPorJabaMacho} aves/j M · {av.avesPorJabaHembra} aves/j H)
              </span>
            </p>
            {av.hasApertura && (
              <p className="mt-1 inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-200">
                <span>APERTURA (Sobrante Ant.{av.apertura.origenCodigo ? ` · ${av.apertura.origenCodigo}` : ''}):</span>
                <span>
                  VIVO {fmtInt(av.apertura.vivoMachoJabas)}M/{fmtInt(av.apertura.vivoHembraJabas)}H j. · BENEF.{' '}
                  {fmtInt(av.apertura.benMachoJabas * av.avesPorJabaMacho + av.apertura.benMachoUndExtra)}M/
                  {fmtInt(av.apertura.benHembraJabas * av.avesPorJabaHembra + av.apertura.benHembraUndExtra)}H u.
                </span>
              </p>
            )}
          </div>
        </div>
        {isAdmin && onConfigureClick && (
          <button
            type="button"
            onClick={onConfigureClick}
            className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-extrabold text-amber-200 hover:bg-amber-500/25"
          >
            Editar Pedido Global
          </button>
        )}
      </div>

      {/* Main Split: VIVO (Jabas) vs BENEFICIADO (Unidades) */}
      <div className="mt-3.5 grid gap-3 lg:grid-cols-2">
        {/* VIVO BLOCK (JABAS) */}
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.06] p-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Bird className="h-4 w-4" />
              Pollo Vivo (Jabas)
            </span>
            <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-200">
              Quedan {fmtInt(av.vivo.totalRestJabas)} / {fmtInt(av.vivo.totalProgJabas)} j.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Vivo Macho */}
            <div className="rounded-xl border border-slate-800 bg-[#090e1a] p-3">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase">
                <span className="text-sky-300">Macho Vivo</span>
                <span className="text-slate-400">{fmtInt(av.vivo.machoProgJabas)} j.</span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-mono text-[11px] text-slate-400">Quedan:</span>
                <span
                  className={`font-mono text-2xl font-extrabold ${
                    av.vivo.machoRestJabas < 0
                      ? 'text-rose-400'
                      : av.vivo.machoRestJabas === 0
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                  }`}
                >
                  {fmtInt(av.vivo.machoRestJabas)}
                  <span className="ml-1 text-[11px] font-normal text-slate-400">j.</span>
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                Despachado: <strong className="text-white">{fmtInt(av.vivo.machoDespJabas)} j.</strong>
              </p>
              <ProgressBar done={av.vivo.machoDespJabas} total={av.vivo.machoProgJabas} color="sky" />
            </div>

            {/* Vivo Hembra */}
            <div className="rounded-xl border border-slate-800 bg-[#090e1a] p-3">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase">
                <span className="text-pink-300">Hembra Vivo</span>
                <span className="text-slate-400">{fmtInt(av.vivo.hembraProgJabas)} j.</span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-mono text-[11px] text-slate-400">Quedan:</span>
                <span
                  className={`font-mono text-2xl font-extrabold ${
                    av.vivo.hembraRestJabas < 0
                      ? 'text-rose-400'
                      : av.vivo.hembraRestJabas === 0
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                  }`}
                >
                  {fmtInt(av.vivo.hembraRestJabas)}
                  <span className="ml-1 text-[11px] font-normal text-slate-400">j.</span>
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                Despachado: <strong className="text-white">{fmtInt(av.vivo.hembraDespJabas)} j.</strong>
              </p>
              <ProgressBar done={av.vivo.hembraDespJabas} total={av.vivo.hembraProgJabas} color="pink" />
            </div>
          </div>
        </div>

        {/* BENEFICIADO BLOCK (UNIDADES) */}
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/[0.06] p-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              <Layers className="h-4 w-4" />
              Pollo Beneficiado (Unidades)
            </span>
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-emerald-200">
              Quedan {fmtInt(av.beneficiado.totalRestUnd)} / {fmtInt(av.beneficiado.totalProgUnd)} und.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Beneficiado Macho */}
            <div className="rounded-xl border border-slate-800 bg-[#090e1a] p-3">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase">
                <span className="text-sky-300">Macho Benef.</span>
                <span className="text-slate-400">
                  {fmtInt(av.beneficiado.machoProgUnd)} u. ({av.beneficiado.machoJabasAsignadas}j)
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-mono text-[11px] text-slate-400">Quedan:</span>
                <span
                  className={`font-mono text-2xl font-extrabold ${
                    av.beneficiado.machoRestUnd < 0
                      ? 'text-rose-400'
                      : av.beneficiado.machoRestUnd === 0
                        ? 'text-emerald-400'
                        : 'text-emerald-300'
                  }`}
                >
                  {fmtInt(av.beneficiado.machoRestUnd)}
                  <span className="ml-1 text-[11px] font-normal text-slate-400">und</span>
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                Despachado: <strong className="text-white">{fmtInt(av.beneficiado.machoDespUnd)} und.</strong>
              </p>
              <ProgressBar
                done={av.beneficiado.machoDespUnd}
                total={av.beneficiado.machoProgUnd}
                color="emerald"
              />
            </div>

            {/* Beneficiado Hembra */}
            <div className="rounded-xl border border-slate-800 bg-[#090e1a] p-3">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase">
                <span className="text-pink-300">Hembra Benef.</span>
                <span className="text-slate-400">
                  {fmtInt(av.beneficiado.hembraProgUnd)} u. ({av.beneficiado.hembraJabasAsignadas}j)
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-mono text-[11px] text-slate-400">Quedan:</span>
                <span
                  className={`font-mono text-2xl font-extrabold ${
                    av.beneficiado.hembraRestUnd < 0
                      ? 'text-rose-400'
                      : av.beneficiado.hembraRestUnd === 0
                        ? 'text-emerald-400'
                        : 'text-emerald-300'
                  }`}
                >
                  {fmtInt(av.beneficiado.hembraRestUnd)}
                  <span className="ml-1 text-[11px] font-normal text-slate-400">und</span>
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                Despachado: <strong className="text-white">{fmtInt(av.beneficiado.hembraDespUnd)} und.</strong>
              </p>
              <ProgressBar
                done={av.beneficiado.hembraDespUnd}
                total={av.beneficiado.hembraProgUnd}
                color="pink"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Cuadro Detallado: Inicial | Despachado | Diferencia (Queda) */}
      <div className="mt-3.5 overflow-x-auto rounded-xl border border-slate-800 bg-[#090e1a]">
        <table className="w-full text-left font-mono text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-[#0f172a] text-[10px] uppercase text-slate-400">
              <th className="px-3 py-2">Cuadro Detallado</th>
              <th className="px-3 py-2 text-right">Stock / Pedido</th>
              <th className="px-3 py-2 text-right">Despachado</th>
              <th className="px-3 py-2 text-right text-amber-300">Sobrante / Queda</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            <tr>
              <td className="px-3 py-2 font-sans font-bold text-amber-300">VIVO · Pollo Macho</td>
              <td className="px-3 py-2 text-right text-white">{fmtInt(av.vivo.machoProgJabas)} jabas</td>
              <td className="px-3 py-2 text-right text-slate-200">{fmtInt(av.vivo.machoDespJabas)} jabas</td>
              <td className={`px-3 py-2 text-right font-extrabold ${av.vivo.machoRestJabas < 0 ? 'text-rose-400' : 'text-amber-300'}`}>
                {fmtInt(av.vivo.machoRestJabas)} jabas
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-sans font-bold text-amber-200">VIVO · Pollo Hembra</td>
              <td className="px-3 py-2 text-right text-white">{fmtInt(av.vivo.hembraProgJabas)} jabas</td>
              <td className="px-3 py-2 text-right text-slate-200">{fmtInt(av.vivo.hembraDespJabas)} jabas</td>
              <td className={`px-3 py-2 text-right font-extrabold ${av.vivo.hembraRestJabas < 0 ? 'text-rose-400' : 'text-amber-300'}`}>
                {fmtInt(av.vivo.hembraRestJabas)} jabas
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-sans font-bold text-emerald-300">
                BENEFICIADO · Pollo Macho <span className="font-mono text-[10px] text-slate-400">({av.beneficiado.machoJabasAsignadas}j)</span>
              </td>
              <td className="px-3 py-2 text-right text-white">{fmtInt(av.beneficiado.machoProgUnd)} und.</td>
              <td className="px-3 py-2 text-right text-slate-200">{fmtInt(av.beneficiado.machoDespUnd)} und.</td>
              <td className={`px-3 py-2 text-right font-extrabold ${av.beneficiado.machoRestUnd < 0 ? 'text-rose-400' : 'text-emerald-300'}`}>
                {fmtInt(av.beneficiado.machoRestUnd)} und.
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-sans font-bold text-emerald-200">
                BENEFICIADO · Pollo Hembra <span className="font-mono text-[10px] text-slate-400">({av.beneficiado.hembraJabasAsignadas}j)</span>
              </td>
              <td className="px-3 py-2 text-right text-white">{fmtInt(av.beneficiado.hembraProgUnd)} und.</td>
              <td className="px-3 py-2 text-right text-slate-200">{fmtInt(av.beneficiado.hembraDespUnd)} und.</td>
              <td className={`px-3 py-2 text-right font-extrabold ${av.beneficiado.hembraRestUnd < 0 ? 'text-rose-400' : 'text-emerald-300'}`}>
                {fmtInt(av.beneficiado.hembraRestUnd)} und.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Desglose por cliente (ejemplo: Pedrito despachó 30 j. M Vivo y 10 j. H Vivo) */}
      {!compact && av.porCliente.length > 0 && (
        <div className="mt-3.5 rounded-xl border border-slate-800 bg-[#090e1a] p-3">
          <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <Users className="h-3.5 w-3.5 text-amber-400" />
            Despachos descontados por cliente ({av.porCliente.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {av.porCliente.map((c) => {
              const parts: string[] = [];
              if (c.vivoMachoJabas > 0) parts.push(`${fmtInt(c.vivoMachoJabas)} j. M Vivo`);
              if (c.vivoHembraJabas > 0) parts.push(`${fmtInt(c.vivoHembraJabas)} j. H Vivo`);
              if (c.benMachoUnd > 0) parts.push(`${fmtInt(c.benMachoUnd)} u. M Benef.`);
              if (c.benHembraUnd > 0) parts.push(`${fmtInt(c.benHembraUnd)} u. H Benef.`);
              return (
                <div
                  key={c.clienteNombre}
                  className="rounded-lg border border-slate-800 bg-[#101829] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="font-bold text-white">{c.clienteNombre}:</span>{' '}
                  <span className="font-mono text-amber-300">{parts.join(' · ')}</span>
                  {c.adicionalesCount > 0 && (
                    <span className="ml-1.5 rounded bg-violet-500/25 px-1 py-0.5 font-mono text-[9px] font-bold text-violet-200">
                      +{c.adicionalesCount} ADIC
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
