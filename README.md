# Seguimiento de obras DDE

App web para seguir los trámites de obras de la Dirección de Desarrollo Eléctrico (Secretaría de Energía, Entre Ríos).

- **Frontend:** HTML + JS estático en `public/`, publicado en Vercel (plan Hobby). Cada push a `main` se publica solo.
- **Base de datos y usuarios:** Supabase (proyecto "DesarrolloElectricoER's Project", ref rrbwuaypmjfoucrorlol).

## Estructura

| Archivo | Qué es |
|---|---|
| `src/index.html` | La app (la misma que la versión de Claude). Editar acá. |
| `public/adaptador.js` | Conecta la app con Supabase: ingreso, usuarios, base, fotos. |
| `public/config.js` | URL y clave publicable de Supabase (no es secreta). |
| `public/vendor/supabase.js` | Librería supabase-js 2.120.1. |
| `build.py` | Genera `public/index.html` desde `src/index.html`. |
| `supabase/esquema.sql` | Esquema completo de la base (tablas, reglas, historial, fotos). |
| `supabase/functions/admin-usuarios/` | Función para alta, contraseña y baja de usuarios. |

Después de cambiar `src/index.html`: `python3 build.py`, commit y push.

Para probar en tu PC: `python3 -m http.server -d public 8080` y abrir http://localhost:8080.

## Usuarios

No hay registro abierto. La primera cuenta que se crea queda como administradora; desde **Usuarios y datos** el administrador da de alta a los demás con email y contraseña inicial, les cambia la contraseña o los da de baja. Cada usuario puede cambiar su propia contraseña.

## Seguridad

- Reglas RLS: solo usuarios habilitados leen y escriben expedientes; solo administradores borran y gestionan usuarios.
- Cada cambio a un expediente guarda la versión anterior en `exps_versiones`.
- Fotos de obra en un bucket privado (`fotos`), con enlaces temporales.
