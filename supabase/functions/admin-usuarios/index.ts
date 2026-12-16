// Alta, cambio de contraseña y baja de usuarios. Solo para administradores.
// Excepción: si todavía no existe ningún usuario, permite crear el primero (queda como administrador).
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return resp({ error: "Método no permitido" }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const body = await req.json().catch(() => ({}));
    const { count, error: ec } = await admin.from("perfiles").select("id", { count: "exact", head: true });
    if (ec) throw ec;
    const primero = (count ?? 0) === 0;

    let yo: string | null = null;
    if (!primero) {
      const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: u } = await admin.auth.getUser(token);
      if (!u?.user) return resp({ error: "Tenés que ingresar de nuevo." }, 401);
      const { data: p } = await admin.from("perfiles").select("admin,activo").eq("id", u.user.id).maybeSingle();
      if (!p?.admin || !p?.activo) return resp({ error: "Solo un administrador puede hacer esto." }, 403);
      yo = u.user.id;
    } else if (body.accion !== "crear") {
      return resp({ error: "Todavía no hay usuarios." }, 403);
    }

    const clave = String(body.clave ?? "");
    if (body.accion === "crear") {
      const email = String(body.email ?? "").trim().toLowerCase();
      const nombre = String(body.nombre ?? "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return resp({ error: "El email no es válido." }, 400);
      if (clave.length < 8) return resp({ error: "La contraseña debe tener al menos 8 caracteres." }, 400);
      const { data, error } = await admin.auth.admin.createUser({
        email, password: clave, email_confirm: true, user_metadata: { nombre },
      });
      if (error) {
        const msg = /already/i.test(error.message) ? "Ya existe un usuario con ese email." : error.message;
        return resp({ error: msg }, 400);
      }
      const { error: ep } = await admin.from("perfiles")
        .update({ nombre: nombre || email.split("@")[0], activo: true, admin: primero || !!body.admin })
        .eq("id", data.user.id);
      if (ep) throw ep;
      return resp({ ok: true, id: data.user.id });
    }

    if (body.accion === "clave") {
      if (clave.length < 8) return resp({ error: "La contraseña debe tener al menos 8 caracteres." }, 400);
      const { error } = await admin.auth.admin.updateUserById(String(body.id), { password: clave });
      if (error) return resp({ error: error.message }, 400);
      return resp({ ok: true });
    }

    if (body.accion === "borrar") {
      if (String(body.id) === yo) return resp({ error: "No podés borrarte a vos mismo." }, 400);
      const { error } = await admin.auth.admin.deleteUser(String(body.id));
      if (error) return resp({ error: error.message }, 400);
      return resp({ ok: true });
    }

    return resp({ error: "Acción desconocida." }, 400);
  } catch (e) {
    return resp({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
