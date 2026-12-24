# CRM Web (frontend)

Interfaz React + TypeScript + Vite del panel MÍO MÍO CRM. Consume la API del Worker en `/api/health` y `/api/modules` mediante el proxy de Vite.

## Estructura

- `index.html`: punto de entrada HTML.
- `src/main.tsx`: montaje de la aplicación React.
- `src/App.tsx` / `src/App.css`: panel de módulos y estado de salud del backend.
- `src/index.css`: estilos base.
- `vite.config.ts`: proxy de `/api` hacia `http://127.0.0.1:8788` (servidor local de Wrangler).
- `public/favicon.svg`: icono del panel.

Los módulos distintos de «Inicio» están marcados como planificados; no implementan CRUD ni autenticación en esta etapa.

## Comandos (desde `crm/web`)

```powershell
npm run dev      # Vite en desarrollo (requiere el Worker local en 127.0.0.1:8788)
npm run build    # tsc -b && vite build
npm run lint     # eslint .
npm run preview  # vista previa del build
```

## Backend local

El Worker y sus migraciones se gestionan desde `crm/worker`, no desde esta carpeta:

```powershell
cd ../worker
npx wrangler dev --local
```

Para el aislamiento y los comandos de D1 dev/test, ver `crm/migrations/README.md`.
