import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarPlus,
  Download,
  Lock,
  Mail,
  Pencil,
  RotateCcw,
  Save,
  Scale,
  Send,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AppConfig,
  Cliente,
  DevolucionItem,
  EliminacionAuditItem,
  Jornada,
  ModalidadPollo,
  PedidoItem,
  PesadaItem,
  ProductoTipo,
  Sede,
  StockIngreso,
  UserAccount,
  UserRole,
} from '../types/enriquez';
import {
  computePedidosResumen,
  extractHora,
  fmtInt,
  fmtNum,
  modalidadLabel,
  modalidadOf,
  type JornadaSobranteResumen,
} from '../utils/calculations';
import { PedidoGlobalBoard } from './PedidoGlobalBoard';

interface AdminDashboardViewProps {
  config: AppConfig;
  usuarios: UserAccount[];
  sedes: Sede[];
  clientes: Cliente[];
  jornadas: Jornada[];
  allStocks: StockIngreso[];
  allPedidos: PedidoItem[];
  allPesadas: PesadaItem[];
  allDevoluciones: DevolucionItem[];
  auditoriaEliminaciones: EliminacionAuditItem[];
  prevJornadaSobrante?: JornadaSobranteResumen | null;
  onSelectJornadaAndView: (jornadaId: string) => void;
  onOpenJornada: (sede: Sede, fechaDespachoIso?: string) => Promise<void>;
  onCloseJornada: (jornada: Jornada) => Promise<void>;
  onReactivateJornada: (jornada: Jornada) => Promise<void>;
  onUpdateJornada: (jornada: Jornada, patch: { fechaDespachoIso: string; sede: Sede }) => Promise<void>;
  onSendProgramacionBatch: (
    jornadaId: string,
    items: { clienteId: string; clienteNombre: string; modalidad: ModalidadPollo; producto: ProductoTipo; jabas: number }[],
  ) => Promise<void>;
  onSavePedidoGlobal: (
    jornadaId: string,
    data: {
      totalJabasMacho: number;
      totalJabasHembra: number;
      vivoJabasMacho: number;
      vivoJabasHembra: number;
      avesPorJabaMacho: number;
      avesPorJabaHembra: number;
      aperturaVivoMacho?: number;
      aperturaVivoHembra?: number;
      aperturaBenMachoJabas?: number;
      aperturaBenHembraJabas?: number;
      aperturaBenMachoUndExtra?: number;
      aperturaBenHembraUndExtra?: number;
      origenAperturaCodigo?: string;
    },
  ) => Promise<void>;
  onExportJornada: (jornada: Jornada, sendMail: boolean) => void;
  onSaveConfig: (next: AppConfig) => Promise<void>;
  onCreateUser: (data: {
    nombre: string;
    usuario: string;
    password: string;
    rol: UserRole;
    sedeDefault: string;
  }) => Promise<void>;
  onToggleUserActive: (u: UserAccount) => Promise<void>;
}

