import * as XLSX from 'xlsx';
import type {
  AppConfig,
  Cliente,
  DevolucionItem,
  EliminacionAuditItem,
  JabaMovimiento,
  Jornada,
  PedidoItem,
  PesadaItem,
  StockIngreso,
} from '../types/enriquez';
import {
  computeBeneficiadoResumen,
  computeDevolucionesResumen,
  computeJabasContinuoPorDia,
  computePedidoGlobalAvance,
  computePedidosResumen,
  computePesadasPorCamion,
  computePesadasPorCliente,
  computePesadasPorClienteCamion,
  computeStockSummary,
  extractFecha,
  extractHora,
  modalidadLabel,
  modalidadOf,
  normalizeDateIso,
  tipoBeneficiadoOf,
  tipoIngresoStockOf,
  todayPeruIso,
} from './calculations';

export interface ExportBundleInput {
  jornada: Jornada;
  config: AppConfig;
  stocks: StockIngreso[];
  pedidos: PedidoItem[];
  pesadas: PesadaItem[];
  devoluciones: DevolucionItem[];
  jabasMovs: JabaMovimiento[];
  allJornadas?: Jornada[];
  allPesadas?: PesadaItem[];
  allJabasMovs?: JabaMovimiento[];
  clientes?: Cliente[];
  auditoriaEliminaciones?: EliminacionAuditItem[];
}

