import { useState } from 'react';
import {
  AlertOctagon,
  Database,
  Globe,
  RefreshCw,
  ServerCrash,
} from 'lucide-react';

interface InfraStatusItem {
  id: string;
  title: string;
  code: string;
  detail: string;
  status: 'OFF' | 'ON';
  icon: typeof ServerCrash;
  online: boolean;
}

const INFRA_STATUS: InfraStatusItem[] = [
  {
    id: 'server',
    title: 'Servidor',
    code: 'SRV-503 · OFFLINE',
    detail: 'El servidor principal de procesamiento se encuentra apagado y fuera de línea.',
    status: 'OFF',
    icon: ServerCrash,
    online: false,
  },
  {
    id: 'database',
    title: 'Base de datos',
    code: 'DB-SYNC · ONLINE',
    detail: 'Clúster de almacenamiento y registros resguardados activos y en línea.',
    status: 'ON',
    icon: Database,
    online: true,
  },
  {
    id: 'host',
    title: 'Host y Dominio',
    code: 'DNS-HOST · ACTIVE',
    detail: 'Alojamiento web y resolución de dominio activos y operando normalmente.',
    status: 'ON',
    icon: Globe,
    online: true,
  },
];

function formatCurrentTime(): string {
  try {
    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toLocaleString();
  }
}

export function ServiceOutageScreen() {
  const [checking, setChecking] = useState(false);
  const [lastCheck, setLastCheck] = useState<string>(() => formatCurrentTime());
  const [attempts, setAttempts] = useState(0);

  const handleRetry = () => {
    if (checking) return;
    setChecking(true);
    window.setTimeout(() => {
      setChecking(false);
      setLastCheck(formatCurrentTime());
      setAttempts((prev) => prev + 1);
    }, 1150);
  };

  return (
    <div className="auth-grid relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#090d16] px-4 py-8 text-slate-100">
      {/* Subtle ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-80 w-[34rem] -translate-x-1/2 rounded-full bg-rose-600/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 left-1/2 h-72 w-[30rem] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-xl">
        {/* Main Unified Card */}
        <div className="glass-panel overflow-hidden rounded-3xl border border-rose-500/25 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
          {/* Top Accent Strip */}
          <div className="h-1.5 w-full bg-gradient-to-r from-rose-600 via-amber-500 to-emerald-500" />

          <div className="p-6 sm:p-8">
            {/* Header & Status Pill */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-5">
              <div className="flex items-center gap-3">
                <img
                  src="/logo-grupo-enriquez.png"
                  alt="Grupo Enriquez"
                  className="h-11 w-11 rounded-2xl border border-amber-400/45 shadow"
                />
                <div>
                  <p className="font-display text-base font-extrabold tracking-tight text-white">
                    Grupo <span className="text-amber-400">Enriquez</span>
                  </p>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    Estado de Infraestructura · Sistema Central
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
                </span>
                Servidor OFF
              </span>
            </div>

            {/* Title Section */}
            <div className="mt-6">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-rose-400">
                <AlertOctagon className="h-4 w-4" />
                Acceso detenido por estado de servidor
              </div>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Estado del servicio
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                El acceso a la aplicación operativa y al panel de administración se encuentra
                pausado mientras el servidor principal permanezca apagado:
              </p>
            </div>

            {/* Unified Diagnostics List */}
            <div className="mt-6 divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0b111e]/90">
              {INFRA_STATUS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-3.5 p-4 transition-colors hover:bg-slate-900/50"
                  >
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                        item.online
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                          : 'border-rose-500/35 bg-rose-500/10 text-rose-400'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display text-sm font-bold text-white sm:text-base">
                          {item.title}
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-extrabold uppercase tracking-wider ${
                            item.online
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              item.online ? 'bg-emerald-400' : 'bg-rose-500'
                            }`}
                          />
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.detail}</p>
                      <p className="mt-1.5 font-mono text-[10px] tracking-wider text-slate-500">
                        {item.code}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Technical Footer & Retry Action */}
            <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-slate-950/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="font-mono text-[11px] font-semibold text-slate-300">
                  Última verificación: <span className="text-slate-100">{lastCheck}</span>
                </p>
                <p className="font-mono text-[10px] text-slate-500">
                  {attempts > 0
                    ? `Reintento #${attempts} · Servidor aún en estado OFF.`
                    : 'Código de estado: SRV-OFF · Base de datos y Host operativos.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleRetry}
                disabled={checking}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-xs font-bold text-slate-100 transition hover:border-amber-400/50 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin text-amber-400' : ''}`} />
                <span>{checking ? 'Verificando...' : 'Reintentar conexión'}</span>
              </button>
            </div>

            <p className="mt-5 text-center text-[11px] text-slate-500">
              Comuníquese con el administrador del sistema para la reactivación del servidor.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
