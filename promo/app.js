(() => {
  'use strict';

  const navbar = document.getElementById('navbar');
  const scrollProgress = document.getElementById('scrollProgress');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const heroVideo = document.getElementById('heroVideo');
  const toggleVideoBtn = document.getElementById('toggleVideoBtn');
  const pauseIcon = document.getElementById('pauseIcon');
  const playIcon = document.getElementById('playIcon');
  const yearNow = document.getElementById('yearNow');

  if (yearNow) {
    yearNow.textContent = String(new Date().getFullYear());
  }

  // Scroll progress bar & navbar glass transition
  const onScroll = () => {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
    if (scrollProgress) scrollProgress.style.width = `${pct}%`;
    if (navbar) navbar.classList.toggle('scrolled', scrollTop > 24);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Mobile drawer
  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', () => {
      mobileDrawer.classList.toggle('open');
    });
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => mobileDrawer.classList.remove('open'));
    });
  }

  // Hero video play/pause control
  if (heroVideo && toggleVideoBtn) {
    toggleVideoBtn.addEventListener('click', () => {
      if (heroVideo.paused) {
        heroVideo.play().catch(() => {});
        if (pauseIcon) pauseIcon.style.display = '';
        if (playIcon) playIcon.style.display = 'none';
      } else {
        heroVideo.pause();
        if (pauseIcon) pauseIcon.style.display = 'none';
        if (playIcon) playIcon.style.display = '';
      }
    });
  }

  // Smooth Reveal on Scroll
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' },
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Product quick-select buttons pre-fill the quote form
  const qLinea = document.getElementById('qLinea');
  const qJabas = document.getElementById('qJabas');
  const estAves = document.getElementById('estAves');
  const estKg = document.getElementById('estKg');

  const updateEstimate = () => {
    if (!qLinea || !qJabas || !estAves || !estKg) return;
    const jabas = Math.max(1, Number(qJabas.value) || 1);
    const linea = qLinea.value;
    // Estándares operativos Grupo Enriquez (Perú)
    // Vivo promedio 8 aves/jaba (Macho 7 / Hembra 9), ~2.7 kg/ave
    // Beneficiado promedio 10 unidades/jaba, ~2.35 kg/unidad
    let avesPorJaba = 8;
    let kgPorAve = 2.6;
    if (linea === 'BENEFICIADO') {
      avesPorJaba = 10;
      kgPorAve = 2.35;
    } else if (linea === 'VIVO') {
      avesPorJaba = 8;
      kgPorAve = 2.75;
    } else {
      avesPorJaba = 9;
      kgPorAve = 2.55;
    }
    const totalAves = Math.round(jabas * avesPorJaba);
    const totalKg = Math.round(totalAves * kgPorAve);
    estAves.textContent = `~${totalAves.toLocaleString('es-PE')} aves`;
    estKg.textContent = `~${totalKg.toLocaleString('es-PE')} kg`;
  };

  if (qLinea) qLinea.addEventListener('change', updateEstimate);
  if (qJabas) qJabas.addEventListener('input', updateEstimate);
  updateEstimate();

  document.querySelectorAll('[data-select-line]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const line = btn.getAttribute('data-select-line');
      if (qLinea && line) {
        qLinea.value = line;
        updateEstimate();
      }
    });
  });

  // Quote Form Builder -> WhatsApp / Clipboard
  const quoteForm = document.getElementById('quoteForm');
  const copyQuoteBtn = document.getElementById('copyQuoteBtn');
  const formToast = document.getElementById('formToast');

  const showToast = (msg) => {
    if (!formToast) return;
    formToast.textContent = msg;
    formToast.classList.add('visible');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => formToast.classList.remove('visible'), 5500);
  };

  const buildQuoteMessage = () => {
    const nombre = (document.getElementById('qNombre')?.value || '').trim();
    const negocio = (document.getElementById('qNegocio')?.value || '').trim();
    const rubro = document.getElementById('qRubro')?.value || '';
    const ciudad = (document.getElementById('qCiudad')?.value || '').trim();
    const lineaCode = qLinea?.value || 'BENEFICIADO';
    const lineaLabel =
      lineaCode === 'BENEFICIADO'
        ? 'Pollo Beneficiado Premium'
        : lineaCode === 'VIVO'
          ? 'Pollo Vivo (Macho / Hembra)'
          : 'Ambas líneas (Pollo Vivo + Beneficiado)';
    const jabas = qJabas?.value || '10';
    const tel = (document.getElementById('qTelefono')?.value || '').trim();
    const detalle = (document.getElementById('qDetalle')?.value || '').trim();

    return [
      'Hola *Grupo Enriquez · Distribución de Aves* 🇵🇪',
      'Deseo solicitar una cotización de abastecimiento:',
      `• *Contacto:* ${nombre || 'Por confirmar'}`,
      `• *Negocio:* ${negocio || 'Por confirmar'} (${rubro})`,
      `• *Ciudad / Distrito:* ${ciudad || 'Perú'}`,
      `• *Línea:* ${lineaLabel}`,
      `• *Volumen estimado:* ${jabas} jabas por pedido (${estAves?.textContent || ''} / ${estKg?.textContent || ''})`,
      `• *Teléfono:* ${tel || 'Por confirmar'}`,
      detalle ? `• *Detalle adicional:* ${detalle}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  };

  if (quoteForm) {
    quoteForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = buildQuoteMessage();
      const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      showToast('Solicitud generada correctamente. Se abrió WhatsApp con tu cotización lista para enviar.');
    });
  }

  if (copyQuoteBtn) {
    copyQuoteBtn.addEventListener('click', async () => {
      const text = buildQuoteMessage();
      try {
        await navigator.clipboard.writeText(text);
        showToast('Resumen de cotización copiado al portapapeles. Pégalo en tu WhatsApp o correo.');
      } catch {
        showToast('No se pudo copiar automáticamente. Usa el botón de WhatsApp para enviarlo.');
      }
    });
  }
})();
