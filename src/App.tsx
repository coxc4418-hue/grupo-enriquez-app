import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Loader2,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  PackagePlus,
  RefreshCw,
  Scale,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, secondaryAuth } from './firebase';
import {
  DEFAULT_CONFIG,
  type AppConfig,
  type Cliente,
  type DevolucionItem,
  type EliminacionAuditItem,
  type JabaMovimiento,
  type JabaMovimientoTipo,
  type Jornada,
  type ModalidadPollo,
  type OrigenCamion,
  type PedidoItem,
  type PesadaItem,
  type ProductoTipo,
  type Sede,
  type SobranteCierreSnapshot,
  type StockIngreso,
  type TipoBeneficiado,
  type TipoIngresoStock,
  type TipoPedido,
  type UserAccount,
  type UserRole,
} from './types/enriquez';
import {
  computeJornadaSobrante,
  todayPeruIso,
  type JornadaSobranteResumen,
} from './utils/calculations';
import { downloadEnriquezExcel, exportAndSendExcelByEmail } from './utils/excelExport';
import { LoginScreen } from './components/LoginScreen';
import { JornadaResumenView } from './components/JornadaResumenView';
import { JornadasView } from './components/JornadasView';
import { OperacionView } from './components/OperacionView';
import { JabasCatalogosView } from './components/JabasCatalogosView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { IosInstallModal, detectIosEnvironment } from './components/IosInstallModal';
import { ServiceOutageScreen } from './components/ServiceOutageScreen';

// Interruptor maestro de bloqueo total por servicio caído (false = sistema 100% activo)
const SERVICE_OUTAGE_LOCK = false;

type AppTab =
  | 'resumen'
  | 'jornada'
  | 'stock'
  | 'pedidos'
  | 'pesada'
  | 'devolucion'
  | 'jabas'
  | 'catalogos'
  | 'admin';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function nowPeruParts() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const y = parts.year;
  const m = parts.month;
  const d = parts.day;
  const hh = parts.hour === '24' ? '00' : parts.hour;
  const mm = parts.minute;
  const ss = parts.second;
  return {
    codigo: `${y}${m}${d}-${hh}${mm}${ss}`,
    fechaHoraLarga: `${y}/${m}/${d} ${hh}:${mm}:${ss}`,
    fechaCorta: `${y}/${m}/${d}`,
    fechaCortaHora: `${d}/${m} ${hh}:${mm}:${ss}`,
  };
}

const ACCOUNT_CACHE_PREFIX = 'ge.account.';

/**
 * Con persistentLocalCache de Firestore, las escrituras sin internet se guardan
 * instantáneamente en IndexedDB local y se sincronizan solas al reconectar, pero
 * la promesa no se resuelve hasta que el servidor responda. Esta función evita que
 * los botones se queden cargando cuando la tablet está offline o con señal lenta.
 */
function commitOfflineSafe(op: Promise<unknown>): Promise<void> {
  op.catch((err) => console.warn('[GrupoEnriquez OfflineSync]', err));
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return Promise.resolve();
  }
  return Promise.race([
    op.then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, 2200)),
  ]);
}

function normalizeEmpresaLabel(empresa?: string): string {
  if (!empresa || !empresa.trim()) return DEFAULT_CONFIG.empresa;
  return empresa.replace(/aves\s+vivas/gi, 'Aves').trim();
}

export default function App() {
  if (SERVICE_OUTAGE_LOCK) {
    return <ServiceOutageScreen />;
  }
  return <AppContent />;
}

