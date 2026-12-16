import { useState } from 'react';
import { Check, Copy, PlusSquare, Share, Smartphone, X } from 'lucide-react';

export interface IosEnvInfo {
  isIos: boolean;
  isStandalone: boolean;
  isInAppBrowser: boolean;
  isChromeIos: boolean;
}

export function detectIosEnvironment(): IosEnvInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isIos: false, isStandalone: false, isInAppBrowser: false, isChromeIos: false };
  }
  const ua = navigator.userAgent || '';
  const isIpadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const isIos = /iPhone|iPad|iPod/i.test(ua) || isIpadOs;
  const navStandalone = Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const mediaStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
    false;
  const isStandalone = navStandalone || mediaStandalone;
  const isInAppBrowser = isIos && /WhatsApp|FBAN|FBAV|Instagram|Line|MicroMessenger|TikTok/i.test(ua);
  const isChromeIos = isIos && /CriOS/i.test(ua);

  return { isIos, isStandalone, isInAppBrowser, isChromeIos };
}

interface IosInstallModalProps {
  open: boolean;
  isAdminRoute: boolean;
  env: IosEnvInfo;
  onClose: () => void;
}

export function IosInstallModal({ open, isAdminRoute, env, onClose }: IosInstallModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const targetUrl = isAdminRoute
    ? 'https://app-grupo-enriquez.web.app/admin'
    : 'https://app-grupo-enriquez.web.app';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-amber-400/40 bg-[#0f172a] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#131c31] px-5 py-4">
          <div className="flex items-center gap-3">
            <img
              src={isAdminRoute ? '/icon-admin-192.png' : '/apple-touch-icon.png'}
              alt="Grupo Enriquez"
              className="h-11 w-11 rounded-2xl border border-amber-400/50 shadow"
            />
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                INSTALACIÓN EN IPHONE / IPAD
              </p>
              <h3 className="font-display text-base font-extrabold text-white">
                Instalar {isAdminRoute ? 'Enriquez Admin' : 'Grupo Enriquez'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white"
            aria-label="Cerrar guía"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {env.isInAppBrowser && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-100">
              <p className="font-bold text-amber-300">Abriste el enlace dentro de WhatsApp / app externa</p>
              <p className="mt-1 text-slate-200">
                Para instalarla en tu iPhone, primero toca el ícono de <strong>Safari (brújula)</strong> abajo
                a la derecha, o copia este enlace y ábrelo en <strong>Safari</strong>:
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Enlace copiado · Pégalo en Safari' : 'Copiar enlace para abrir en Safari'}
              </button>
            </div>
          )}

          <p className="text-xs leading-relaxed text-slate-300">
            En iPhone la app se instala directo desde <strong>{env.isChromeIos ? 'Chrome o Safari' : 'Safari'}</strong>{' '}
            sin pasar por App Store. Queda con su ícono en tu pantalla de inicio y funciona a pantalla completa
            (incluso sin internet):
          </p>

          <ol className="space-y-2.5 text-xs">
            <li className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-[#090d16] p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 font-mono text-xs font-extrabold text-sky-300">
                1
              </span>
              <div className="flex-1 text-slate-200">
                <p className="font-bold text-white">
                  Toca el botón <span className="text-sky-300">Compartir</span>{' '}
                  <Share className="inline h-3.5 w-3.5 text-sky-300" />
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Está en la barra {env.isChromeIos ? 'superior derecha' : 'inferior central'} de tu iPhone.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-[#090d16] p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 font-mono text-xs font-extrabold text-amber-300">
                2
              </span>
              <div className="flex-1 text-slate-200">
                <p className="font-bold text-white">
                  Desliza y elige <span className="text-amber-300">Agregar a inicio</span>{' '}
                  <PlusSquare className="inline h-3.5 w-3.5 text-amber-300" />
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Aparece como &quot;Agregar a pantalla de inicio&quot; o &quot;Add to Home Screen&quot;.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-[#090d16] p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 font-mono text-xs font-extrabold text-emerald-300">
                3
              </span>
              <div className="flex-1 text-slate-200">
                <p className="font-bold text-white">
                  Toca <span className="text-emerald-300">Agregar</span> arriba a la derecha{' '}
                  <Smartphone className="inline h-3.5 w-3.5 text-emerald-300" />
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Luego abre el nuevo ícono <strong>{isAdminRoute ? 'Enriquez Admin' : 'Grupo Enriquez'}</strong>{' '}
                  desde la pantalla principal de tu iPhone.
                </p>
              </div>
            </li>
          </ol>

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-xs font-extrabold text-slate-950 shadow-lg hover:brightness-110"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
