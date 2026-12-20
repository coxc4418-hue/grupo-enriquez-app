import { useState } from 'react';
import {
  AlertTriangle,
  Bird,
  Clock,
  Download,
  FileSpreadsheet,
  Mail,
  Package,
  Scale,
  Truck,
} from 'lucide-react';
import type {
  AppConfig,
  DevolucionItem,
  JabaMovimiento,
  Jornada,
  ModalidadPollo,
  PedidoItem,
  PesadaItem,
  StockIngreso,
} from '../types/enriquez';
import {
  computeBeneficiadoResumen,
  computeDevolucionesResumen,
  computePedidosResumen,
  computePesadasPorCamion,
  computePesadasPorCliente,
  computePesadasPorClienteCamion,
  computeStockSummary,
  extractHora,
  fmtInt,
  fmtNum,
  modalidadLabel,
  modalidadOf,
  tipoBeneficiadoOf,
} from '../utils/calculations';
import { PedidoGlobalBoard } from './PedidoGlobalBoard';

interface JornadaResumenViewProps {
  jornada: Jornada | null;
  config: AppConfig;
  isAdmin?: boolean;
  stocks: StockIngreso[];
  pedidos: PedidoItem[];
  pesadas: PesadaItem[];
  devoluciones: DevolucionItem[];
  jabasMovs: JabaMovimiento[];
  onGoJornadas: () => void;
  onGoAdminProgramacion?: () => void;
  onDownloadExcel: () => void;
  onSendExcelEmail: () => void;
}

