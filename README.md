# IGNIS V1.0 — Cotizador Técnico

Rama de despliegue de IGNIS conectada a Supabase/PostgreSQL.

## Despliegue

Vercel reconstruye el código fuente completo durante `installCommand` a partir del paquete versionado en `ignis-pack/` y luego ejecuta el build estándar de Vite.

- Framework: Vite + React + TypeScript
- Build: `npm run build`
- Output: `dist`
- Backend: Supabase/PostgreSQL
- Auth: Supabase Auth

> No incluir claves `service_role` ni secretos en este repositorio. La aplicación utiliza únicamente configuración pública de frontend y la seguridad se controla con RLS.
