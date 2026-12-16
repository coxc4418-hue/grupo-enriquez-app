import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Maximize2,
  Minimize2,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';

interface LoginScreenProps {
  isAdminRoute: boolean;
  onSwitchMode: (admin: boolean) => void;
  canInstall: boolean;
  isIosDevice?: boolean;
  onInstallApp: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Usuario o contraseña incorrectos. Verifica tus credenciales.';
    case 'auth/invalid-email':
      return 'Ingresa un correo o usuario válido.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Espera un momento e intenta nuevamente.';
    default:
      return 'No se pudo iniciar sesión. Verifica tu conexión a internet.';
  }
}

export function LoginScreen({
  isAdminRoute,
  onSwitchMode,
  canInstall,
  isIosDevice = false,
  onInstallApp,
  isFullscreen,
  onToggleFullscreen,
}: LoginScreenProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const raw = identifier.trim().toLowerCase();
    if (!raw || !password) {
      setError('Completa tu usuario/correo y contraseña.');
      return;
    }
    // Permite ingresar usuario corto (ej. "admin" o "pesador01") o correo completo
    const email = raw.includes('@') ? raw : `${raw}@grupoenriquez.pe`;

    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#090d16] px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(2rem+env(safe-area-inset-top))] text-slate-100">
      {/* Background atmospheric glow */}
      <div className="auth-grid pointer-events-none absolute inset-0 opacity-75" />
      <div
        className={`pointer-events-none absolute -left-36 -top-36 h-[460px] w-[460px] rounded-full blur-[140px] ${
          isAdminRoute ? 'bg-rose-600/20' : 'bg-amber-500/20'
        }`}
      />
      <div
        className={`pointer-events-none absolute -bottom-36 -right-32 h-[480px] w-[480px] rounded-full blur-[140px] ${
          isAdminRoute ? 'bg-amber-500/15' : 'bg-rose-600/15'
        }`}
      />
      <div className="animate-scan pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />

      <div className="relative z-10 w-full max-w-[430px]">
        <div
          className={`pointer-events-none absolute -inset-[1px] rounded-[26px] blur-[1px] ${
            isAdminRoute
              ? 'bg-gradient-to-b from-rose-500/45 via-amber-500/20 to-slate-800/40'
              : 'bg-gradient-to-b from-amber-400/45 via-rose-500/20 to-slate-800/40'
          }`}
        />

        <div className="relative overflow-hidden rounded-[25px] border border-slate-700/70 bg-[#101625]/95 p-6 shadow-[0_30px_90px_-15px_rgba(0,0,0,0.92)] backdrop-blur-2xl sm:p-8">
          {/* App Mode Switcher (App Pesador vs App Panel Admin) */}
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-slate-800 bg-[#090d16] p-1">
            <button
              type="button"
              onClick={() => onSwitchMode(false)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                !isAdminRoute
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              App Pesador
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode(true)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                isAdminRoute
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Panel Admin
            </button>
          </div>

          {/* Brand Header */}
          <div className="text-center">
            <img
              src={isAdminRoute ? '/icon-admin-192.png' : '/logo-grupo-enriquez.png'}
              alt="Grupo Enriquez"
              className="mx-auto h-20 w-20 rounded-2xl border-2 border-amber-400/50 shadow-[0_0_32px_rgba(245,158,11,0.32)]"
            />
            <h1 className="mt-3.5 font-display text-2xl font-extrabold tracking-tight text-white">
              {isAdminRoute ? 'Grupo Enriquez · Admin' : 'Grupo Enriquez'}
            </h1>
            <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.16em] text-amber-400/95">
              {isAdminRoute
                ? 'Panel Gerencial · Distribución de Aves'
                : 'Distribución de Aves · Vivo y Beneficiado'}
            </p>
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Usuario o Correo
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={isAdminRoute ? 'admin o correo completo' : 'pesador01 o correo completo'}
                  className="w-full rounded-xl border border-slate-700/80 bg-[#090d16] py-2.5 pl-10 pr-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Contraseña
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-slate-700/80 bg-[#090d16] py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Mostrar contraseña"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold shadow-lg transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60 ${
                isAdminRoute
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white'
                  : 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
              }`}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>{isAdminRoute ? 'Ingresar al Panel Admin' : 'Ingresar a Planta / Pesaje'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-4 flex flex-col gap-2">
            {canInstall && (
              <button
                type="button"
                onClick={onInstallApp}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/45 bg-amber-500/15 py-2.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Download className="h-4 w-4" />
                {isIosDevice
                  ? `Instalar en iPhone / iPad (${isAdminRoute ? 'Admin' : 'App'})`
                  : `Instalar ${isAdminRoute ? 'App Admin' : 'App Tablet / Móvil'}`}
              </button>
            )}

            {!isIosDevice && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 text-xs font-bold text-slate-200 transition hover:border-amber-400/40 hover:text-amber-300"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                {isFullscreen ? 'Salir de Pantalla Completa' : 'Modo Tablet Pantalla Completa'}
              </button>
            )}
          </div>

          <div className="mt-5 text-center space-y-1.5">
            <p className="font-mono text-[10px] text-slate-500">
              GRUPO ENRIQUEZ · ACCESO AUTORIZADO EN TIEMPO REAL
            </p>
            <a
              href="https://grupo-enriquez-pe.web.app"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block font-mono text-[10px] text-amber-400/80 underline-offset-4 transition hover:text-amber-300 hover:underline"
            >
              Sitio Oficial Grupo Enriquez (Perú) ↗
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