export function JornadaResumenView({
  jornada,
  config,
  isAdmin = true,
  stocks,
  pedidos,
  pesadas,
  devoluciones,
  onGoJornadas,
  onGoAdminProgramacion,
  onDownloadExcel,
  onSendExcelEmail,
}: JornadaResumenViewProps) {
  const [modFilter, setModFilter] = useState<'TODOS' | ModalidadPollo>('TODOS');

  if (!jornada) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center">
        <Scale className="mx-auto h-12 w-12 text-amber-400/80" />
        <h2 className="mt-4 font-display text-xl font-extrabold text-white">
          No hay una jornada seleccionada ni abierta
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs text-slate-400">
          {isAdmin
            ? 'Para iniciar el control de stock, pedidos, pesadas y devoluciones, primero abre una nueva jornada operativa (o explora una jornada anterior).'
            : 'El Administrador aún no ha abierto una jornada. Apenas la abra, verás aquí el Pedido Global y el detalle en tiempo real.'}
        </p>
        {isAdmin && (
          <button
            type="button"
            onClick={onGoJornadas}
            className="mt-5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg hover:brightness-110"
          >
            Ir a Gestión de Jornadas
          </button>
        )}
      </div>
    );
  }

  const fStocks = modFilter === 'TODOS' ? stocks : stocks.filter((x) => modalidadOf(x) === modFilter);
  const fPedidos = modFilter === 'TODOS' ? pedidos : pedidos.filter((x) => modalidadOf(x) === modFilter);
  const fPesadas = modFilter === 'TODOS' ? pesadas : pesadas.filter((x) => modalidadOf(x) === modFilter);
  const fDevs = modFilter === 'TODOS' ? devoluciones : devoluciones.filter((x) => modalidadOf(x) === modFilter);

  const stockSum = computeStockSummary(fStocks, fPesadas);
  const pedSum = computePedidosResumen(fPedidos);
  const pesCli = computePesadasPorCliente(fPesadas);
  const pesCliCam = computePesadasPorClienteCamion(fPesadas);
  const pesCam = computePesadasPorCamion(fPesadas, fDevs);
  const devSum = computeDevolucionesResumen(fDevs);
  const benSum = computeBeneficiadoResumen(pesadas, devoluciones);

  return (
    <section className="space-y-5">
      {/* Header Banner + 1-Click Excel Email Export */}
      <div className="glass-panel relative overflow-hidden rounded-2xl p-5">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-rose-500 to-emerald-400" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                  jornada.estado === 'A'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    jornada.estado === 'A' ? 'animate-pulse bg-emerald-400' : 'bg-slate-400'
                  }`}
                />
                {jornada.estado === 'A' ? 'JORNADA ABIERTA (A)' : 'JORNADA CERRADA (C)'}
              </span>
              <span className="font-mono text-xs font-bold text-amber-400">{jornada.codigo}</span>
            </div>
            <div className="flex items-center gap-3">
              <img
                src="/logo-grupo-enriquez.png"
                alt="Grupo Enriquez"
                className="h-12 w-12 shrink-0 rounded-xl border border-amber-400/45 shadow"
              />
              <div>
                <h1 className="font-display text-xl font-extrabold text-white sm:text-2xl">
                  {config.empresa} · Sede {jornada.sedeNombre}
                </h1>
                <p className="font-mono text-[11px] text-slate-400">
                  Inicio: <strong className="text-slate-200">{jornada.fechaInicio}</strong>
                  {jornada.fechaFin ? (
                    <>
                      {' '}
                      · Fin: <strong className="text-slate-200">{jornada.fechaFin}</strong>
                    </>
                  ) : null}{' '}
                  · Pesador: <strong className="text-amber-300">{jornada.pesadorNombre}</strong>
                </p>
              </div>
            </div>
          </div>

          {/* 1-Button Export & Send Excel to Email + Modalidad Filter */}
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onDownloadExcel}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
              >
                <Download className="h-4 w-4" />
                Descargar Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={onSendExcelEmail}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110"
              >
                <Mail className="h-4 w-4" />
                Enviar Excel al Correo
              </button>
            </div>
            <div className="grid grid-cols-3 rounded-xl border border-slate-800 bg-[#090d16] p-0.5 text-[11px] font-extrabold">
              {(['TODOS', 'BENEFICIADO', 'VIVO'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModFilter(m)}
                  className={`rounded-lg px-2.5 py-1.5 transition ${
                    modFilter === m
                      ? m === 'BENEFICIADO'
                        ? 'bg-emerald-500 text-slate-950'
                        : m === 'VIVO'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-200 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m === 'TODOS' ? 'Todo' : m === 'BENEFICIADO' ? 'Beneficiado' : 'Vivo'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3.5">
            <div className="flex items-center justify-between text-sky-400">
              <span className="font-mono text-[10px] uppercase text-slate-400">Stock Ingreso</span>
              <Truck className="h-4 w-4" />
            </div>
            <p className="mt-1 font-mono text-xl font-bold text-white">
              {fmtInt(stockSum.ingreso.totalJabas)}{' '}
              <span className="text-xs font-normal text-slate-400">jabas</span>
            </p>
            <p className="font-mono text-[11px] text-sky-300">
              {fmtInt(stockSum.ingreso.totalAves)} aves ingresadas
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3.5">
            <div className="flex items-center justify-between text-emerald-400">
              <span className="font-mono text-[10px] uppercase text-slate-400">Despacho Neto</span>
              <Scale className="h-4 w-4" />
            </div>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-400">
              {fmtNum(pesCli.total.pesoNeto, 1)}{' '}
              <span className="text-xs font-normal text-slate-400">kg</span>
            </p>
            <p className="font-mono text-[11px] text-slate-300">
              {fmtInt(pesCli.total.jabas)} jabas · Prom {fmtNum(pesCli.total.pesoProm, 3)} kg/ave
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3.5">
            <div className="flex items-center justify-between text-amber-400">
              <span className="font-mono text-[10px] uppercase text-slate-400">Total Sobrante</span>
              <Package className="h-4 w-4" />
            </div>
            <p
              className={`mt-1 font-mono text-xl font-bold ${
                stockSum.sobrante.totalJabas < 0 ? 'text-rose-400' : 'text-amber-400'
              }`}
            >
              {fmtInt(stockSum.sobrante.totalJabas)}{' '}
              <span className="text-xs font-normal text-slate-400">jabas</span>
            </p>
            <p className="font-mono text-[11px] text-slate-300">
              {fmtInt(stockSum.sobrante.totalAves)} aves en piso
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3.5">
            <div className="flex items-center justify-between text-rose-400">
              <span className="font-mono text-[10px] uppercase text-slate-400">Devoluciones</span>
              <AlertTriangle className="h-4 w-4" />
            </div>
            <p className="mt-1 font-mono text-xl font-bold text-rose-400">
              {fmtNum(devSum.totalPesoNeto, 1)}{' '}
              <span className="text-xs font-normal text-slate-400">kg</span>
            </p>
            <p className="font-mono text-[11px] text-slate-300">
              {fmtInt(devSum.totalAves)} aves devueltas
            </p>
          </div>
        </div>
      </div>

      {/* TABLERO CENTRAL DEL PEDIDO GLOBAL (VIVO JABAS + BENEFICIADO UNIDADES) */}
      <PedidoGlobalBoard
        jornada={jornada}
        pesadas={pesadas}
        config={config}
        isAdmin={isAdmin}
        onConfigureClick={onGoAdminProgramacion}
      />

      {/* DETALLE CRONOLÓGICO DE PESADAS CON HORA EXACTA */}
      {fPesadas.length > 0 && (
        <div className="glass-panel min-w-0 overflow-hidden rounded-2xl border border-amber-400/25">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#131b2c] px-4 py-3">
            <h2 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-amber-300 sm:text-sm">
              <Clock className="h-4 w-4" />
              Detalle de Pesadas con Hora ({fPesadas.length})
            </h2>
            <span className="font-mono text-[10px] text-slate-400">Hora oficial Perú (HH:mm:ss)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                  <th className="px-3 py-2 text-amber-300">Hora</th>
                  <th className="px-3 py-2">Cliente</th>
                  <th className="px-3 py-2">Modalidad</th>
                  <th className="px-3 py-2">Prod.</th>
                  <th className="px-3 py-2 text-right">Jabas</th>
                  <th className="px-3 py-2 text-right">Und.</th>
                  <th className="px-3 py-2 text-right">Bruto</th>
                  <th className="px-3 py-2 text-right text-emerald-400">P. Final</th>
                  <th className="px-3 py-2">Pesador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {[...fPesadas]
                  .sort((a, b) => b.creadoMs - a.creadoMs)
                  .map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/30">
                      <td className="whitespace-nowrap px-3 py-2 font-bold text-amber-300">
                        {extractHora(p.fechaHora)}
                      </td>
                      <td className="px-3 py-2 font-sans font-semibold text-white">
                        {p.clienteNombre}
                        {p.esAdicional && (
                          <span className="ml-1.5 rounded bg-violet-500/25 px-1.5 py-0.5 font-mono text-[9px] font-bold text-violet-200">
                            ADIC.
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            tipoBeneficiadoOf(p) === 'LIMPIO'
                              ? 'bg-cyan-500/20 text-cyan-300'
                              : modalidadOf(p) === 'BENEFICIADO'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {modalidadLabel(p)}
                        </span>
                      </td>
                      <td className={`px-3 py-2 font-bold ${p.producto === 'MACHO' ? 'text-sky-300' : 'text-pink-300'}`}>
                        {p.producto}
                      </td>
                      <td className="px-3 py-2 text-right">{fmtInt(p.jabas)}</td>
                      <td className="px-3 py-2 text-right">{fmtInt(p.aves)}</td>
                      <td className="px-3 py-2 text-right text-slate-300">{fmtNum(p.pesoBruto, 1)}</td>
                      <td className="px-3 py-2 text-right font-bold text-emerald-400">
                        {fmtNum(p.pesoNeto, 1)} kg
                      </td>
                      <td className="px-3 py-2 font-sans text-slate-400">{p.pesadorNombre}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BENEFICIADO DEDICATED SUMMARY (Tara + Aumento 200g/pollo - Descuentos) */}
      {benSum.rows.length > 0 && modFilter !== 'VIVO' && (
        <div className="glass-panel min-w-0 overflow-hidden rounded-2xl border border-emerald-500/30">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-emerald-950/35 px-4 py-3">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-emerald-300 sm:text-sm">
              Resumen Pollo Beneficiado (Carne +{Math.round((config.aumentoBeneficiadoPorPolloKg ?? 0.2) * 1000)}g · Limpio 0g − Descuentos)
            </h2>
            <span className="font-mono text-[10px] font-bold text-emerald-200">
              FINAL: {fmtNum(benSum.total.pesoFinalCobrar, 1)} kg
            </span>
          </div>
          <div className="divide-y divide-slate-800/70 sm:hidden">
            {benSum.rows.map((r) => (
              <div key={r.clienteNombre} className="space-y-1 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-white">{r.clienteNombre}</span>
                  <span className="font-mono text-sm font-extrabold text-emerald-400">
                    {fmtNum(r.pesoFinalCobrar, 1)} kg
                  </span>
                </div>
                <p className="font-mono text-[10px] text-slate-400">
                  {r.pollosCarne} carne · {r.pollosLimpio} limpio · Base {fmtNum(r.pesoNetoBase, 1)} + Aum {fmtNum(r.aumentoKg, 1)}
                  {r.devolucionesKg > 0 ? ` − Dev ${fmtNum(r.devolucionesKg, 1)}` : ''}
                </p>
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                  <th className="px-4 py-2">Cliente</th>
                  <th className="px-3 py-2 text-right text-emerald-300">Carne</th>
                  <th className="px-3 py-2 text-right text-cyan-300">Limpio</th>
                  <th className="px-3 py-2 text-right">Neto Base</th>
                  <th className="px-3 py-2 text-right text-amber-300">+Aumento</th>
                  <th className="px-3 py-2 text-right text-rose-300">−Devol.</th>
                  <th className="px-4 py-2 text-right text-emerald-400">Final Cobrar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {benSum.rows.map((r) => (
                  <tr key={r.clienteNombre}>
                    <td className="px-4 py-2 font-sans font-semibold text-white">{r.clienteNombre}</td>
                    <td className="px-3 py-2 text-right text-emerald-200">{fmtInt(r.pollosCarne)}</td>
                    <td className="px-3 py-2 text-right text-cyan-200">{fmtInt(r.pollosLimpio)}</td>
                    <td className="px-3 py-2 text-right text-slate-300">{fmtNum(r.pesoNetoBase, 1)}</td>
                    <td className="px-3 py-2 text-right text-amber-300">+{fmtNum(r.aumentoKg, 1)}</td>
                    <td className="px-3 py-2 text-right text-rose-300">−{fmtNum(r.devolucionesKg, 1)}</td>
                    <td className="px-4 py-2 text-right font-bold text-emerald-400">{fmtNum(r.pesoFinalCobrar, 1)} kg</td>
                  </tr>
                ))}
                <tr className="bg-emerald-500/15 font-extrabold text-white">
                  <td className="px-4 py-2">TOTAL BENEFICIADO</td>
                  <td className="px-3 py-2 text-right text-emerald-200">{fmtInt(benSum.total.pollosCarne)}</td>
                  <td className="px-3 py-2 text-right text-cyan-200">{fmtInt(benSum.total.pollosLimpio)}</td>
                  <td className="px-3 py-2 text-right">{fmtNum(benSum.total.pesoNetoBase, 1)}</td>
                  <td className="px-3 py-2 text-right text-amber-300">+{fmtNum(benSum.total.aumentoKg, 1)}</td>
                  <td className="px-3 py-2 text-right text-rose-300">−{fmtNum(benSum.total.devolucionesKg, 1)}</td>
                  <td className="px-4 py-2 text-right text-emerald-300">{fmtNum(benSum.total.pesoFinalCobrar, 1)} kg</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TABLE 1: STOCKS POLLO (Mobile vertical cards < sm | Full table sm+) */}
      <div className="glass-panel min-w-0 overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-[#131b2c] px-4 py-3">
          <h2 className="flex min-w-0 items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-amber-300 sm:text-sm">
            <Bird className="h-4 w-4 shrink-0" />
            <span className="truncate">Stocks Pollo (Ingreso · Despacho · Sobrante)</span>
          </h2>
          <span className="hidden shrink-0 font-mono text-[10px] text-slate-400 sm:inline">POR CAMIÓN / ORIGEN</span>
        </div>

        {/* Mobile Cards (< sm): ZERO horizontal scroll */}
        <div className="divide-y divide-slate-800/70 sm:hidden">
          {stockSum.rows.length === 0 ? (
            <p className="px-4 py-5 text-center text-xs text-slate-500">
              Sin ingresos de stock registrados en esta jornada.
            </p>
          ) : (
            stockSum.rows.map((r) => (
              <div key={r.origenPlaca} className="space-y-2 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-extrabold text-white">{r.origenPlaca}</span>
                  <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                    {fmtInt(r.totalJabas)} j · {fmtInt(r.totalAves)} aves
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <div className="rounded-lg bg-[#0b101b] px-2.5 py-1.5">
                    <span className="block text-[9px] uppercase text-sky-400">Macho</span>
                    <span className="font-bold text-slate-100">{fmtInt(r.machoJabas)} j / {fmtInt(r.machoAves)} a</span>
                  </div>
                  <div className="rounded-lg bg-[#0b101b] px-2.5 py-1.5">
                    <span className="block text-[9px] uppercase text-pink-400">Hembra</span>
                    <span className="font-bold text-slate-100">{fmtInt(r.hembraJabas)} j / {fmtInt(r.hembraAves)} a</span>
                  </div>
                </div>
              </div>
            ))
          )}
          <div className="grid grid-cols-3 gap-1.5 bg-[#0c1220] p-3 text-center font-mono text-[11px]">
            <div className="rounded-lg bg-sky-500/10 p-2">
              <span className="block text-[9px] uppercase text-sky-300">Ingreso</span>
              <span className="font-bold text-white">{fmtInt(stockSum.ingreso.totalJabas)} j</span>
              <span className="block text-[10px] text-sky-200">{fmtInt(stockSum.ingreso.totalAves)} a</span>
            </div>
            <div className="rounded-lg bg-emerald-500/10 p-2">
              <span className="block text-[9px] uppercase text-emerald-300">Despacho</span>
              <span className="font-bold text-white">{fmtInt(stockSum.despacho.totalJabas)} j</span>
              <span className="block text-[10px] text-emerald-200">{fmtInt(stockSum.despacho.totalAves)} a</span>
            </div>
            <div className="rounded-lg bg-amber-500/15 p-2">
              <span className="block text-[9px] uppercase text-amber-300">Sobrante</span>
              <span className="font-bold text-amber-300">{fmtInt(stockSum.sobrante.totalJabas)} j</span>
              <span className="block text-[10px] text-amber-200">{fmtInt(stockSum.sobrante.totalAves)} a</span>
            </div>
          </div>
        </div>

        {/* Tablet & Desktop Table (sm+) */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                <th className="px-4 py-2.5">Origen / Placa</th>
                <th className="px-3 py-2.5 text-right text-sky-400">Macho Jabas</th>
                <th className="px-3 py-2.5 text-right text-sky-400">Macho Aves</th>
                <th className="px-3 py-2.5 text-right text-pink-400">Hembra Jabas</th>
                <th className="px-3 py-2.5 text-right text-pink-400">Hembra Aves</th>
                <th className="px-3 py-2.5 text-right text-amber-300">Total Jabas</th>
                <th className="px-4 py-2.5 text-right text-amber-300">Total Aves</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {stockSum.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center font-sans text-xs text-slate-500">
                    Sin ingresos de stock registrados en esta jornada.
                  </td>
                </tr>
              ) : (
                stockSum.rows.map((r) => (
                  <tr key={r.origenPlaca} className="hover:bg-slate-800/30">
                    <td className="px-4 py-2.5 font-bold text-white">{r.origenPlaca}</td>
                    <td className="px-3 py-2.5 text-right text-slate-200">{fmtInt(r.machoJabas)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-300">{fmtInt(r.machoAves)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-200">{fmtInt(r.hembraJabas)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-300">{fmtInt(r.hembraAves)}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-amber-300">
                      {fmtInt(r.totalJabas)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-white">
                      {fmtInt(r.totalAves)}
                    </td>
                  </tr>
                ))
              )}
              {stockSum.apertura.totalJabas > 0 && (
                <>
                  <tr className="bg-violet-500/10 font-bold text-violet-200">
                    <td className="px-4 py-2">Subtotal Apertura (Sobrante Ant.)</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.apertura.machoJabas)}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.apertura.machoAves)}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.apertura.hembraJabas)}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.apertura.hembraAves)}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.apertura.totalJabas)}</td>
                    <td className="px-4 py-2 text-right">{fmtInt(stockSum.apertura.totalAves)}</td>
                  </tr>
                  <tr className="bg-sky-500/5 font-semibold text-sky-300">
                    <td className="px-4 py-2">Subtotal Stock del Día</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.stockDia.machoJabas)}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.stockDia.machoAves)}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.stockDia.hembraJabas)}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.stockDia.hembraAves)}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(stockSum.stockDia.totalJabas)}</td>
                    <td className="px-4 py-2 text-right">{fmtInt(stockSum.stockDia.totalAves)}</td>
                  </tr>
                </>
              )}
              <tr className="bg-sky-500/10 font-bold text-sky-200">
                <td className="px-4 py-2.5">Total Disponible (Apertura + Stock Día)</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.ingreso.machoJabas)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.ingreso.machoAves)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.ingreso.hembraJabas)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.ingreso.hembraAves)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.ingreso.totalJabas)}</td>
                <td className="px-4 py-2.5 text-right">{fmtInt(stockSum.ingreso.totalAves)}</td>
              </tr>
              <tr className="bg-emerald-500/10 font-bold text-emerald-200">
                <td className="px-4 py-2.5">Total Despacho</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.despacho.machoJabas)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.despacho.machoAves)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.despacho.hembraJabas)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.despacho.hembraAves)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.despacho.totalJabas)}</td>
                <td className="px-4 py-2.5 text-right">{fmtInt(stockSum.despacho.totalAves)}</td>
              </tr>
              <tr className="bg-amber-500/15 font-extrabold text-amber-300">
                <td className="px-4 py-2.5">Total Sobrante</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.sobrante.machoJabas)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.sobrante.machoAves)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.sobrante.hembraJabas)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.sobrante.hembraAves)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(stockSum.sobrante.totalJabas)}</td>
                <td className="px-4 py-2.5 text-right">{fmtInt(stockSum.sobrante.totalAves)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* GRID: PEDIDOS + PESADAS POR CAMION */}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {/* PEDIDOS */}
        <div className="glass-panel min-w-0 overflow-hidden rounded-2xl">
          <div className="border-b border-slate-800 bg-[#131b2c] px-4 py-3">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-sky-300 sm:text-sm">
              Pedidos (Programado + Adicional)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px] sm:text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                  <th className="px-2.5 py-2 sm:px-4">Cliente</th>
                  <th className="px-2 py-2 text-right text-sky-400 sm:px-3">Prog.</th>
                  <th className="px-2 py-2 text-right text-violet-300 sm:px-3">Adic.</th>
                  <th className="px-2.5 py-2 text-right text-amber-300 sm:px-4">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {pedSum.rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center font-sans text-xs text-slate-500">
                      Sin pedidos registrados.
                    </td>
                  </tr>
                ) : (
                  pedSum.rows.map((r) => (
                    <tr key={r.clienteNombre} className="hover:bg-slate-800/30">
                      <td className="px-2.5 py-2 font-sans font-semibold text-white sm:px-4">
                        {r.clienteNombre}
                        <span className="block font-mono text-[9px] text-slate-400">
                          {r.machoJabas}M · {r.hembraJabas}H
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right sm:px-3">{fmtInt(r.totalProg)}</td>
                      <td className="px-2 py-2 text-right font-bold text-violet-300 sm:px-3">
                        {r.totalAdic > 0 ? `+${fmtInt(r.totalAdic)}` : '0'}
                      </td>
                      <td className="px-2.5 py-2 text-right font-bold text-amber-300 sm:px-4">
                        {fmtInt(r.totalJabas)}
                      </td>
                    </tr>
                  ))
                )}
                <tr className="bg-slate-800/60 font-bold text-white">
                  <td className="px-2.5 py-2 sm:px-4">Total Pedidos</td>
                  <td className="px-2 py-2 text-right sm:px-3">{fmtInt(pedSum.totalProg)}</td>
                  <td className="px-2 py-2 text-right text-violet-300 sm:px-3">
                    {pedSum.totalAdic > 0 ? `+${fmtInt(pedSum.totalAdic)}` : '0'}
                  </td>
                  <td className="px-2.5 py-2 text-right text-amber-300 sm:px-4">
                    {fmtInt(pedSum.totalJabas)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* PESADAS POR CAMIÓN */}
        <div className="glass-panel min-w-0 overflow-hidden rounded-2xl">
          <div className="border-b border-slate-800 bg-[#131b2c] px-4 py-3">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-emerald-300 sm:text-sm">
              Pesadas por Camión y Producto
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px] sm:text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                  <th className="px-2.5 py-2 sm:px-4">Camión</th>
                  <th className="px-2 py-2 sm:px-3">Prod.</th>
                  <th className="px-2 py-2 text-right sm:px-3">Jab.</th>
                  <th className="px-2 py-2 text-right sm:px-3">Dev.</th>
                  <th className="px-2.5 py-2 text-right text-emerald-400 sm:px-4">Neto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {pesCam.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center font-sans text-xs text-slate-500">
                      Sin pesadas registradas.
                    </td>
                  </tr>
                ) : (
                  pesCam.map((r) => (
                    <tr key={`${r.origenPlaca}-${r.producto}`} className="hover:bg-slate-800/30">
                      <td className="px-4 py-2 font-bold text-white">{r.origenPlaca}</td>
                      <td className="px-3 py-2 font-sans text-slate-300">{r.producto}</td>
                      <td className="px-3 py-2 text-right">{fmtInt(r.jabas)}</td>
                      <td className="px-3 py-2 text-right text-rose-300">
                        {fmtNum(r.devolNeto, 1)}
                      </td>
                      <td className="px-4 py-2 text-right font-bold text-emerald-400">
                        {fmtNum(r.pesoNetoFinal, 1)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* TABLE: PESADAS POR CLIENTE (Mobile cards < sm | Full table sm+) */}
      <div className="glass-panel min-w-0 overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-[#131b2c] px-4 py-3">
          <h2 className="flex min-w-0 items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-emerald-300 sm:text-sm">
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            <span className="truncate">Pesadas por Cliente</span>
          </h2>
          <span className="shrink-0 font-mono text-[10px] text-slate-400">{pesadas.length} PESADAS</span>
        </div>

        {/* Mobile Cards (< sm) */}
        <div className="divide-y divide-slate-800/70 sm:hidden">
          {pesCli.rows.length === 0 ? (
            <p className="px-4 py-5 text-center text-xs text-slate-500">Sin pesadas en esta jornada.</p>
          ) : (
            pesCli.rows.map((r) => (
              <div key={r.clienteNombre} className="space-y-1.5 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-white">{r.clienteNombre}</span>
                  <span className="shrink-0 font-mono text-sm font-extrabold text-emerald-400">
                    {fmtNum(r.pesoNeto, 1)} kg
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[11px] text-slate-400">
                  <span>{fmtInt(r.jabas)} j / {fmtInt(r.aves)} aves</span>
                  <span>Bruto {fmtNum(r.pesoBruto, 1)}</span>
                  <span className="text-amber-300">Prom {fmtNum(r.pesoProm, 3)}</span>
                </div>
              </div>
            ))
          )}
          <div className="flex items-center justify-between bg-emerald-500/15 px-3.5 py-2.5 font-mono text-xs font-extrabold text-white">
            <span>TOTAL ({fmtInt(pesCli.total.jabas)} j · {fmtInt(pesCli.total.aves)} a)</span>
            <span className="text-emerald-300">{fmtNum(pesCli.total.pesoNeto, 1)} kg</span>
          </div>
        </div>

        {/* Tablet & Desktop Table (sm+) */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                <th className="px-4 py-2.5">Cliente</th>
                <th className="px-3 py-2.5 text-right">Jabas</th>
                <th className="px-3 py-2.5 text-right">Aves</th>
                <th className="px-3 py-2.5 text-right">P. Bruto</th>
                <th className="px-3 py-2.5 text-right">Tara</th>
                <th className="px-3 py-2.5 text-right text-emerald-400">P. Neto (kg)</th>
                <th className="px-4 py-2.5 text-right text-amber-300">P. Prom</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {pesCli.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center font-sans text-xs text-slate-500">
                    Sin pesadas en esta jornada.
                  </td>
                </tr>
              ) : (
                pesCli.rows.map((r) => (
                  <tr key={r.clienteNombre} className="hover:bg-slate-800/30">
                    <td className="px-4 py-2.5 font-sans font-semibold text-white">
                      {r.clienteNombre}
                    </td>
                    <td className="px-3 py-2.5 text-right">{fmtInt(r.jabas)}</td>
                    <td className="px-3 py-2.5 text-right">{fmtInt(r.aves)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-300">
                      {fmtNum(r.pesoBruto, 1)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-400">{fmtNum(r.tara, 1)}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-emerald-400">
                      {fmtNum(r.pesoNeto, 1)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-amber-300">
                      {fmtNum(r.pesoProm, 3)}
                    </td>
                  </tr>
                ))
              )}
              <tr className="bg-emerald-500/15 font-extrabold text-white">
                <td className="px-4 py-2.5">Total General</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(pesCli.total.jabas)}</td>
                <td className="px-3 py-2.5 text-right">{fmtInt(pesCli.total.aves)}</td>
                <td className="px-3 py-2.5 text-right">{fmtNum(pesCli.total.pesoBruto, 1)}</td>
                <td className="px-3 py-2.5 text-right">{fmtNum(pesCli.total.tara, 1)}</td>
                <td className="px-3 py-2.5 text-right text-emerald-300">
                  {fmtNum(pesCli.total.pesoNeto, 1)}
                </td>
                <td className="px-4 py-2.5 text-right text-amber-300">
                  {fmtNum(pesCli.total.pesoProm, 3)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* PESADAS POR CLIENTE Y CAMION + DEVOLUCIONES */}
      {pesCliCam.length > 0 && (
        <div className="glass-panel min-w-0 overflow-hidden rounded-2xl">
          <div className="border-b border-slate-800 bg-[#131b2c] px-4 py-3">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-200 sm:text-sm">
              Pesadas por Cliente y Camión
            </h2>
          </div>
          <div className="divide-y divide-slate-800/70 sm:hidden">
            {pesCliCam.map((r) => (
              <div key={`${r.clienteNombre}-${r.origenPlaca}`} className="flex items-center justify-between gap-2 p-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">{r.clienteNombre}</p>
                  <p className="font-mono text-[10px] text-slate-400">
                    <span className="text-amber-300">{r.origenPlaca}</span> · {fmtInt(r.jabas)}j / {fmtInt(r.aves)}a
                  </p>
                </div>
                <div className="shrink-0 text-right font-mono">
                  <p className="font-bold text-emerald-400">{fmtNum(r.pesoNeto, 1)} kg</p>
                  <p className="text-[10px] text-slate-400">Prom {fmtNum(r.pesoProm, 3)}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                  <th className="px-4 py-2">Cliente</th>
                  <th className="px-3 py-2">Camión</th>
                  <th className="px-3 py-2 text-right">Jabas</th>
                  <th className="px-3 py-2 text-right">Aves</th>
                  <th className="px-3 py-2 text-right">P. Bruto</th>
                  <th className="px-3 py-2 text-right text-emerald-400">P. Neto</th>
                  <th className="px-4 py-2 text-right">P. Prom</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {pesCliCam.map((r) => (
                  <tr key={`${r.clienteNombre}-${r.origenPlaca}`} className="hover:bg-slate-800/30">
                    <td className="px-4 py-2 font-sans font-semibold text-white">
                      {r.clienteNombre}
                    </td>
                    <td className="px-3 py-2 text-amber-300">{r.origenPlaca}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(r.jabas)}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(r.aves)}</td>
                    <td className="px-3 py-2 text-right text-slate-300">
                      {fmtNum(r.pesoBruto, 1)}
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-emerald-400">
                      {fmtNum(r.pesoNeto, 1)}
                    </td>
                    <td className="px-4 py-2 text-right text-slate-300">{fmtNum(r.pesoProm, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {devSum.porCliente.length > 0 && (
        <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="border-b border-slate-800 bg-[#131b2c] px-4 py-3">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-rose-300">
              Devoluciones por Cliente y Motivo
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                  <th className="px-4 py-2">Cliente</th>
                  <th className="px-3 py-2">Camión</th>
                  <th className="px-3 py-2">Motivo</th>
                  <th className="px-3 py-2 text-right">Aves</th>
                  <th className="px-4 py-2 text-right text-rose-400">P. Neto (kg)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {devSum.porCliente.map((r, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/30">
                    <td className="px-4 py-2 font-sans font-semibold text-white">
                      {r.clienteNombre}
                    </td>
                    <td className="px-3 py-2 text-amber-300">{r.origenPlaca}</td>
                    <td className="px-3 py-2 font-sans text-rose-200">{r.motivo}</td>
                    <td className="px-3 py-2 text-right">{fmtInt(r.aves)}</td>
                    <td className="px-4 py-2 text-right font-bold text-rose-400">
                      {fmtNum(r.pesoNeto, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* Corporate Footer Seal */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#0c1322]/90 px-4 py-3 text-xs text-slate-400">
        <div className="flex items-center gap-3">
          <img
            src="/logo-grupo-enriquez.png"
            alt="Grupo Enriquez"
            className="h-9 w-9 rounded-lg border border-amber-400/35"
          />
          <div>
            <p className="font-display text-sm font-extrabold text-white">
              Grupo Enriquez <span className="text-amber-400">· Distribución de Aves</span>
            </p>
            <p className="font-mono text-[10px] text-slate-500">
              Sistema dedicado de balanza, stock y despacho en tiempo real
            </p>
          </div>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-amber-400/80">
          Jornada {jornada.codigo} · {jornada.estado === 'A' ? 'EN VIVO' : 'CERRADA'}
        </span>
      </div>
    </section>
  );
}
