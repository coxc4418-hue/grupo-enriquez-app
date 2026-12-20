import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  computeBeneficiadoResumen,
  computeDevolucionesResumen,
  computeJabasContinuoPorDia,
  computeJabasSaldo,
  computeJornadaSobrante,
  computePedidoGlobalAvance,
  computePedidosResumen,
  computePesadasPorCamion,
  computePesadasPorCliente,
  computePesadasPorClienteCamion,
  computeStockSummary,
  extractHora,
} from '../src/utils/calculations';
import { buildEnriquezWorkbook } from '../src/utils/excelExport';
import {
  DEFAULT_CONFIG,
  type DevolucionItem,
  type JabaMovimiento,
  type Jornada,
  type PedidoItem,
  type PesadaItem,
  type StockIngreso,
} from '../src/types/enriquez';

async function runUnitAndFlowTests() {
  console.log('=== [1/2] PRUEBAS DE NEGOCIO Y FLUJO DE 0 A 100 (GRUPO ENRIQUEZ) ===');

  const jornada: Jornada = {
    id: 'j-test-01',
    codigo: '20261202-040000',
    fechaInicio: '2026/12/02 04:00:00',
    fechaFin: null,
    fechaRegistro: '2026/12/02',
    sedeId: 'sede-lima',
    sedeNombre: 'Planta Central Lima',
    pesadorUid: 'uid-pesador-01',
    pesadorNombre: 'Pesador 01',
    estado: 'A',
    creadoMs: Date.now(),
  };

  // 1. Stock de ingreso (Vivo Macho, Vivo Hembra, Beneficiado)
  const stocks: StockIngreso[] = [
    {
      id: 'st-1',
      jornadaId: jornada.id,
      origenId: 'cam-1',
      origenPlaca: 'APH-879',
      modalidad: 'VIVO',
      producto: 'MACHO',
      avesPorJaba: 7,
      jabas: 20,
      aves: 140,
      pesoBruto: 540,
      pesadorNombre: 'Pesador 01',
      creadoEn: '02/12 04:05:00',
      creadoMs: 1,
    },
    {
      id: 'st-2',
      jornadaId: jornada.id,
      origenId: 'cam-1',
      origenPlaca: 'APH-879',
      modalidad: 'VIVO',
      producto: 'HEMBRA',
      avesPorJaba: 9,
      jabas: 15,
      aves: 135,
      pesoBruto: 435,
      pesadorNombre: 'Pesador 01',
      creadoEn: '02/12 04:06:00',
      creadoMs: 2,
    },
    {
      id: 'st-3',
      jornadaId: jornada.id,
      origenId: 'cam-ben',
      origenPlaca: 'BENEFICIADO-01',
      modalidad: 'BENEFICIADO',
      producto: 'MACHO',
      avesPorJaba: 10,
      jabas: 10,
      aves: 100,
      pesoBruto: 265,
      pesadorNombre: 'Pesador 01',
      creadoEn: '02/12 04:10:00',
      creadoMs: 3,
    },
  ];

  // 2. Pedidos (Programación Nocturna vs Venta Adicional en Planta)
  const pedidos: PedidoItem[] = [
    {
      id: 'ped-1',
      jornadaId: jornada.id,
      clienteId: 'cli-1',
      clienteNombre: 'Pollería El Dorado',
      modalidad: 'BENEFICIADO',
      tipoPedido: 'PROGRAMADO',
      producto: 'MACHO',
      jabas: 5,
      pesadorNombre: 'Administrador General',
      creadoEn: '01/12 22:30:00',
      creadoMs: 10,
    },
    {
      id: 'ped-2',
      jornadaId: jornada.id,
      clienteId: 'cli-1',
      clienteNombre: 'Pollería El Dorado',
      modalidad: 'BENEFICIADO',
      tipoPedido: 'ADICIONAL',
      producto: 'MACHO',
      jabas: 2,
      pesadorNombre: 'Pesador 01',
      creadoEn: '02/12 05:15:00',
      creadoMs: 11,
    },
    {
      id: 'ped-3',
      jornadaId: jornada.id,
      clienteId: 'cli-2',
      clienteNombre: 'Mercado Santa Anita - Puesto 12',
      modalidad: 'VIVO',
      tipoPedido: 'PROGRAMADO',
      producto: 'MACHO',
      jabas: 5,
      pesadorNombre: 'Administrador General',
      creadoEn: '01/12 22:35:00',
      creadoMs: 12,
    },
  ];

  // 3. Pesadas (Vivo: Neto = Bruto - Tara; Beneficiado: Final = (Bruto - Tara) + aves * 0.200)
  const pesadas: PesadaItem[] = [
    {
      id: 'pes-1',
      jornadaId: jornada.id,
      clienteId: 'cli-2',
      clienteNombre: 'Mercado Santa Anita - Puesto 12',
      origenId: 'cam-1',
      origenPlaca: 'APH-879',
      modalidad: 'VIVO',
      esAdicional: false,
      producto: 'MACHO',
      jabas: 5,
      aves: 35,
      taraJaba: 7,
      taraTotal: 35, // 5 * 7
      pesoBruto: 135,
      pesoNetoBase: 100,
      aumentoPorPolloKg: 0,
      aumentoTotalKg: 0,
      pesoNeto: 100, // 135 - 35
      pesoPromedio: 100 / 35,
      pesadorUid: 'uid-pesador-01',
      pesadorNombre: 'Pesador 01',
      fechaHora: '02/12 04:30:00',
      creadoMs: 20,
    },
    {
      id: 'pes-2',
      jornadaId: jornada.id,
      clienteId: 'cli-1',
      clienteNombre: 'Pollería El Dorado',
      origenId: 'cam-ben',
      origenPlaca: 'BENEFICIADO-01',
      modalidad: 'BENEFICIADO',
      tipoBeneficiado: 'CARNE',
      esAdicional: false,
      producto: 'MACHO',
      jabas: 5,
      aves: 50,
      taraJaba: 2.5,
      taraTotal: 12.5, // 5 * 2.5
      pesoBruto: 122.5,
      pesoNetoBase: 110, // 122.5 - 12.5
      aumentoPorPolloKg: 0.2,
      aumentoTotalKg: 10, // 50 * 0.200
      pesoNeto: 120, // 110 + 10
      pesoPromedio: 120 / 50,
      pesadorUid: 'uid-pesador-01',
      pesadorNombre: 'Pesador 01',
      fechaHora: '02/12 04:45:00',
      creadoMs: 21,
    },
    {
      id: 'pes-3',
      jornadaId: jornada.id,
      clienteId: 'cli-1',
      clienteNombre: 'Pollería El Dorado',
      origenId: 'cam-ben',
      origenPlaca: 'BENEFICIADO-01',
      modalidad: 'BENEFICIADO',
      tipoBeneficiado: 'LIMPIO',
      esAdicional: true,
      producto: 'MACHO',
      jabas: 2,
      aves: 20,
      taraJaba: 2.5,
      taraTotal: 5,
      pesoBruto: 49,
      pesoNetoBase: 44,
      aumentoPorPolloKg: 0, // Pollo Limpio NO lleva aumento de 200g
      aumentoTotalKg: 0,
      pesoNeto: 44, // 49 - 5 (sin aumento)
      pesoPromedio: 44 / 20,
      pesadorUid: 'uid-pesador-01',
      pesadorNombre: 'Pesador 01',
      fechaHora: '02/12 05:20:00',
      creadoMs: 22,
    },
  ];

  // 4. Devoluciones (1 por unidades + 1 por kg directos de partes dañadas)
  const devoluciones: DevolucionItem[] = [
    {
      id: 'dev-1',
      jornadaId: jornada.id,
      clienteId: 'cli-2',
      clienteNombre: 'Mercado Santa Anita - Puesto 12',
      origenId: 'cam-1',
      origenPlaca: 'APH-879',
      modalidad: 'VIVO',
      producto: 'MACHO',
      jabas: 0,
      aves: 2,
      taraJaba: 0,
      taraTotal: 0,
      pesoBruto: 5.6,
      pesoNeto: 5.6,
      motivo: 'Pollo Muerto',
      detalle: '2 pollos ahogados en traslado',
      pesadorNombre: 'Pesador 01',
      fechaHora: '02/12 05:30:00',
      creadoMs: 30,
    },
    {
      id: 'dev-2',
      jornadaId: jornada.id,
      clienteId: 'cli-1',
      clienteNombre: 'Pollería El Dorado',
      origenId: 'cam-ben',
      origenPlaca: 'BENEFICIADO-01',
      modalidad: 'BENEFICIADO',
      producto: 'MACHO',
      jabas: 0,
      aves: 0,
      taraJaba: 0,
      taraTotal: 0,
      pesoBruto: 2.5,
      pesoNeto: 2.5,
      motivo: 'Parte Malograda (Pechos / Presas)',
      detalle: '2.5 kg de pechos golpeados',
      pesadorNombre: 'Pesador 01',
      fechaHora: '02/12 05:40:00',
      creadoMs: 31,
    },
  ];

  // 5. Movimientos de Jabas
  const jabasMovs: JabaMovimiento[] = [
    {
      id: 'jm-1',
      jornadaId: jornada.id,
      clienteId: 'cli-1',
      clienteNombre: 'Pollería El Dorado',
      tipo: 'DEVUELTA',
      cantidad: 4,
      observacion: 'Retorno de jabas limpias',
      pesadorNombre: 'Pesador 01',
      fechaHora: '02/12 06:00:00',
      creadoMs: 40,
    },
  ];

  // Assertions
  const stockSum = computeStockSummary(stocks, pesadas);
  assert.equal(stockSum.ingreso.totalJabas, 45, 'Ingreso total jabas debe ser 45');
  assert.equal(stockSum.ingreso.totalAves, 375, 'Ingreso total aves debe ser 375');
  assert.equal(stockSum.despacho.totalJabas, 12, 'Despacho total jabas debe ser 12');
  assert.equal(stockSum.despacho.totalAves, 105, 'Despacho total aves debe ser 105');
  assert.equal(stockSum.sobrante.totalJabas, 33, 'Sobrante jabas debe ser 33');
  console.log('  [OK] Stock Ingreso / Despacho / Sobrante');

  const pedSum = computePedidosResumen(pedidos);
  assert.equal(pedSum.totalProg, 10, 'Pedidos programados debe ser 10 jabas');
  assert.equal(pedSum.totalAdic, 2, 'Pedidos adicionales debe ser 2 jabas');
  assert.equal(pedSum.totalJabas, 12, 'Pedidos total debe ser 12 jabas');
  console.log('  [OK] Pedidos Programado vs Adicional');

  const pesCli = computePesadasPorCliente(pesadas);
  assert.equal(Number(pesCli.total.pesoNeto.toFixed(2)), 264.0, 'Peso final total debe ser 264.00 kg (100 Vivo + 120 Carne + 44 Limpio)');
  assert.equal(Number(pesCli.total.aumentoKg.toFixed(2)), 10.0, 'Aumento beneficiado total debe ser +10.00 kg (solo Pollo Carne)');
  console.log('  [OK] Pesadas por Cliente (Vivo + Beneficiado Carne +200g + Beneficiado Limpio 0g)');

  const pesCliCam = computePesadasPorClienteCamion(pesadas);
  assert.equal(pesCliCam.length, 2, 'Debe haber 2 filas cliente-camion');
  const pesCam = computePesadasPorCamion(pesadas, devoluciones);
  assert.equal(pesCam.length, 2, 'Debe haber 2 camiones');
  console.log('  [OK] Consolidado por Cliente-Camión y Camión');

  const benSum = computeBeneficiadoResumen(pesadas, devoluciones);
  assert.equal(benSum.total.pollos, 70, 'Beneficiado total pollos = 70');
  assert.equal(benSum.total.pollosCarne, 50, 'Beneficiado Pollo Carne = 50');
  assert.equal(benSum.total.pollosLimpio, 20, 'Beneficiado Pollo Limpio = 20');
  assert.equal(Number(benSum.total.aumentoKg.toFixed(2)), 10.0, 'Beneficiado aumento = 10 kg (solo Pollo Carne)');
  assert.equal(Number(benSum.total.devolucionesKg.toFixed(2)), 2.5, 'Beneficiado devoluciones = 2.5 kg');
  assert.equal(Number(benSum.total.pesoFinalCobrar.toFixed(2)), 161.5, 'Beneficiado cobrable = 164 - 2.5 = 161.5 kg');
  console.log('  [OK] Liquidación Pollo Beneficiado (Carne +200g, Limpio 0g − devoluciones kg)');

  const devSum = computeDevolucionesResumen(devoluciones);
  assert.equal(devSum.totalAves, 2, 'Devoluciones total aves = 2');
  assert.equal(Number(devSum.totalPesoNeto.toFixed(2)), 8.1, 'Devoluciones peso neto = 8.1 kg');
  console.log('  [OK] Devoluciones por unidades y por kg directos');

  const jabasSaldo = computeJabasSaldo(pesadas, jabasMovs);
  const dorado = jabasSaldo.find((j) => j.clienteNombre === 'Pollería El Dorado');
  assert.ok(dorado, 'Debe existir saldo de jabas para Pollería El Dorado');
  assert.equal(dorado.entregadasDespacho, 7, 'Pollería El Dorado recibió 7 jabas por despacho');
  assert.equal(dorado.devueltas, 4, 'Pollería El Dorado devolvió 4 jabas');
  assert.equal(dorado.saldo, 3, 'Saldo pendiente Pollería El Dorado = 3 jabas');
  console.log('  [OK] Control y saldo de Jabas por cliente');

  // 6. Caso exacto de Andreeu: Pedido Global (Vivo Jabas -> Beneficiado Unidades + Descuento en vivo)
  const jornadaGlobal: Jornada = {
    ...jornada,
    pedidoGlobal: {
      totalJabasMacho: 300,
      totalJabasHembra: 100,
      vivoJabasMacho: 100,
      vivoJabasHembra: 50,
      avesPorJabaMacho: 7,
      avesPorJabaHembra: 9,
      actualizadoEn: '2026/12/15 20:00:00',
      actualizadoPor: 'Administrador General',
    },
  };
  const pesadasAndreeu: PesadaItem[] = [
    {
      id: 'pa-1',
      jornadaId: jornada.id,
      clienteId: 'cli-pedrito',
      clienteNombre: 'Pedrito',
      origenId: 'ori-1',
      origenPlaca: 'PLANTA',
      modalidad: 'VIVO',
      esAdicional: false,
      producto: 'MACHO',
      jabas: 30,
      aves: 210,
      taraJaba: 7,
      taraTotal: 210,
      pesoBruto: 840,
      pesoNeto: 630,
      pesoPromedio: 3,
      pesadorUid: 'u1',
      pesadorNombre: 'Pesador 01',
      fechaHora: '15/12 06:15:22',
      creadoMs: 100,
    },
    {
      id: 'pa-2',
      jornadaId: jornada.id,
      clienteId: 'cli-pedrito',
      clienteNombre: 'Pedrito',
      origenId: 'ori-1',
      origenPlaca: 'PLANTA',
      modalidad: 'VIVO',
      esAdicional: false,
      producto: 'HEMBRA',
      jabas: 10,
      aves: 90,
      taraJaba: 7,
      taraTotal: 70,
      pesoBruto: 290,
      pesoNeto: 220,
      pesoPromedio: 2.444,
      pesadorUid: 'u1',
      pesadorNombre: 'Pesador 01',
      fechaHora: '15/12 06:22:10',
      creadoMs: 200,
    },
    {
      id: 'pa-3',
      jornadaId: jornada.id,
      clienteId: 'cli-maria',
      clienteNombre: 'Avícola María',
      origenId: 'ori-1',
      origenPlaca: 'PLANTA',
      modalidad: 'BENEFICIADO',
      esAdicional: true,
      producto: 'MACHO',
      jabas: 20,
      aves: 140,
      taraJaba: 2.5,
      taraTotal: 50,
      pesoBruto: 430,
      pesoNetoBase: 380,
      aumentoPorPolloKg: 0.2,
      aumentoTotalKg: 28,
      pesoNeto: 408,
      pesoPromedio: 2.914,
      pesadorUid: 'u1',
      pesadorNombre: 'Pesador 01',
      fechaHora: '15/12 06:40:05',
      creadoMs: 300,
    },
    {
      id: 'pa-4',
      jornadaId: jornada.id,
      clienteId: 'cli-maria',
      clienteNombre: 'Avícola María',
      origenId: 'ori-1',
      origenPlaca: 'PLANTA',
      modalidad: 'BENEFICIADO',
      esAdicional: false,
      producto: 'HEMBRA',
      jabas: 5,
      aves: 45,
      taraJaba: 2.5,
      taraTotal: 12.5,
      pesoBruto: 120,
      pesoNetoBase: 107.5,
      aumentoPorPolloKg: 0.2,
      aumentoTotalKg: 9,
      pesoNeto: 116.5,
      pesoPromedio: 2.589,
      pesadorUid: 'u1',
      pesadorNombre: 'Pesador 01',
      fechaHora: '15/12 06:48:33',
      creadoMs: 400,
    },
  ];
  const avG = computePedidoGlobalAvance(jornadaGlobal, pesadasAndreeu, DEFAULT_CONFIG);
  assert.equal(avG.configured, true, 'Pedido Global debe estar configurado');
  assert.equal(avG.vivo.machoProgJabas, 100, 'Vivo Macho programado = 100 jabas');
  assert.equal(avG.vivo.hembraProgJabas, 50, 'Vivo Hembra programado = 50 jabas');
  assert.equal(avG.beneficiado.machoProgUnd, 1400, 'Beneficiado Macho = (300-100)*7 = 1400 und');
  assert.equal(avG.beneficiado.hembraProgUnd, 450, 'Beneficiado Hembra = (100-50)*9 = 450 und');
  assert.equal(avG.vivo.machoDespJabas, 30, 'Pedrito despachó 30 jabas Macho Vivo');
  assert.equal(avG.vivo.machoRestJabas, 70, 'Quedan 70 jabas Macho Vivo');
  assert.equal(avG.vivo.hembraDespJabas, 10, 'Pedrito despachó 10 jabas Hembra Vivo');
  assert.equal(avG.vivo.hembraRestJabas, 40, 'Quedan 40 jabas Hembra Vivo');
  assert.equal(avG.beneficiado.machoDespUnd, 140, 'Despachado Beneficiado Macho = 140 und');
  assert.equal(avG.beneficiado.machoRestUnd, 1260, 'Quedan 1260 und Beneficiado Macho');
  assert.equal(avG.beneficiado.hembraDespUnd, 45, 'Despachado Beneficiado Hembra = 45 und');
  assert.equal(avG.beneficiado.hembraRestUnd, 405, 'Quedan 405 und Beneficiado Hembra');
  assert.equal(extractHora('15/12 06:15:22'), '06:15:22', 'extractHora debe extraer HH:mm:ss exacto');
  console.log('  [OK] Pedido Global (300M/100H -> 100M/50H Vivo + 1400M/450H Benef. -> descuentos en vivo exactos)');

  // 6c. Sobrante del día anterior -> Apertura del día siguiente (Stock + Pedido Global)
  const sobPrev = computeJornadaSobrante(jornadaGlobal, stocks, pesadasAndreeu, DEFAULT_CONFIG);
  assert.equal(sobPrev.vivoMachoJabas, 70, 'Sobrante Vivo Macho = 70 jabas');
  assert.equal(sobPrev.vivoHembraJabas, 40, 'Sobrante Vivo Hembra = 40 jabas');
  assert.equal(sobPrev.benMachoUnd, 1260, 'Sobrante Beneficiado Macho = 1260 und');
  assert.equal(sobPrev.benHembraUnd, 405, 'Sobrante Beneficiado Hembra = 405 und');
  const stocksConApertura: StockIngreso[] = [
    ...stocks,
    {
      id: 'st-ap-1',
      jornadaId: jornada.id,
      origenId: 'ori-apertura',
      origenPlaca: 'APERTURA',
      modalidad: 'VIVO',
      tipoIngreso: 'APERTURA',
      producto: 'MACHO',
      avesPorJaba: 7,
      jabas: 12,
      aves: 84,
      pesoBruto: 0,
      pesadorNombre: 'Admin',
      creadoEn: '02/12 04:00:00',
      creadoMs: 0,
    },
  ];
  const stApSum = computeStockSummary(stocksConApertura, pesadas);
  assert.equal(stApSum.apertura.totalJabas, 12, 'Apertura separada = 12 jabas');
  assert.equal(stApSum.stockDia.totalJabas, 45, 'Stock del día = 45 jabas');
  assert.equal(stApSum.ingreso.totalJabas, 57, 'Total disponible (Apertura + Stock Día) = 57 jabas');
  console.log('  [OK] Sobrante del día y Apertura del día siguiente (separación Apertura vs Stock Día exactos)');

  // 6d. Jabas Continuas (ejemplo exacto de Andreeu: LEVANO Día 1 vende 30, recojo 5 -> 25; Día 2 inicia en 25 incluso con jornada cerrada)
  const jDia1: Jornada = { ...jornada, id: 'j-d1', codigo: '20261219-040000', fechaRegistro: '2026/12/19', estado: 'C' };
  const jDia2: Jornada = { ...jornada, id: 'j-d2', codigo: '20261220-040000', fechaRegistro: '2026/12/20', estado: 'A' };
  const pesJabasTest: PesadaItem[] = [
    {
      ...pesadasAndreeu[0],
      id: 'pj-1',
      jornadaId: jDia1.id,
      clienteId: 'cli-lev',
      clienteNombre: 'LEVANO',
      esAdicional: false,
      jabas: 30,
    },
    {
      ...pesadasAndreeu[0],
      id: 'pj-2',
      jornadaId: jDia2.id,
      clienteId: 'cli-lev',
      clienteNombre: 'LEVANO',
      esAdicional: false,
      jabas: 10,
    },
    {
      ...pesadasAndreeu[0],
      id: 'pj-3',
      jornadaId: jDia2.id,
      clienteId: 'cli-lev',
      clienteNombre: 'LEVANO',
      esAdicional: true,
      jabas: 4,
    },
  ];
  const movsJabasTest: JabaMovimiento[] = [
    {
      id: 'jm-1',
      jornadaId: 'CONTINUO',
      fechaDia: '2026-12-19',
      clienteId: 'cli-lev',
      clienteNombre: 'LEVANO',
      tipo: 'DEVUELTA',
      cantidad: 5,
      observacion: 'Recojo día 1',
      pesadorNombre: 'Admin',
      fechaHora: '19/12 15:00:00',
      creadoMs: 1000,
    },
    {
      id: 'jm-2',
      jornadaId: 'CONTINUO',
      fechaDia: '2026-12-20',
      clienteId: 'cli-lev',
      clienteNombre: 'LEVANO',
      tipo: 'DEVUELTA',
      cantidad: 8,
      observacion: 'Recojo día 2',
      pesadorNombre: 'Admin',
      fechaHora: '20/12 16:00:00',
      creadoMs: 2000,
    },
  ];
  const kD1 = computeJabasContinuoPorDia('2026-12-19', pesJabasTest, movsJabasTest, [jDia1, jDia2]);
  const lev1 = kD1.rows.find((r) => r.clienteNombre === 'LEVANO');
  assert.ok(lev1, 'LEVANO debe aparecer en Día 1');
  assert.equal(lev1.stockInicial, 0);
  assert.equal(lev1.venta, 30);
  assert.equal(lev1.ventaExtra, 0);
  assert.equal(lev1.recojo, 5);
  assert.equal(lev1.stockFinal, 25);

  const kD2 = computeJabasContinuoPorDia('2026-12-20', pesJabasTest, movsJabasTest, [jDia1, jDia2]);
  const lev2 = kD2.rows.find((r) => r.clienteNombre === 'LEVANO');
  assert.ok(lev2, 'LEVANO debe continuar en Día 2 aunque Día 1 esté cerrado');
  assert.equal(lev2.stockInicial, 25, 'Stock Inicial Día 2 = Stock Final Día 1 (25)');
  assert.equal(lev2.venta, 10, 'Venta Día 2 = 10');
  assert.equal(lev2.ventaExtra, 4, 'Venta Extra Día 2 = 4');
  assert.equal(lev2.recojo, 8, 'Recojo Día 2 = 8');
  assert.equal(lev2.stockFinal, 31, 'Stock Final Día 2 = 25 + 10 + 4 - 8 = 31');
  console.log('  [OK] Kardex Continuo de Jabas (LEVANO Día 1: 0+30-5=25 -> Día 2: 25+10+4-8=31 independiente de jornada)');

  // 7. Exportación Excel 7 hojas (con Pedido Global y columna Hora explícita)
  const { workbook, fileName, summaryText } = buildEnriquezWorkbook({
    jornada: jornadaGlobal,
    config: DEFAULT_CONFIG,
    stocks,
    pedidos,
    pesadas: [...pesadas, ...pesadasAndreeu],
    devoluciones,
    jabasMovs,
  });
  assert.equal(workbook.SheetNames.length, 7, 'El Excel debe tener exactamente 7 hojas');
  assert.ok(fileName.startsWith('GrupoEnriquez_Jornada_'), 'Archivo Excel debe llevar nombre GrupoEnriquez');
  assert.ok(!/cartuja/i.test(fileName + summaryText), 'No debe existir ninguna mención a Cartuja en Excel/resumen');
  const pesSheetRows = XLSX.utils.sheet_to_json(workbook.Sheets['Detalle_Pesadas'], { header: 1 }) as string[][];
  assert.equal(pesSheetRows[0][2], 'Hora', 'Hoja Detalle_Pesadas debe tener columna explícita Hora');
  assert.equal(pesSheetRows[0][4], 'Presentación', 'Hoja Detalle_Pesadas debe incluir columna Presentación');
  assert.ok(pesSheetRows.some((r) => r[4] === 'POLLO CARNE'), 'Detalle_Pesadas debe reportar POLLO CARNE');
  assert.ok(pesSheetRows.some((r) => r[4] === 'POLLO LIMPIO'), 'Detalle_Pesadas debe reportar POLLO LIMPIO');
  assert.equal(pesSheetRows[pesSheetRows.length - 1][2], '06:48:33', 'Debe reportar la hora exacta en Detalle_Pesadas');
  const resSheetRows = XLSX.utils.sheet_to_json(workbook.Sheets['Resumen_Jornada'], { header: 1 }) as string[][];
  assert.ok(
    resSheetRows.some((r) => String(r[0] || '').includes('PEDIDO GLOBAL')),
    'Hoja Resumen_Jornada debe incluir bloque PEDIDO GLOBAL',
  );
  const buf = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' });
  assert.ok(buf.byteLength > 5000, 'Buffer XLSX generado válido');
  console.log(`  [OK] Excel 7 hojas generado con Pedido Global y Hora (${fileName}, ${buf.byteLength} bytes): ${workbook.SheetNames.join(', ')}`);
}

