import type {
  AppConfig,
  Cliente,
  DevolucionItem,
  JabaMovimiento,
  Jornada,
  ModalidadPollo,
  PedidoGlobal,
  PedidoItem,
  PesadaItem,
  StockIngreso,
  TipoBeneficiado,
  TipoIngresoStock,
} from '../types/enriquez';

export function todayPeruIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

export function msToPeruIso(ms?: number): string {
  return todayPeruIso(ms ? new Date(ms) : new Date());
}

export function normalizeDateIso(raw?: string | null): string | null {
  if (!raw) return null;
  const clean = raw.trim().slice(0, 10).replace(/\//g, '-');
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : null;
}

export function getLastNDaysPeru(days = 3, baseDate: Date = new Date()): { iso: string; label: string; shortLabel: string }[] {
  const todayIso = todayPeruIso(baseDate);
  const [y, m, d] = todayIso.split('-').map(Number);
  const anchorUtc = Date.UTC(y, m - 1, d, 12, 0, 0);
  const out: { iso: string; label: string; shortLabel: string }[] = [];
  for (let i = 0; i < days; i++) {
    const dt = new Date(anchorUtc - i * 86400_000);
    const iso = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    const ddmm = `${String(dt.getUTCDate()).padStart(2, '0')}/${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    const rel = i === 0 ? 'Hoy' : i === 1 ? 'Ayer' : i === 2 ? 'Anteayer' : ddmm;
    out.push({ iso, label: `${rel} (${ddmm})`, shortLabel: rel });
  }
  return out;
}

export function tipoIngresoStockOf(item: { tipoIngreso?: TipoIngresoStock; origenPlaca?: string }): TipoIngresoStock {
  if (item.tipoIngreso === 'APERTURA') return 'APERTURA';
  if (!item.tipoIngreso && (item.origenPlaca || '').toUpperCase().includes('APERTURA')) return 'APERTURA';
  return 'STOCK_DIA';
}

export function extractHora(fechaHora?: string): string {
  if (!fechaHora) return '—';
  const parts = fechaHora.trim().split(/\s+/);
  return parts.length >= 2 ? parts[parts.length - 1] : fechaHora;
}

export function extractFecha(fechaHora?: string): string {
  if (!fechaHora) return '—';
  const parts = fechaHora.trim().split(/\s+/);
  return parts[0] || fechaHora;
}

export interface PedidoGlobalAvanceCliente {
  clienteNombre: string;
  vivoMachoJabas: number;
  vivoHembraJabas: number;
  benMachoUnd: number;
  benHembraUnd: number;
  adicionalesCount: number;
}

export interface PedidoGlobalAvance {
  configured: boolean;
  totalJabasMacho: number;
  totalJabasHembra: number;
  avesPorJabaMacho: number;
  avesPorJabaHembra: number;
  hasApertura: boolean;
  apertura: {
    vivoMachoJabas: number;
    vivoHembraJabas: number;
    benMachoJabas: number;
    benHembraJabas: number;
    benMachoUndExtra: number;
    benHembraUndExtra: number;
    origenCodigo?: string;
  };
  vivo: {
    machoProgJabas: number;
    machoDespJabas: number;
    machoRestJabas: number;
    hembraProgJabas: number;
    hembraDespJabas: number;
    hembraRestJabas: number;
    totalProgJabas: number;
    totalDespJabas: number;
    totalRestJabas: number;
  };
  beneficiado: {
    machoJabasAsignadas: number;
    hembraJabasAsignadas: number;
    machoProgUnd: number;
    machoDespUnd: number;
    machoRestUnd: number;
    hembraProgUnd: number;
    hembraDespUnd: number;
    hembraRestUnd: number;
    totalProgUnd: number;
    totalDespUnd: number;
    totalRestUnd: number;
  };
  porCliente: PedidoGlobalAvanceCliente[];
}

export function computePedidoGlobalAvance(
  jornada: Jornada | null | undefined,
  pesadas: PesadaItem[],
  config?: Pick<AppConfig, 'avesPorJabaMacho' | 'avesPorJabaHembra'>,
): PedidoGlobalAvance {
  const pg: PedidoGlobal | undefined = jornada?.pedidoGlobal;
  const avesM = pg?.avesPorJabaMacho || config?.avesPorJabaMacho || 7;
  const avesH = pg?.avesPorJabaHembra || config?.avesPorJabaHembra || 9;

  const totalJabasMacho = Math.max(0, pg?.totalJabasMacho ?? 0);
  const totalJabasHembra = Math.max(0, pg?.totalJabasHembra ?? 0);
  const vivoMachoProg = Math.min(totalJabasMacho, Math.max(0, pg?.vivoJabasMacho ?? 0));
  const vivoHembraProg = Math.min(totalJabasHembra, Math.max(0, pg?.vivoJabasHembra ?? 0));

  const benMachoJabas = Math.max(0, totalJabasMacho - vivoMachoProg);
  const benHembraJabas = Math.max(0, totalJabasHembra - vivoHembraProg);
  const aperturaBenMachoUndExtra = Math.max(0, Math.floor(pg?.aperturaBenMachoUndExtra ?? 0));
  const aperturaBenHembraUndExtra = Math.max(0, Math.floor(pg?.aperturaBenHembraUndExtra ?? 0));
  const benMachoProgUnd = benMachoJabas * avesM + aperturaBenMachoUndExtra;
  const benHembraProgUnd = benHembraJabas * avesH + aperturaBenHembraUndExtra;
  const aperturaVivoMacho = Math.max(0, Math.floor(pg?.aperturaVivoMacho ?? 0));
  const aperturaVivoHembra = Math.max(0, Math.floor(pg?.aperturaVivoHembra ?? 0));
  const aperturaBenMachoJabas = Math.max(0, Math.floor(pg?.aperturaBenMachoJabas ?? 0));
  const aperturaBenHembraJabas = Math.max(0, Math.floor(pg?.aperturaBenHembraJabas ?? 0));
  const hasApertura =
    aperturaVivoMacho > 0 ||
    aperturaVivoHembra > 0 ||
    aperturaBenMachoJabas > 0 ||
    aperturaBenHembraJabas > 0 ||
    aperturaBenMachoUndExtra > 0 ||
    aperturaBenHembraUndExtra > 0;

  let vivoMachoDesp = 0;
  let vivoHembraDesp = 0;
  let benMachoDespUnd = 0;
  let benHembraDespUnd = 0;

  const cliMap = new Map<string, PedidoGlobalAvanceCliente>();

  for (const p of pesadas) {
    const mod = modalidadOf(p);
    const cur = cliMap.get(p.clienteNombre) || {
      clienteNombre: p.clienteNombre,
      vivoMachoJabas: 0,
      vivoHembraJabas: 0,
      benMachoUnd: 0,
      benHembraUnd: 0,
      adicionalesCount: 0,
    };
    if (p.esAdicional) cur.adicionalesCount += 1;
    if (mod === 'VIVO') {
      if (p.producto === 'MACHO') {
        vivoMachoDesp += p.jabas;
        cur.vivoMachoJabas += p.jabas;
      } else {
        vivoHembraDesp += p.jabas;
        cur.vivoHembraJabas += p.jabas;
      }
    } else {
      if (p.producto === 'MACHO') {
        benMachoDespUnd += p.aves;
        cur.benMachoUnd += p.aves;
      } else {
        benHembraDespUnd += p.aves;
        cur.benHembraUnd += p.aves;
      }
    }
    cliMap.set(p.clienteNombre, cur);
  }

  return {
    configured: Boolean(
      pg &&
        (totalJabasMacho > 0 ||
          totalJabasHembra > 0 ||
          aperturaBenMachoUndExtra > 0 ||
          aperturaBenHembraUndExtra > 0),
    ),
    totalJabasMacho,
    totalJabasHembra,
    avesPorJabaMacho: avesM,
    avesPorJabaHembra: avesH,
    hasApertura,
    apertura: {
      vivoMachoJabas: aperturaVivoMacho,
      vivoHembraJabas: aperturaVivoHembra,
      benMachoJabas: aperturaBenMachoJabas,
      benHembraJabas: aperturaBenHembraJabas,
      benMachoUndExtra: aperturaBenMachoUndExtra,
      benHembraUndExtra: aperturaBenHembraUndExtra,
      origenCodigo: pg?.origenAperturaCodigo,
    },
    vivo: {
      machoProgJabas: vivoMachoProg,
      machoDespJabas: vivoMachoDesp,
      machoRestJabas: vivoMachoProg - vivoMachoDesp,
      hembraProgJabas: vivoHembraProg,
      hembraDespJabas: vivoHembraDesp,
      hembraRestJabas: vivoHembraProg - vivoHembraDesp,
      totalProgJabas: vivoMachoProg + vivoHembraProg,
      totalDespJabas: vivoMachoDesp + vivoHembraDesp,
      totalRestJabas: vivoMachoProg + vivoHembraProg - (vivoMachoDesp + vivoHembraDesp),
    },
    beneficiado: {
      machoJabasAsignadas: benMachoJabas,
      hembraJabasAsignadas: benHembraJabas,
      machoProgUnd: benMachoProgUnd,
      machoDespUnd: benMachoDespUnd,
      machoRestUnd: benMachoProgUnd - benMachoDespUnd,
      hembraProgUnd: benHembraProgUnd,
      hembraDespUnd: benHembraDespUnd,
      hembraRestUnd: benHembraProgUnd - benHembraDespUnd,
      totalProgUnd: benMachoProgUnd + benHembraProgUnd,
      totalDespUnd: benMachoDespUnd + benHembraDespUnd,
      totalRestUnd: benMachoProgUnd + benHembraProgUnd - (benMachoDespUnd + benHembraDespUnd),
    },
    porCliente: Array.from(cliMap.values()).sort((a, b) =>
      a.clienteNombre.localeCompare(b.clienteNombre),
    ),
  };
}

export function modalidadOf(item: { modalidad?: ModalidadPollo }): ModalidadPollo {
  return item.modalidad === 'BENEFICIADO' ? 'BENEFICIADO' : 'VIVO';
}

export function tipoBeneficiadoOf(item: {
  modalidad?: ModalidadPollo;
  tipoBeneficiado?: TipoBeneficiado;
}): TipoBeneficiado | undefined {
  if (modalidadOf(item) !== 'BENEFICIADO') return undefined;
  return item.tipoBeneficiado === 'LIMPIO' ? 'LIMPIO' : 'CARNE';
}

export function modalidadLabel(item: {
  modalidad?: ModalidadPollo;
  tipoBeneficiado?: TipoBeneficiado;
}): string {
  if (modalidadOf(item) !== 'BENEFICIADO') return 'VIVO';
  return item.tipoBeneficiado === 'LIMPIO' ? 'BENEF. LIMPIO' : 'BENEF. CARNE';
}

export interface StockOrigenRow {
  origenPlaca: string;
  machoJabas: number;
  machoAves: number;
  hembraJabas: number;
  hembraAves: number;
  totalJabas: number;
  totalAves: number;
}

export interface JornadaSobranteResumen {
  jornadaId: string;
  jornadaCodigo: string;
  fechaRegistro: string;
  sedeNombre: string;
  vivoMachoJabas: number;
  vivoHembraJabas: number;
  benMachoUnd: number;
  benHembraUnd: number;
  benMachoJabasEq: number;
  benMachoUndRest: number;
  benHembraJabasEq: number;
  benHembraUndRest: number;
  stockVivoMachoJabas: number;
  stockVivoHembraJabas: number;
  stockBenMachoJabas: number;
  stockBenHembraJabas: number;
  avesPorJabaMacho: number;
  avesPorJabaHembra: number;
  hasSobranteGlobal: boolean;
  hasSobranteStock: boolean;
  hasAnySobrante: boolean;
}

export function computeJornadaSobrante(
  jornada: Jornada,
  stocks: StockIngreso[],
  pesadas: PesadaItem[],
  config?: Pick<AppConfig, 'avesPorJabaMacho' | 'avesPorJabaHembra'>,
): JornadaSobranteResumen {
  const avesM = jornada.pedidoGlobal?.avesPorJabaMacho || config?.avesPorJabaMacho || 7;
  const avesH = jornada.pedidoGlobal?.avesPorJabaHembra || config?.avesPorJabaHembra || 9;

  const pgAv = computePedidoGlobalAvance(jornada, pesadas, config);
  const snap = jornada.sobranteCierre;

  // Sobrante por Stock físico (Vivo vs Beneficiado)
  const calcStockMod = (mod: ModalidadPollo) => {
    const sMod = stocks.filter((x) => modalidadOf(x) === mod);
    const pMod = pesadas.filter((x) => modalidadOf(x) === mod);
    const sum = computeStockSummary(sMod, pMod);
    return {
      machoJabas: Math.max(0, sum.sobrante.machoJabas),
      hembraJabas: Math.max(0, sum.sobrante.hembraJabas),
    };
  };
  const stkVivo = calcStockMod('VIVO');
  const stkBen = calcStockMod('BENEFICIADO');

  const vivoMachoJabas = snap
    ? Math.max(0, snap.vivoMachoJabas)
    : pgAv.configured
      ? Math.max(0, pgAv.vivo.machoRestJabas)
      : stkVivo.machoJabas;
  const vivoHembraJabas = snap
    ? Math.max(0, snap.vivoHembraJabas)
    : pgAv.configured
      ? Math.max(0, pgAv.vivo.hembraRestJabas)
      : stkVivo.hembraJabas;
  const benMachoUnd = snap
    ? Math.max(0, snap.benMachoUnd)
    : pgAv.configured
      ? Math.max(0, pgAv.beneficiado.machoRestUnd)
      : stkBen.machoJabas * avesM;
  const benHembraUnd = snap
    ? Math.max(0, snap.benHembraUnd)
    : pgAv.configured
      ? Math.max(0, pgAv.beneficiado.hembraRestUnd)
      : stkBen.hembraJabas * avesH;

  const stockVivoMachoJabas = snap ? Math.max(0, snap.stockVivoMachoJabas) : stkVivo.machoJabas;
  const stockVivoHembraJabas = snap ? Math.max(0, snap.stockVivoHembraJabas) : stkVivo.hembraJabas;
  const stockBenMachoJabas = snap ? Math.max(0, snap.stockBenMachoJabas) : stkBen.machoJabas;
  const stockBenHembraJabas = snap ? Math.max(0, snap.stockBenHembraJabas) : stkBen.hembraJabas;

  const benMachoJabasEq = Math.floor(benMachoUnd / avesM);
  const benMachoUndRest = benMachoUnd % avesM;
  const benHembraJabasEq = Math.floor(benHembraUnd / avesH);
  const benHembraUndRest = benHembraUnd % avesH;

  const hasSobranteGlobal = vivoMachoJabas > 0 || vivoHembraJabas > 0 || benMachoUnd > 0 || benHembraUnd > 0;
  const hasSobranteStock =
    stockVivoMachoJabas > 0 || stockVivoHembraJabas > 0 || stockBenMachoJabas > 0 || stockBenHembraJabas > 0;

  return {
    jornadaId: jornada.id,
    jornadaCodigo: jornada.codigo,
    fechaRegistro: jornada.fechaRegistro,
    sedeNombre: jornada.sedeNombre,
    vivoMachoJabas,
    vivoHembraJabas,
    benMachoUnd,
    benHembraUnd,
    benMachoJabasEq,
    benMachoUndRest,
    benHembraJabasEq,
    benHembraUndRest,
    stockVivoMachoJabas,
    stockVivoHembraJabas,
    stockBenMachoJabas,
    stockBenHembraJabas,
    avesPorJabaMacho: avesM,
    avesPorJabaHembra: avesH,
    hasSobranteGlobal,
    hasSobranteStock,
    hasAnySobrante: hasSobranteGlobal || hasSobranteStock,
  };
}

export interface StockSummary {
  rows: StockOrigenRow[];
  apertura: {
    machoJabas: number;
    machoAves: number;
    hembraJabas: number;
    hembraAves: number;
    totalJabas: number;
    totalAves: number;
  };
  stockDia: {
    machoJabas: number;
    machoAves: number;
    hembraJabas: number;
    hembraAves: number;
    totalJabas: number;
    totalAves: number;
  };
  ingreso: {
    machoJabas: number;
    machoAves: number;
    hembraJabas: number;
    hembraAves: number;
    totalJabas: number;
    totalAves: number;
  };
  despacho: {
    machoJabas: number;
    machoAves: number;
    hembraJabas: number;
    hembraAves: number;
    totalJabas: number;
    totalAves: number;
  };
  sobrante: {
    machoJabas: number;
    machoAves: number;
    hembraJabas: number;
    hembraAves: number;
    totalJabas: number;
    totalAves: number;
  };
}

export function computeStockSummary(stocks: StockIngreso[], pesadas: PesadaItem[]): StockSummary {
  const byOrigen = new Map<string, StockOrigenRow>();

  const apertura = {
    machoJabas: 0,
    machoAves: 0,
    hembraJabas: 0,
    hembraAves: 0,
    totalJabas: 0,
    totalAves: 0,
  };

  const stockDia = {
    machoJabas: 0,
    machoAves: 0,
    hembraJabas: 0,
    hembraAves: 0,
    totalJabas: 0,
    totalAves: 0,
  };

  const ingreso = {
    machoJabas: 0,
    machoAves: 0,
    hembraJabas: 0,
    hembraAves: 0,
    totalJabas: 0,
    totalAves: 0,
  };

  for (const s of stocks) {
    const isAp = tipoIngresoStockOf(s) === 'APERTURA';
    const bucket = isAp ? apertura : stockDia;
    const keyPlaca = isAp && !s.origenPlaca.toUpperCase().includes('APERTURA')
      ? `APERTURA (${s.origenPlaca})`
      : s.origenPlaca;
    const cur = byOrigen.get(keyPlaca) || {
      origenPlaca: keyPlaca,
      machoJabas: 0,
      machoAves: 0,
      hembraJabas: 0,
      hembraAves: 0,
      totalJabas: 0,
      totalAves: 0,
    };
    if (s.producto === 'MACHO') {
      cur.machoJabas += s.jabas;
      cur.machoAves += s.aves;
      ingreso.machoJabas += s.jabas;
      ingreso.machoAves += s.aves;
      bucket.machoJabas += s.jabas;
      bucket.machoAves += s.aves;
    } else {
      cur.hembraJabas += s.jabas;
      cur.hembraAves += s.aves;
      ingreso.hembraJabas += s.jabas;
      ingreso.hembraAves += s.aves;
      bucket.hembraJabas += s.jabas;
      bucket.hembraAves += s.aves;
    }
    cur.totalJabas += s.jabas;
    cur.totalAves += s.aves;
    ingreso.totalJabas += s.jabas;
    ingreso.totalAves += s.aves;
    bucket.totalJabas += s.jabas;
    bucket.totalAves += s.aves;
    byOrigen.set(keyPlaca, cur);
  }

  const despacho = {
    machoJabas: 0,
    machoAves: 0,
    hembraJabas: 0,
    hembraAves: 0,
    totalJabas: 0,
    totalAves: 0,
  };

  for (const p of pesadas) {
    if (p.producto === 'MACHO') {
      despacho.machoJabas += p.jabas;
      despacho.machoAves += p.aves;
    } else {
      despacho.hembraJabas += p.jabas;
      despacho.hembraAves += p.aves;
    }
    despacho.totalJabas += p.jabas;
    despacho.totalAves += p.aves;
  }

  const sobrante = {
    machoJabas: ingreso.machoJabas - despacho.machoJabas,
    machoAves: ingreso.machoAves - despacho.machoAves,
    hembraJabas: ingreso.hembraJabas - despacho.hembraJabas,
    hembraAves: ingreso.hembraAves - despacho.hembraAves,
    totalJabas: ingreso.totalJabas - despacho.totalJabas,
    totalAves: ingreso.totalAves - despacho.totalAves,
  };

  return {
    rows: Array.from(byOrigen.values()).sort((a, b) => a.origenPlaca.localeCompare(b.origenPlaca)),
    apertura,
    stockDia,
    ingreso,
    despacho,
    sobrante,
  };
}

export interface PedidoResumenRow {
  clienteNombre: string;
  machoProg: number;
  machoAdic: number;
  hembraProg: number;
  hembraAdic: number;
  machoJabas: number;
  hembraJabas: number;
  totalProg: number;
  totalAdic: number;
  totalJabas: number;
}

export function computePedidosResumen(pedidos: PedidoItem[]): {
  rows: PedidoResumenRow[];
  totalMacho: number;
  totalHembra: number;
  totalProg: number;
  totalAdic: number;
  totalJabas: number;
} {
  const map = new Map<string, PedidoResumenRow>();
  let totalMacho = 0;
  let totalHembra = 0;
  let totalProg = 0;
  let totalAdic = 0;

  for (const p of pedidos) {
    const isAdic = p.tipoPedido === 'ADICIONAL';
    const cur = map.get(p.clienteNombre) || {
      clienteNombre: p.clienteNombre,
      machoProg: 0,
      machoAdic: 0,
      hembraProg: 0,
      hembraAdic: 0,
      machoJabas: 0,
      hembraJabas: 0,
      totalProg: 0,
      totalAdic: 0,
      totalJabas: 0,
    };
    if (p.producto === 'MACHO') {
      cur.machoJabas += p.jabas;
      if (isAdic) cur.machoAdic += p.jabas;
      else cur.machoProg += p.jabas;
      totalMacho += p.jabas;
    } else {
      cur.hembraJabas += p.jabas;
      if (isAdic) cur.hembraAdic += p.jabas;
      else cur.hembraProg += p.jabas;
      totalHembra += p.jabas;
    }
    if (isAdic) {
      cur.totalAdic += p.jabas;
      totalAdic += p.jabas;
    } else {
      cur.totalProg += p.jabas;
      totalProg += p.jabas;
    }
    cur.totalJabas += p.jabas;
    map.set(p.clienteNombre, cur);
  }

  return {
    rows: Array.from(map.values()).sort((a, b) => a.clienteNombre.localeCompare(b.clienteNombre)),
    totalMacho,
    totalHembra,
    totalProg,
    totalAdic,
    totalJabas: totalMacho + totalHembra,
  };
}

export interface PesadaClienteRow {
  clienteNombre: string;
  jabas: number;
  aves: number;
  pesoBruto: number;
  tara: number;
  pesoNetoBase: number;
  aumentoKg: number;
  pesoNeto: number; // peso final cobrable (incluye +aumento en beneficiado)
  pesoProm: number;
}

export function computePesadasPorCliente(pesadas: PesadaItem[]): {
  rows: PesadaClienteRow[];
  total: PesadaClienteRow;
} {
  const map = new Map<string, PesadaClienteRow>();
  const total: PesadaClienteRow = {
    clienteNombre: 'Total',
    jabas: 0,
    aves: 0,
    pesoBruto: 0,
    tara: 0,
    pesoNetoBase: 0,
    aumentoKg: 0,
    pesoNeto: 0,
    pesoProm: 0,
  };

  for (const p of pesadas) {
    const aum = p.aumentoTotalKg ?? 0;
    const base = p.pesoNetoBase ?? Math.max(0, p.pesoNeto - aum);
    const cur = map.get(p.clienteNombre) || {
      clienteNombre: p.clienteNombre,
      jabas: 0,
      aves: 0,
      pesoBruto: 0,
      tara: 0,
      pesoNetoBase: 0,
      aumentoKg: 0,
      pesoNeto: 0,
      pesoProm: 0,
    };
    cur.jabas += p.jabas;
    cur.aves += p.aves;
    cur.pesoBruto += p.pesoBruto;
    cur.tara += p.taraTotal;
    cur.pesoNetoBase += base;
    cur.aumentoKg += aum;
    cur.pesoNeto += p.pesoNeto;
    map.set(p.clienteNombre, cur);

    total.jabas += p.jabas;
    total.aves += p.aves;
    total.pesoBruto += p.pesoBruto;
    total.tara += p.taraTotal;
    total.pesoNetoBase += base;
    total.aumentoKg += aum;
    total.pesoNeto += p.pesoNeto;
  }

  const rows = Array.from(map.values())
    .map((r) => ({ ...r, pesoProm: r.aves > 0 ? r.pesoNeto / r.aves : 0 }))
    .sort((a, b) => a.clienteNombre.localeCompare(b.clienteNombre));
  total.pesoProm = total.aves > 0 ? total.pesoNeto / total.aves : 0;

  return { rows, total };
}

export interface BeneficiadoClienteRow {
  clienteNombre: string;
  jabas: number;
  pollos: number;
  pollosCarne: number;
  pollosLimpio: number;
  pesoBruto: number;
  tara: number;
  pesoNetoBase: number;
  aumentoKg: number;
  pesoConAumento: number;
  devolucionesKg: number;
  pesoFinalCobrar: number;
}

export function computeBeneficiadoResumen(
  pesadas: PesadaItem[],
  devoluciones: DevolucionItem[],
): { rows: BeneficiadoClienteRow[]; total: BeneficiadoClienteRow } {
  const map = new Map<string, BeneficiadoClienteRow>();
  const blank = (name: string): BeneficiadoClienteRow => ({
    clienteNombre: name,
    jabas: 0,
    pollos: 0,
    pollosCarne: 0,
    pollosLimpio: 0,
    pesoBruto: 0,
    tara: 0,
    pesoNetoBase: 0,
    aumentoKg: 0,
    pesoConAumento: 0,
    devolucionesKg: 0,
    pesoFinalCobrar: 0,
  });

  for (const p of pesadas) {
    if (modalidadOf(p) !== 'BENEFICIADO') continue;
    const cur = map.get(p.clienteNombre) || blank(p.clienteNombre);
    const tipoBen = tipoBeneficiadoOf(p);
    const aum = tipoBen === 'LIMPIO' ? 0 : (p.aumentoTotalKg ?? 0);
    const base = p.pesoNetoBase ?? Math.max(0, p.pesoNeto - aum);
    cur.jabas += p.jabas;
    cur.pollos += p.aves;
    if (tipoBen === 'LIMPIO') cur.pollosLimpio += p.aves;
    else cur.pollosCarne += p.aves;
    cur.pesoBruto += p.pesoBruto;
    cur.tara += p.taraTotal;
    cur.pesoNetoBase += base;
    cur.aumentoKg += aum;
    cur.pesoConAumento += p.pesoNeto;
    map.set(p.clienteNombre, cur);
  }

  for (const d of devoluciones) {
    if (modalidadOf(d) !== 'BENEFICIADO') continue;
    const cur = map.get(d.clienteNombre) || blank(d.clienteNombre);
    cur.devolucionesKg += d.pesoNeto;
    map.set(d.clienteNombre, cur);
  }

  const total = blank('Total Beneficiado');
  const rows = Array.from(map.values())
    .map((r) => {
      const finalKg = Math.max(0, r.pesoConAumento - r.devolucionesKg);
      total.jabas += r.jabas;
      total.pollos += r.pollos;
      total.pollosCarne += r.pollosCarne;
      total.pollosLimpio += r.pollosLimpio;
      total.pesoBruto += r.pesoBruto;
      total.tara += r.tara;
      total.pesoNetoBase += r.pesoNetoBase;
      total.aumentoKg += r.aumentoKg;
      total.pesoConAumento += r.pesoConAumento;
      total.devolucionesKg += r.devolucionesKg;
      total.pesoFinalCobrar += finalKg;
      return { ...r, pesoFinalCobrar: finalKg };
    })
    .sort((a, b) => a.clienteNombre.localeCompare(b.clienteNombre));

  return { rows, total };
}

export interface PesadaClienteCamionRow {
  clienteNombre: string;
  origenPlaca: string;
  modalidad: ModalidadPollo;
  jabas: number;
  aves: number;
  pesoBruto: number;
  tara: number;
  aumentoKg: number;
  pesoNeto: number;
  pesoProm: number;
}

export function computePesadasPorClienteCamion(pesadas: PesadaItem[]): PesadaClienteCamionRow[] {
  const map = new Map<string, PesadaClienteCamionRow>();
  for (const p of pesadas) {
    const mod = modalidadOf(p);
    const key = `${p.clienteNombre}__${p.origenPlaca}__${mod}`;
    const cur = map.get(key) || {
      clienteNombre: p.clienteNombre,
      origenPlaca: p.origenPlaca,
      modalidad: mod,
      jabas: 0,
      aves: 0,
      pesoBruto: 0,
      tara: 0,
      aumentoKg: 0,
      pesoNeto: 0,
      pesoProm: 0,
    };
    cur.jabas += p.jabas;
    cur.aves += p.aves;
    cur.pesoBruto += p.pesoBruto;
    cur.tara += p.taraTotal;
    cur.aumentoKg += p.aumentoTotalKg ?? 0;
    cur.pesoNeto += p.pesoNeto;
    map.set(key, cur);
  }
  return Array.from(map.values())
    .map((r) => ({ ...r, pesoProm: r.aves > 0 ? r.pesoNeto / r.aves : 0 }))
    .sort((a, b) =>
      a.clienteNombre.localeCompare(b.clienteNombre) || a.origenPlaca.localeCompare(b.origenPlaca),
    );
}

export interface PesadaCamionRow {
  origenPlaca: string;
  producto: string;
  modalidad: ModalidadPollo;
  jabas: number;
  aumentoKg: number;
  pesoNetoBruto: number;
  devolNeto: number;
  pesoNetoFinal: number;
}

export function computePesadasPorCamion(
  pesadas: PesadaItem[],
  devoluciones: DevolucionItem[],
): PesadaCamionRow[] {
  const map = new Map<string, PesadaCamionRow>();
  for (const p of pesadas) {
    const mod = modalidadOf(p);
    const prodLabel = p.producto === 'MACHO' ? 'Pollo Macho' : 'Pollo Hembra';
    const key = `${p.origenPlaca}__${prodLabel}__${mod}`;
    const cur = map.get(key) || {
      origenPlaca: p.origenPlaca,
      producto: prodLabel,
      modalidad: mod,
      jabas: 0,
      aumentoKg: 0,
      pesoNetoBruto: 0,
      devolNeto: 0,
      pesoNetoFinal: 0,
    };
    cur.jabas += p.jabas;
    cur.aumentoKg += p.aumentoTotalKg ?? 0;
    cur.pesoNetoBruto += p.pesoNeto;
    map.set(key, cur);
  }

  for (const d of devoluciones) {
    const mod = modalidadOf(d);
    const prodLabel = d.producto === 'MACHO' ? 'Pollo Macho' : 'Pollo Hembra';
    const key = `${d.origenPlaca}__${prodLabel}__${mod}`;
    const cur = map.get(key) || {
      origenPlaca: d.origenPlaca,
      producto: prodLabel,
      modalidad: mod,
      jabas: 0,
      aumentoKg: 0,
      pesoNetoBruto: 0,
      devolNeto: 0,
      pesoNetoFinal: 0,
    };
    cur.devolNeto += d.pesoNeto;
    map.set(key, cur);
  }

  return Array.from(map.values())
    .map((r) => ({ ...r, pesoNetoFinal: r.pesoNetoBruto - r.devolNeto }))
    .sort((a, b) => a.origenPlaca.localeCompare(b.origenPlaca) || a.producto.localeCompare(b.producto));
}

export function computeClienteAvance(
  clienteNombre: string,
  pedidos: PedidoItem[],
  pesadas: PesadaItem[],
  modalidadFilter?: ModalidadPollo,
) {
  let progMacho = 0;
  let adicMacho = 0;
  let progHembra = 0;
  let adicHembra = 0;
  let atendMacho = 0;
  let atendHembra = 0;

  for (const p of pedidos) {
    if (p.clienteNombre !== clienteNombre) continue;
    if (modalidadFilter && modalidadOf(p) !== modalidadFilter) continue;
    const isAdic = p.tipoPedido === 'ADICIONAL';
    if (p.producto === 'MACHO') {
      if (isAdic) adicMacho += p.jabas;
      else progMacho += p.jabas;
    } else {
      if (isAdic) adicHembra += p.jabas;
      else progHembra += p.jabas;
    }
  }
  for (const w of pesadas) {
    if (w.clienteNombre !== clienteNombre) continue;
    if (modalidadFilter && modalidadOf(w) !== modalidadFilter) continue;
    if (w.producto === 'MACHO') {
      atendMacho += w.jabas;
      if (w.esAdicional) adicMacho += w.jabas;
    } else {
      atendHembra += w.jabas;
      if (w.esAdicional) adicHembra += w.jabas;
    }
  }

  const pedMacho = progMacho + adicMacho;
  const pedHembra = progHembra + adicHembra;

  return {
    macho: { prog: progMacho, adic: adicMacho, ped: pedMacho, atend: atendMacho, pend: Math.max(0, pedMacho - atendMacho), diff: atendMacho - pedMacho },
    hembra: { prog: progHembra, adic: adicHembra, ped: pedHembra, atend: atendHembra, pend: Math.max(0, pedHembra - atendHembra), diff: atendHembra - pedHembra },
  };
}

export function computeDevolucionesResumen(devoluciones: DevolucionItem[]) {
  const byCliente = new Map<
    string,
    { clienteNombre: string; origenPlaca: string; modalidad: ModalidadPollo; motivo: string; detalle: string; aves: number; pesoNeto: number }
  >();
  const byMotivo = new Map<string, { motivo: string; origenPlaca: string; aves: number; pesoNeto: number }>();

  let totalAves = 0;
  let totalPesoNeto = 0;

  for (const d of devoluciones) {
    const mod = modalidadOf(d);
    totalAves += d.aves;
    totalPesoNeto += d.pesoNeto;

    const k1 = `${d.clienteNombre}__${d.origenPlaca}__${mod}__${d.motivo}`;
    const c1 = byCliente.get(k1) || {
      clienteNombre: d.clienteNombre,
      origenPlaca: d.origenPlaca,
      modalidad: mod,
      motivo: d.motivo,
      detalle: d.detalle || '',
      aves: 0,
      pesoNeto: 0,
    };
    c1.aves += d.aves;
    c1.pesoNeto += d.pesoNeto;
    if (d.detalle && !c1.detalle.includes(d.detalle)) {
      c1.detalle = c1.detalle ? `${c1.detalle}; ${d.detalle}` : d.detalle;
    }
    byCliente.set(k1, c1);

    const k2 = `${d.motivo}__${d.origenPlaca}`;
    const c2 = byMotivo.get(k2) || {
      motivo: d.motivo,
      origenPlaca: d.origenPlaca,
      aves: 0,
      pesoNeto: 0,
    };
    c2.aves += d.aves;
    c2.pesoNeto += d.pesoNeto;
    byMotivo.set(k2, c2);
  }

  return {
    porCliente: Array.from(byCliente.values()),
    porMotivo: Array.from(byMotivo.values()),
    totalAves,
    totalPesoNeto,
  };
}

export function computeJabasSaldo(pesadas: PesadaItem[], movimientos: JabaMovimiento[]) {
  const map = new Map<
    string,
    { clienteNombre: string; entregadasDespacho: number; entregadasManual: number; devueltas: number; saldo: number }
  >();

  for (const p of pesadas) {
    const cur = map.get(p.clienteNombre) || {
      clienteNombre: p.clienteNombre,
      entregadasDespacho: 0,
      entregadasManual: 0,
      devueltas: 0,
      saldo: 0,
    };
    cur.entregadasDespacho += p.jabas;
    map.set(p.clienteNombre, cur);
  }

  for (const m of movimientos) {
    const cur = map.get(m.clienteNombre) || {
      clienteNombre: m.clienteNombre,
      entregadasDespacho: 0,
      entregadasManual: 0,
      devueltas: 0,
      saldo: 0,
    };
    if (m.tipo === 'ENTREGADA' || m.tipo === 'AJUSTE_INICIAL') cur.entregadasManual += m.cantidad;
    else cur.devueltas += m.cantidad;
    map.set(m.clienteNombre, cur);
  }

  return Array.from(map.values())
    .map((r) => ({ ...r, saldo: r.entregadasDespacho + r.entregadasManual - r.devueltas }))
    .sort((a, b) => a.clienteNombre.localeCompare(b.clienteNombre));
}

export interface JabaContinuoRow {
  clienteId: string;
  clienteNombre: string;
  stockInicial: number;
  venta: number; // pesadas programadas del día
  ventaExtra: number; // pesadas adicionales (+AGREGAR) + entregas extra manuales del día
  recojo: number; // devoluciones/recojo de jabas vacías del día
  stockFinal: number; // stockInicial + venta + ventaExtra - recojo
}

export interface JabaContinuoDiaResult {
  fechaDia: string;
  rows: JabaContinuoRow[];
  movimientosDelDia: JabaMovimiento[];
  totals: {
    stockInicial: number;
    venta: number;
    ventaExtra: number;
    recojo: number;
    stockFinal: number;
  };
}

export function resolvePesadaFechaDia(p: PesadaItem, jornadaMap: Map<string, Jornada>): string {
  const j = jornadaMap.get(p.jornadaId);
  return normalizeDateIso(j?.fechaRegistro) || msToPeruIso(p.creadoMs);
}

export function resolveJabaMovFechaDia(m: JabaMovimiento, jornadaMap: Map<string, Jornada>): string {
  const direct = normalizeDateIso(m.fechaDia);
  if (direct) return direct;
  const j = jornadaMap.get(m.jornadaId);
  return normalizeDateIso(j?.fechaRegistro) || msToPeruIso(m.creadoMs);
}

/**
 * Kardex Continuo de Jabas por día (independiente del cierre de jornada).
 * Ejemplo: si ayer a LEVANO se le vendieron 30 jabas y se recogieron 5, hoy arranca con
 * Stock Inicial = 25, y luego suma Venta + Venta Extra - Recojo = Stock Final.
 */
export function computeJabasContinuoPorDia(
  fechaDia: string,
  allPesadas: PesadaItem[],
  allMovimientos: JabaMovimiento[],
  jornadas: Jornada[],
  clientes?: Cliente[],
): JabaContinuoDiaResult {
  const targetIso = normalizeDateIso(fechaDia) || todayPeruIso();
  const jornadaMap = new Map<string, Jornada>(jornadas.map((j) => [j.id, j]));
  const cliIdByName = new Map<string, string>((clientes || []).map((c) => [c.nombre, c.id]));

  const map = new Map<string, JabaContinuoRow>();
  const ensure = (clienteNombre: string, clienteId?: string): JabaContinuoRow => {
    const existing = map.get(clienteNombre);
    if (existing) return existing;
    const row: JabaContinuoRow = {
      clienteId: clienteId || cliIdByName.get(clienteNombre) || '',
      clienteNombre,
      stockInicial: 0,
      venta: 0,
      ventaExtra: 0,
      recojo: 0,
      stockFinal: 0,
    };
    map.set(clienteNombre, row);
    return row;
  };

  for (const p of allPesadas) {
    if (!p.jabas) continue;
    const d = resolvePesadaFechaDia(p, jornadaMap);
    if (d > targetIso) continue;
    const row = ensure(p.clienteNombre, p.clienteId);
    if (d < targetIso) {
      row.stockInicial += p.jabas;
    } else {
      if (p.esAdicional) row.ventaExtra += p.jabas;
      else row.venta += p.jabas;
    }
  }

  const movimientosDelDia: JabaMovimiento[] = [];
  for (const m of allMovimientos) {
    const d = resolveJabaMovFechaDia(m, jornadaMap);
    if (d > targetIso) continue;
    const row = ensure(m.clienteNombre, m.clienteId);
    if (d < targetIso) {
      if (m.tipo === 'DEVUELTA') row.stockInicial -= m.cantidad;
      else row.stockInicial += m.cantidad;
    } else {
      movimientosDelDia.push(m);
      if (m.tipo === 'AJUSTE_INICIAL') row.stockInicial += m.cantidad;
      else if (m.tipo === 'ENTREGADA') row.ventaExtra += m.cantidad;
      else if (m.tipo === 'DEVUELTA') row.recojo += m.cantidad;
    }
  }

  const rows = Array.from(map.values())
    .map((r) => ({
      ...r,
      stockFinal: r.stockInicial + r.venta + r.ventaExtra - r.recojo,
    }))
    .filter((r) => r.stockInicial !== 0 || r.venta !== 0 || r.ventaExtra !== 0 || r.recojo !== 0 || r.stockFinal !== 0)
    .sort((a, b) => a.clienteNombre.localeCompare(b.clienteNombre));

  const totals = rows.reduce(
    (acc, r) => ({
      stockInicial: acc.stockInicial + r.stockInicial,
      venta: acc.venta + r.venta,
      ventaExtra: acc.ventaExtra + r.ventaExtra,
      recojo: acc.recojo + r.recojo,
      stockFinal: acc.stockFinal + r.stockFinal,
    }),
    { stockInicial: 0, venta: 0, ventaExtra: 0, recojo: 0, stockFinal: 0 },
  );

  movimientosDelDia.sort((a, b) => (b.creadoMs || 0) - (a.creadoMs || 0));

  return { fechaDia: targetIso, rows, movimientosDelDia, totals };
}

export function fmtNum(n: number, dec = 1): string {
  return (Number(n) || 0).toLocaleString('es-PE', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

export function fmtInt(n: number): string {
  return Math.round(Number(n) || 0).toLocaleString('es-PE');
}