function AppContent() {
  const [isAdminRoute, setIsAdminRoute] = useState(() =>
    window.location.pathname.startsWith('/admin'),
  );
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'resumen',
  );

  // PWA Install Prompt (Android/Desktop) + iOS Safari Install Guide + Fullscreen + WakeLock
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const iosEnv = useMemo(() => detectIosEnvironment(), []);
  const canShowIosInstall = iosEnv.isIos && !iosEnv.isStandalone;
  const canInstallApp = Boolean(installPrompt) || canShowIosInstall;
  const [showIosInstallModal, setShowIosInstallModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wakeLocked, setWakeLocked] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [pendingByCol, setPendingByCol] = useState<Record<string, number>>({});
  const pendingSyncCount = useMemo(
    () => Object.values(pendingByCol).reduce((acc, n) => acc + n, 0),
    [pendingByCol],
  );
  const [clockPeru, setClockPeru] = useState(() =>
    new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date()),
  );

  // Live Firestore collections (100% real data, zero demo data)
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [usuarios, setUsuarios] = useState<UserAccount[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [origenes, setOrigenes] = useState<OrigenCamion[]>([]);
  const [jornadas, setJornadas] = useState<Jornada[]>([]);
  const [selectedJornadaId, setSelectedJornadaId] = useState<string | null>(null);

  const [allStocks, setAllStocks] = useState<StockIngreso[]>([]);
  const [allPedidos, setAllPedidos] = useState<PedidoItem[]>([]);
  const [allPesadas, setAllPesadas] = useState<PesadaItem[]>([]);
  const [allDevoluciones, setAllDevoluciones] = useState<DevolucionItem[]>([]);
  const [allJabasMovs, setAllJabasMovs] = useState<JabaMovimiento[]>([]);
  const [allAuditoria, setAllAuditoria] = useState<EliminacionAuditItem[]>([]);

  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  // Listen PWA install prompt, fullscreen changes, live Peru clock & Screen WakeLock
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onOnline = () => {
      setIsOnline(true);
      notify('Conexión recuperada. Sincronizando registros con la nube...');
    };
    const onOffline = () => {
      setIsOnline(false);
      notify('Modo Sin Internet activo. Todo lo que registres se guarda local y se sincroniza al reconectar.');
    };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('fullscreenchange', onFs);

    const tick = setInterval(() => {
      setClockPeru(
        new Intl.DateTimeFormat('es-PE', {
          timeZone: 'America/Lima',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(new Date()),
      );
    }, 1000);

    // Keep tablet screen awake while weighing in plant
    let sentinel: { release: () => Promise<void> } | null = null;
    const reqWake = async () => {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      if (!nav.wakeLock || document.visibilityState !== 'visible') return;
      try {
        sentinel = await nav.wakeLock.request('screen');
        setWakeLocked(true);
      } catch {
        setWakeLocked(false);
      }
    };
    reqWake();
    const onVis = () => {
      if (document.visibilityState === 'visible') reqWake();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('visibilitychange', onVis);
      clearInterval(tick);
      sentinel?.release().catch(() => {});
    };
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        notify('Modo Tablet Pantalla Completa activado.');
      } else {
        await document.exitFullscreen();
      }
    } catch {
      notify('Para pantalla completa en iPad/Safari usa "Agregar a pantalla de inicio".');
    }
  };

  const handleInstallApp = async () => {
    if (canShowIosInstall) {
      setShowIosInstallModal(true);
      return;
    }
    if (installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
    }
  };

  const handleSwitchRouteMode = (admin: boolean) => {
    setIsAdminRoute(admin);
    const nextUrl = admin ? '/admin' : '/';
    window.history.replaceState({}, '', nextUrl);
    const ml = document.getElementById('pwa-manifest');
    if (ml) {
      ml.setAttribute('href', admin ? '/manifest-admin.webmanifest' : '/manifest.webmanifest');
    }
    const at = document.getElementById('apple-app-title');
    if (at) {
      at.setAttribute('content', admin ? 'Enriquez Admin' : 'Grupo Enriquez');
    }
    const ai = document.getElementById('apple-touch-icon');
    if (ai) {
      ai.setAttribute('href', admin ? '/icon-admin-192.png' : '/apple-touch-icon.png');
    }
    if (account) {
      setActiveTab(admin && account.rol === 'admin' ? 'admin' : 'pesada');
    }
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      setAuthReady(true);
      if (!u) {
        setAccount(null);
      }
    });
    return () => unsub();
  }, []);

  // Load user account + live Firestore subscriptions
  useEffect(() => {
    if (!fbUser) return;

    const uid = fbUser.uid;
    const email = (fbUser.email || '').toLowerCase();
    const defaultRole: UserRole = email === 'admin@grupoenriquez.pe' ? 'admin' : 'pesador';

    // Restaurar perfil desde cache local al instante para arranque 100% offline
    const cacheKey = `${ACCOUNT_CACHE_PREFIX}${uid}`;
    let restoredFromCache = false;
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const cached = JSON.parse(raw) as UserAccount;
        if (cached && cached.uid === uid) {
          setAccount(cached);
          restoredFromCache = true;
          if (cached.rol !== 'admin' && !['pesada', 'devolucion', 'resumen'].includes(activeTab)) {
            setActiveTab('pesada');
          } else if (cached.rol !== 'admin' && activeTab === 'resumen') {
            setActiveTab('pesada');
          }
        }
      }
    } catch {
      // Ignore storage errors
    }

    const saveCache = (acc: UserAccount) => {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(acc));
      } catch {
        // Ignore storage errors
      }
    };

    const fallbackAccount: UserAccount = {
      uid,
      nombre: fbUser.displayName || (defaultRole === 'admin' ? 'Administrador General' : email.split('@')[0]),
      email: fbUser.email || '',
      rol: defaultRole,
      sedeDefault: '',
      activo: true,
      creadoEn: new Date().toISOString(),
    };

    const ensureAccount = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine && !restoredFromCache) {
        setAccount(fallbackAccount);
        saveCache(fallbackAccount);
      }
      const ref = doc(db, 'usuarios', uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await commitOfflineSafe(setDoc(ref, fallbackAccount));
        setAccount(fallbackAccount);
        saveCache(fallbackAccount);
        if (defaultRole === 'admin' && isAdminRoute) setActiveTab('admin');
      } else {
        const data = snap.data() as UserAccount;
        setAccount(data);
        saveCache(data);
        if (data.rol !== 'admin' && !['pesada', 'devolucion', 'resumen'].includes(activeTab)) {
          setActiveTab('pesada');
        } else if (data.rol !== 'admin' && activeTab === 'resumen') {
          setActiveTab('pesada');
        }
      }
    };

    ensureAccount().catch((err) => {
      console.warn('Account sync offline/error:', err);
      if (!restoredFromCache) {
        setAccount(fallbackAccount);
        saveCache(fallbackAccount);
      }
    });

    const trackPending = (colName: string, docs: { metadata: { hasPendingWrites: boolean } }[]) => {
      const count = docs.filter((d) => d.metadata.hasPendingWrites).length;
      setPendingByCol((prev) => (prev[colName] === count ? prev : { ...prev, [colName]: count }));
    };

    const unsubs = [
      onSnapshot(doc(db, 'config', 'general'), (s) => {
        if (s.exists()) {
          const rawCfg = s.data() as Partial<AppConfig>;
          setConfig({
            ...DEFAULT_CONFIG,
            ...rawCfg,
            empresa: normalizeEmpresaLabel(rawCfg.empresa),
          });
        }
      }),
      onSnapshot(collection(db, 'usuarios'), (q) => {
        setUsuarios(q.docs.map((d) => d.data() as UserAccount));
      }),
      onSnapshot(collection(db, 'sedes'), (q) => {
        setSedes(q.docs.map((d) => d.data() as Sede).sort((a, b) => a.nombre.localeCompare(b.nombre)));
      }),
      onSnapshot(collection(db, 'clientes'), (q) => {
        setClientes(q.docs.map((d) => d.data() as Cliente).sort((a, b) => a.nombre.localeCompare(b.nombre)));
      }),
      onSnapshot(collection(db, 'origenes'), (q) => {
        setOrigenes(q.docs.map((d) => d.data() as OrigenCamion).sort((a, b) => a.placa.localeCompare(b.placa)));
      }),
      onSnapshot(collection(db, 'jornadas'), { includeMetadataChanges: true }, (q) => {
        trackPending('jornadas', q.docs);
        const list = q.docs
          .map((d) => d.data() as Jornada)
          .sort((a, b) => (b.creadoMs || 0) - (a.creadoMs || 0));
        setJornadas(list);
        setSelectedJornadaId((prev) => {
          if (prev && list.some((j) => j.id === prev)) return prev;
          const abierta = list.find((j) => j.estado === 'A');
          return abierta?.id || list[0]?.id || null;
        });
      }),
      onSnapshot(collection(db, 'stocks'), { includeMetadataChanges: true }, (q) => {
        trackPending('stocks', q.docs);
        setAllStocks(
          q.docs.map((d) => d.data() as StockIngreso).sort((a, b) => b.creadoMs - a.creadoMs),
        );
      }),
      onSnapshot(collection(db, 'pedidos'), { includeMetadataChanges: true }, (q) => {
        trackPending('pedidos', q.docs);
        setAllPedidos(
          q.docs.map((d) => d.data() as PedidoItem).sort((a, b) => b.creadoMs - a.creadoMs),
        );
      }),
      onSnapshot(collection(db, 'pesadas'), { includeMetadataChanges: true }, (q) => {
        trackPending('pesadas', q.docs);
        setAllPesadas(
          q.docs.map((d) => d.data() as PesadaItem).sort((a, b) => b.creadoMs - a.creadoMs),
        );
      }),
      onSnapshot(collection(db, 'devoluciones'), { includeMetadataChanges: true }, (q) => {
        trackPending('devoluciones', q.docs);
        setAllDevoluciones(
          q.docs.map((d) => d.data() as DevolucionItem).sort((a, b) => b.creadoMs - a.creadoMs),
        );
      }),
      onSnapshot(collection(db, 'jabas_movimientos'), { includeMetadataChanges: true }, (q) => {
        trackPending('jabas', q.docs);
        setAllJabasMovs(
          q.docs.map((d) => d.data() as JabaMovimiento).sort((a, b) => b.creadoMs - a.creadoMs),
        );
      }),
    ];

    return () => unsubs.forEach((u) => u());
  }, [fbUser]);

  // Suscripción exclusiva del Administrador a la auditoría silenciosa de registros eliminados
  useEffect(() => {
    if (!fbUser || account?.rol !== 'admin') {
      setAllAuditoria([]);
      return;
    }
    const unsub = onSnapshot(collection(db, 'auditoria_eliminaciones'), (q) => {
      setAllAuditoria(
        q.docs
          .map((d) => d.data() as EliminacionAuditItem)
          .sort((a, b) => (b.eliminadoMs || 0) - (a.eliminadoMs || 0)),
      );
    });
    return () => unsub();
  }, [fbUser, account?.rol]);

  const activeJornada = useMemo(
    () => jornadas.find((j) => j.id === selectedJornadaId) || null,
    [jornadas, selectedJornadaId],
  );

  const curStocks = useMemo(
    () => (activeJornada ? allStocks.filter((x) => x.jornadaId === activeJornada.id) : []),
    [allStocks, activeJornada],
  );
  const curPedidos = useMemo(
    () => (activeJornada ? allPedidos.filter((x) => x.jornadaId === activeJornada.id) : []),
    [allPedidos, activeJornada],
  );
  const curPesadas = useMemo(
    () => (activeJornada ? allPesadas.filter((x) => x.jornadaId === activeJornada.id) : []),
    [allPesadas, activeJornada],
  );
  const curDevs = useMemo(
    () => (activeJornada ? allDevoluciones.filter((x) => x.jornadaId === activeJornada.id) : []),
    [allDevoluciones, activeJornada],
  );
  const curJabas = useMemo(
    () => (activeJornada ? allJabasMovs.filter((x) => x.jornadaId === activeJornada.id) : []),
    [allJabasMovs, activeJornada],
  );

  // Detectar automáticamente el sobrante de la jornada anterior (para cargar como Apertura hoy)
  const prevJornadaSobrante = useMemo<JornadaSobranteResumen | null>(() => {
    const refJornada = jornadas.find((j) => j.estado === 'A') || activeJornada;
    const candidates = jornadas.filter((j) => !refJornada || j.id !== refJornada.id);
    for (const prev of candidates) {
      const pStocks = allStocks.filter((s) => s.jornadaId === prev.id);
      const pPesadas = allPesadas.filter((p) => p.jornadaId === prev.id);
      const res = computeJornadaSobrante(prev, pStocks, pPesadas, config);
      if (res.hasAnySobrante) return res;
    }
    return null;
  }, [jornadas, activeJornada, allStocks, allPesadas, config]);

  if (!authReady || (fbUser && !account)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#090d16] text-slate-200">
        <img
          src="/logo-grupo-enriquez.png"
          alt="Grupo Enriquez"
          className="mb-3 h-16 w-16 rounded-2xl border border-amber-400/50 shadow-lg"
        />
        <Loader2 className="h-7 w-7 animate-spin text-amber-400" />
        <p className="mt-3 font-display text-lg font-extrabold text-white">Grupo Enriquez</p>
        <p className="mt-1 font-mono text-[11px] text-slate-400">Sincronizando planta...</p>
      </div>
    );
  }

  if (!fbUser || !account) {
    return (
      <>
        <LoginScreen
          isAdminRoute={isAdminRoute}
          onSwitchMode={handleSwitchRouteMode}
          canInstall={canInstallApp}
          isIosDevice={canShowIosInstall}
          onInstallApp={handleInstallApp}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
        />
        <IosInstallModal
          open={showIosInstallModal}
          isAdminRoute={isAdminRoute}
          env={iosEnv}
          onClose={() => setShowIosInstallModal(false)}
        />
      </>
    );
  }

  if (!account.activo) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#090d16] p-6 text-center">
        <AlertTriangle className="h-12 w-12 text-rose-500" />
        <h1 className="mt-3 font-display text-xl font-bold text-white">Cuenta desactivada</h1>
        <p className="mt-1 text-xs text-slate-400">
          Contacta al administrador del sistema para reactivar tu acceso.
        </p>
        <button
          type="button"
          onClick={() => signOut(auth)}
          className="mt-5 rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white"
        >
          Cerrar Sesión
        </button>
      </div>
    );
  }

  const isAdmin = account.rol === 'admin';

  // ---------- FIRESTORE MUTATIONS (100% OFFLINE-SAFE) ----------
  const handleAddSede = async (nombre: string): Promise<Sede | null> => {
    const id = `sede-${Date.now()}`;
    const item: Sede = { id, nombre, activo: true };
    await commitOfflineSafe(setDoc(doc(db, 'sedes', id), item));
    notify(`Sede agregada: ${nombre}`);
    return item;
  };

  const handleDeleteSede = async (id: string) => {
    await commitOfflineSafe(deleteDoc(doc(db, 'sedes', id)));
    notify('Sede eliminada.');
  };

  const handleAddCliente = async (nombre: string, zona: string) => {
    const id = `cli-${Date.now()}`;
    const item: Cliente = { id, nombre, zona, activo: true };
    await commitOfflineSafe(setDoc(doc(db, 'clientes', id), item));
    notify(`Cliente registrado: ${nombre}`);
  };

  const handleDeleteCliente = async (id: string) => {
    await commitOfflineSafe(deleteDoc(doc(db, 'clientes', id)));
    notify('Cliente eliminado.');
  };

  const handleAddOrigen = async (placa: string, descripcion: string) => {
    const id = `ori-${Date.now()}`;
    const item: OrigenCamion = { id, placa, descripcion, activo: true };
    await commitOfflineSafe(setDoc(doc(db, 'origenes', id), item));
    notify(`Camión/Origen registrado: ${placa}`);
  };

  const handleDeleteOrigen = async (id: string) => {
    await commitOfflineSafe(deleteDoc(doc(db, 'origenes', id)));
    notify('Origen eliminado.');
  };

  const handleOpenJornada = async (sede: Sede, fechaDespachoIso?: string) => {
    if (jornadas.some((j) => j.estado === 'A')) {
      notify('Ya existe una jornada abierta. Ciérrala antes de abrir una nueva.');
      return;
    }
    const p = nowPeruParts();
    const horaPart = p.fechaHoraLarga.split(' ')[1] || '00:00:00';
    const horaCompact = horaPart.replace(/:/g, '');
    const customDate =
      fechaDespachoIso && /^\d{4}-\d{2}-\d{2}$/.test(fechaDespachoIso)
        ? fechaDespachoIso.replace(/-/g, '/')
        : p.fechaCorta;
    const codigoAuto = `${customDate.replace(/\//g, '')}-${horaCompact}`;
    const id = `jor-${Date.now()}`;
    const j: Jornada = {
      id,
      codigo: codigoAuto,
      fechaInicio: `${customDate} ${horaPart}`,
      fechaFin: null,
      fechaRegistro: customDate,
      sedeId: sede.id,
      sedeNombre: sede.nombre,
      pesadorUid: account.uid,
      pesadorNombre: account.nombre,
      estado: 'A',
      creadoMs: Date.now(),
    };
    await commitOfflineSafe(setDoc(doc(db, 'jornadas', id), j));
    setSelectedJornadaId(id);
    if (activeTab !== 'admin') {
      setActiveTab('resumen');
    }
    notify(`Jornada ${j.codigo} abierta · Fecha ${j.fechaRegistro} · Zona ${sede.nombre}.`);
  };

  const handleCloseJornada = async (jornada: Jornada) => {
    const p = nowPeruParts();
    const jStocks = allStocks.filter((s) => s.jornadaId === jornada.id);
    const jPesadas = allPesadas.filter((w) => w.jornadaId === jornada.id);
    const sob = computeJornadaSobrante(jornada, jStocks, jPesadas, config);
    const sobranteCierre: SobranteCierreSnapshot = {
      vivoMachoJabas: sob.vivoMachoJabas,
      vivoHembraJabas: sob.vivoHembraJabas,
      benMachoUnd: sob.benMachoUnd,
      benHembraUnd: sob.benHembraUnd,
      stockVivoMachoJabas: sob.stockVivoMachoJabas,
      stockVivoHembraJabas: sob.stockVivoHembraJabas,
      stockBenMachoJabas: sob.stockBenMachoJabas,
      stockBenHembraJabas: sob.stockBenHembraJabas,
      guardadoEn: p.fechaHoraLarga,
      guardadoPor: account.nombre,
    };
    await commitOfflineSafe(
      updateDoc(doc(db, 'jornadas', jornada.id), {
        estado: 'C',
        fechaFin: p.fechaHoraLarga,
        sobranteCierre,
      }),
    );
    notify(
      `Jornada ${jornada.codigo} cerrada · Sobrante guardado para Apertura (Vivo ${sob.vivoMachoJabas}M/${sob.vivoHembraJabas}H j · Benef ${sob.benMachoUnd}M/${sob.benHembraUnd}H u).`,
    );
  };

  const handleReactivateJornada = async (jornada: Jornada) => {
    if (!isAdmin) {
      notify('Solo el Administrador puede reactivar una jornada.');
      return;
    }
    const otherOpen = jornadas.find((j) => j.estado === 'A' && j.id !== jornada.id);
    if (otherOpen) {
      notify(`Ya existe una jornada abierta (${otherOpen.codigo}). Ciérrala primero para reactivar esta.`);
      return;
    }
    await commitOfflineSafe(
      updateDoc(doc(db, 'jornadas', jornada.id), {
        estado: 'A',
        fechaFin: null,
      }),
    );
    setSelectedJornadaId(jornada.id);
    notify(`Jornada ${jornada.codigo} reactivada (ABIERTA) · Zona ${jornada.sedeNombre}.`);
  };

  const handleUpdateJornada = async (
    jornada: Jornada,
    patch: { fechaDespachoIso: string; sede: Sede },
  ) => {
    if (!isAdmin) {
      notify('Solo el Administrador puede modificar una jornada.');
      return;
    }
    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(patch.fechaDespachoIso)
      ? patch.fechaDespachoIso.replace(/-/g, '/')
      : jornada.fechaRegistro;
    const horaPart = jornada.fechaInicio.split(' ')[1] || '00:00:00';
    const horaSuffix = jornada.codigo.split('-')[1] || horaPart.replace(/:/g, '');
    const nextCodigo = `${cleanDate.replace(/\//g, '')}-${horaSuffix}`;
    await commitOfflineSafe(
      updateDoc(doc(db, 'jornadas', jornada.id), {
        codigo: nextCodigo,
        fechaRegistro: cleanDate,
        fechaInicio: `${cleanDate} ${horaPart}`,
        sedeId: patch.sede.id,
        sedeNombre: patch.sede.nombre,
      }),
    );
    notify(`Jornada modificada: Fecha ${cleanDate} · Zona ${patch.sede.nombre} (${nextCodigo}).`);
  };

  const handleRefreshJornada = async () => {
    try {
      const [jSnap, cSnap, oSnap] = await Promise.all([
        getDocs(collection(db, 'jornadas')),
        getDocs(collection(db, 'clientes')),
        getDocs(collection(db, 'origenes')),
      ]);
      const jList = jSnap.docs
        .map((d) => d.data() as Jornada)
        .sort((a, b) => (b.creadoMs || 0) - (a.creadoMs || 0));
      setJornadas(jList);
      setClientes(
        cSnap.docs.map((d) => d.data() as Cliente).sort((a, b) => a.nombre.localeCompare(b.nombre)),
      );
      setOrigenes(
        oSnap.docs.map((d) => d.data() as OrigenCamion).sort((a, b) => a.placa.localeCompare(b.placa)),
      );
      const open = jList.find((j) => j.estado === 'A') || jList[0] || null;
      if (open) {
        setSelectedJornadaId(open.id);
        const pg = open.pedidoGlobal;
        const pgMsg = pg
          ? ` · Vivo ${pg.vivoJabasMacho}M/${pg.vivoJabasHembra}H j · Benef ${Math.max(0, pg.totalJabasMacho - pg.vivoJabasMacho) * pg.avesPorJabaMacho}M/${Math.max(0, pg.totalJabasHembra - pg.vivoJabasHembra) * pg.avesPorJabaHembra}H und`
          : '';
        notify(`Jornada actualizada: ${open.fechaRegistro} · Zona ${open.sedeNombre}${pgMsg}`);
      } else {
        notify('Sin jornada abierta todavía. El Administrador debe abrir la jornada.');
      }
    } catch {
      notify('Trabajando con datos locales sincronizados (revisa tu señal si esperas cambios nuevos).');
    }
  };

  const handleSavePedidoGlobal = async (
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
  ) => {
    if (!isAdmin) {
      notify('Solo el Administrador puede crear o modificar el Pedido Global.');
      return;
    }
    const p = nowPeruParts();
    const pedidoGlobal = {
      totalJabasMacho: data.totalJabasMacho,
      totalJabasHembra: data.totalJabasHembra,
      vivoJabasMacho: data.vivoJabasMacho,
      vivoJabasHembra: data.vivoJabasHembra,
      avesPorJabaMacho: data.avesPorJabaMacho,
      avesPorJabaHembra: data.avesPorJabaHembra,
      aperturaVivoMacho: data.aperturaVivoMacho ?? 0,
      aperturaVivoHembra: data.aperturaVivoHembra ?? 0,
      aperturaBenMachoJabas: data.aperturaBenMachoJabas ?? 0,
      aperturaBenHembraJabas: data.aperturaBenHembraJabas ?? 0,
      aperturaBenMachoUndExtra: data.aperturaBenMachoUndExtra ?? 0,
      aperturaBenHembraUndExtra: data.aperturaBenHembraUndExtra ?? 0,
      ...(data.origenAperturaCodigo ? { origenAperturaCodigo: data.origenAperturaCodigo } : {}),
      actualizadoEn: p.fechaHoraLarga,
      actualizadoPor: account.nombre,
    };
    await commitOfflineSafe(updateDoc(doc(db, 'jornadas', jornadaId), { pedidoGlobal }));
    const benM =
      Math.max(0, data.totalJabasMacho - data.vivoJabasMacho) * data.avesPorJabaMacho +
      (data.aperturaBenMachoUndExtra ?? 0);
    const benH =
      Math.max(0, data.totalJabasHembra - data.vivoJabasHembra) * data.avesPorJabaHembra +
      (data.aperturaBenHembraUndExtra ?? 0);
    notify(
      `Apertura + Stock Global guardado: Vivo ${data.vivoJabasMacho}M/${data.vivoJabasHembra}H jabas · Beneficiado ${benM}M/${benH}H und.`,
    );
  };

  const handleSendProgramacionBatch = async (
    jornadaId: string,
    items: {
      clienteId: string;
      clienteNombre: string;
      modalidad: ModalidadPollo;
      producto: ProductoTipo;
      jabas: number;
    }[],
  ) => {
    if (items.length === 0) return;
    const p = nowPeruParts();
    const baseMs = Date.now();
    const ops = items.map((entry, idx) => {
      const id = `ped-${baseMs}-${idx}`;
      const docItem: PedidoItem = {
        id,
        jornadaId,
        clienteId: entry.clienteId,
        clienteNombre: entry.clienteNombre,
        modalidad: entry.modalidad,
        tipoPedido: 'PROGRAMADO',
        producto: entry.producto,
        jabas: entry.jabas,
        pesadorNombre: `${account.nombre} (Prog. Noche)`,
        creadoEn: p.fechaCortaHora,
        creadoMs: baseMs + idx,
      };
      return setDoc(doc(db, 'pedidos', id), docItem);
    });
    await commitOfflineSafe(Promise.all(ops));
    const totalJabas = items.reduce((a, b) => a + b.jabas, 0);
    notify(
      `Programación enviada a planta: ${items.length} líneas (${totalJabas} jabas). Ya visible en la tablet.`,
    );
  };

  const handleAddStock = async (data: {
    origenId: string;
    origenPlaca: string;
    modalidad: ModalidadPollo;
    tipoIngreso: TipoIngresoStock;
    producto: ProductoTipo;
    avesPorJaba: number;
    jabas: number;
    pesoBruto: number;
  }) => {
    if (!activeJornada) return;
    const p = nowPeruParts();
    const id = `stk-${Date.now()}`;
    const item: StockIngreso = {
      id,
      jornadaId: activeJornada.id,
      origenId: data.origenId,
      origenPlaca: data.origenPlaca,
      modalidad: data.modalidad,
      tipoIngreso: data.tipoIngreso,
      producto: data.producto,
      avesPorJaba: data.avesPorJaba,
      jabas: data.jabas,
      aves: data.jabas * data.avesPorJaba,
      pesoBruto: data.pesoBruto,
      pesadorNombre: account.nombre,
      creadoEn: p.fechaCortaHora,
      creadoMs: Date.now(),
    };
    await commitOfflineSafe(setDoc(doc(db, 'stocks', id), item));
    notify(
      `${data.tipoIngreso === 'APERTURA' ? 'Apertura (Sobrante Ant.)' : 'Stock del Día'} ${data.modalidad}: ${item.jabas} jabas / ${item.aves} aves (${item.origenPlaca}).`,
    );
  };

  const handleImportAperturaSobrante = async (sob: JornadaSobranteResumen) => {
    if (!isAdmin || !activeJornada) return;
    const p = nowPeruParts();
    const baseMs = Date.now();
    const toCreate: { modalidad: ModalidadPollo; producto: ProductoTipo; jabas: number; avesPorJaba: number }[] = [];
    const vm = sob.stockVivoMachoJabas || sob.vivoMachoJabas;
    const vh = sob.stockVivoHembraJabas || sob.vivoHembraJabas;
    const bm = sob.stockBenMachoJabas || sob.benMachoJabasEq;
    const bh = sob.stockBenHembraJabas || sob.benHembraJabasEq;
    if (vm > 0) toCreate.push({ modalidad: 'VIVO', producto: 'MACHO', jabas: vm, avesPorJaba: sob.avesPorJabaMacho });
    if (vh > 0) toCreate.push({ modalidad: 'VIVO', producto: 'HEMBRA', jabas: vh, avesPorJaba: sob.avesPorJabaHembra });
    if (bm > 0) toCreate.push({ modalidad: 'BENEFICIADO', producto: 'MACHO', jabas: bm, avesPorJaba: sob.avesPorJabaMacho });
    if (bh > 0) toCreate.push({ modalidad: 'BENEFICIADO', producto: 'HEMBRA', jabas: bh, avesPorJaba: sob.avesPorJabaHembra });
    if (toCreate.length === 0) {
      notify('No hay jabas sobrantes en la jornada anterior para importar.');
      return;
    }
    const ops = toCreate.map((entry, idx) => {
      const id = `stk-ap-${baseMs}-${idx}`;
      const item: StockIngreso = {
        id,
        jornadaId: activeJornada.id,
        origenId: 'ori-apertura',
        origenPlaca: 'APERTURA',
        modalidad: entry.modalidad,
        tipoIngreso: 'APERTURA',
        producto: entry.producto,
        avesPorJaba: entry.avesPorJaba,
        jabas: entry.jabas,
        aves: entry.jabas * entry.avesPorJaba,
        pesoBruto: 0,
        pesadorNombre: `${account.nombre} (Apertura ${sob.fechaRegistro})`,
        creadoEn: p.fechaCortaHora,
        creadoMs: baseMs + idx,
      };
      return setDoc(doc(db, 'stocks', id), item);
    });
    await commitOfflineSafe(Promise.all(ops));
    const totalJ = toCreate.reduce((a, b) => a + b.jabas, 0);
    notify(`Apertura cargada desde jornada ${sob.fechaRegistro}: ${totalJ} jabas listas para vender hoy.`);
  };

  const handleAddPedido = async (data: {
    clienteId: string;
    clienteNombre: string;
    modalidad: ModalidadPollo;
    tipoPedido: TipoPedido;
    producto: ProductoTipo;
    jabas: number;
  }) => {
    if (!activeJornada) return;
    const p = nowPeruParts();
    const id = `ped-${Date.now()}`;
    const item: PedidoItem = {
      id,
      jornadaId: activeJornada.id,
      clienteId: data.clienteId,
      clienteNombre: data.clienteNombre,
      modalidad: data.modalidad,
      tipoPedido: data.tipoPedido,
      producto: data.producto,
      jabas: data.jabas,
      pesadorNombre: account.nombre,
      creadoEn: p.fechaCortaHora,
      creadoMs: Date.now(),
    };
    await commitOfflineSafe(setDoc(doc(db, 'pedidos', id), item));
    notify(
      `${data.tipoPedido === 'ADICIONAL' ? 'Venta adicional' : 'Pedido programado'} (${data.modalidad}): ${item.clienteNombre} (${item.jabas} jabas ${item.producto}).`,
    );
  };

  const handleAddPesada = async (data: {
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
  }) => {
    if (!activeJornada) return;
    const p = nowPeruParts();
    const id = `pes-${Date.now()}`;
    const taraTotal = Number((data.jabas * data.taraJaba).toFixed(2));
    const pesoNetoBase = Number(Math.max(0, data.pesoBruto - taraTotal).toFixed(2));
    const effTipoBen: TipoBeneficiado | undefined =
      data.modalidad === 'BENEFICIADO' ? (data.tipoBeneficiado === 'LIMPIO' ? 'LIMPIO' : 'CARNE') : undefined;
    // En Pollo Limpio nunca aplica el aumento de 200g; solo en Beneficiado Pollo Carne
    const aumUnit =
      data.modalidad === 'BENEFICIADO' && effTipoBen === 'CARNE' ? Math.max(0, data.aumentoPorPolloKg) : 0;
    const aumentoTotalKg = Number((data.aves * aumUnit).toFixed(2));
    const pesoNeto = Number((pesoNetoBase + aumentoTotalKg).toFixed(2));
    const pesoPromedio = Number((data.aves > 0 ? pesoNeto / data.aves : 0).toFixed(3));
    const item: PesadaItem = {
      id,
      jornadaId: activeJornada.id,
      clienteId: data.clienteId,
      clienteNombre: data.clienteNombre,
      origenId: data.origenId,
      origenPlaca: data.origenPlaca,
      modalidad: data.modalidad,
      ...(effTipoBen ? { tipoBeneficiado: effTipoBen } : {}),
      esAdicional: data.esAdicional,
      producto: data.producto,
      jabas: data.jabas,
      aves: data.aves,
      taraJaba: data.taraJaba,
      taraTotal,
      pesoBruto: Number(data.pesoBruto.toFixed(2)),
      pesoNetoBase,
      aumentoPorPolloKg: aumUnit,
      aumentoTotalKg,
      pesoNeto,
      pesoPromedio,
      pesadorUid: account.uid,
      pesadorNombre: account.nombre,
      fechaHora: p.fechaCortaHora,
      creadoMs: Date.now(),
    };
    await commitOfflineSafe(setDoc(doc(db, 'pesadas', id), item));
    notify(
      data.modalidad === 'BENEFICIADO'
        ? effTipoBen === 'LIMPIO'
          ? `Beneficiado Limpio${data.esAdicional ? ' (ADICIONAL)' : ''}: ${pesoNeto.toFixed(1)} kg neto (sin aumento).`
          : `Beneficiado Carne${data.esAdicional ? ' (ADICIONAL)' : ''}: ${pesoNetoBase.toFixed(1)} + ${aumentoTotalKg.toFixed(1)} aum = ${pesoNeto.toFixed(1)} kg.`
        : `Pesada Vivo${data.esAdicional ? ' (ADICIONAL)' : ''}: ${pesoNeto.toFixed(1)} kg neto (Prom ${pesoPromedio.toFixed(2)} kg).`,
    );
  };

  const handleAddDevolucion = async (data: {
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
  }) => {
    if (!activeJornada) return;
    const p = nowPeruParts();
    const id = `dev-${Date.now()}`;
    const taraTotal = Number((data.jabas * data.taraJaba).toFixed(2));
    const pesoNeto = Number(Math.max(0, data.pesoBruto - taraTotal).toFixed(2));
    const item: DevolucionItem = {
      id,
      jornadaId: activeJornada.id,
      clienteId: data.clienteId,
      clienteNombre: data.clienteNombre,
      origenId: data.origenId,
      origenPlaca: data.origenPlaca,
      modalidad: data.modalidad,
      producto: data.producto,
      jabas: data.jabas,
      aves: data.aves,
      taraJaba: data.taraJaba,
      taraTotal,
      pesoBruto: Number(data.pesoBruto.toFixed(2)),
      pesoNeto,
      motivo: data.motivo,
      detalle: data.detalle || undefined,
      pesadorNombre: account.nombre,
      fechaHora: p.fechaCortaHora,
      creadoMs: Date.now(),
    };
    await commitOfflineSafe(setDoc(doc(db, 'devoluciones', id), item));
    notify(
      `Descuento/Devolución (${data.motivo}${data.detalle ? ` · ${data.detalle}` : ''}): -${pesoNeto.toFixed(1)} kg.`,
    );
  };

  const handleAddJabaMov = async (data: {
    clienteId: string;
    clienteNombre: string;
    tipo: JabaMovimientoTipo;
    cantidad: number;
    observacion: string;
    fechaDia: string;
  }) => {
    if (!isAdmin) {
      notify('Solo el Administrador puede registrar o editar movimientos de jabas.');
      return;
    }
    const p = nowPeruParts();
    const id = `jab-${Date.now()}`;
    const item: JabaMovimiento = {
      id,
      jornadaId: activeJornada?.id || 'CONTINUO',
      fechaDia: data.fechaDia || todayPeruIso(),
      clienteId: data.clienteId,
      clienteNombre: data.clienteNombre,
      tipo: data.tipo,
      cantidad: data.cantidad,
      observacion: data.observacion,
      pesadorNombre: account.nombre,
      fechaHora: p.fechaCortaHora,
      creadoMs: Date.now(),
    };
    await commitOfflineSafe(setDoc(doc(db, 'jabas_movimientos', id), item));
    const lbl =
      data.tipo === 'DEVUELTA'
        ? `Recojo −${data.cantidad}`
        : data.tipo === 'ENTREGADA'
          ? `Venta Extra +${data.cantidad}`
          : `Ajuste Inicial ${data.cantidad >= 0 ? `+${data.cantidad}` : data.cantidad}`;
    notify(`Jabas actualizado (${data.clienteNombre} · ${lbl} · ${item.fechaDia}).`);
  };

  const handleUpdateJabaMov = async (
    id: string,
    patch: { tipo: JabaMovimientoTipo; cantidad: number; observacion: string },
  ) => {
    if (!isAdmin) {
      notify('Solo el Administrador puede editar movimientos de jabas.');
      return;
    }
    const p = nowPeruParts();
    await commitOfflineSafe(
      updateDoc(doc(db, 'jabas_movimientos', id), {
        tipo: patch.tipo,
        cantidad: patch.cantidad,
        observacion: patch.observacion,
        editadoPor: account.nombre,
        editadoEn: p.fechaCortaHora,
      }),
    );
    notify('Movimiento de jabas actualizado.');
  };

  const handleDeleteJabaMov = async (id: string) => {
    if (!isAdmin) {
      notify('Solo el Administrador puede eliminar movimientos de jabas.');
      return;
    }
    await commitOfflineSafe(deleteDoc(doc(db, 'jabas_movimientos', id)));
    notify('Movimiento de jabas eliminado.');
  };

  const handleDeletePesadaWithBackup = async (id: string) => {
    const orig = allPesadas.find((x) => x.id === id);
    if (orig) {
      const p = nowPeruParts();
      const jor = jornadas.find((j) => j.id === orig.jornadaId);
      const audId = `aud-pes-${Date.now()}`;
      const audItem: EliminacionAuditItem = {
        id: audId,
        jornadaId: orig.jornadaId,
        jornadaCodigo: jor?.codigo || orig.jornadaId,
        tipoRegistro: 'PESADA',
        registroOriginalId: orig.id,
        clienteNombre: orig.clienteNombre,
        origenPlaca: orig.origenPlaca,
        modalidad: orig.modalidad === 'BENEFICIADO' ? 'BENEFICIADO' : 'VIVO',
        ...(orig.modalidad === 'BENEFICIADO'
          ? { tipoBeneficiado: orig.tipoBeneficiado === 'LIMPIO' ? 'LIMPIO' : 'CARNE' }
          : {}),
        esAdicional: Boolean(orig.esAdicional),
        producto: orig.producto,
        jabas: orig.jabas,
        aves: orig.aves,
        pesoBruto: orig.pesoBruto,
        taraTotal: orig.taraTotal,
        pesoNeto: orig.pesoNeto,
        fechaHoraOriginal: orig.fechaHora,
        registradoPor: orig.pesadorNombre,
        eliminadoPorUid: account.uid,
        eliminadoPorNombre: account.nombre,
        eliminadoPorRol: account.rol,
        eliminadoFechaHora: p.fechaCortaHora,
        eliminadoMs: Date.now(),
      };
      // Respaldo silencioso (invisible para el pesador, solo visible para el Admin)
      await commitOfflineSafe(setDoc(doc(db, 'auditoria_eliminaciones', audId), audItem));
    }
    await commitOfflineSafe(deleteDoc(doc(db, 'pesadas', id)));
    notify('Pesada eliminada.');
  };

  const handleDeleteDevolucionWithBackup = async (id: string) => {
    const orig = allDevoluciones.find((x) => x.id === id);
    if (orig) {
      const p = nowPeruParts();
      const jor = jornadas.find((j) => j.id === orig.jornadaId);
      const audId = `aud-dev-${Date.now()}`;
      const audItem: EliminacionAuditItem = {
        id: audId,
        jornadaId: orig.jornadaId,
        jornadaCodigo: jor?.codigo || orig.jornadaId,
        tipoRegistro: 'DEVOLUCION',
        registroOriginalId: orig.id,
        clienteNombre: orig.clienteNombre,
        origenPlaca: orig.origenPlaca,
        modalidad: orig.modalidad === 'BENEFICIADO' ? 'BENEFICIADO' : 'VIVO',
        producto: orig.producto,
        jabas: orig.jabas,
        aves: orig.aves,
        pesoBruto: orig.pesoBruto,
        taraTotal: orig.taraTotal,
        pesoNeto: orig.pesoNeto,
        motivo: orig.motivo,
        detalle: orig.detalle || '',
        fechaHoraOriginal: orig.fechaHora,
        registradoPor: orig.pesadorNombre,
        eliminadoPorUid: account.uid,
        eliminadoPorNombre: account.nombre,
        eliminadoPorRol: account.rol,
        eliminadoFechaHora: p.fechaCortaHora,
        eliminadoMs: Date.now(),
      };
      await commitOfflineSafe(setDoc(doc(db, 'auditoria_eliminaciones', audId), audItem));
    }
    await commitOfflineSafe(deleteDoc(doc(db, 'devoluciones', id)));
    notify('Devolución eliminada.');
  };

  const handleExportForJornada = async (jornada: Jornada, sendEmail: boolean) => {
    const bundle = {
      jornada,
      config,
      stocks: allStocks.filter((x) => x.jornadaId === jornada.id),
      pedidos: allPedidos.filter((x) => x.jornadaId === jornada.id),
      pesadas: allPesadas.filter((x) => x.jornadaId === jornada.id),
      devoluciones: allDevoluciones.filter((x) => x.jornadaId === jornada.id),
      jabasMovs: allJabasMovs.filter((x) => x.jornadaId === jornada.id),
      allJornadas: jornadas,
      allPesadas,
      allJabasMovs,
      clientes,
      auditoriaEliminaciones: isAdmin
        ? allAuditoria.filter((x) => x.jornadaId === jornada.id)
        : undefined,
    };
    if (!sendEmail) {
      const { fileName } = downloadEnriquezExcel(bundle);
      notify(`Excel descargado: ${fileName}`);
      return;
    }
    const res = await exportAndSendExcelByEmail(bundle, config.correoDestinoExcel);
    notify(
      res.method === 'share'
        ? `Excel ${res.fileName} listo para enviar por correo.`
        : `Excel descargado (${res.fileName}) y correo preparado. Adjunta el archivo descargado.`,
    );
  };

  const handleSaveConfig = async (next: AppConfig) => {
    const cleanNext: AppConfig = { ...next, empresa: normalizeEmpresaLabel(next.empresa) };
    await commitOfflineSafe(setDoc(doc(db, 'config', 'general'), cleanNext));
    notify('Configuración global guardada en tiempo real.');
  };

  const handleCreateUser = async (data: {
    nombre: string;
    usuario: string;
    password: string;
    rol: UserRole;
    sedeDefault: string;
  }) => {
    const email = data.usuario.includes('@') ? data.usuario : `${data.usuario}@grupoenriquez.pe`;
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, email, data.password);
      const newAcc: UserAccount = {
        uid: cred.user.uid,
        nombre: data.nombre,
        email,
        rol: data.rol,
        sedeDefault: data.sedeDefault,
        activo: true,
        creadoEn: new Date().toISOString(),
      };
      await setDoc(doc(db, 'usuarios', cred.user.uid), newAcc);
      await signOut(secondaryAuth);
      notify(`Cuenta creada: ${data.nombre} (${email})`);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      notify(
        code === 'auth/email-already-in-use'
          ? 'Ese usuario/correo ya existe en el sistema.'
          : 'No se pudo crear la cuenta. Verifica contraseña (mín. 6 caracteres).',
      );
    }
  };

  const handleToggleUserActive = async (u: UserAccount) => {
    if (u.uid === account.uid) {
      notify('No puedes desactivar tu propia cuenta.');
      return;
    }
    await commitOfflineSafe(updateDoc(doc(db, 'usuarios', u.uid), { activo: !u.activo }));
    notify(`Usuario ${u.nombre} ${!u.activo ? 'activado' : 'bloqueado'}.`);
  };

  const navItems: { id: AppTab; label: string; short: string; icon: typeof Scale; adminOnly?: boolean }[] = isAdmin
    ? [
        { id: 'admin', label: 'Panel Admin', short: 'Admin', icon: ShieldCheck, adminOnly: true },
        { id: 'resumen', label: 'Resumen', short: 'Resumen', icon: LayoutDashboard },
        { id: 'pesada', label: 'Pesada', short: 'Pesar', icon: Scale },
        { id: 'stock', label: 'Stock', short: 'Stock', icon: PackagePlus },
        { id: 'pedidos', label: 'Pedidos', short: 'Pedidos', icon: ClipboardList },
        { id: 'devolucion', label: 'Devolución', short: 'Devol.', icon: AlertTriangle },
        { id: 'jornada', label: 'Jornadas', short: 'Jornada', icon: CalendarClock },
        { id: 'jabas', label: 'Jabas', short: 'Jabas', icon: Boxes },
        { id: 'catalogos', label: 'Catálogos', short: 'Catál.', icon: Database },
      ]
    : [
        { id: 'pesada', label: 'Pesada', short: 'Pesar', icon: Scale },
        { id: 'devolucion', label: 'Devolución', short: 'Devol.', icon: AlertTriangle },
        { id: 'resumen', label: 'Resumen', short: 'Resumen', icon: LayoutDashboard },
        { id: 'jabas', label: 'Jabas (3d)', short: 'Jabas', icon: Boxes },
      ];

  const effectiveTab: AppTab =
    !isAdmin && !['pesada', 'devolucion', 'resumen', 'jabas'].includes(activeTab) ? 'pesada' : activeTab;

  const mobileBottomTabs = isAdmin
    ? navItems.filter((n) => ['admin', 'resumen', 'pesada', 'stock'].includes(n.id))
    : navItems;

  return (
    <div className="flex min-h-[100dvh] w-full max-w-[100vw] flex-col overflow-x-hidden bg-[#090d16] pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-slate-100 md:h-[100dvh] md:overflow-hidden md:pb-0">
      {/* Top Terminal Bar (Ultra-clean 1-row on mobile + iPhone notch safe-area) */}
      <header className="sticky top-0 z-40 w-full shrink-0 border-b border-amber-500/20 bg-[#0d1526]/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <img
              src={isAdmin && activeTab === 'admin' ? '/icon-admin-192.png' : '/logo-grupo-enriquez.png'}
              alt="Grupo Enriquez"
              className="h-9 w-9 shrink-0 rounded-xl border border-amber-400/50 shadow"
            />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate font-display text-sm font-extrabold text-white sm:text-base">
                Grupo <span className="text-amber-400">Enriquez</span>
                <span className="ml-2 hidden font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 xl:inline">
                  · Distribución de Aves
                </span>
              </p>
              <p className="truncate font-mono text-[10px] text-slate-400">
                {account.nombre} ·{' '}
                <span className={isAdmin ? 'text-rose-400' : 'text-emerald-400'}>
                  {isAdmin ? 'ADMIN' : 'PESADOR'}
                </span>
                {activeJornada && (
                  <span className="ml-1.5 hidden text-amber-300 sm:inline">
                    · JOR {activeJornada.codigo} ({activeJornada.sedeNombre})
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Offline / Sync Status Indicator */}
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 font-mono text-[10px] font-bold sm:px-2.5 sm:text-[11px] ${
                !isOnline
                  ? 'border-orange-400/50 bg-orange-500/15 text-orange-300'
                  : pendingSyncCount > 0
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              }`}
              title={
                !isOnline
                  ? `Trabajando sin internet (${pendingSyncCount} registros pendientes por subir al reconectar)`
                  : pendingSyncCount > 0
                    ? `Sincronizando ${pendingSyncCount} registros pendientes con la nube...`
                    : 'Conectado en tiempo real · Modo offline listo'
              }
            >
              {!isOnline ? (
                <>
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Offline</span>
                  {pendingSyncCount > 0 && (
                    <span className="rounded bg-orange-500/30 px-1 text-[10px]">{pendingSyncCount}</span>
                  )}
                </>
              ) : pendingSyncCount > 0 ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  <span className="hidden sm:inline">Sincronizando ({pendingSyncCount})</span>
                  <span className="sm:hidden">{pendingSyncCount}</span>
                </>
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden md:inline">En línea</span>
                </>
              )}
            </div>

            {/* Live Peru Clock + WakeLock badge on Tablet/Desktop */}
            <div className="hidden items-center gap-1.5 rounded-lg border border-slate-800 bg-[#080d18] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 lg:flex">
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              <span>{clockPeru}</span>
              {wakeLocked && (
                <span title="Pantalla siempre encendida" className="ml-1 inline-flex items-center text-emerald-400">
                  <Zap className="h-3 w-3" />
                </span>
              )}
            </div>

            {/* Fullscreen Kiosk Toggle (Tablet/Desktop + compact icon on mobile) */}
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition md:inline-flex ${
                isFullscreen
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-400/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
              }`}
              title={isFullscreen ? 'Salir de Pantalla Completa' : 'Activar Pantalla Completa para Tablet'}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span>{isFullscreen ? 'Salir Full' : 'Pantalla Completa'}</span>
            </button>

            {activeJornada && (
              <button
                type="button"
                onClick={() => handleExportForJornada(activeJornada, true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-1.5 text-xs font-extrabold text-slate-950 shadow hover:brightness-110 sm:px-3"
                title="Generar Excel detallado y enviar al correo"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Enviar Excel</span>
              </button>
            )}

            {canInstallApp && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/15 px-2.5 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25"
                title={canShowIosInstall ? 'Instalar app en tu iPhone o iPad' : 'Instalar como aplicación en esta tablet o teléfono'}
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{canShowIosInstall ? 'Instalar iOS' : 'Instalar'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
              title="Cerrar sesión"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
        {!isOnline && (
          <div className="flex items-center justify-between gap-2 border-t border-orange-500/30 bg-orange-500/15 px-3 py-1.5 text-[11px] font-semibold text-orange-200 sm:px-4">
            <span className="flex items-center gap-1.5 truncate">
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-orange-400" />
              <span className="truncate">
                Modo Sin Internet activo — sigue pesando y descargando Excel; al reconectar se sube todo automáticamente.
              </span>
            </span>
            {pendingSyncCount > 0 && (
              <span className="shrink-0 rounded-full bg-orange-500/30 px-2 py-0.5 font-mono text-[10px] font-bold text-orange-100">
                {pendingSyncCount} pend.
              </span>
            )}
          </div>
        )}
      </header>

      {/* Main Tablet Kiosk Split Body: Left Fixed Vertical Tactile Dock (md+) + Right Live Workspace */}
      <div className="flex w-full min-w-0 flex-1 md:min-h-0 md:overflow-hidden">
        {/* Left Vertical Tablet Terminal Dock (md+) */}
        <aside className="hidden w-[184px] shrink-0 flex-col border-r border-slate-800/90 bg-[#0c1322] p-2.5 md:flex lg:w-[216px]">
          <div className="mb-2 rounded-xl border border-slate-800 bg-[#080d18] px-2.5 py-2 text-center">
            <p className="font-mono text-[9px] font-bold uppercase tracking-widest text-slate-400">
              {activeJornada ? `SEDE ${activeJornada.sedeNombre}` : 'SIN JORNADA'}
            </p>
            <p
              className={`mt-0.5 font-mono text-[11px] font-extrabold ${
                activeJornada?.estado === 'A' ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {activeJornada
                ? activeJornada.estado === 'A'
                  ? '● JORNADA ABIERTA'
                  : '■ JORNADA CERRADA'
                : '○ ABRIR JORNADA'}
            </p>
          </div>

          <nav className="no-scrollbar flex flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = effectiveTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left font-display text-xs font-extrabold uppercase tracking-wider transition active:scale-[0.98] lg:text-[13px] ${
                    active
                      ? item.id === 'admin'
                        ? 'border-rose-400/60 bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-lg'
                        : 'border-amber-300 bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-[0_6px_20px_-6px_rgba(245,158,11,0.75)]'
                      : 'border-slate-800/80 bg-[#10192b] text-slate-200 hover:border-amber-400/40 hover:bg-[#16223a]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom Export Excel Action Button (just like EXPORTAR in the reference video) */}
          <div className="mt-2 border-t border-slate-800 pt-2">
            <button
              type="button"
              disabled={!activeJornada}
              onClick={() => activeJornada && handleExportForJornada(activeJornada, true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-3 font-display text-xs font-extrabold uppercase tracking-wider text-emerald-300 transition hover:bg-emerald-500/25 active:scale-[0.98] disabled:opacity-40"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" />
              <span>Exportar Excel</span>
            </button>
          </div>
        </aside>

        {/* Right Workspace Content (min-w-0 prevents flex overflow on mobile!) */}
        <main className="w-full min-w-0 flex-1 overflow-x-hidden px-3 py-3.5 sm:px-5 md:overflow-y-auto md:p-5">
          <div className="mx-auto w-full min-w-0 max-w-[1380px]">
        {effectiveTab === 'admin' && isAdmin && (
          <AdminDashboardView
            config={config}
            usuarios={usuarios}
            sedes={sedes}
            clientes={clientes}
            jornadas={jornadas}
            allStocks={allStocks}
            allPedidos={allPedidos}
            allPesadas={allPesadas}
            allDevoluciones={allDevoluciones}
            auditoriaEliminaciones={allAuditoria}
            prevJornadaSobrante={prevJornadaSobrante}
            onSelectJornadaAndView={(jid) => {
              setSelectedJornadaId(jid);
              setActiveTab('resumen');
            }}
            onOpenJornada={handleOpenJornada}
            onCloseJornada={handleCloseJornada}
            onReactivateJornada={handleReactivateJornada}
            onUpdateJornada={handleUpdateJornada}
            onSendProgramacionBatch={handleSendProgramacionBatch}
            onSavePedidoGlobal={handleSavePedidoGlobal}
            onExportJornada={handleExportForJornada}
            onSaveConfig={handleSaveConfig}
            onCreateUser={handleCreateUser}
            onToggleUserActive={handleToggleUserActive}
          />
        )}

        {effectiveTab === 'resumen' && (
          <JornadaResumenView
            jornada={activeJornada}
            config={config}
            isAdmin={isAdmin}
            stocks={curStocks}
            pedidos={curPedidos}
            pesadas={curPesadas}
            devoluciones={curDevs}
            jabasMovs={curJabas}
            onGoJornadas={() => setActiveTab(isAdmin ? 'jornada' : 'pesada')}
            onGoAdminProgramacion={() => setActiveTab('admin')}
            onDownloadExcel={() => activeJornada && handleExportForJornada(activeJornada, false)}
            onSendExcelEmail={() => activeJornada && handleExportForJornada(activeJornada, true)}
          />
        )}

        {effectiveTab === 'jornada' && isAdmin && (
          <JornadasView
            jornadas={jornadas}
            selectedJornadaId={selectedJornadaId}
            sedes={sedes}
            user={account}
            onSelectJornada={(id) => {
              setSelectedJornadaId(id);
              setActiveTab('resumen');
            }}
            onOpenJornada={handleOpenJornada}
            onCloseJornada={handleCloseJornada}
            onReactivateJornada={handleReactivateJornada}
            onUpdateJornada={handleUpdateJornada}
            onAddSedeQuick={handleAddSede}
          />
        )}

        {((effectiveTab === 'stock' && isAdmin) ||
          (effectiveTab === 'pedidos' && isAdmin) ||
          effectiveTab === 'pesada' ||
          effectiveTab === 'devolucion') && (
          <OperacionView
            mode={effectiveTab}
            isAdmin={isAdmin}
            jornada={activeJornada}
            config={config}
            clientes={clientes}
            origenes={origenes}
            stocks={curStocks}
            pedidos={curPedidos}
            pesadas={curPesadas}
            devoluciones={curDevs}
            prevJornadaSobrante={prevJornadaSobrante}
            onGoCatalogos={() => setActiveTab(isAdmin ? 'catalogos' : 'pesada')}
            onGoJornadas={() => setActiveTab(isAdmin ? 'jornada' : 'pesada')}
            onGoAdminProgramacion={() => setActiveTab('admin')}
            onRefreshJornada={handleRefreshJornada}
            onAddStock={handleAddStock}
            onImportAperturaSobrante={handleImportAperturaSobrante}
            onDeleteStock={async (id) => {
              if (!isAdmin) return;
              await commitOfflineSafe(deleteDoc(doc(db, 'stocks', id)));
              notify('Ingreso de stock eliminado.');
            }}
            onAddPedido={handleAddPedido}
            onDeletePedido={async (id) => {
              if (!isAdmin) return;
              await commitOfflineSafe(deleteDoc(doc(db, 'pedidos', id)));
              notify('Pedido eliminado.');
            }}
            onAddPesada={handleAddPesada}
            onDeletePesada={handleDeletePesadaWithBackup}
            onAddDevolucion={handleAddDevolucion}
            onDeleteDevolucion={handleDeleteDevolucionWithBackup}
            onNotify={notify}
          />
        )}

        {(effectiveTab === 'jabas' || (effectiveTab === 'catalogos' && isAdmin)) && (
          <JabasCatalogosView
            mode={effectiveTab}
            isAdmin={isAdmin}
            jornada={activeJornada}
            allJornadas={jornadas}
            sedes={sedes}
            clientes={clientes}
            origenes={origenes}
            allPesadas={allPesadas}
            allJabasMovs={allJabasMovs}
            onAddSede={handleAddSede}
            onDeleteSede={handleDeleteSede}
            onAddCliente={handleAddCliente}
            onDeleteCliente={handleDeleteCliente}
            onAddOrigen={handleAddOrigen}
            onDeleteOrigen={handleDeleteOrigen}
            onAddJabaMov={handleAddJabaMov}
            onUpdateJabaMov={handleUpdateJabaMov}
            onDeleteJabaMov={handleDeleteJabaMov}
          />
        )}
          </div>
        </main>
      </div>

      {/* Mobile Native Bottom Tab Bar (< md) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-[#0d1526]/95 backdrop-blur-xl md:hidden">
        <div className={`grid ${isAdmin ? 'grid-cols-5' : 'grid-cols-4'} px-1 pb-[env(safe-area-inset-bottom)]`}>
          {mobileBottomTabs.map((item) => {
            const Icon = item.icon;
            const active = effectiveTab === item.id && !mobileMenuOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-bold transition ${
                  active ? 'text-amber-400' : 'text-slate-400'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-amber-400" />
                )}
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.short}</span>
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-bold transition ${
                mobileMenuOpen || !mobileBottomTabs.some((t) => t.id === effectiveTab)
                  ? 'text-amber-400'
                  : 'text-slate-400'
              }`}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span>Más</span>
            </button>
          )}
        </div>
      </nav>

      {/* Mobile Full Modules Drawer (< md) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-sm md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-amber-400/30 bg-[#0d1526] p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo-grupo-enriquez.png"
                  alt="Grupo Enriquez"
                  className="h-9 w-9 rounded-xl border border-amber-400/40"
                />
                <div>
                  <p className="font-display text-sm font-extrabold text-white">Grupo Enriquez</p>
                  <p className="font-mono text-[10px] text-amber-400">
                    {activeJornada ? `Jornada ${activeJornada.codigo} · ${activeJornada.sedeNombre}` : 'Sin jornada activa'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl bg-slate-800 p-2 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center text-[11px] font-bold transition ${
                      active
                        ? item.id === 'admin'
                          ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                          : 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-800 bg-[#090d16] text-slate-300'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleToggleFullscreen();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 py-2.5 text-xs font-bold text-amber-300"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                <span>{isFullscreen ? 'Salir Full' : 'Pantalla Completa'}</span>
              </button>
              {activeJornada ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleExportForJornada(activeJornada, true);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Enviar Excel</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    signOut(auth);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2.5 text-xs font-bold text-rose-300"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Cerrar Sesión</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <IosInstallModal
        open={showIosInstallModal}
        isAdminRoute={isAdminRoute}
        env={iosEnv}
        onClose={() => setShowIosInstallModal(false)}
      />

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-400/40 bg-[#121a2d]/95 px-4 py-2.5 text-xs font-semibold text-amber-200 shadow-2xl backdrop-blur lg:bottom-6">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
