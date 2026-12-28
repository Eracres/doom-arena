# Doom Arena

SaaS de reservas para una sala gaming / VR construido con Next.js, TypeScript y Supabase.

Doom Arena permitirá reservar puestos de PC gaming, consolas, sesiones de realidad virtual y simuladores, con cuentas de cliente y administrador, disponibilidad sin solapes, cancelaciones y panel de gestión.

## Estado

Fase inicial: base del proyecto y landing pública.

Próximas fases:

1. Login con Supabase y cuentas demo.
2. Calendario de disponibilidad y creación de reservas.
3. «Mis reservas» y cancelaciones.
4. Panel de administración.
5. Tests y despliegue.

## Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS 4
- Supabase

## Desarrollo local

Requisitos: Node.js 20 o superior y npm.

```bash
npm install
npm run dev
```

Abre http://localhost:3000 en el navegador.

Copia `.env.example` a `.env.local` cuando se configure Supabase:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

## Comprobaciones

```bash
npm run typecheck
npm run build
```