export function AdminDashboardView({
  config,
  usuarios,
  sedes,
  clientes,
  jornadas,
  allStocks,
  allPedidos,
  allPesadas,
  allDevoluciones,
  auditoriaEliminaciones,
  prevJornadaSobrante,
  onSelectJornadaAndView,
  onOpenJornada,
  onCloseJornada,
  onReactivateJornada,
  onUpdateJornada,
  onSendProgramacionBatch,
  onSavePedidoGlobal,
  onExportJornada,
  onSaveConfig,
  onCreateUser,
  onToggleUserActive,
}: AdminDashboardViewProps) {
  const [subTab, setSubTab] = useState<'control' | 'programacion' | 'auditoria' | 'personal' | 'config'>('control');

  // Night Programming (Laptop -> Tablet) states
  const openJornada = jornadas.find((j) => j.estado === 'A') || null;
  const [progModalidad, setProgModalidad] = useState<ModalidadPollo>('BENEFICIADO');
  const [progSedeId, setProgSedeId] = useState(sedes[0]?.id || '');
  const [progFechaDespacho, setProgFechaDespacho] = useState(() => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  });
  const [progDraft, setProgDraft] = useState<Record<string, { macho: string; hembra: string }>>({});
  const [sendingProg, setSendingProg] = useState(false);

  // Modificar Jornada modal desde Panel Admin
  const [editJor, setEditJor] = useState<Jornada | null>(null);
  const [editJorFecha, setEditJorFecha] = useState('');
  const [editJorSedeId, setEditJorSedeId] = useState('');
  const [savingEditJor, setSavingEditJor] = useState(false);

  // Pedido / Stock Global del día (Solo Admin) — Entrada directa STOCK NUEVO + APERTURA (Sobrante Anterior)
  const initPg = openJornada?.pedidoGlobal;
  const initApVM = initPg?.aperturaVivoMacho ?? 0;
  const initApVH = initPg?.aperturaVivoHembra ?? 0;
  const initApBM = initPg?.aperturaBenMachoJabas ?? 0;
  const initApBH = initPg?.aperturaBenHembraJabas ?? 0;
  const initApBMUnd = initPg?.aperturaBenMachoUndExtra ?? 0;
  const initApBHUnd = initPg?.aperturaBenHembraUndExtra ?? 0;

  const [pgVivoM, setPgVivoM] = useState(() =>
    initPg ? String(Math.max(0, initPg.vivoJabasMacho - initApVM)) : '',
  );
  const [pgVivoH, setPgVivoH] = useState(() =>
    initPg ? String(Math.max(0, initPg.vivoJabasHembra - initApVH)) : '',
  );
  const [pgBenM, setPgBenM] = useState(() =>
    initPg ? String(Math.max(0, initPg.totalJabasMacho - initPg.vivoJabasMacho - initApBM)) : '',
  );
  const [pgBenH, setPgBenH] = useState(() =>
    initPg ? String(Math.max(0, initPg.totalJabasHembra - initPg.vivoJabasHembra - initApBH)) : '',
  );
  // Campos de Apertura (sobrante del día anterior)
  const [apVivoM, setApVivoM] = useState(() => (initApVM > 0 ? String(initApVM) : ''));
  const [apVivoH, setApVivoH] = useState(() => (initApVH > 0 ? String(initApVH) : ''));
  const [apBenM, setApBenM] = useState(() => (initApBM > 0 ? String(initApBM) : ''));
  const [apBenH, setApBenH] = useState(() => (initApBH > 0 ? String(initApBH) : ''));
  const [apBenMUnd, setApBenMUnd] = useState(() => (initApBMUnd > 0 ? String(initApBMUnd) : ''));
  const [apBenHUnd, setApBenHUnd] = useState(() => (initApBHUnd > 0 ? String(initApBHUnd) : ''));
  const [apOrigenCod, setApOrigenCod] = useState(() => initPg?.origenAperturaCodigo || '');

  const [pgAvesM, setPgAvesM] = useState(() => String(initPg?.avesPorJabaMacho ?? config.avesPorJabaMacho ?? 7));
  const [pgAvesH, setPgAvesH] = useState(() => String(initPg?.avesPorJabaHembra ?? config.avesPorJabaHembra ?? 9));
  const [savingPg, setSavingPg] = useState(false);

  useEffect(() => {
    const pg = openJornada?.pedidoGlobal;
    if (!pg) return;
    const avm = pg.aperturaVivoMacho ?? 0;
    const avh = pg.aperturaVivoHembra ?? 0;
    const abm = pg.aperturaBenMachoJabas ?? 0;
    const abh = pg.aperturaBenHembraJabas ?? 0;
    const abmu = pg.aperturaBenMachoUndExtra ?? 0;
    const abhu = pg.aperturaBenHembraUndExtra ?? 0;
    setPgVivoM(String(Math.max(0, pg.vivoJabasMacho - avm)));
    setPgVivoH(String(Math.max(0, pg.vivoJabasHembra - avh)));
    setPgBenM(String(Math.max(0, pg.totalJabasMacho - pg.vivoJabasMacho - abm)));
    setPgBenH(String(Math.max(0, pg.totalJabasHembra - pg.vivoJabasHembra - abh)));
    setApVivoM(avm > 0 ? String(avm) : '');
    setApVivoH(avh > 0 ? String(avh) : '');
    setApBenM(abm > 0 ? String(abm) : '');
    setApBenH(abh > 0 ? String(abh) : '');
    setApBenMUnd(abmu > 0 ? String(abmu) : '');
    setApBenHUnd(abhu > 0 ? String(abhu) : '');
    setApOrigenCod(pg.origenAperturaCodigo || '');
    setPgAvesM(String(pg.avesPorJabaMacho || config.avesPorJabaMacho || 7));
    setPgAvesH(String(pg.avesPorJabaHembra || config.avesPorJabaHembra || 9));
  }, [openJornada?.id, openJornada?.pedidoGlobal?.actualizadoEn, config.avesPorJabaMacho, config.avesPorJabaHembra]);

  // Config form
  const [empresa, setEmpresa] = useState(config.empresa);
  const [correoExcel, setCorreoExcel] = useState(config.correoDestinoExcel);
  const [taraDef, setTaraDef] = useState(String(config.taraPorJabaDefault));
  const [taraBen, setTaraBen] = useState(String(config.taraBeneficiadoDefault ?? 2.5));
  const [aumBenGrams, setAumBenGrams] = useState(String(Math.round((config.aumentoBeneficiadoPorPolloKg ?? 0.2) * 1000)));
  const [avesM, setAvesM] = useState(String(config.avesPorJabaMacho));
  const [avesH, setAvesH] = useState(String(config.avesPorJabaHembra));
  const [jabasDef, setJabasDef] = useState(String(config.jabasPorPesadaDefault));
  const [savingCfg, setSavingCfg] = useState(false);

  // Create user form
  const [uNombre, setUNombre] = useState('');
  const [uUser, setUUser] = useState('');
  const [uPass, setUPass] = useState('');
  const [uRol, setURol] = useState<UserRole>('pesador');
  const [uSede, setUSede] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  // Global live metrics across all jornadas
  const openJornadas = jornadas.filter((j) => j.estado === 'A');
  const totalKgNeto = allPesadas.reduce((a, p) => a + p.pesoNeto, 0);
  const totalAvesDesp = allPesadas.reduce((a, p) => a + p.aves, 0);
  const totalJabasIng = allStocks.reduce((a, s) => a + s.jabas, 0);
  const totalJabasDesp = allPesadas.reduce((a, p) => a + p.jabas, 0);
  const totalDevKg = allDevoluciones.reduce((a, d) => a + d.pesoNeto, 0);
  const promGlobal = totalAvesDesp > 0 ? totalKgNeto / totalAvesDesp : 0;

  const handleSaveCfg = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await onSaveConfig({
        empresa: empresa.trim() || 'Grupo Enriquez · Distribución de Aves',
        correoDestinoExcel: correoExcel.trim(),
        taraPorJabaDefault: Math.max(0.5, Number(taraDef) || 7),
        taraBeneficiadoDefault: Math.max(0, Number(taraBen) || 2.5),
        aumentoBeneficiadoPorPolloKg: Math.max(0, (Number(aumBenGrams) || 200) / 1000),
        avesPorJabaMacho: Math.max(1, Number(avesM) || 7),
        avesPorJabaHembra: Math.max(1, Number(avesH) || 9),
        jabasPorPesadaDefault: Math.max(1, Number(jabasDef) || 5),
      });
    } finally {
      setSavingCfg(false);
    }
  };

  const handleSendProgramacion = async () => {
    if (!openJornada) return;
    const items: {
      clienteId: string;
      clienteNombre: string;
      modalidad: ModalidadPollo;
      producto: ProductoTipo;
      jabas: number;
    }[] = [];
    for (const c of clientes) {
      const row = progDraft[c.id];
      if (!row) continue;
      const m = Math.max(0, Math.floor(Number(row.macho) || 0));
      const h = Math.max(0, Math.floor(Number(row.hembra) || 0));
      if (m > 0) items.push({ clienteId: c.id, clienteNombre: c.nombre, modalidad: progModalidad, producto: 'MACHO', jabas: m });
      if (h > 0) items.push({ clienteId: c.id, clienteNombre: c.nombre, modalidad: progModalidad, producto: 'HEMBRA', jabas: h });
    }
    if (items.length === 0) return;
    setSendingProg(true);
    try {
      await onSendProgramacionBatch(openJornada.id, items);
      setProgDraft({});
    } finally {
      setSendingProg(false);
    }
  };

  const handleNewUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!uNombre.trim() || !uUser.trim() || uPass.length < 6) return;
    setCreatingUser(true);
    try {
      await onCreateUser({
        nombre: uNombre.trim(),
        usuario: uUser.trim().toLowerCase(),
        password: uPass,
        rol: uRol,
        sedeDefault: uSede.trim(),
      });
      setUNombre('');
      setUUser('');
      setUPass('');
      setUSede('');
    } finally {
      setCreatingUser(false);
    }
  };

  return (
    <section className="space-y-5">
      {/* Executive Header */}
      <div className="glass-panel relative overflow-hidden rounded-2xl p-5">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-600 via-amber-400 to-emerald-400" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              GRUPO ENRIQUEZ · PANEL DE ADMINISTRACIÓN Y CONTROL GERENCIAL
            </span>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-white">
              Centro de Control · {config.empresa}
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              Supervisión en tiempo real de plantas, pesadores, stock, despachos, mermas y envío de
              reportes Excel.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#0b101b] p-1">
            <button
              type="button"
              onClick={() => setSubTab('control')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                subTab === 'control'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Control en Vivo
            </button>
            <button
              type="button"
              onClick={() => setSubTab('programacion')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                subTab === 'programacion'
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                  : 'text-amber-300 hover:bg-amber-500/10'
              }`}
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Programar Planta
            </button>
            <button
              type="button"
              onClick={() => setSubTab('auditoria')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                subTab === 'auditoria'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                  : auditoriaEliminaciones.length > 0
                    ? 'text-rose-300 hover:bg-rose-500/10'
                    : 'text-slate-400 hover:text-white'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Auditoría ({auditoriaEliminaciones.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('personal')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                subTab === 'personal'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Personal ({usuarios.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('config')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                subTab === 'config'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              Parámetros &amp; Correo
            </button>
          </div>
        </div>

        {/* Global KPIs */}
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3.5">
            <p className="font-mono text-[10px] uppercase text-slate-400">Jornadas Activas</p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">
              {openJornadas.length}{' '}
              <span className="text-xs font-normal text-slate-500">/ {jornadas.length} total</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3.5">
            <p className="font-mono text-[10px] uppercase text-slate-400">Despacho Acumulado</p>
            <p className="mt-1 font-mono text-2xl font-bold text-white">
              {fmtNum(totalKgNeto, 1)} <span className="text-xs text-slate-400">kg</span>
            </p>
            <p className="font-mono text-[10px] text-emerald-400">
              {fmtInt(totalAvesDesp)} aves · Prom {fmtNum(promGlobal, 3)} kg
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3.5">
            <p className="font-mono text-[10px] uppercase text-slate-400">Balance Jabas Global</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-300">
              {fmtInt(totalJabasIng - totalJabasDesp)}{' '}
              <span className="text-xs text-slate-400">sobrante</span>
            </p>
            <p className="font-mono text-[10px] text-slate-400">
              Ing: {fmtInt(totalJabasIng)} · Desp: {fmtInt(totalJabasDesp)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-3.5">
            <p className="font-mono text-[10px] uppercase text-slate-400">Devoluciones / Merma</p>
            <p className="mt-1 font-mono text-2xl font-bold text-rose-400">
              {fmtNum(totalDevKg, 1)} <span className="text-xs text-slate-400">kg</span>
            </p>
            <p className="font-mono text-[10px] text-slate-400">
              {allDevoluciones.length} incidencia(s)
            </p>
          </div>
        </div>
      </div>

      {/* SUBTAB 1: LIVE JORNADAS AUDIT */}
      {subTab === 'control' && (
        <div className="space-y-4">
          {openJornada && (
            <PedidoGlobalBoard
              jornada={openJornada}
              pesadas={allPesadas.filter((p) => p.jornadaId === openJornada.id)}
              config={config}
              isAdmin
              onConfigureClick={() => setSubTab('programacion')}
            />
          )}

          <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 bg-[#131b2c] px-4 py-3">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-white">
              <Scale className="h-4 w-4 text-amber-400" />
              Monitor de Todas las Jornadas (Tiempo Real)
            </h2>
            <span className="font-mono text-[10px] text-slate-400">
              CORREO EXCEL: {config.correoDestinoExcel || 'Sin configurar'}
            </span>
          </div>

          {jornadas.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              Aún no existen jornadas registradas. Cuando un pesador (o tú) abra una jornada,
              aparecerá aquí en tiempo real con su Excel listo para descargar o enviar.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {jornadas.map((j) => {
                const jPes = allPesadas.filter((p) => p.jornadaId === j.id);
                const jStk = allStocks.filter((s) => s.jornadaId === j.id);
                const jDev = allDevoluciones.filter((d) => d.jornadaId === j.id);
                const kg = jPes.reduce((a, p) => a + p.pesoNeto, 0);
                const jabasDesp = jPes.reduce((a, p) => a + p.jabas, 0);
                const jabasIng = jStk.reduce((a, s) => a + s.jabas, 0);

                return (
                  <div
                    key={j.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 hover:bg-slate-800/30"
                  >
                    <div className="space-y-1">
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
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                          Sede {j.sedeNombre}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-slate-400">
                        Pesador: <strong className="text-slate-200">{j.pesadorNombre}</strong> ·
                        Inicio: {j.fechaInicio}
                      </p>
                      <div className="flex flex-wrap gap-3 font-mono text-[11px]">
                        <span className="text-sky-300">Stock: {jabasIng} j</span>
                        <span className="text-emerald-400">
                          Despacho: {jabasDesp} j ({fmtNum(kg, 1)} kg)
                        </span>
                        <span className="text-amber-300">Sobrante: {jabasIng - jabasDesp} j</span>
                        {jDev.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-rose-400">
                            <AlertTriangle className="h-3 w-3" />
                            Devol: {jDev.length}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectJornadaAndView(j.id)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-amber-400/50"
                      >
                        Auditar Detalle
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportJornada(j, false)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Excel
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportJornada(j, true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Enviar Correo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditJor(j);
                          setEditJorFecha((j.fechaRegistro || progFechaDespacho).replace(/\//g, '-'));
                          setEditJorSedeId(j.sedeId || sedes[0]?.id || '');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Modificar
                      </button>
                      {j.estado === 'C' && (
                        <button
                          type="button"
                          onClick={() => onReactivateJornada(j)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reactivar
                        </button>
                      )}
                      {j.estado === 'A' && (
                        <button
                          type="button"
                          onClick={() => onCloseJornada(j)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Cerrar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: PROGRAMACIÓN NOCTURNA (LAPTOP -> TABLET DE PLANTA) */}
      {subTab === 'programacion' && (() => {
        const curPed = openJornada
          ? allPedidos.filter((p) => p.jornadaId === openJornada.id && modalidadOf(p) === progModalidad)
          : [];
        const openPesadas = openJornada ? allPesadas.filter((p) => p.jornadaId === openJornada.id) : [];
        const resumenPed = computePedidosResumen(curPed);
        const draftTotalM = clientes.reduce((a, c) => a + Math.max(0, Math.floor(Number(progDraft[c.id]?.macho) || 0)), 0);
        const draftTotalH = clientes.reduce((a, c) => a + Math.max(0, Math.floor(Number(progDraft[c.id]?.hembra) || 0)), 0);
        const draftTotal = draftTotalM + draftTotalH;
        const activeSede = sedes.find((s) => s.id === progSedeId) || sedes[0] || null;

        const nApVivoM = Math.max(0, Math.floor(Number(apVivoM) || 0));
        const nApVivoH = Math.max(0, Math.floor(Number(apVivoH) || 0));
        const nApBenM = Math.max(0, Math.floor(Number(apBenM) || 0));
        const nApBenH = Math.max(0, Math.floor(Number(apBenH) || 0));
        const nApBenMUnd = Math.max(0, Math.floor(Number(apBenMUnd) || 0));
        const nApBenHUnd = Math.max(0, Math.floor(Number(apBenHUnd) || 0));

        const nNewVivoM = Math.max(0, Math.floor(Number(pgVivoM) || 0));
        const nNewVivoH = Math.max(0, Math.floor(Number(pgVivoH) || 0));
        const nNewBenM = Math.max(0, Math.floor(Number(pgBenM) || 0));
        const nNewBenH = Math.max(0, Math.floor(Number(pgBenH) || 0));

        const nVivoM = nApVivoM + nNewVivoM;
        const nVivoH = nApVivoH + nNewVivoH;
        const nBenM = nApBenM + nNewBenM;
        const nBenH = nApBenH + nNewBenH;
        const nTotalM = nVivoM + nBenM;
        const nTotalH = nVivoH + nBenH;
        const nAvesM = Math.max(1, Math.floor(Number(pgAvesM) || config.avesPorJabaMacho || 7));
        const nAvesH = Math.max(1, Math.floor(Number(pgAvesH) || config.avesPorJabaHembra || 9));
        const calcBenUndM = nBenM * nAvesM + nApBenMUnd;
        const calcBenUndH = nBenH * nAvesH + nApBenHUnd;

        const handleLoadPrevSobrante = () => {
          if (!prevJornadaSobrante) return;
          setApVivoM(prevJornadaSobrante.vivoMachoJabas > 0 ? String(prevJornadaSobrante.vivoMachoJabas) : '');
          setApVivoH(prevJornadaSobrante.vivoHembraJabas > 0 ? String(prevJornadaSobrante.vivoHembraJabas) : '');
          setApBenM(prevJornadaSobrante.benMachoJabasEq > 0 ? String(prevJornadaSobrante.benMachoJabasEq) : '');
          setApBenH(prevJornadaSobrante.benHembraJabasEq > 0 ? String(prevJornadaSobrante.benHembraJabasEq) : '');
          setApBenMUnd(prevJornadaSobrante.benMachoUndRest > 0 ? String(prevJornadaSobrante.benMachoUndRest) : '');
          setApBenHUnd(prevJornadaSobrante.benHembraUndRest > 0 ? String(prevJornadaSobrante.benHembraUndRest) : '');
          setApOrigenCod(prevJornadaSobrante.jornadaCodigo);
        };

        const handleSaveGlobal = async (e: FormEvent) => {
          e.preventDefault();
          if (!openJornada) return;
          setSavingPg(true);
          try {
            await onSavePedidoGlobal(openJornada.id, {
              totalJabasMacho: nTotalM,
              totalJabasHembra: nTotalH,
              vivoJabasMacho: nVivoM,
              vivoJabasHembra: nVivoH,
              avesPorJabaMacho: nAvesM,
              avesPorJabaHembra: nAvesH,
              aperturaVivoMacho: nApVivoM,
              aperturaVivoHembra: nApVivoH,
              aperturaBenMachoJabas: nApBenM,
              aperturaBenHembraJabas: nApBenH,
              aperturaBenMachoUndExtra: nApBenMUnd,
              aperturaBenHembraUndExtra: nApBenHUnd,
              origenAperturaCodigo: apOrigenCod || undefined,
            });
          } finally {
            setSavingPg(false);
          }
        };

        return (
          <div className="space-y-4">
            {/* BLOQUE PRINCIPAL: PEDIDO / STOCK GLOBAL DEL DÍA (SOLO ADMINISTRADOR) */}
            <div className="glass-panel rounded-2xl border border-amber-400/35 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-rose-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-rose-300">
                    Solo Administrador · Stock / Pedido Global
                  </span>
                  <h2 className="mt-1 font-display text-base font-extrabold text-white sm:text-lg">
                    Pedido / Stock Global (VIVO en Jabas · BENEFICIADO en Jabas → Unidades)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Ingresa directo cuántas jabas van a <strong>VIVO (JM / JH)</strong> y cuántas van a{' '}
                    <strong>BENEFICIADO (JM / JH)</strong>. Beneficiado se convierte automáticamente en unidades
                    para descontarse en el cuadro central conforme van pesando.
                  </p>
                </div>
              </div>

              {openJornada ? (
                <form onSubmit={handleSaveGlobal} className="mt-4 space-y-4">
                  {/* BLOQUE 1: APERTURA (SOBRANTE DEL DÍA ANTERIOR) */}
                  <div className="rounded-xl border border-violet-400/40 bg-violet-500/[0.08] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-violet-300">
                          1. APERTURA · Sobrante del Día Anterior (Opcional)
                        </span>
                        <p className="text-[11px] text-slate-300">
                          Lo que te quedó sin vender ayer pasa aquí como <strong>Apertura</strong> para venderlo hoy
                          (solo o sumado al stock nuevo).
                        </p>
                      </div>
                      {prevJornadaSobrante && prevJornadaSobrante.hasAnySobrante && (
                        <button
                          type="button"
                          onClick={handleLoadPrevSobrante}
                          className="rounded-xl bg-gradient-to-r from-violet-500 to-amber-400 px-3.5 py-2 text-[11px] font-extrabold text-slate-950 shadow hover:brightness-110"
                        >
                          Traer Sobrante Anterior ({prevJornadaSobrante.fechaRegistro})
                        </button>
                      )}
                    </div>
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                      <label className="block rounded-lg border border-violet-500/35 bg-[#0b101b] p-2.5">
                        <span className="block font-mono text-[9px] font-bold uppercase text-amber-300">
                          Ap. VIVO Macho (j)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={apVivoM}
                          onChange={(e) => setApVivoM(e.target.value)}
                          placeholder="0"
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2 py-1.5 font-mono text-sm font-bold text-violet-200 outline-none focus:border-violet-400"
                        />
                      </label>
                      <label className="block rounded-lg border border-violet-500/35 bg-[#0b101b] p-2.5">
                        <span className="block font-mono text-[9px] font-bold uppercase text-amber-300">
                          Ap. VIVO Hembra (j)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={apVivoH}
                          onChange={(e) => setApVivoH(e.target.value)}
                          placeholder="0"
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2 py-1.5 font-mono text-sm font-bold text-violet-200 outline-none focus:border-violet-400"
                        />
                      </label>
                      <label className="block rounded-lg border border-violet-500/35 bg-[#0b101b] p-2.5">
                        <span className="block font-mono text-[9px] font-bold uppercase text-emerald-300">
                          Ap. BENEF. Macho (j)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={apBenM}
                          onChange={(e) => setApBenM(e.target.value)}
                          placeholder="0"
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2 py-1.5 font-mono text-sm font-bold text-violet-200 outline-none focus:border-violet-400"
                        />
                      </label>
                      <label className="block rounded-lg border border-violet-500/35 bg-[#0b101b] p-2.5">
                        <span className="block font-mono text-[9px] font-bold uppercase text-emerald-300">
                          Ap. BENEF. Hembra (j)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={apBenH}
                          onChange={(e) => setApBenH(e.target.value)}
                          placeholder="0"
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2 py-1.5 font-mono text-sm font-bold text-violet-200 outline-none focus:border-violet-400"
                        />
                      </label>
                      <label className="block rounded-lg border border-violet-500/35 bg-[#0b101b] p-2.5">
                        <span className="block font-mono text-[9px] font-bold uppercase text-cyan-300">
                          Ap. Benef. M (u. sueltas)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={apBenMUnd}
                          onChange={(e) => setApBenMUnd(e.target.value)}
                          placeholder="0"
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2 py-1.5 font-mono text-sm font-bold text-cyan-200 outline-none focus:border-cyan-400"
                        />
                      </label>
                      <label className="block rounded-lg border border-violet-500/35 bg-[#0b101b] p-2.5">
                        <span className="block font-mono text-[9px] font-bold uppercase text-cyan-300">
                          Ap. Benef. H (u. sueltas)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={apBenHUnd}
                          onChange={(e) => setApBenHUnd(e.target.value)}
                          placeholder="0"
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2 py-1.5 font-mono text-sm font-bold text-cyan-200 outline-none focus:border-cyan-400"
                        />
                      </label>
                    </div>
                  </div>

                  {/* BLOQUE 2: STOCK NUEVO DEL DÍA */}
                  <div className="space-y-2">
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      2. STOCK NUEVO DEL DÍA (Camión / Compra de Hoy)
                    </span>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                      <label className="block rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-amber-300">
                          VIVO · Macho (JM)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={pgVivoM}
                          onChange={(e) => setPgVivoM(e.target.value)}
                          placeholder="Ej. 100"
                          className="mt-1 w-full rounded-lg border border-amber-500/40 bg-[#121a2d] px-2.5 py-2 font-mono text-base font-bold text-amber-200 outline-none focus:border-amber-400"
                        />
                      </label>
                      <label className="block rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-amber-300">
                          VIVO · Hembra (JH)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={pgVivoH}
                          onChange={(e) => setPgVivoH(e.target.value)}
                          placeholder="Ej. 50"
                          className="mt-1 w-full rounded-lg border border-amber-500/40 bg-[#121a2d] px-2.5 py-2 font-mono text-base font-bold text-amber-200 outline-none focus:border-amber-400"
                        />
                      </label>
                      <label className="block rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-emerald-300">
                          BENEF. · Macho (JM)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={pgBenM}
                          onChange={(e) => setPgBenM(e.target.value)}
                          placeholder="Ej. 200"
                          className="mt-1 w-full rounded-lg border border-emerald-500/40 bg-[#121a2d] px-2.5 py-2 font-mono text-base font-bold text-emerald-200 outline-none focus:border-emerald-400"
                        />
                      </label>
                      <label className="block rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-emerald-300">
                          BENEF. · Hembra (JH)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={pgBenH}
                          onChange={(e) => setPgBenH(e.target.value)}
                          placeholder="Ej. 50"
                          className="mt-1 w-full rounded-lg border border-emerald-500/40 bg-[#121a2d] px-2.5 py-2 font-mono text-base font-bold text-emerald-200 outline-none focus:border-emerald-400"
                        />
                      </label>
                      <label className="block rounded-xl border border-slate-800 bg-[#0b101b] p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-slate-400">
                          Aves/Jaba Macho
                        </span>
                        <input
                          type="number"
                          min="1"
                          value={pgAvesM}
                          onChange={(e) => setPgAvesM(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2.5 py-2 font-mono text-base font-bold text-slate-200 outline-none focus:border-sky-400"
                        />
                      </label>
                      <label className="block rounded-xl border border-slate-800 bg-[#0b101b] p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-slate-400">
                          Aves/Jaba Hembra
                        </span>
                        <input
                          type="number"
                          min="1"
                          value={pgAvesH}
                          onChange={(e) => setPgAvesH(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2.5 py-2 font-mono text-base font-bold text-slate-200 outline-none focus:border-pink-400"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Vista previa automática Total (Apertura + Stock Nuevo) */}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-700 bg-[#0b101b] p-3 font-mono text-xs">
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Total Disponible (Apertura + Stock Día)
                      </p>
                      <p className="mt-1 text-sm font-extrabold text-white">
                        {fmtInt(nTotalM)} JM · {fmtInt(nTotalH)} JH{' '}
                        <span className="text-amber-300">({fmtInt(nTotalM + nTotalH)} j.)</span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 font-mono text-xs">
                      <p className="text-[10px] font-bold uppercase text-amber-300">Despacho VIVO (Jabas)</p>
                      <p className="mt-1 text-sm font-extrabold text-white">
                        {fmtInt(nVivoM)} JM · {fmtInt(nVivoH)} JH
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 font-mono text-xs">
                      <p className="text-[10px] font-bold uppercase text-emerald-300">
                        BENEFICIADO (Descuenta en Unidades)
                      </p>
                      <p className="mt-1 text-sm font-extrabold text-emerald-200">
                        {fmtInt(calcBenUndM)} u. M · {fmtInt(calcBenUndH)} u. H
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingPg || (nTotalM === 0 && nTotalH === 0 && nApBenMUnd === 0 && nApBenHUnd === 0)}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-40"
                    >
                      <Save className="h-4 w-4" />
                      {savingPg ? 'Guardando...' : 'Guardar Apertura + Stock Global en Vivo'}
                    </button>
                  </div>
                </form>
              ) : (
                <p className="mt-3 text-xs text-amber-200">
                  Abre primero una jornada abajo (con su fecha de despacho y zona) para cargar el Pedido / Stock Global.
                </p>
              )}
            </div>

            {openJornada && (
              <PedidoGlobalBoard
                jornada={openJornada}
                pesadas={openPesadas}
                config={config}
                isAdmin
              />
            )}

            <div className="glass-panel rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-extrabold text-white sm:text-lg">
                    Programación de Pedidos (Laptop → Tablet de Planta)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Divide proporcionalmente Macho / Hembra por cliente (Vivo o Beneficiado) y envíalo
                    directo a la tablet. Los pesadores podrán atender esto y además registrar ventas adicionales.
                  </p>
                </div>

                {/* Modalidad Switcher */}
                <div className="grid grid-cols-2 rounded-xl border border-slate-800 bg-[#090d16] p-1">
                  <button
                    type="button"
                    onClick={() => setProgModalidad('BENEFICIADO')}
                    className={`rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                      progModalidad === 'BENEFICIADO'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    BENEFICIADO (70%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setProgModalidad('VIVO')}
                    className={`rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                      progModalidad === 'VIVO'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    POLLO VIVO (30%)
                  </button>
                </div>
              </div>

              {!openJornada ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs">
                  <div className="space-y-1">
                    <p className="font-bold text-amber-200">No hay una jornada abierta para programar.</p>
                    <p className="text-slate-300">
                      Abre la jornada desde aquí en 1 clic para enviar la programación nocturna a la tablet.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={progFechaDespacho}
                      onChange={(e) => setProgFechaDespacho(e.target.value)}
                      className="rounded-xl border border-amber-400/40 bg-[#0b101b] px-3 py-2 font-mono text-xs font-bold text-white"
                      title="Fecha de despacho (modificable)"
                    />
                    {sedes.length > 0 && (
                      <select
                        value={activeSede?.id || ''}
                        onChange={(e) => setProgSedeId(e.target.value)}
                        className="rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-white"
                      >
                        {sedes.map((s) => (
                          <option key={s.id} value={s.id}>
                            Zona {s.nombre}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      disabled={!activeSede}
                      onClick={() => activeSede && onOpenJornada(activeSede, progFechaDespacho)}
                      className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-40"
                    >
                      Abrir Jornada Ahora
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
                    <span className="font-mono text-emerald-300">
                      DESTINO: <strong>JORNADA {openJornada.codigo}</strong> · Sede {openJornada.sedeNombre} ·{' '}
                      <strong className="text-amber-300">{progModalidad}</strong>
                    </span>
                    <span className="font-mono text-[11px] text-slate-300">
                      Ya enviado: <strong className="text-white">{resumenPed.totalProg} prog</strong> +{' '}
                      <strong className="text-violet-300">{resumenPed.totalAdic} adic</strong>
                    </span>
                  </div>

                  {clientes.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      Registra primero tus clientes en la pestaña Catálogos.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800 bg-[#0b101b]">
                      {clientes.map((c) => {
                        const d = progDraft[c.id] || { macho: '', hembra: '' };
                        const m = Math.max(0, Math.floor(Number(d.macho) || 0));
                        const h = Math.max(0, Math.floor(Number(d.hembra) || 0));
                        const tot = m + h;
                        const existing = resumenPed.rows.find((r) => r.clienteNombre === c.nombre);
                        return (
                          <div key={c.id} className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-12 sm:items-center">
                            <div className="sm:col-span-5">
                              <p className="font-display text-sm font-bold text-white">{c.nombre}</p>
                              <p className="font-mono text-[10px] text-slate-400">
                                {existing
                                  ? `En tablet: ${existing.machoProg}M/${existing.hembraProg}H prog · +${existing.totalAdic} adic`
                                  : c.zona || 'Sin programación aún'}
                              </p>
                            </div>
                            <div className="grid grid-cols-2 gap-2 sm:col-span-4">
                              <label className="block">
                                <span className="block font-mono text-[9px] uppercase text-sky-400">Macho (jabas)</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={d.macho}
                                  onChange={(e) =>
                                    setProgDraft((prev) => ({
                                      ...prev,
                                      [c.id]: { macho: e.target.value, hembra: prev[c.id]?.hembra || '' },
                                    }))
                                  }
                                  placeholder="0"
                                  className="mt-0.5 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2.5 py-1.5 font-mono text-sm font-bold text-white outline-none focus:border-sky-400"
                                />
                              </label>
                              <label className="block">
                                <span className="block font-mono text-[9px] uppercase text-pink-400">Hembra (jabas)</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={d.hembra}
                                  onChange={(e) =>
                                    setProgDraft((prev) => ({
                                      ...prev,
                                      [c.id]: { macho: prev[c.id]?.macho || '', hembra: e.target.value },
                                    }))
                                  }
                                  placeholder="0"
                                  className="mt-0.5 w-full rounded-lg border border-slate-700 bg-[#121a2d] px-2.5 py-1.5 font-mono text-sm font-bold text-white outline-none focus:border-pink-400"
                                />
                              </label>
                            </div>
                            <div className="flex items-center justify-between font-mono text-xs sm:col-span-3 sm:justify-end sm:gap-2">
                              <span className="text-slate-400 sm:hidden">Total a enviar:</span>
                              {tot > 0 ? (
                                <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-bold text-amber-300">
                                  {tot} j ({Math.round((m / tot) * 100)}%M / {Math.round((h / tot) * 100)}%H)
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-600">—</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <p className="font-mono text-xs text-slate-300">
                      Por enviar ({progModalidad}): <strong className="text-sky-300">{draftTotalM} M</strong> +{' '}
                      <strong className="text-pink-300">{draftTotalH} H</strong> ={' '}
                      <strong className="text-amber-300">{draftTotal} jabas</strong>
                    </p>
                    <button
                      type="button"
                      disabled={sendingProg || draftTotal === 0}
                      onClick={handleSendProgramacion}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-40"
                    >
                      <Send className="h-4 w-4" />
                      {sendingProg ? 'Enviando a tablet...' : `Enviar Programación a Planta (${draftTotal} j)`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* SUBTAB 3: AUDITORÍA SILENCIOSA (BACKUP PRIVADO DE REGISTROS ELIMINADOS) */}
      {subTab === 'auditoria' && (
        <div className="glass-panel overflow-hidden rounded-2xl border border-rose-500/30">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-rose-950/30 px-4 py-3.5">
            <div>
              <span className="rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-rose-300">
                Confidencial · Solo Administrador (Invisible para Pesadores)
              </span>
              <h2 className="mt-1 font-display text-sm font-extrabold uppercase tracking-wider text-white sm:text-base">
                Backup Silencioso de Registros Borrados ({auditoriaEliminaciones.length})
              </h2>
              <p className="text-xs text-slate-400">
                Cada vez que un pesador borra una pesada o devolución para corregirla, aquí queda guardado
                automáticamente el respaldo original con su hora exacta, peso y quién la eliminó.
              </p>
            </div>
          </div>

          {auditoriaEliminaciones.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              No se han eliminado pesadas ni devoluciones todavía. Cuando alguien borre un registro,
              aparecerá automáticamente aquí con todos los datos originales.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0c1220] text-[10px] uppercase text-slate-400">
                    <th className="px-3 py-2 text-rose-300">Hora Borrado</th>
                    <th className="px-3 py-2 text-amber-300">Hora Orig.</th>
                    <th className="px-3 py-2">Eliminado Por</th>
                    <th className="px-3 py-2">Tipo</th>
                    <th className="px-3 py-2">Cliente</th>
                    <th className="px-3 py-2">Mod. / Prod.</th>
                    <th className="px-3 py-2 text-right">Jabas / Und.</th>
                    <th className="px-3 py-2 text-right">Bruto</th>
                    <th className="px-3 py-2 text-right text-rose-300">P. Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {auditoriaEliminaciones.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-800/30">
                      <td className="whitespace-nowrap px-3 py-2 font-bold text-rose-300">
                        {a.eliminadoFechaHora}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-amber-300">
                        {extractHora(a.fechaHoraOriginal)}
                      </td>
                      <td className="px-3 py-2 font-sans text-white">
                        <strong>{a.eliminadoPorNombre}</strong>
                        <span className="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] uppercase text-slate-300">
                          {a.eliminadoPorRol}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            a.tipoRegistro === 'PESADA'
                              ? 'bg-amber-500/20 text-amber-200'
                              : 'bg-rose-500/20 text-rose-200'
                          }`}
                        >
                          {a.tipoRegistro}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-sans font-semibold text-white">
                        {a.clienteNombre}
                        {a.esAdicional && (
                          <span className="ml-1 rounded bg-violet-500/25 px-1 py-0.5 font-mono text-[9px] text-violet-200">
                            ADIC
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {modalidadLabel(a)} · {a.producto}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {a.jabas}j / {a.aves}u
                      </td>
                      <td className="px-3 py-2 text-right text-slate-300">{fmtNum(a.pesoBruto, 1)}</td>
                      <td className="px-3 py-2 text-right font-bold text-rose-300">
                        {fmtNum(a.pesoNeto, 1)} kg
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: PERSONAL / PESADORES */}
      {subTab === 'personal' && (
        <div className="grid min-w-0 gap-5 lg:grid-cols-5">
          <form onSubmit={handleNewUser} className="glass-panel min-w-0 space-y-3 rounded-2xl p-5 lg:col-span-2">
            <div className="flex items-center gap-2 text-amber-400">
              <UserPlus className="h-4 w-4" />
              <h2 className="font-display text-sm font-extrabold uppercase text-white">
                Crear Cuenta de Personal
              </h2>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                Nombre Completo
              </label>
              <input
                type="text"
                required
                value={uNombre}
                onChange={(e) => setUNombre(e.target.value)}
                placeholder="Ej. Carlos Mendoza"
                className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                Usuario o Correo
              </label>
              <input
                type="text"
                required
                value={uUser}
                onChange={(e) => setUUser(e.target.value)}
                placeholder="Ej. pesador02 (o correo completo)"
                className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                Contraseña (mín. 6 caracteres)
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={uPass}
                onChange={(e) => setUPass(e.target.value)}
                placeholder="Clave de acceso..."
                className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-400"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Rol
                </label>
                <select
                  value={uRol}
                  onChange={(e) => setURol(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="pesador">Pesador (Planta)</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Sede Base
                </label>
                <input
                  type="text"
                  value={uSede}
                  onChange={(e) => setUSede(e.target.value)}
                  placeholder="Ej. Chincha"
                  className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 text-xs text-white outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={creatingUser}
              className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-xs font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-50"
            >
              {creatingUser ? 'Creando cuenta...' : 'Crear Cuenta de Acceso'}
            </button>
          </form>

          <div className="glass-panel overflow-hidden rounded-2xl lg:col-span-3">
            <div className="border-b border-slate-800 bg-[#131b2c] px-4 py-3 font-display text-sm font-bold uppercase text-white">
              Cuentas Registradas ({usuarios.length})
            </div>
            <div className="divide-y divide-slate-800/80 text-xs">
              {usuarios.map((u) => (
                <div key={u.uid} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{u.nombre}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                          u.rol === 'admin'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {u.rol}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-400">
                      {u.email} {u.sedeDefault ? `· Sede ${u.sedeDefault}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleUserActive(u)}
                    className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold ${
                      u.activo
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border border-rose-500/40 bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {u.activo ? 'ACTIVO' : 'BLOQUEADO'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: GLOBAL CONFIG & EXCEL EMAIL */}
      {subTab === 'config' && (
        <form onSubmit={handleSaveCfg} className="glass-panel max-w-2xl space-y-4 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-amber-400">
            <Settings className="h-4 w-4" />
            <h2 className="font-display text-base font-extrabold uppercase text-white">
              Configuración de Empresa, Balanza y Correo Excel
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                Nombre de la Empresa / Razón Social (Perú)
              </label>
              <input
                type="text"
                value={empresa}
                onChange={(e) => setEmpresa(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[10px] uppercase text-amber-300">
                Correo Electrónico Destino para Reportes Excel (.xlsx)
              </label>
              <input
                type="email"
                value={correoExcel}
                onChange={(e) => setCorreoExcel(e.target.value)}
                placeholder="gerencia@tuempresa.pe"
                className="w-full rounded-xl border border-amber-500/40 bg-[#0b101b] px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                Tara Estándar Jaba Vivo (kg)
              </label>
              <input
                type="number"
                step="0.1"
                value={taraDef}
                onChange={(e) => setTaraDef(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 font-mono text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-emerald-300">
                Tara Jaba/Tina Beneficiado (kg)
              </label>
              <input
                type="number"
                step="0.1"
                value={taraBen}
                onChange={(e) => setTaraBen(e.target.value)}
                className="w-full rounded-xl border border-emerald-500/40 bg-[#0b101b] px-3 py-2 font-mono text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-emerald-300">
                Aumento Beneficiado por Pollo (gramos)
              </label>
              <input
                type="number"
                step="10"
                min="0"
                value={aumBenGrams}
                onChange={(e) => setAumBenGrams(e.target.value)}
                className="w-full rounded-xl border border-emerald-500/40 bg-[#0b101b] px-3 py-2 font-mono text-sm font-bold text-emerald-300 outline-none"
              />
              <p className="mt-0.5 text-[10px] text-slate-400">Por defecto: 200 g (+0.200 kg solo en Pollo Carne; Pollo Limpio siempre 0 g)</p>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                Jabas por Pesada (Por defecto)
              </label>
              <input
                type="number"
                value={jabasDef}
                onChange={(e) => setJabasDef(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 font-mono text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-sky-300">
                Aves/Jaba Pollo Macho
              </label>
              <input
                type="number"
                value={avesM}
                onChange={(e) => setAvesM(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 font-mono text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-pink-300">
                Aves/Jaba Pollo Hembra
              </label>
              <input
                type="number"
                value={avesH}
                onChange={(e) => setAvesH(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0b101b] px-3 py-2 font-mono text-sm text-white outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingCfg}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {savingCfg ? 'Guardando...' : 'Guardar Configuración Global'}
          </button>
        </form>
      )}

      {/* Modal: Modificar Fecha de Despacho y Zona de Jornada */}
      {editJor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
          onClick={() => setEditJor(null)}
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
                <h3 className="font-display text-base font-extrabold text-white">{editJor.codigo}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditJor(null)}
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
                  value={editJorFecha}
                  onChange={(e) => setEditJorFecha(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#090d16] px-3 py-2.5 font-mono text-sm font-bold text-white outline-none focus:border-amber-400"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-mono text-[10px] font-bold uppercase text-slate-400">
                  Zona / Sede
                </span>
                <select
                  value={editJorSedeId}
                  onChange={(e) => setEditJorSedeId(e.target.value)}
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
                  onClick={() => setEditJor(null)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={savingEditJor || !editJorFecha || sedes.length === 0}
                  onClick={async () => {
                    const sede = sedes.find((s) => s.id === editJorSedeId) || sedes[0];
                    if (!sede) return;
                    setSavingEditJor(true);
                    try {
                      await onUpdateJornada(editJor, { fechaDespachoIso: editJorFecha, sede });
                      setEditJor(null);
                    } finally {
                      setSavingEditJor(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
                >
                  <Save className="h-4 w-4" />
                  {savingEditJor ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