export function buildEnriquezWorkbook(input: ExportBundleInput): {
  workbook: XLSX.WorkBook;
  fileName: string;
  summaryText: string;
} {
  const {
    jornada,
    config,
    stocks,
    pedidos,
    pesadas,
    devoluciones,
    jabasMovs,
    allJornadas,
    allPesadas,
    allJabasMovs,
    clientes,
    auditoriaEliminaciones,
  } = input;
  const wb = XLSX.utils.book_new();

  const stockSum = computeStockSummary(stocks, pesadas);
  const pedGlobal = computePedidoGlobalAvance(jornada, pesadas, config);
  const pedSum = computePedidosResumen(pedidos);
  const pesCli = computePesadasPorCliente(pesadas);
  const pesCliCam = computePesadasPorClienteCamion(pesadas);
  const pesCam = computePesadasPorCamion(pesadas, devoluciones);
  const devSum = computeDevolucionesResumen(devoluciones);
  const benSum = computeBeneficiadoResumen(pesadas, devoluciones);
  const targetJabasIso = normalizeDateIso(jornada.fechaRegistro) || todayPeruIso();
  const jabasKardex = computeJabasContinuoPorDia(
    targetJabasIso,
    allPesadas || pesadas,
    allJabasMovs || jabasMovs,
    allJornadas || [jornada],
    clientes,
  );

  const pedidoGlobalRows: (string | number)[][] = pedGlobal.configured
    ? [
        ['0. PEDIDO GLOBAL DEL DÍA (VIVO EN JABAS + BENEFICIADO EN UNIDADES)'],
        ['Categoría', 'Producto', 'Total Ingresado', 'Programado', 'Despachado', 'Restante', 'Unidad'],
        [
          'POLLO VIVO',
          'Macho',
          `${pedGlobal.totalJabasMacho} j total`,
          pedGlobal.vivo.machoProgJabas,
          pedGlobal.vivo.machoDespJabas,
          pedGlobal.vivo.machoRestJabas,
          'Jabas',
        ],
        [
          'POLLO VIVO',
          'Hembra',
          `${pedGlobal.totalJabasHembra} j total`,
          pedGlobal.vivo.hembraProgJabas,
          pedGlobal.vivo.hembraDespJabas,
          pedGlobal.vivo.hembraRestJabas,
          'Jabas',
        ],
        [
          'POLLO BENEFICIADO',
          `Macho (${pedGlobal.beneficiado.machoJabasAsignadas}j × ${pedGlobal.avesPorJabaMacho})`,
          `${pedGlobal.beneficiado.machoJabasAsignadas} j`,
          pedGlobal.beneficiado.machoProgUnd,
          pedGlobal.beneficiado.machoDespUnd,
          pedGlobal.beneficiado.machoRestUnd,
          'Unidades',
        ],
        [
          'POLLO BENEFICIADO',
          `Hembra (${pedGlobal.beneficiado.hembraJabasAsignadas}j × ${pedGlobal.avesPorJabaHembra})`,
          `${pedGlobal.beneficiado.hembraJabasAsignadas} j`,
          pedGlobal.beneficiado.hembraProgUnd,
          pedGlobal.beneficiado.hembraDespUnd,
          pedGlobal.beneficiado.hembraRestUnd,
          'Unidades',
        ],
        [],
      ]
    : [];

  // SHEET 1: RESUMEN GENERAL (Pedido Global + Vivo + Beneficiado + Programado vs Adicional)
  const resumenRows: (string | number)[][] = [
    [config.empresa || 'Grupo Enriquez · Distribución de Aves'],
    ['Jornada', jornada.codigo, 'Sede', jornada.sedeNombre],
    ['Fecha Inicio', jornada.fechaInicio, 'Fecha Fin', jornada.fechaFin || 'EN CURSO'],
    ['Fecha Registro', jornada.fechaRegistro, 'Pesador', jornada.pesadorNombre],
    ['Estado', jornada.estado === 'A' ? 'ABIERTA (A)' : 'CERRADA (C)', 'Aumento Beneficiado', `+${Math.round((config.aumentoBeneficiadoPorPolloKg ?? 0.2) * 1000)}g Pollo Carne (Limpio 0g)`],
    [],
    ...pedidoGlobalRows,
    ['1. STOCKS AVES (JABAS Y AVES)'],
    ['Origen / Camión', 'Macho Jabas', 'Macho Aves', 'Hembra Jabas', 'Hembra Aves', 'Total Jabas', 'Total Aves'],
    ...stockSum.rows.map((r) => [
      r.origenPlaca,
      r.machoJabas,
      r.machoAves,
      r.hembraJabas,
      r.hembraAves,
      r.totalJabas,
      r.totalAves,
    ]),
    ['Total Ingreso', stockSum.ingreso.machoJabas, stockSum.ingreso.machoAves, stockSum.ingreso.hembraJabas, stockSum.ingreso.hembraAves, stockSum.ingreso.totalJabas, stockSum.ingreso.totalAves],
    ['Total Despacho', stockSum.despacho.machoJabas, stockSum.despacho.machoAves, stockSum.despacho.hembraJabas, stockSum.despacho.hembraAves, stockSum.despacho.totalJabas, stockSum.despacho.totalAves],
    ['Total Sobrante', stockSum.sobrante.machoJabas, stockSum.sobrante.machoAves, stockSum.sobrante.hembraJabas, stockSum.sobrante.hembraAves, stockSum.sobrante.totalJabas, stockSum.sobrante.totalAves],
    [],
    ['2. PEDIDOS POR CLIENTE (PROGRAMADO VS ADICIONAL)'],
    ['Cliente', 'Macho Prog.', 'Macho Adic.', 'Hembra Prog.', 'Hembra Adic.', 'Total Prog.', 'Total Adic.', 'Total Jabas'],
    ...pedSum.rows.map((r) => [
      r.clienteNombre,
      r.machoProg,
      r.machoAdic,
      r.hembraProg,
      r.hembraAdic,
      r.totalProg,
      r.totalAdic,
      r.totalJabas,
    ]),
    ['Total Pedidos', '', '', '', '', pedSum.totalProg, pedSum.totalAdic, pedSum.totalJabas],
    [],
    ['3. PESADAS POR CLIENTE (VIVO + BENEFICIADO)'],
    ['Cliente', 'Jabas', 'Aves/Und', 'P. Bruto (kg)', 'Tara (kg)', 'Neto Base (kg)', '+Aumento (kg)', 'P. Final (kg)', 'P. Prom (kg)'],
    ...pesCli.rows.map((r) => [
      r.clienteNombre,
      r.jabas,
      r.aves,
      Number(r.pesoBruto.toFixed(2)),
      Number(r.tara.toFixed(2)),
      Number(r.pesoNetoBase.toFixed(2)),
      Number(r.aumentoKg.toFixed(2)),
      Number(r.pesoNeto.toFixed(2)),
      Number(r.pesoProm.toFixed(3)),
    ]),
    [
      'Total Pesadas',
      pesCli.total.jabas,
      pesCli.total.aves,
      Number(pesCli.total.pesoBruto.toFixed(2)),
      Number(pesCli.total.tara.toFixed(2)),
      Number(pesCli.total.pesoNetoBase.toFixed(2)),
      Number(pesCli.total.aumentoKg.toFixed(2)),
      Number(pesCli.total.pesoNeto.toFixed(2)),
      Number(pesCli.total.pesoProm.toFixed(3)),
    ],
    [],
    ['4. PESADAS POR CLIENTE Y CAMIÓN'],
    ['Cliente', 'Camión', 'Modalidad', 'Jabas', 'Aves', 'P. Bruto (kg)', '+Aumento (kg)', 'P. Final (kg)', 'P. Prom'],
    ...pesCliCam.map((r) => [
      r.clienteNombre,
      r.origenPlaca,
      r.modalidad,
      r.jabas,
      r.aves,
      Number(r.pesoBruto.toFixed(2)),
      Number(r.aumentoKg.toFixed(2)),
      Number(r.pesoNeto.toFixed(2)),
      Number(r.pesoProm.toFixed(3)),
    ]),
    [],
    ['5. PESADAS POR CAMIÓN Y PRODUCTO'],
    ['Camión', 'Modalidad', 'Producto', 'Jabas', 'P. Final Pesado (kg)', 'Devolución (kg)', 'P. Neto Final (kg)'],
    ...pesCam.map((r) => [
      r.origenPlaca,
      r.modalidad,
      r.producto,
      r.jabas,
      Number(r.pesoNetoBruto.toFixed(2)),
      Number(r.devolNeto.toFixed(2)),
      Number(r.pesoNetoFinal.toFixed(2)),
    ]),
    [],
    ['6. DEVOLUCIONES / DESCUENTOS (UNIDADES O KG PRESAS/PECHOS)'],
    ['Cliente', 'Camión', 'Modalidad', 'Motivo', 'Detalle', 'Aves/Und', 'Descuento (kg)'],
    ...devSum.porCliente.map((r) => [
      r.clienteNombre,
      r.origenPlaca,
      r.modalidad,
      r.motivo,
      r.detalle,
      r.aves,
      Number(r.pesoNeto.toFixed(2)),
    ]),
    ['Total Devoluciones', '', '', '', '', devSum.totalAves, Number(devSum.totalPesoNeto.toFixed(2))],
  ];

  const wsResumen = XLSX.utils.aoa_to_sheet(resumenRows);
  wsResumen['!cols'] = [
    { wch: 26 },
    { wch: 15 },
    { wch: 14 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 13 },
  ];
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen_Jornada');

  // SHEET 2: BENEFICIADO RESUMEN (Pollo Carne +200g, Pollo Limpio 0g y Descuentos)
  const wsBen = XLSX.utils.aoa_to_sheet([
    ['RESUMEN POLLO BENEFICIADO (CARNE +200g · LIMPIO 0g − DESCUENTOS)'],
    ['Cliente', 'Jabas/Tinas', 'Pollos Carne', 'Pollos Limpio', 'Total Pollos', 'P. Bruto (kg)', 'Tara (kg)', 'Neto Base (kg)', '+Aumento Carne (kg)', 'SubTotal (kg)', 'Devoluciones (kg)', 'FINAL A COBRAR (kg)'],
    ...benSum.rows.map((r) => [
      r.clienteNombre,
      r.jabas,
      r.pollosCarne,
      r.pollosLimpio,
      r.pollos,
      Number(r.pesoBruto.toFixed(2)),
      Number(r.tara.toFixed(2)),
      Number(r.pesoNetoBase.toFixed(2)),
      Number(r.aumentoKg.toFixed(2)),
      Number(r.pesoConAumento.toFixed(2)),
      Number(r.devolucionesKg.toFixed(2)),
      Number(r.pesoFinalCobrar.toFixed(2)),
    ]),
    [
      'TOTAL BENEFICIADO',
      benSum.total.jabas,
      benSum.total.pollosCarne,
      benSum.total.pollosLimpio,
      benSum.total.pollos,
      Number(benSum.total.pesoBruto.toFixed(2)),
      Number(benSum.total.tara.toFixed(2)),
      Number(benSum.total.pesoNetoBase.toFixed(2)),
      Number(benSum.total.aumentoKg.toFixed(2)),
      Number(benSum.total.pesoConAumento.toFixed(2)),
      Number(benSum.total.devolucionesKg.toFixed(2)),
      Number(benSum.total.pesoFinalCobrar.toFixed(2)),
    ],
  ]);
  wsBen['!cols'] = Array(12).fill({ wch: 16 });
  XLSX.utils.book_append_sheet(wb, wsBen, 'Beneficiado_Resumen');

  // SHEET 3: DETALLE DE PESADAS (con Fecha, Hora y Presentación: Vivo / Pollo Carne / Pollo Limpio)
  const sortedPesadas = [...pesadas].sort((a, b) => a.creadoMs - b.creadoMs);
  const wsPesadas = XLSX.utils.aoa_to_sheet([
    ['N°', 'Fecha', 'Hora', 'Modalidad', 'Presentación', 'Tipo', 'Cliente', 'Camión/Origen', 'Producto', 'Jabas', 'Aves/Und', 'P. Bruto (kg)', 'Tara (kg)', 'Neto Base (kg)', '+Aumento (kg)', 'P. Final (kg)', 'P. Prom (kg)', 'Pesador'],
    ...sortedPesadas.map((p, idx) => {
      const mod = modalidadOf(p);
      const tipoBen = tipoBeneficiadoOf(p);
      const aum = tipoBen === 'LIMPIO' ? 0 : (p.aumentoTotalKg ?? 0);
      const base = p.pesoNetoBase ?? Math.max(0, p.pesoNeto - aum);
      const pres = mod === 'BENEFICIADO' ? (tipoBen === 'LIMPIO' ? 'POLLO LIMPIO' : 'POLLO CARNE') : 'POLLO VIVO';
      return [
        String(idx + 1).padStart(2, '0'),
        extractFecha(p.fechaHora),
        extractHora(p.fechaHora),
        mod,
        pres,
        p.esAdicional ? 'ADICIONAL' : 'PROGRAMADO',
        p.clienteNombre,
        p.origenPlaca,
        p.producto === 'MACHO' ? 'POLLO MACHO' : 'POLLO HEMBRA',
        p.jabas,
        p.aves,
        Number(p.pesoBruto.toFixed(2)),
        Number(p.taraTotal.toFixed(2)),
        Number(base.toFixed(2)),
        Number(aum.toFixed(2)),
        Number(p.pesoNeto.toFixed(2)),
        Number(p.pesoPromedio.toFixed(3)),
        p.pesadorNombre,
      ];
    }),
  ]);
  wsPesadas['!cols'] = [
    { wch: 6 },
    { wch: 10 },
    { wch: 11 },
    { wch: 13 },
    { wch: 14 },
    { wch: 13 },
    { wch: 24 },
    { wch: 14 },
    { wch: 14 },
    { wch: 8 },
    { wch: 10 },
    { wch: 13 },
    { wch: 10 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 12 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPesadas, 'Detalle_Pesadas');

  // SHEET 4: STOCK INGRESOS (APERTURA VS STOCK DEL DÍA + SOBRANTE)
  const wsStock = XLSX.utils.aoa_to_sheet([
    ['Fecha', 'Hora', 'Tipo', 'Modalidad', 'Camión/Origen', 'Producto', 'Aves/Jaba', 'Jabas', 'Aves', 'Peso Bruto (kg)', 'Pesador'],
    ...stocks.map((s) => [
      extractFecha(s.creadoEn),
      extractHora(s.creadoEn),
      tipoIngresoStockOf(s) === 'APERTURA' ? 'APERTURA (SOBRANTE ANT.)' : 'STOCK DEL DÍA',
      modalidadOf(s),
      s.origenPlaca,
      s.producto === 'MACHO' ? 'POLLO MACHO' : 'POLLO HEMBRA',
      s.avesPorJaba,
      s.jabas,
      s.aves,
      Number((s.pesoBruto || 0).toFixed(2)),
      s.pesadorNombre,
    ]),
    [],
    ['RESUMEN STOCK DEL DÍA', '', '', '', '', 'Macho Jabas', 'Hembra Jabas', 'Total Jabas', 'Total Aves'],
    ['Apertura (Sobrante Ant.)', '', '', '', '', stockSum.apertura.machoJabas, stockSum.apertura.hembraJabas, stockSum.apertura.totalJabas, stockSum.apertura.totalAves],
    ['Stock Nuevo del Día', '', '', '', '', stockSum.stockDia.machoJabas, stockSum.stockDia.hembraJabas, stockSum.stockDia.totalJabas, stockSum.stockDia.totalAves],
    ['Total Disponible', '', '', '', '', stockSum.ingreso.machoJabas, stockSum.ingreso.hembraJabas, stockSum.ingreso.totalJabas, stockSum.ingreso.totalAves],
    ['Total Despachado', '', '', '', '', stockSum.despacho.machoJabas, stockSum.despacho.hembraJabas, stockSum.despacho.totalJabas, stockSum.despacho.totalAves],
    ['SOBRANTE DEL DÍA', '', '', '', '', stockSum.sobrante.machoJabas, stockSum.sobrante.hembraJabas, stockSum.sobrante.totalJabas, stockSum.sobrante.totalAves],
  ]);
  XLSX.utils.book_append_sheet(wb, wsStock, 'Stock_Ingresos');

  // SHEET 5: PEDIDOS (PROGRAMADO VS ADICIONAL)
  const wsPedidos = XLSX.utils.aoa_to_sheet([
    ['Fecha', 'Hora', 'Modalidad', 'Tipo Pedido', 'Cliente', 'Producto', 'Jabas Pedidas', 'Registrado Por'],
    ...pedidos.map((p) => [
      extractFecha(p.creadoEn),
      extractHora(p.creadoEn),
      modalidadOf(p),
      p.tipoPedido === 'ADICIONAL' ? 'ADICIONAL' : 'PROGRAMADO',
      p.clienteNombre,
      p.producto === 'MACHO' ? 'POLLO MACHO' : 'POLLO HEMBRA',
      p.jabas,
      p.pesadorNombre,
    ]),
  ]);
  XLSX.utils.book_append_sheet(wb, wsPedidos, 'Pedidos');

  // SHEET 6: DEVOLUCIONES / DESCUENTOS (con Fecha y Hora explícitas)
  const sortedDevs = [...devoluciones].sort((a, b) => a.creadoMs - b.creadoMs);
  const wsDev = XLSX.utils.aoa_to_sheet([
    ['Fecha', 'Hora', 'Modalidad', 'Cliente', 'Camión', 'Producto', 'Motivo', 'Detalle', 'Jabas', 'Aves/Und', 'P. Bruto', 'Tara', 'Descuento Neto (kg)', 'Pesador'],
    ...sortedDevs.map((d) => [
      extractFecha(d.fechaHora),
      extractHora(d.fechaHora),
      modalidadOf(d),
      d.clienteNombre,
      d.origenPlaca,
      d.producto === 'MACHO' ? 'POLLO MACHO' : 'POLLO HEMBRA',
      d.motivo,
      d.detalle || '',
      d.jabas,
      d.aves,
      Number(d.pesoBruto.toFixed(2)),
      Number(d.taraTotal.toFixed(2)),
      Number(d.pesoNeto.toFixed(2)),
      d.pesadorNombre,
    ]),
  ]);
  XLSX.utils.book_append_sheet(wb, wsDev, 'Devoluciones');

  // SHEET 7: CONTROL CONTINUO DE JABAS (STOCK INICIAL - VENTA - VENTA EXTRA - RECOJO - STOCK FINAL)
  const wsJabas = XLSX.utils.aoa_to_sheet([
    [`CONTROL CONTINUO DE JABAS · FECHA ${jabasKardex.fechaDia}`],
    ['Cliente', 'Stock Inicial', 'Venta', 'Venta Extra', 'Recojo', 'Stock Final'],
    ...jabasKardex.rows.map((j) => [
      j.clienteNombre,
      j.stockInicial,
      j.venta,
      j.ventaExtra,
      j.recojo,
      j.stockFinal,
    ]),
    [
      'TOTALES',
      jabasKardex.totals.stockInicial,
      jabasKardex.totals.venta,
      jabasKardex.totals.ventaExtra,
      jabasKardex.totals.recojo,
      jabasKardex.totals.stockFinal,
    ],
  ]);
  wsJabas['!cols'] = [{ wch: 26 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsJabas, 'Control_Jabas');

  // SHEET 8 (SOLO ADMIN cuando existan registros eliminados): AUDITORÍA SILENCIOSA
  if (auditoriaEliminaciones && auditoriaEliminaciones.length > 0) {
    const wsAud = XLSX.utils.aoa_to_sheet([
      ['Hora Borrado', 'Hora Original', 'Eliminado Por', 'Rol', 'Tipo', 'Modalidad', 'Adicional', 'Cliente', 'Producto', 'Jabas', 'Aves/Und', 'P. Bruto (kg)', 'Tara (kg)', 'P. Final (kg)', 'Motivo/Detalle'],
      ...auditoriaEliminaciones.map((a) => [
        a.eliminadoFechaHora,
        a.fechaHoraOriginal,
        a.eliminadoPorNombre,
        a.eliminadoPorRol.toUpperCase(),
        a.tipoRegistro,
        modalidadLabel(a),
        a.esAdicional ? 'SI' : 'NO',
        a.clienteNombre,
        a.producto,
        a.jabas,
        a.aves,
        Number(a.pesoBruto.toFixed(2)),
        Number(a.taraTotal.toFixed(2)),
        Number(a.pesoNeto.toFixed(2)),
        a.motivo ? `${a.motivo}${a.detalle ? ` - ${a.detalle}` : ''}` : '',
      ]),
    ]);
    XLSX.utils.book_append_sheet(wb, wsAud, 'Auditoria_Borrados');
  }

  const safeCode = jornada.codigo.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `GrupoEnriquez_Jornada_${safeCode}.xlsx`;

  const summaryText = [
    `REPORTE DETALLADO DE JORNADA - ${config.empresa || 'Grupo Enriquez · Distribución de Aves'}`,
    `Jornada: ${jornada.codigo} (${jornada.estado === 'A' ? 'ABIERTA' : 'CERRADA'})`,
    `Sede: ${jornada.sedeNombre} | Pesador: ${jornada.pesadorNombre}`,
    `Fecha: ${jornada.fechaRegistro} | Inicio: ${jornada.fechaInicio}`,
    `----------------------------------------`,
    `STOCK INGRESO: ${stockSum.ingreso.totalJabas} jabas / ${stockSum.ingreso.totalAves} aves`,
    `PEDIDOS: ${pedSum.totalProg} jabas programadas + ${pedSum.totalAdic} adicionales = ${pedSum.totalJabas} total`,
    `DESPACHO TOTAL: ${stockSum.despacho.totalJabas} jabas / ${stockSum.despacho.totalAves} aves`,
    `PESO FINAL TOTAL: ${pesCli.total.pesoNeto.toFixed(2)} kg (Aumento Beneficiado: +${pesCli.total.aumentoKg.toFixed(2)} kg)`,
    `BENEFICIADO COBRABLE: ${benSum.total.pesoFinalCobrar.toFixed(2)} kg (${benSum.total.pollos} pollos)`,
    `DEVOLUCIONES / DESCUENTOS: ${devSum.totalAves} und / ${devSum.totalPesoNeto.toFixed(2)} kg`,
    `----------------------------------------`,
    `Adjunto archivo Excel detallado (${fileName}) con las 7 hojas completas.`,
  ].join('\n');

  return { workbook: wb, fileName, summaryText };
}

export function downloadEnriquezExcel(input: ExportBundleInput): { fileName: string; file: File; summaryText: string } {
  const { workbook, fileName, summaryText } = buildEnriquezWorkbook(input);
  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const file = new File([blob], fileName, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  return { fileName, file, summaryText };
}

export async function exportAndSendExcelByEmail(
  input: ExportBundleInput,
  targetEmail: string,
): Promise<{ method: 'share' | 'mailto'; fileName: string }> {
  const { fileName, file, summaryText } = downloadEnriquezExcel(input);

  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };
  if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({
        title: `Reporte Excel Grupo Enriquez · Jornada ${input.jornada.codigo}`,
        text: `Enviar a: ${targetEmail || 'correo de administración'}\n\n${summaryText}`,
        files: [file],
      });
      return { method: 'share', fileName };
    } catch {
      // Fall through to mailto if user cancelled share sheet
    }
  }

  const subject = encodeURIComponent(
    `Reporte Excel Grupo Enriquez - Jornada ${input.jornada.codigo} (${input.jornada.sedeNombre})`,
  );
  const body = encodeURIComponent(summaryText);
  window.location.href = `mailto:${encodeURIComponent(targetEmail.trim())}?subject=${subject}&body=${body}`;
  return { method: 'mailto', fileName };
}
