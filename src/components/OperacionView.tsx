import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  Clock,
  Eye,
  PackagePlus,
  RefreshCw,
  Scale,
  Search,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  MOTIVOS_DEVOLUCION_BENEFICIADO,
  MOTIVOS_DEVOLUCION_VIVO,
  type AppConfig,
  type Cliente,
  type DevolucionItem,
  type Jornada,
  type ModalidadPollo,
  type OrigenCamion,
  type PedidoItem,
  type PesadaItem,
  type ProductoTipo,
  type StockIngreso,
  type TipoBeneficiado,
  type TipoIngresoStock,
  type TipoPedido,
} from '../types/enriquez';
import {
  computeClienteAvance,
  computeStockSummary,
  extractFecha,
  extractHora,
  fmtInt,
  fmtNum,
  modalidadLabel,
  modalidadOf,
  tipoBeneficiadoOf,
  tipoIngresoStockOf,
  type JornadaSobranteResumen,
} from '../utils/calculations';
import { PedidoGlobalBoard } from './PedidoGlobalBoard';
import { TactileNumpad } from './TactileNumpad';

export type OperacionTab = 'stock' | 'pedidos' | 'pesada' | 'devolucion';

interface OperacionViewProps {
  mode: OperacionTab;
  isAdmin: boolean;
  jornada: Jornada | null;
  config: AppConfig;
  clientes: Cliente[];
  origenes: OrigenCamion[];
  stocks: StockIngreso[];
  pedidos: PedidoItem[];
  pesadas: PesadaItem[];
  devoluciones: DevolucionItem[];
  prevJornadaSobrante?: JornadaSobranteResumen | null;
  onGoCatalogos: () => void;
  onGoJornadas: () => void;
  onGoAdminProgramacion?: () => void;
  onRefreshJornada?: () => Promise<void>;
  onAddStock: (data: {
    origenId: string;
    origenPlaca: string;
    modalidad: ModalidadPollo;
    tipoIngreso: TipoIngresoStock;
    producto: ProductoTipo;
    avesPorJaba: number;
    jabas: number;
    pesoBruto: number;
  }) => Promise<void>;
  onImportAperturaSobrante?: (sobrante: JornadaSobranteResumen) => Promise<void>;
  onDeleteStock: (id: string) => Promise<void>;
  onAddPedido: (data: {
    clienteId: string;
    clienteNombre: string;
    modalidad: ModalidadPollo;
    tipoPedido: TipoPedido;
    producto: ProductoTipo;
    jabas: number;
  }) => Promise<void>;
  onDeletePedido: (id: string) => Promise<void>;
  onAddPesada: (data: {
    clienteId: string;
    clienteNombre: string;
    origenId: string;
    origenPlaca: string;
    modalidad: ModalidadPollo;
    tipoBeneficiado?: TipoBeneficiado;
    esAdicional: boolean;
    producto: ProductoTipo;
    jabas: number;
    aves: number;
    taraJaba: number;
    pesoBruto: number;
    aumentoPorPolloKg: number;
  }) => Promise<void>;
  onDeletePesada: (id: string) => Promise<void>;
  onAddDevolucion: (data: {
    clienteId: string;
    clienteNombre: string;
    origenId: string;
    origenPlaca: string;
    modalidad: ModalidadPollo;
    producto: ProductoTipo;
    jabas: number;
    aves: number;
    taraJaba: number;
    pesoBruto: number;
    motivo: string;
    detalle: string;
  }) => Promise<void>;
  onDeleteDevolucion: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function OperacionView(props: OperacionViewProps) {
  const {
    mode,
    isAdmin,
    jornada,
    config,
    clientes,
    origenes,
    stocks,
    pedidos,
    pesadas,
    devoluciones,
    prevJornadaSobrante,
    onGoCatalogos,
    onGoJornadas,
    onGoAdminProgramacion,
    onRefreshJornada,
    onImportAperturaSobrante,
    onNotify,
  } = props;

  const [refreshingJor, setRefreshingJor] = useState(false);
  const triggerRefreshJornada = async () => {
    if (!onRefreshJornada || refreshingJor) return;
    setRefreshingJor(true);
    try {
      await onRefreshJornada();
    } finally {
      setRefreshingJor(false);
    }
  };

  const [modalidad, setModalidad] = useState<ModalidadPollo>('BENEFICIADO');
  const [tipoBeneficiado, setTipoBeneficiado] = useState<TipoBeneficiado>('CARNE');
  const [tipoIngresoStock, setTipoIngresoStock] = useState<TipoIngresoStock>('STOCK_DIA');
  const [importingApertura, setImportingApertura] = useState(false);
  const [tipoPedido, setTipoPedido] = useState<TipoPedido>('ADICIONAL');
  const [esAdicional, setEsAdicional] = useState(false);
  const [producto, setProducto] = useState<ProductoTipo>('MACHO');
  const [clienteId, setClienteId] = useState(clientes[0]?.id || '');
  const [origenId, setOrigenId] = useState(origenes[0]?.id || '');
  const [motivo, setMotivo] = useState(MOTIVOS_DEVOLUCION_BENEFICIADO[0]);
  const [detalleDev, setDetalleDev] = useState('');
  const [showDetalleCliente, setShowDetalleCliente] = useState(false);
  const [showClientePicker, setShowClientePicker] = useState(false);
  const [clienteSearch, setClienteSearch] = useState('');

  // Active numeric field controlled by the big tactile numpad
  const [activeField, setActiveField] = useState<'pesoBruto' | 'jabas' | 'aves' | 'avesJaba' | 'taraJaba'>(
    mode === 'pesada' || mode === 'devolucion' ? 'pesoBruto' : 'jabas',
  );

  const [jabasStr, setJabasStr] = useState(String(config.jabasPorPesadaDefault || 5));
  const [avesJabaStr, setAvesJabaStr] = useState(String(config.avesPorJabaMacho || 7));
  const [avesStr, setAvesStr] = useState(String((config.jabasPorPesadaDefault || 5) * (config.avesPorJabaMacho || 7)));
  const [taraJabaStr, setTaraJabaStr] = useState(String(config.taraBeneficiadoDefault ?? 2.5));
  const [pesoBrutoStr, setPesoBrutoStr] = useState('');
  const [busy, setBusy] = useState(false);

  const motivosList = modalidad === 'BENEFICIADO' ? MOTIVOS_DEVOLUCION_BENEFICIADO : MOTIVOS_DEVOLUCION_VIVO;
  const aumentoPorPolloKg =
    modalidad === 'BENEFICIADO' && tipoBeneficiado === 'CARNE'
      ? (config.aumentoBeneficiadoPorPolloKg ?? 0.2)
      : 0;

  useEffect(() => {
    if (!clienteId && clientes[0]) setClienteId(clientes[0].id);
  }, [clientes, clienteId]);

  useEffect(() => {
    if (!origenId && origenes[0]) setOrigenId(origenes[0].id);
  }, [origenes, origenId]);

  // Adjust default tara and return reasons when switching VIVO <-> BENEFICIADO or mode
  useEffect(() => {
    const defTara = modalidad === 'BENEFICIADO' ? (config.taraBeneficiadoDefault ?? 2.5) : (config.taraPorJabaDefault || 7);
    setMotivo(modalidad === 'BENEFICIADO' ? MOTIVOS_DEVOLUCION_BENEFICIADO[0] : MOTIVOS_DEVOLUCION_VIVO[0]);
    if (mode === 'pesada') {
      setActiveField('pesoBruto');
      setJabasStr(String(config.jabasPorPesadaDefault || 5));
      setTaraJabaStr(String(defTara));
      setPesoBrutoStr('');
    } else if (mode === 'devolucion') {
      setActiveField('pesoBruto');
      setJabasStr(modalidad === 'BENEFICIADO' ? '0' : '1');
      setAvesStr(modalidad === 'BENEFICIADO' ? '0' : '1');
      setTaraJabaStr(String(defTara));
      setPesoBrutoStr('');
    } else if (mode === 'stock') {
      setActiveField('jabas');
      setJabasStr('');
      setPesoBrutoStr('');
    } else {
      setActiveField('jabas');
      setJabasStr('');
    }
  }, [mode, modalidad, config]);

  // Auto-adjust aves/jaba when toggling MACHO vs HEMBRA
  useEffect(() => {
    const defAvesJaba =
      producto === 'MACHO' ? config.avesPorJabaMacho || 7 : config.avesPorJabaHembra || 9;
    setAvesJabaStr(String(defAvesJaba));
    const jNum = Number(jabasStr) || 0;
    if (mode === 'pesada' && jNum > 0) {
      setAvesStr(String(jNum * defAvesJaba));
    }
  }, [producto, config, mode]);

  // Keep aves in sync when jabas changes in pesada/stock
  const handleFieldChange = (val: string) => {
    if (activeField === 'pesoBruto') setPesoBrutoStr(val);
    else if (activeField === 'jabas') {
      setJabasStr(val);
      const j = Number(val) || 0;
      const aj = Number(avesJabaStr) || 7;
      if (mode === 'pesada') setAvesStr(String(j * aj));
    } else if (activeField === 'aves') setAvesStr(val);
    else if (activeField === 'avesJaba') setAvesJabaStr(val);
    else if (activeField === 'taraJaba') setTaraJabaStr(val);
  };

  const currentFieldValue =
    activeField === 'pesoBruto'
      ? pesoBrutoStr
      : activeField === 'jabas'
        ? jabasStr
        : activeField === 'aves'
          ? avesStr
          : activeField === 'avesJaba'
            ? avesJabaStr
            : taraJabaStr;

  const currentFieldLabel =
    activeField === 'pesoBruto'
      ? 'PESO BRUTO (KG)'
      : activeField === 'jabas'
        ? 'CANTIDAD DE JABAS'
        : activeField === 'aves'
          ? 'CANTIDAD DE AVES'
          : activeField === 'avesJaba'
            ? 'AVES POR JABA'
            : 'TARA POR JABA (KG)';

  const selectedCliente = clientes.find((c) => c.id === clienteId) || null;
  const selectedOrigen = origenes.find((o) => o.id === origenId) || null;

  const avance = useMemo(() => {
    if (!selectedCliente) return null;
    return computeClienteAvance(selectedCliente.nombre, pedidos, pesadas, modalidad);
  }, [selectedCliente, pedidos, pesadas, modalidad]);

  const clientePesadas = useMemo(() => {
    if (!selectedCliente) return [];
    return pesadas
      .filter((p) => p.clienteNombre === selectedCliente.nombre)
      .sort((a, b) => a.creadoMs - b.creadoMs);
  }, [selectedCliente, pesadas]);

  if (!jornada) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center">
        <AlertTriangle className="mx-auto h-11 w-11 text-amber-400" />
        <h2 className="mt-3 font-display text-xl font-bold text-white">
          {isAdmin ? 'Abre una jornada para registrar operaciones' : 'Esperando apertura de jornada'}
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          {isAdmin
            ? 'El sistema requiere una jornada abierta para registrar Stock, Pedidos, Pesadas o Devoluciones.'
            : 'El Administrador debe abrir la jornada del día y cargar el Pedido Global para comenzar a pesar.'}
        </p>
        {isAdmin ? (
          <button
            type="button"
            onClick={onGoJornadas}
            className="mt-4 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950"
          >
            Abrir Jornada
          </button>
        ) : onRefreshJornada ? (
          <button
            type="button"
            disabled={refreshingJor}
            onClick={triggerRefreshJornada}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshingJor ? 'animate-spin' : ''}`} />
            {refreshingJor ? 'Actualizando Jornada...' : 'Actualizar Jornada'}
          </button>
        ) : null}
      </div>
    );
  }

  const isClosed = jornada.estado === 'C';

  const jabasNum = Number(jabasStr) || 0;
  const avesJabaNum = Number(avesJabaStr) || 0;
  const avesNum = mode === 'stock' ? jabasNum * avesJabaNum : Number(avesStr) || 0;
  const taraJabaNum = Number(taraJabaStr) || 0;
  const taraTotal = jabasNum * taraJabaNum;
  const pesoBrutoNum = Number(pesoBrutoStr) || 0;
  const pesoNetoBase = Math.max(0, pesoBrutoNum - taraTotal);
  const aumentoTotalKg = mode === 'pesada' && modalidad === 'BENEFICIADO' ? avesNum * aumentoPorPolloKg : 0;
  const pesoNeto = Number((pesoNetoBase + aumentoTotalKg).toFixed(2));
  const pesoProm = avesNum > 0 ? pesoNeto / avesNum : 0;

  const handleConfirm = async () => {
    if (isClosed) {
      onNotify('Esta jornada está CERRADA. Solo lectura.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'stock') {
        const isAp = tipoIngresoStock === 'APERTURA';
        const effOrigen = isAp
          ? { id: 'ori-apertura', placa: 'APERTURA' }
          : selectedOrigen;
        if (!effOrigen) {
          onNotify('Primero registra un Camión/Origen en Catálogos.');
          return;
        }
        if (jabasNum <= 0 || avesJabaNum <= 0) {
          onNotify('Ingresa una cantidad válida de Jabas y Aves/Jaba.');
          return;
        }
        await props.onAddStock({
          origenId: effOrigen.id,
          origenPlaca: effOrigen.placa,
          modalidad,
          tipoIngreso: tipoIngresoStock,
          producto,
          avesPorJaba: avesJabaNum,
          jabas: jabasNum,
          pesoBruto: pesoBrutoNum,
        });
        setJabasStr('');
        setPesoBrutoStr('');
      } else if (mode === 'pedidos') {
        if (!selectedCliente) {
          onNotify('Primero registra un Cliente en Catálogos.');
          return;
        }
        if (jabasNum <= 0) {
          onNotify('Ingresa cuántas jabas pide el cliente.');
          return;
        }
        await props.onAddPedido({
          clienteId: selectedCliente.id,
          clienteNombre: selectedCliente.nombre,
          modalidad,
          tipoPedido,
          producto,
          jabas: jabasNum,
        });
        setJabasStr('');
      } else if (mode === 'pesada') {
        const effOrigen = selectedOrigen || origenes[0] || { id: 'ori-planta', placa: 'PLANTA', activo: true };
        if (!selectedCliente) {
          onNotify('Selecciona un Cliente antes de pesar.');
          return;
        }
        if (isAdmin && !selectedOrigen && origenes.length > 0) {
          onNotify('Selecciona Camión/Origen antes de pesar.');
          return;
        }
        if (jabasNum <= 0 || avesNum <= 0 || pesoBrutoNum <= taraTotal) {
          onNotify('El Peso Bruto debe ser mayor a la Tara y Jabas/Pollos mayores a 0.');
          return;
        }
        // Regla de control de Andreeu: si el cliente tiene pedido programado y se supera,
        // el sistema REBOTA la pesada hasta activar "+ AGREGAR (ADICIONAL)".
        const progJabas = producto === 'MACHO' ? (avance?.macho.prog ?? 0) : (avance?.hembra.prog ?? 0);
        const atendProgJabas = pesadas
          .filter(
            (w) =>
              w.clienteNombre === selectedCliente.nombre &&
              modalidadOf(w) === modalidad &&
              w.producto === producto &&
              !w.esAdicional,
          )
          .reduce((acc, w) => acc + w.jabas, 0);
        if (progJabas > 0 && !esAdicional && atendProgJabas + jabasNum > progJabas) {
          const restProg = Math.max(0, progJabas - atendProgJabas);
          onNotify(
            `⚠️ Supera lo programado para ${selectedCliente.nombre} (${producto} ${modalidad}: Prog. ${progJabas}j · Atend. ${atendProgJabas}j · Quedan ${restProg}j). Activa "+ AGREGAR (ADICIONAL)" para despachar extra.`,
          );
          return;
        }
        await props.onAddPesada({
          clienteId: selectedCliente.id,
          clienteNombre: selectedCliente.nombre,
          origenId: effOrigen.id,
          origenPlaca: effOrigen.placa,
          modalidad,
          tipoBeneficiado: modalidad === 'BENEFICIADO' ? tipoBeneficiado : undefined,
          esAdicional,
          producto,
          jabas: jabasNum,
          aves: avesNum,
          taraJaba: taraJabaNum,
          pesoBruto: pesoBrutoNum,
          aumentoPorPolloKg,
        });
        setPesoBrutoStr('');
        setActiveField('pesoBruto');
      } else if (mode === 'devolucion') {
        const effOrigen = selectedOrigen || origenes[0] || { id: 'ori-planta', placa: 'PLANTA', activo: true };
        if (!selectedCliente) {
          onNotify('Selecciona un Cliente.');
          return;
        }
        if (pesoBrutoNum <= 0 || pesoNetoBase <= 0) {
          onNotify('Ingresa el peso (kg) a descontar. Si son presas/pechos sueltos deja Jabas en 0.');
          return;
        }
        await props.onAddDevolucion({
          clienteId: selectedCliente.id,
          clienteNombre: selectedCliente.nombre,
          origenId: effOrigen.id,
          origenPlaca: effOrigen.placa,
          modalidad,
          producto,
          jabas: jabasNum,
          aves: avesNum,
          taraJaba: taraJabaNum,
          pesoBruto: pesoBrutoNum,
          motivo,
          detalle: detalleDev.trim(),
        });
        setPesoBrutoStr('');
        setDetalleDev('');
        setActiveField('pesoBruto');
      }
    } finally {
      setBusy(false);
    }
  };

  const needsClientes = mode !== 'stock';
  const needsOrigenes = isAdmin ? mode !== 'pedidos' && !(mode === 'stock' && tipoIngresoStock === 'APERTURA') : false;
  const stockSummaryLive = useMemo(
    () =>
      computeStockSummary(
        stocks.filter((s) => modalidadOf(s) === modalidad),
        pesadas.filter((p) => modalidadOf(p) === modalidad),
      ),
    [stocks, pesadas, modalidad],
  );

  return (
    <section className="space-y-4">
      {/* Barra de Verificación de Fecha de Jornada + Botón Actualizar Jornada */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-400/35 bg-[#0f172a] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarClock className="h-4 w-4 shrink-0 text-amber-400" />
          <span className="font-mono text-[11px] font-bold text-slate-300">
            JORNADA:{' '}
            <strong className="text-amber-300">{jornada.fechaRegistro}</strong> · Zona{' '}
            <strong className="text-white">{jornada.sedeNombre}</strong>
          </span>
          <span className="hidden rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
            {jornada.codigo}
          </span>
        </div>
        {onRefreshJornada && (
          <button
            type="button"
            disabled={refreshingJor}
            onClick={triggerRefreshJornada}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 font-mono text-[11px] font-extrabold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-[0.98] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshingJor ? 'animate-spin' : ''}`} />
            {refreshingJor ? 'Actualizando...' : 'Actualizar Jornada'}
          </button>
        )}
      </div>

      {/* Top Context Strip + Master Modalidad Switch (BENEFICIADO vs POLLO VIVO) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-[#131b2c] px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          {mode === 'pesada' && <Scale className="h-4 w-4 text-emerald-400" />}
          {mode === 'stock' && <PackagePlus className="h-4 w-4 text-sky-400" />}
          {mode === 'pedidos' && <ClipboardList className="h-4 w-4 text-amber-400" />}
          {mode === 'devolucion' && <AlertTriangle className="h-4 w-4 text-rose-400" />}
          <span className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
            {mode === 'pesada'
              ? 'Despacho / Pesada'
              : mode === 'stock'
                ? 'Ingreso de Stock'
                : mode === 'pedidos'
                  ? 'Pedidos y Adicionales'
                  : 'Devoluciones / Descuentos'}
          </span>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-slate-700 bg-[#090d16] p-0.5">
          <button
            type="button"
            onClick={() => setModalidad('VIVO')}
            className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition ${
              modalidad === 'VIVO'
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            POLLO VIVO
          </button>
          <button
            type="button"
            onClick={() => setModalidad('BENEFICIADO')}
            className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition ${
              modalidad === 'BENEFICIADO'
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            POLLO BENEFICIADO
          </button>
        </div>
      </div>

      {/* Tablero Central de Pedido Global y Avance en Vivo */}
      {mode === 'pesada' && (
        <PedidoGlobalBoard
          jornada={jornada}
          pesadas={pesadas}
          config={config}
          compact
          isAdmin={isAdmin}
          onConfigureClick={onGoAdminProgramacion}
        />
      )}

      {/* Panel de Apertura (Sobrante del Día Anterior) + Sobrante Actual en vivo (Solo modo Stock) */}
      {mode === 'stock' && (
        <div className="space-y-3">
          {prevJornadaSobrante && prevJornadaSobrante.hasAnySobrante && !isClosed && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/40 bg-violet-500/10 p-3.5 text-xs">
              <div className="space-y-0.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-violet-300">
                  Sobrante detectado de jornada anterior ({prevJornadaSobrante.fechaRegistro} · {prevJornadaSobrante.jornadaCodigo})
                </p>
                <p className="font-mono text-xs font-bold text-white">
                  VIVO: {fmtInt(prevJornadaSobrante.stockVivoMachoJabas || prevJornadaSobrante.vivoMachoJabas)} JM ·{' '}
                  {fmtInt(prevJornadaSobrante.stockVivoHembraJabas || prevJornadaSobrante.vivoHembraJabas)} JH
                  {' · '}
                  BENEF.: {fmtInt(prevJornadaSobrante.stockBenMachoJabas || prevJornadaSobrante.benMachoJabasEq)} JM ·{' '}
                  {fmtInt(prevJornadaSobrante.stockBenHembraJabas || prevJornadaSobrante.benHembraJabasEq)} JH
                </p>
              </div>
              {onImportAperturaSobrante && (
                <button
                  type="button"
                  disabled={importingApertura}
                  onClick={async () => {
                    setImportingApertura(true);
                    try {
                      await onImportAperturaSobrante(prevJornadaSobrante);
                    } finally {
                      setImportingApertura(false);
                    }
                  }}
                  className="rounded-xl bg-gradient-to-r from-violet-500 to-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow hover:brightness-110 disabled:opacity-50"
                >
                  {importingApertura ? 'Cargando...' : 'Cargar Sobrante como Apertura'}
                </button>
              )}
            </div>
          )}

          {/* Balance en Vivo del Día: Apertura + Stock Día - Despacho = Sobrante del Día */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-violet-300">Apertura ({modalidad})</p>
              <p className="mt-0.5 font-mono text-lg font-extrabold text-white">
                {fmtInt(stockSummaryLive.apertura.totalJabas)} <span className="text-[11px] font-normal text-slate-400">j.</span>
              </p>
              <p className="font-mono text-[10px] text-violet-200">
                {fmtInt(stockSummaryLive.apertura.machoJabas)}M · {fmtInt(stockSummaryLive.apertura.hembraJabas)}H
              </p>
            </div>
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-sky-300">Stock del Día</p>
              <p className="mt-0.5 font-mono text-lg font-extrabold text-white">
                {fmtInt(stockSummaryLive.stockDia.totalJabas)} <span className="text-[11px] font-normal text-slate-400">j.</span>
              </p>
              <p className="font-mono text-[10px] text-sky-200">
                {fmtInt(stockSummaryLive.stockDia.machoJabas)}M · {fmtInt(stockSummaryLive.stockDia.hembraJabas)}H
              </p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-emerald-300">Despachado Hoy</p>
              <p className="mt-0.5 font-mono text-lg font-extrabold text-white">
                {fmtInt(stockSummaryLive.despacho.totalJabas)} <span className="text-[11px] font-normal text-slate-400">j.</span>
              </p>
              <p className="font-mono text-[10px] text-emerald-200">
                {fmtInt(stockSummaryLive.despacho.machoJabas)}M · {fmtInt(stockSummaryLive.despacho.hembraJabas)}H
              </p>
            </div>
            <div className="rounded-xl border border-amber-400/45 bg-amber-500/15 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-amber-300">Sobrante del Día</p>
              <p
                className={`mt-0.5 font-mono text-lg font-extrabold ${
                  stockSummaryLive.sobrante.totalJabas < 0 ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {fmtInt(stockSummaryLive.sobrante.totalJabas)} <span className="text-[11px] font-normal text-amber-200/80">j.</span>
              </p>
              <p className="font-mono text-[10px] text-amber-200">
                {fmtInt(stockSummaryLive.sobrante.machoJabas)}M · {fmtInt(stockSummaryLive.sobrante.hembraJabas)}H (pasa a apertura)
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Missing catalogs warning */}
      {((needsClientes && clientes.length === 0) || (needsOrigenes && origenes.length === 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          <span>
            {isAdmin ? (
              <>
                Antes de registrar aquí, agrega al menos un{' '}
                {needsClientes && clientes.length === 0 && <strong>Cliente</strong>}
                {needsClientes && clientes.length === 0 && needsOrigenes && origenes.length === 0 && ' y un '}
                {needsOrigenes && origenes.length === 0 && <strong>Camión / Origen</strong>} en Catálogos.
              </>
            ) : (
              'Aún no hay clientes cargados. Pídele al Administrador que registre los clientes en Catálogos.'
            )}
          </span>
          {isAdmin && (
            <button
              type="button"
              onClick={onGoCatalogos}
              className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950"
            >
              Ir a Catálogos
            </button>
          )}
        </div>
      )}

      {/* Main Split: Mobile vertical puts Numpad right below fields | Tablet/Desktop side-by-side 50/50 */}
      <div className="grid min-w-0 gap-4 md:grid-cols-12">
        <div className="min-w-0 space-y-3.5 md:col-span-7">
          <div className="glass-panel space-y-3.5 rounded-2xl p-4">
            {/* Selectors: Tactile Cliente Picker (tablet-friendly like video) & Origen */}
            <div className="grid gap-3 sm:grid-cols-2">
              {needsClientes && (
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-400">
                    Cliente / Avícola (Toque para elegir)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setClienteSearch('');
                      setShowClientePicker(true);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-[#0b101b] px-3.5 py-3 text-left text-sm font-extrabold text-white transition hover:border-amber-400 active:scale-[0.99]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Users className="h-4 w-4 shrink-0 text-amber-400" />
                      <span className="truncate">
                        {selectedCliente ? selectedCliente.nombre : 'Sin clientes registrados'}
                      </span>
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-amber-400" />
                  </button>
                </div>
              )}

              {needsOrigenes && (
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-400">
                    Origen / Placa Camión
                  </label>
                  {origenes.length > 0 && origenes.length <= 4 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {origenes.map((o) => {
                        const active = o.id === origenId;
                        return (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => setOrigenId(o.id)}
                            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-3 font-mono text-xs font-extrabold transition ${
                              active
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.22)]'
                                : 'border-slate-700 bg-[#0b101b] text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            <Truck className="h-3.5 w-3.5 shrink-0" />
                            <span>{o.placa}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <select
                      value={origenId}
                      onChange={(e) => setOrigenId(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-3 font-mono text-sm font-bold text-amber-300 outline-none focus:border-amber-400"
                    >
                      {origenes.length === 0 && <option value="">Sin camiones</option>}
                      {origenes.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.placa}
                          {o.descripcion ? ` · ${o.descripcion}` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            {/* Selector Stock del Día vs Apertura (Sobrante Anterior) */}
            {mode === 'stock' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTipoIngresoStock('STOCK_DIA')}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-extrabold tracking-wider transition ${
                    tipoIngresoStock === 'STOCK_DIA'
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200 shadow-[0_0_18px_rgba(56,189,248,0.2)]'
                      : 'border-slate-800 bg-[#0b101b] text-slate-400 hover:text-white'
                  }`}
                >
                  STOCK DEL DÍA (Camión)
                </button>
                <button
                  type="button"
                  onClick={() => setTipoIngresoStock('APERTURA')}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-extrabold tracking-wider transition ${
                    tipoIngresoStock === 'APERTURA'
                      ? 'border-violet-400 bg-violet-500/25 text-violet-200 shadow-[0_0_18px_rgba(167,139,250,0.25)]'
                      : 'border-slate-800 bg-[#0b101b] text-slate-400 hover:text-white'
                  }`}
                >
                  APERTURA (Sobrante Ant.)
                </button>
              </div>
            )}

            {/* Product Type Toggle: POLLO MACHO vs POLLO HEMBRA */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setProducto('MACHO')}
                className={`rounded-xl border py-2.5 text-xs font-extrabold tracking-wider transition ${
                  producto === 'MACHO'
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200 shadow-[0_0_20px_rgba(56,189,248,0.2)]'
                    : 'border-slate-800 bg-[#0b101b] text-slate-400 hover:text-white'
                }`}
              >
                POLLO MACHO
              </button>
              <button
                type="button"
                onClick={() => setProducto('HEMBRA')}
                className={`rounded-xl border py-2.5 text-xs font-extrabold tracking-wider transition ${
                  producto === 'HEMBRA'
                    ? 'border-pink-400 bg-pink-500/20 text-pink-200 shadow-[0_0_20px_rgba(244,114,182,0.2)]'
                    : 'border-slate-800 bg-[#0b101b] text-slate-400 hover:text-white'
                }`}
              >
                POLLO HEMBRA
              </button>
            </div>

            {/* Sub-tipo de Despacho Beneficiado: POLLO CARNE (+200g) vs POLLO LIMPIO (Sin aumento 0g) */}
            {mode === 'pesada' && modalidad === 'BENEFICIADO' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTipoBeneficiado('CARNE')}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-extrabold tracking-wider transition ${
                    tipoBeneficiado === 'CARNE'
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.22)]'
                      : 'border-slate-800 bg-[#0b101b] text-slate-400 hover:text-white'
                  }`}
                >
                  POLLO CARNE (+{Math.round((config.aumentoBeneficiadoPorPolloKg ?? 0.2) * 1000)}g)
                </button>
                <button
                  type="button"
                  onClick={() => setTipoBeneficiado('LIMPIO')}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-extrabold tracking-wider transition ${
                    tipoBeneficiado === 'LIMPIO'
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.22)]'
                      : 'border-slate-800 bg-[#0b101b] text-slate-400 hover:text-white'
                  }`}
                >
                  POLLO LIMPIO (Sin +200g)
                </button>
              </div>
            )}

            {/* Tappable Numeric Fields */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {mode === 'stock' && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveField('avesJaba')}
                    className={`rounded-xl border p-3 text-left transition ${
                      activeField === 'avesJaba'
                        ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/25'
                        : 'border-slate-800 bg-[#0b101b]'
                    }`}
                  >
                    <span className="block font-mono text-[10px] uppercase text-slate-400">
                      Aves / Jaba
                    </span>
                    <span className="mt-1 block font-mono text-xl font-bold text-white">
                      {avesJabaStr || '0'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveField('jabas')}
                    className={`rounded-xl border p-3 text-left transition ${
                      activeField === 'jabas'
                        ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/25'
                        : 'border-slate-800 bg-[#0b101b]'
                    }`}
                  >
                    <span className="block font-mono text-[10px] uppercase text-slate-400">
                      Jabas
                    </span>
                    <span className="mt-1 block font-mono text-xl font-bold text-amber-300">
                      {jabasStr || '0'}
                    </span>
                  </button>
                  <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3">
                    <span className="block font-mono text-[10px] uppercase text-slate-400">
                      Total Aves (Auto)
                    </span>
                    <span className="mt-1 block font-mono text-xl font-bold text-sky-400">
                      {fmtInt(avesNum)}
                    </span>
                  </div>
                </>
              )}

              {mode === 'pedidos' && (
                <>
                  <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-3">
                    <button
                      type="button"
                      onClick={() => setTipoPedido('PROGRAMADO')}
                      className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                        tipoPedido === 'PROGRAMADO'
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-[#0b101b] text-slate-400'
                      }`}
                    >
                      📋 PEDIDO PROGRAMADO
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipoPedido('ADICIONAL')}
                      className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                        tipoPedido === 'ADICIONAL'
                          ? 'border-violet-400 bg-violet-500/25 text-violet-200 shadow'
                          : 'border-slate-800 bg-[#0b101b] text-slate-400'
                      }`}
                    >
                      ➕ VENTA ADICIONAL
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveField('jabas')}
                    className="col-span-2 rounded-xl border border-amber-400 bg-amber-500/10 p-3.5 text-left ring-2 ring-amber-400/25 sm:col-span-3"
                  >
                    <span className="block font-mono text-[10px] uppercase text-amber-300">
                      {tipoPedido === 'ADICIONAL'
                        ? `Jabas Adicionales (${modalidad})`
                        : `Jabas Programadas (${modalidad})`}
                    </span>
                    <span className="mt-1 block font-mono text-2xl font-bold text-white">
                      {jabasStr || '0'} <span className="text-xs text-slate-400">jabas</span>
                    </span>
                  </button>
                </>
              )}

              {(mode === 'pesada' || mode === 'devolucion') && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveField('jabas')}
                    className={`rounded-xl border p-3 text-left transition ${
                      activeField === 'jabas'
                        ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/25'
                        : 'border-slate-800 bg-[#0b101b]'
                    }`}
                  >
                    <span className="block font-mono text-[10px] uppercase text-slate-400">
                      Jabas
                    </span>
                    <span className="mt-1 block font-mono text-xl font-bold text-white">
                      {jabasStr || '0'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveField('aves')}
                    className={`rounded-xl border p-3 text-left transition ${
                      activeField === 'aves'
                        ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/25'
                        : 'border-slate-800 bg-[#0b101b]'
                    }`}
                  >
                    <span className="block font-mono text-[10px] uppercase text-slate-400">
                      Aves
                    </span>
                    <span className="mt-1 block font-mono text-xl font-bold text-sky-300">
                      {avesStr || '0'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveField('taraJaba')}
                    className={`rounded-xl border p-3 text-left transition ${
                      activeField === 'taraJaba'
                        ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/25'
                        : 'border-slate-800 bg-[#0b101b]'
                    }`}
                  >
                    <span className="block font-mono text-[10px] uppercase text-slate-400">
                      Tara ({taraJabaNum}×{jabasNum})
                    </span>
                    <span className="mt-1 block font-mono text-xl font-bold text-slate-300">
                      {fmtNum(taraTotal, 1)} kg
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveField('pesoBruto')}
                    className={`col-span-2 rounded-xl border p-3 text-left transition sm:col-span-2 ${
                      activeField === 'pesoBruto'
                        ? 'border-emerald-400 bg-emerald-500/10 ring-2 ring-emerald-400/25'
                        : 'border-slate-800 bg-[#0b101b]'
                    }`}
                  >
                    <span className="block font-mono text-[10px] uppercase text-emerald-300">
                      Peso Bruto (kg)
                    </span>
                    <span className="mt-1 block font-mono text-2xl font-bold text-white">
                      {pesoBrutoStr || '0.0'} <span className="text-xs text-slate-400">kg</span>
                    </span>
                  </button>

                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                    <span className="block font-mono text-[10px] uppercase text-emerald-300">
                      {mode === 'pesada' && modalidad === 'BENEFICIADO'
                        ? tipoBeneficiado === 'LIMPIO'
                          ? 'Peso Final (Limpio)'
                          : 'Peso Final (+Aum)'
                        : 'Peso Neto'}
                    </span>
                    <span className="mt-1 block font-mono text-xl font-bold text-emerald-400">
                      {fmtNum(pesoNeto, 1)} kg
                    </span>
                    {mode === 'pesada' && modalidad === 'BENEFICIADO' && tipoBeneficiado === 'CARNE' ? (
                      <span className="block font-mono text-[10px] text-emerald-200">
                        Base {fmtNum(pesoNetoBase, 1)} + {fmtNum(aumentoTotalKg, 1)} kg
                      </span>
                    ) : mode === 'pesada' && modalidad === 'BENEFICIADO' && tipoBeneficiado === 'LIMPIO' ? (
                      <span className="block font-mono text-[10px] text-cyan-200">
                        Sin aumento (+0g) · Prom: {fmtNum(pesoProm, 2)}
                      </span>
                    ) : mode === 'pesada' ? (
                      <span className="block font-mono text-[10px] text-slate-300">
                        Prom: {fmtNum(pesoProm, 2)} kg
                      </span>
                    ) : null}
                  </div>

                  {mode === 'pesada' && (() => {
                    const progSel = producto === 'MACHO' ? (avance?.macho.prog ?? 0) : (avance?.hembra.prog ?? 0);
                    const atendProgSel = selectedCliente
                      ? pesadas
                          .filter(
                            (w) =>
                              w.clienteNombre === selectedCliente.nombre &&
                              modalidadOf(w) === modalidad &&
                              w.producto === producto &&
                              !w.esAdicional,
                          )
                          .reduce((acc, w) => acc + w.jabas, 0)
                      : 0;
                    const restProgSel = Math.max(0, progSel - atendProgSel);
                    const exceedsProg = progSel > 0 && !esAdicional && jabasNum > restProgSel;

                    return (
                      <div
                        className={`col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs sm:col-span-3 ${
                          exceedsProg
                            ? 'border-rose-500/60 bg-rose-500/15'
                            : 'border-violet-500/30 bg-[#0b101b]'
                        }`}
                      >
                        <span className={exceedsProg ? 'font-bold text-rose-200' : 'text-slate-300'}>
                          {esAdicional
                            ? '🟣 Modo AGREGAR activo: esta pesada se registra como ADICIONAL'
                            : exceedsProg
                              ? `⛔ Excede lo programado (Quedan ${restProgSel} de ${progSel} j). Pulsa + AGREGAR (ADICIONAL).`
                              : progSel > 0
                                ? `📋 Programado ${producto}: quedan ${restProgSel} de ${progSel} jabas`
                                : '📋 Pesando sobre Pedido Global del día'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEsAdicional((v) => !v)}
                          className={`shrink-0 rounded-lg px-3 py-1.5 font-mono text-[11px] font-extrabold transition ${
                            esAdicional
                              ? 'bg-violet-500 text-white shadow-[0_0_16px_rgba(139,92,246,0.5)]'
                              : exceedsProg
                                ? 'animate-pulse bg-violet-500 text-white shadow-[0_0_16px_rgba(139,92,246,0.65)]'
                                : 'border border-violet-400/50 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                          }`}
                        >
                          {esAdicional ? 'AGREGAR ACTIVO ✓' : '+ AGREGAR (ADICIONAL)'}
                        </button>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>

            {mode === 'devolucion' && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-rose-300">
                    Motivo de Devolución / Descuento ({modalidad})
                  </label>
                  <select
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    className="w-full rounded-xl border border-rose-500/40 bg-[#0b101b] px-3 py-2.5 text-sm font-semibold text-white outline-none"
                  >
                    {motivosList.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-400">
                    Detalle (ej. &quot;2 kg de pechos&quot;, &quot;2 unidades&quot;)
                  </label>
                  <input
                    type="text"
                    value={detalleDev}
                    onChange={(e) => setDetalleDev(e.target.value)}
                    placeholder="Opcional: presas, pechos o nota..."
                    className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2.5 text-sm text-white outline-none focus:border-rose-400"
                  />
                </div>
              </div>
            )}

            {/* Live Progress Table: Prog. | Adic. | Atend. | Pend. */}
            {mode === 'pesada' && selectedCliente && avance && (
              <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    Avance ({modalidad}) · {selectedCliente.nombre}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowDetalleCliente(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/30"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Reporte ({clientePesadas.length})
                  </button>
                </div>
                <table className="w-full font-mono text-[11px] sm:text-xs">
                  <thead>
                    <tr className="text-[10px] uppercase text-slate-400">
                      <th className="py-1 text-left">Prod.</th>
                      <th className="py-1 text-right text-sky-300">Prog.</th>
                      <th className="py-1 text-right text-violet-300">Adic.</th>
                      <th className="py-1 text-right text-emerald-300">Atend.</th>
                      <th className="py-1 text-right">Pend.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    <tr>
                      <td className="py-1 font-sans font-semibold text-sky-300">Macho</td>
                      <td className="py-1 text-right text-white">{avance.macho.prog}</td>
                      <td className="py-1 text-right font-bold text-violet-300">
                        {avance.macho.adic > 0 ? `+${avance.macho.adic}` : '0'}
                      </td>
                      <td className="py-1 text-right text-emerald-400">{avance.macho.atend}</td>
                      <td
                        className={`py-1 text-right font-bold ${
                          avance.macho.pend < 0 ? 'text-amber-300' : 'text-emerald-400'
                        }`}
                      >
                        {avance.macho.pend}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 font-sans font-semibold text-pink-300">Hembra</td>
                      <td className="py-1 text-right text-white">{avance.hembra.prog}</td>
                      <td className="py-1 text-right font-bold text-violet-300">
                        {avance.hembra.adic > 0 ? `+${avance.hembra.adic}` : '0'}
                      </td>
                      <td className="py-1 text-right text-emerald-400">{avance.hembra.atend}</td>
                      <td
                        className={`py-1 text-right font-bold ${
                          avance.hembra.pend < 0 ? 'text-amber-300' : 'text-emerald-400'
                        }`}
                      >
                        {avance.hembra.pend}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Mobile-only inline Numpad right below weight fields so no scrolling past history lists! */}
          <div className="md:hidden">
            <TactileNumpad
              value={currentFieldValue}
              label={currentFieldLabel}
              unit={activeField === 'pesoBruto' || activeField === 'taraJaba' ? 'kg' : ''}
              allowDecimal={activeField === 'pesoBruto' || activeField === 'taraJaba'}
              onChange={handleFieldChange}
              onConfirm={handleConfirm}
              confirmLabel={busy ? '...' : 'OK'}
              disabled={busy || isClosed}
            />
          </div>

          {/* Recent entries list for current tab */}
          <div className="glass-panel min-w-0 overflow-hidden rounded-2xl">
            <div className="border-b border-slate-800 bg-[#131b2c] px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Últimos registros en esta jornada
            </div>
            <div className="max-h-60 divide-y divide-slate-800/70 overflow-y-auto text-xs">
              {mode === 'stock' &&
                (stocks.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">Sin ingresos aún.</p>
                ) : (
                  stocks.slice(0, 12).map((s) => {
                    const isAp = tipoIngresoStockOf(s) === 'APERTURA';
                    return (
                    <div key={s.id} className="flex items-center justify-between px-4 py-2.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                              isAp ? 'bg-violet-500/25 text-violet-200' : 'bg-sky-500/20 text-sky-300'
                            }`}
                          >
                            {isAp ? 'APERTURA' : 'STOCK DÍA'}
                          </span>
                          <span className="font-mono font-bold text-amber-300">{s.origenPlaca}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                              modalidadOf(s) === 'BENEFICIADO'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {modalidadOf(s)}
                          </span>
                          <span className="text-slate-300">
                            · {s.producto === 'MACHO' ? 'Pollo Macho' : 'Pollo Hembra'}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-slate-400">
                          {s.jabas} jabas × {s.avesPorJaba} = <strong className="text-white">{s.aves} aves</strong>
                        </p>
                      </div>
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => props.onDeleteStock(s.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                  })
                ))}

              {mode === 'pedidos' &&
                (pedidos.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">Sin pedidos aún.</p>
                ) : (
                  pedidos.slice(0, 12).map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-white">{p.clienteNombre}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                              tipoBeneficiadoOf(p) === 'LIMPIO'
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : modalidadOf(p) === 'BENEFICIADO'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {modalidadLabel(p)}
                          </span>
                          <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${p.tipoPedido === 'ADICIONAL' ? 'bg-violet-500/25 text-violet-200' : 'bg-sky-500/20 text-sky-300'}`}>
                            {p.tipoPedido === 'ADICIONAL' ? 'ADICIONAL' : 'PROGRAMADO'}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-slate-400">
                          {p.producto === 'MACHO' ? 'Pollo Macho' : 'Pollo Hembra'} ·{' '}
                          <strong className="text-amber-300">{p.jabas} jabas</strong>
                        </p>
                      </div>
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => props.onDeletePedido(p.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))
                ))}

              {mode === 'pesada' &&
                (pesadas.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">Sin pesadas aún.</p>
                ) : (
                  pesadas.slice(0, 12).map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            <Clock className="h-3 w-3" />
                            {extractHora(p.fechaHora)}
                          </span>
                          <span className="font-semibold text-white">{p.clienteNombre}</span>
                          {isAdmin && <span className="font-mono text-[11px] text-slate-400">({p.origenPlaca})</span>}
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                              tipoBeneficiadoOf(p) === 'LIMPIO'
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : modalidadOf(p) === 'BENEFICIADO'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {modalidadLabel(p)}
                          </span>
                          {p.esAdicional && (
                            <span className="rounded bg-violet-500/25 px-1.5 py-0.5 font-mono text-[9px] font-bold text-violet-200">
                              ADIC.
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {p.producto} · {p.jabas}j/{p.aves}u · Bruto {fmtNum(p.pesoBruto, 1)}
                          {(p.aumentoTotalKg ?? 0) > 0 ? ` · +Aum ${fmtNum(p.aumentoTotalKg ?? 0, 1)}` : ''} ·{' '}
                          <strong className="text-emerald-400">Final {fmtNum(p.pesoNeto, 1)} kg</strong>
                        </p>
                      </div>
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => props.onDeletePesada(p.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Eliminar pesada para corregir"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))
                ))}

              {mode === 'devolucion' &&
                (devoluciones.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">Sin devoluciones aún.</p>
                ) : (
                  devoluciones.slice(0, 12).map((d) => (
                    <div key={d.id} className="flex items-center justify-between px-4 py-2.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            <Clock className="h-3 w-3" />
                            {extractHora(d.fechaHora)}
                          </span>
                          <span className="font-semibold text-white">{d.clienteNombre}</span>
                          <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${modalidadOf(d) === 'BENEFICIADO' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                            {modalidadOf(d)}
                          </span>
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200">
                            {d.motivo}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {isAdmin ? `${d.origenPlaca} · ` : ''}{d.aves > 0 ? `${d.aves} und · ` : ''}{d.detalle ? `${d.detalle} · ` : ''}
                          <strong className="text-rose-400">-{fmtNum(d.pesoNeto, 1)} kg</strong>
                        </p>
                      </div>
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => props.onDeleteDevolucion(d.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Eliminar devolución para corregir"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))
                ))}
            </div>
          </div>
        </div>

        {/* Right: Industrial Tactile Numpad (Tablet & Desktop side-by-side) */}
        <div className="hidden min-w-0 md:col-span-5 md:block">
          <div className="sticky top-2">
            <TactileNumpad
              value={currentFieldValue}
              label={currentFieldLabel}
              unit={activeField === 'pesoBruto' || activeField === 'taraJaba' ? 'kg' : ''}
              allowDecimal={activeField === 'pesoBruto' || activeField === 'taraJaba'}
              onChange={handleFieldChange}
              onConfirm={handleConfirm}
              confirmLabel={busy ? '...' : 'OK'}
              disabled={busy || isClosed}
            />
          </div>
        </div>
      </div>

      {/* Modal: Selector Táctil Rápido de Clientes (estilo terminal tablet del video) */}
      {showClientePicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
          onClick={() => setShowClientePicker(false)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-400/40 bg-[#0f172a] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 bg-[#131c31] px-5 py-3.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  SELECCIÓN RÁPIDA EN TABLET
                </p>
                <h3 className="font-display text-lg font-extrabold text-white">
                  Elegir Cliente / Avícola ({clientes.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowClientePicker(false)}
                className="rounded-xl bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-slate-800 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={clienteSearch}
                  onChange={(e) => setClienteSearch(e.target.value)}
                  placeholder="Buscar cliente por nombre o zona..."
                  className="w-full rounded-xl border border-slate-700 bg-[#090d16] py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto p-3 sm:grid-cols-2">
              {clientes
                .filter((c) => {
                  const q = clienteSearch.trim().toLowerCase();
                  if (!q) return true;
                  return `${c.nombre} ${c.zona || ''}`.toLowerCase().includes(q);
                })
                .map((c) => {
                  const selected = c.id === clienteId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setClienteId(c.id);
                        setShowClientePicker(false);
                      }}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition active:scale-[0.98] ${
                        selected
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200 shadow'
                          : 'border-slate-800 bg-[#0b101b] text-white hover:border-amber-400/50 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-extrabold">{c.nombre}</p>
                        {c.zona && <p className="font-mono text-[10px] text-slate-400">{c.zona}</p>}
                      </div>
                      {selected && (
                        <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[10px] font-extrabold text-slate-950">
                          ACTIVO
                        </span>
                      )}
                    </button>
                  );
                })}
              {clientes.length === 0 && (
                <div className="col-span-full py-10 text-center text-xs text-slate-400">
                  No hay clientes registrados aún. Agrégalos desde el botón <strong>Catálogos</strong>.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Detalle de Pesadas por Cliente (01, 02, 03... exacto al video 01:38-01:43) */}
      {showDetalleCliente && selectedCliente && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
          onClick={() => setShowDetalleCliente(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#101625] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase text-amber-400">
                  DETALLE DE PESADAS · JORNADA {jornada.codigo}
                </p>
                <h3 className="font-display text-lg font-extrabold text-white">
                  Cliente: {selectedCliente.nombre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDetalleCliente(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {(['HEMBRA', 'MACHO'] as const).map((tipo) => {
              const rows = clientePesadas.filter((p) => p.producto === tipo);
              if (rows.length === 0) return null;
              const sumJ = rows.reduce((a, r) => a + r.jabas, 0);
              const sumA = rows.reduce((a, r) => a + r.aves, 0);
              const sumB = rows.reduce((a, r) => a + r.pesoBruto, 0);
              const sumT = rows.reduce((a, r) => a + r.taraTotal, 0);
              const sumN = rows.reduce((a, r) => a + r.pesoNeto, 0);
              return (
                <div key={tipo} className="mt-4">
                  <h4
                    className={`mb-2 font-mono text-xs font-bold uppercase ${
                      tipo === 'MACHO' ? 'text-sky-400' : 'text-pink-400'
                    }`}
                  >
                    POLLO {tipo}
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-800">
                    <table className="w-full font-mono text-xs">
                      <thead>
                        <tr className="bg-[#090d16] text-[10px] uppercase text-slate-400">
                          <th className="px-2.5 py-2 text-left">N°</th>
                          <th className="px-2.5 py-2 text-left text-amber-300">Hora</th>
                          <th className="px-2.5 py-2 text-left">Tipo</th>
                          <th className="px-2.5 py-2 text-right">Jabas</th>
                          <th className="px-2.5 py-2 text-right">Aves</th>
                          <th className="px-2.5 py-2 text-right">P.Bruto</th>
                          <th className="px-2.5 py-2 text-right">Tara</th>
                          <th className="px-2.5 py-2 text-right text-emerald-400">P.Neto</th>
                          <th className="px-2.5 py-2 text-right">Prom</th>
                          <th className="px-2.5 py-2 text-right">Fecha</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {rows.map((r, i) => (
                          <tr key={r.id}>
                            <td className="px-2.5 py-1.5 text-slate-400">
                              {String(i + 1).padStart(2, '0')}
                            </td>
                            <td className="px-2.5 py-1.5 font-bold text-amber-300">
                              {extractHora(r.fechaHora)}
                            </td>
                            <td className="px-2.5 py-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                  tipoBeneficiadoOf(r) === 'LIMPIO'
                                    ? 'bg-cyan-500/20 text-cyan-300'
                                    : modalidadOf(r) === 'BENEFICIADO'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                {modalidadLabel(r)}
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-right">{r.jabas}</td>
                            <td className="px-2.5 py-1.5 text-right">{r.aves}</td>
                            <td className="px-2.5 py-1.5 text-right">{fmtNum(r.pesoBruto, 1)}</td>
                            <td className="px-2.5 py-1.5 text-right text-slate-400">
                              {fmtNum(r.taraTotal, 1)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-bold text-emerald-400">
                              {fmtNum(r.pesoNeto, 1)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right text-amber-300">
                              {fmtNum(r.pesoPromedio, 2)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right text-[10px] text-slate-400">
                              {extractFecha(r.fechaHora)}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-slate-800/70 font-bold text-white">
                          <td className="px-2.5 py-2">TOT</td>
                          <td />
                          <td />
                          <td className="px-2.5 py-2 text-right">{sumJ}</td>
                          <td className="px-2.5 py-2 text-right">{sumA}</td>
                          <td className="px-2.5 py-2 text-right">{fmtNum(sumB, 1)}</td>
                          <td className="px-2.5 py-2 text-right">{fmtNum(sumT, 1)}</td>
                          <td className="px-2.5 py-2 text-right text-emerald-300">
                            {fmtNum(sumN, 1)}
                          </td>
                          <td className="px-2.5 py-2 text-right text-amber-300">
                            {fmtNum(sumA > 0 ? sumN / sumA : 0, 2)}
                          </td>
                          <td />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}

            {clientePesadas.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-400">
                Este cliente aún no tiene pesadas registradas en esta jornada.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