async function runLiveHttpTests() {
  console.log('\n=== [2/2] PRUEBAS EN VIVO DE PRODUCCIÓN (2 SITIOS FIREBASE HOSTING) ===');

  const urls = [
    { url: 'https://grupo-enriquez-pe.web.app/', label: 'Web Promocional Home', expect: ['Grupo Enriquez', 'Control Avícola', 'hero-animado.mp4'] },
    { url: 'https://grupo-enriquez-pe.web.app/styles.css', label: 'Web Promocional CSS', expect: ['--gold-500'] },
    { url: 'https://grupo-enriquez-pe.web.app/app.js', label: 'Web Promocional JS', expect: ['buildQuoteMessage'] },
    { url: 'https://grupo-enriquez-pe.web.app/assets/logo-emblema.png', label: 'Asset Emblema PNG', binary: true },
    { url: 'https://grupo-enriquez-pe.web.app/assets/hero-animado.mp4', label: 'Asset Video Animado HD', binary: true },
    { url: 'https://grupo-enriquez-pe.web.app/og-image.jpg', label: 'Web OG Image', binary: true },
    { url: 'https://app-grupo-enriquez.web.app/', label: 'App Operativa Home', expect: ['Grupo Enriquez', 'app-grupo-enriquez.web.app'] },
    { url: 'https://app-grupo-enriquez.web.app/admin', label: 'App Panel Admin Route', expect: ['Grupo Enriquez'] },
    { url: 'https://app-grupo-enriquez.web.app/manifest.webmanifest', label: 'PWA Manifest Planta', expect: ['Grupo Enriquez'] },
    { url: 'https://app-grupo-enriquez.web.app/manifest-admin.webmanifest', label: 'PWA Manifest Admin', expect: ['Enriquez Admin'] },
    { url: 'https://app-grupo-enriquez.web.app/sw.js', label: 'Service Worker v3.2.5', expect: ['grupo-enriquez-v3.2.5'] },
  ];

  for (const item of urls) {
    const res = await fetch(item.url);
    assert.equal(res.status, 200, `${item.label} devolvió HTTP ${res.status}`);
    if (item.binary) {
      const ab = await res.arrayBuffer();
      assert.ok(ab.byteLength > 1000, `${item.label} demasiado pequeño (${ab.byteLength} bytes)`);
      console.log(`  [OK] 200 ${item.label} (${Math.round(ab.byteLength / 1024)} KB)`);
    } else {
      const txt = await res.text();
      assert.ok(!/cartuja/i.test(txt), `${item.label} contiene referencia residual a Cartuja!`);
      for (const token of item.expect || []) {
        assert.ok(txt.includes(token), `${item.label} no contiene "${token}"`);
      }
      console.log(`  [OK] 200 ${item.label} (verificado sin Cartuja)`);
    }
  }
}

(async () => {
  try {
    await runUnitAndFlowTests();
    await runLiveHttpTests();
    console.log('\n============================================================');
    console.log(' TODAS LAS PRUEBAS DE 0 A 100 PASARON CON ÉXITO (100% OK)');
    console.log('============================================================');
  } catch (err) {
    console.error('\n[FALLO EN PRUEBAS]', err);
    process.exit(1);
  }
})();
