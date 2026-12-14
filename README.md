# Grupo Enriquez — Plataforma Operativa, Panel Gerencial y Web Corporativa

Sistema integral para la distribución de aves (**Pollo Beneficiado** con aumento configurable por unidad y **Pollo Vivo**) desarrollado para **Grupo Enriquez (Perú)**.

## Producción
- **Web Corporativa:** https://grupo-enriquez-pe.web.app
- **App Operativa / Terminal Tablet (Planta):** https://app-grupo-enriquez.web.app
- **Panel de Administración y Programación Nocturna:** https://app-grupo-enriquez.web.app/admin

## Stack Tecnológico
- **Frontend:** React + Vite + TypeScript + Tailwind CSS + Lucide Icons
- **Backend Serverless:** Firebase (Authentication + Cloud Firestore con caché persistente Offline-First + Hosting multi-sitio)
- **Exportación:** Generación de reportes Excel (`.xlsx`) con 7 hojas (Resumen, Beneficiado, Vivo, Pedidos Programados vs. Adicionales, Devoluciones, Camiones y Saldo de Jabas)

## Estructura del Repositorio
```text
├── src/                  # Aplicación principal (Terminal Tablet + Panel Admin)
│   ├── components/       # Vistas: Operacion, Jornadas, Resumen, Admin, Jabas, Login, Numpad
│   ├── types/            # Modelos de datos (enriquez.ts)
│   ├── utils/            # Cálculos operativos y exportación Excel (calculations.ts, excelExport.ts)
│   └── firebase.ts       # Configuración de Auth + Firestore Offline-First
├── promo/                # Web promocional corporativa (grupo-enriquez-pe)
├── public/               # Manifiestos PWA, íconos y recursos estáticos
├── brand-assets/         # Logos 4K, banners y animaciones oficiales de Grupo Enriquez
├── scripts/              # Pruebas de negocio (0 a 100), E2E y provisión de cuentas
├── firestore.rules       # Reglas de seguridad Firestore por rol (admin / pesador)
├── firebase.json         # Configuración de Hosting multi-sitio (web + app)
└── .firebaserc           # Targets del proyecto Firebase (grupo-enriquez-pe)
```

## Desarrollo Local
```bash
npm install
npm run dev
```

## Compilación y Despliegue
```bash
npm run build
firebase deploy --only firestore:rules,hosting --project grupo-enriquez-pe
```

## Pruebas de Lógica de Negocio
```bash
npx tsx scripts/test_0_to_100.ts
```
