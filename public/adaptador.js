// Adaptador: conecta la app (escrita para la base de Claude) con Supabase.
// Expone window.claude.use("db" | "user" | "assets" | "downloads") con la misma forma que usa index.html,
// y agrega la pantalla de ingreso, la barra de usuario y el panel de administración.
(function () {
  "use strict";
  const C = window.DDE_CONFIG;
  const sb = window.supabase.createClient(C.url, C.key, { auth: { persistSession: true, autoRefreshToken: true } });
  window.sb = sb;

  let perfil = null;
  let avisarListo;
  const listo = new Promise((r) => (avisarListo = r));

  // ---------- caché local (para abrir al instante) ----------
  const CK = "dde-cache-v1";
  const cache = {
    leer() { try { return JSON.parse(localStorage.getItem(CK)) || null; } catch { return null; } },
    guardar(o) { try { localStorage.setItem(CK, JSON.stringify(o)); } catch {} },
    borrar() { try { localStorage.removeItem(CK); } catch {} },
  };
  let C0 = cache.leer();
  let guardarT;
  function guardarCache() {
    clearTimeout(guardarT);
    guardarT = setTimeout(() => { guardarT = null; guardarAhora(); }, 500);
  }
  function guardarAhora() {
    if (!perfil) return;
    const cols = {};
    for (const c in colecciones) cols[c] = { filas: [...colecciones[c].mapa], max: colecciones[c].max || "" };
    cache.guardar({ uid: perfil.id, perfil, cols });
  }
  addEventListener("pagehide", () => { if (guardarT) { clearTimeout(guardarT); guardarT = null; guardarAhora(); } });
  function mostrarApp() { document.getElementById("dde-cubre")?.remove(); }

  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clon = (v) => JSON.parse(JSON.stringify(v));

  // ---------- estilos propios ----------
  const st = document.createElement("style");
  st.textContent = `
#us,#imp{display:none!important}
.dde-ov{position:fixed;inset:0;z-index:100;background:var(--bg,#fff);display:grid;place-items:center;padding:20px;overflow:auto}
.dde-ov.dde-modal{background:rgba(0,0,0,.45);place-items:start center}
.dde-card{background:var(--bg,#fff);color:var(--ink,#2b3338);border:1px solid var(--line,#dde2dc);border-radius:10px;padding:26px 24px;width:min(420px,100%);box-shadow:0 10px 40px rgba(0,0,0,.15)}
.dde-card.dde-ancha{width:min(1140px,100%)}
.dde-tw{overflow-x:auto}
.dde-tabla td.dde-em{font-size:13px;word-break:break-all;min-width:140px}
.dde-tabla .dde-acc{display:flex;flex-direction:column;gap:4px;align-items:flex-start;white-space:nowrap}
.dde-card h2{margin:0 0 6px;font-family:Faustina,Georgia,serif}
.dde-card p{margin:0 0 14px;color:var(--mut,#66737b)}
.dde-card label{display:block;margin:10px 0;font-weight:500}
.dde-card input[type=email],.dde-card input[type=password],.dde-card input[type=text]{display:block;width:100%;margin-top:4px;padding:9px 10px;font:inherit;border:1px solid var(--line,#ccd);border-radius:6px;background:var(--bg);color:var(--ink)}
.dde-btn{font:inherit;font-weight:600;padding:9px 16px;border-radius:6px;border:0;background:var(--gr,#64b44b);color:#fff;cursor:pointer}
.dde-btn.dde-sec{background:transparent;color:var(--ink);border:1px solid var(--line,#ccd)}
.dde-btn:disabled{opacity:.6;cursor:wait}
.dde-lnk{background:none;border:0;padding:0;font:inherit;color:var(--pe,#00687f);text-decoration:underline;cursor:pointer}
.dde-msg{min-height:1.4em;margin-top:10px;color:var(--red,#b3261e)}
.dde-msg.ok{color:var(--gr2,#3f8a2b)}
.dde-logo{display:flex;gap:10px;align-items:center;margin-bottom:16px}
.dde-logo b{background:var(--gr,#64b44b);color:#fff;border-radius:6px;padding:4px 8px;font-family:Faustina,serif}
.dde-user{display:flex;gap:12px;align-items:center;font-size:14px;color:inherit;margin-left:auto;flex-wrap:wrap}
.dde-user button{background:none;border:0;color:inherit;font:inherit;text-decoration:underline;cursor:pointer;padding:0}
.dde-tabla{width:100%;border-collapse:collapse;margin:8px 0 18px;font-size:14px}
.dde-tabla th,.dde-tabla td{border-bottom:1px solid var(--line,#dde2dc);padding:6px 6px;text-align:left;vertical-align:middle}
.dde-fila{display:flex;gap:10px;flex-wrap:wrap;align-items:end}
.dde-fila label{flex:1 1 160px;margin:6px 0}
.dde-sep{border:0;border-top:1px solid var(--line,#dde2dc);margin:18px 0}
.dde-card input[type=checkbox]{width:20px;height:20px;margin:0 6px 0 0;vertical-align:middle;accent-color:var(--gr2,#3f8a2b)}
@media(max-width:900px){
.dde-tabla thead{display:none}.dde-tabla,.dde-tabla tbody{display:block}
.dde-tabla tr{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;padding:10px 0;border-bottom:1px solid var(--line,#dde2dc)}
.dde-tabla td{border:0;padding:0}.dde-tabla td:first-child,.dde-tabla td:nth-child(2),.dde-tabla td:last-child{grid-column:1/-1}
.dde-tabla td[data-dde-l]::after{content:attr(data-dde-l);margin-left:2px}
.dde-tabla .dde-acc{flex-direction:row;gap:16px}
}
@media(max-width:600px){
.dde-user{width:100%;justify-content:flex-end;gap:14px;font-size:13px}.dde-user>span{display:none}
.dde-ov{padding:10px}.dde-card{padding:18px 16px}.dde-fila label{flex-basis:100%}
.dde-tabla thead{display:none}.dde-tabla,.dde-tabla tbody{display:block}
.dde-tabla tr{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;padding:10px 0;border-bottom:1px solid var(--line,#dde2dc)}
.dde-tabla td{border:0;padding:0}.dde-tabla td:first-child,.dde-tabla td:nth-child(2),.dde-tabla td:last-child{grid-column:1/-1}
.dde-tabla td[data-dde-l]::after{content:attr(data-dde-l);margin-left:2px}
}
`;
  document.head.appendChild(st);

  function capa(html, modal) {
    const d = document.createElement("div");
    d.className = "dde-ov" + (modal ? " dde-modal" : "");
    d.innerHTML = html;
    document.body.appendChild(d);
    return d;
  }
  const logo = `<div class="dde-logo"><b>ER</b><span>Secretaría de Energía · Desarrollo Eléctrico</span></div>`;

  // ---------- ingreso ----------
  async function pantallaIngreso() {
    let primera = false;
    try { const { data } = await sb.rpc("hay_usuarios"); primera = data === false; } catch {}
    const d = capa(`<form class="dde-card" autocomplete="on">${logo}
      <h2>${primera ? "Crear la cuenta de administrador" : "Seguimiento de obras DDE"}</h2>
      <p>${primera ? "Todavía no hay usuarios. Esta primera cuenta va a poder dar de alta al resto." : "Ingresá con tu email y contraseña."}</p>
      ${primera ? `<label>Nombre y apellido<input type="text" name="nombre" required autocomplete="name"></label>` : ""}
      <label>Email<input type="email" name="email" required autocomplete="username"></label>
      <label>Contraseña<input type="password" name="clave" required minlength="${primera ? 8 : 1}" autocomplete="${primera ? "new-password" : "current-password"}"></label>
      <button class="dde-btn" type="submit">${primera ? "Crear cuenta" : "Ingresar"}</button>
      <div class="dde-msg" data-dde-m></div>
      ${primera ? "" : `<p style="margin-top:14px;font-size:14px">¿No tenés cuenta o te olvidaste la contraseña? Pedíselo a quien administra la app.</p>`}
    </form>`);
    const f = d.querySelector("form"), m = d.querySelector("[data-dde-m]"), b = f.querySelector("button");
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      b.disabled = true; m.className = "dde-msg"; m.textContent = primera ? "Creando…" : "Ingresando…";
      const email = f.email.value.trim(), clave = f.clave.value;
      try {
        if (primera) {
          const { data, error } = await sb.functions.invoke("admin-usuarios", { body: { accion: "crear", email, clave, nombre: f.nombre.value.trim() } });
          if (error) throw new Error(await errorFuncion(error));
          if (data?.error) throw new Error(data.error);
        }
        const { error } = await sb.auth.signInWithPassword({ email, password: clave });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "Email o contraseña incorrectos." : error.message);
        d.remove();
        await entrar();
      } catch (e) {
        m.textContent = e.message || String(e);
        b.disabled = false;
      }
    };
  }

  async function errorFuncion(error) {
    const c = error && error.context;
    try {
      if (c && typeof c.clone === "function") { const t = await c.clone().text(); try { const j = JSON.parse(t); if (j.error) return j.error; } catch {} if (t) return t; }
      else if (c && c.error) return c.error;
    } catch {}
    return "No se pudo completar la operación (" + ((error && error.message) || error) + ").";
  }

  async function entrar() {
    // 1) Sesión guardada en el navegador (sin red). Si hay perfil en caché, la app abre al instante.
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { cache.borrar(); C0 = null; return pantallaIngreso(); }
    if (C0 && C0.uid === session.user.id && C0.perfil?.activo) {
      perfil = C0.perfil;
      barraUsuario();
      mostrarApp();
      avisarListo();
      verificarPerfil(session.user.id); // en segundo plano
      return;
    }
    C0 = null;
    // 2) Sin caché: leer el perfil antes de mostrar nada.
    const { data, error } = await sb.from("perfiles").select("*").eq("id", session.user.id).maybeSingle();
    if (error && /JWT|token|expired/i.test(error.message)) { await sb.auth.signOut(); return pantallaIngreso(); }
    if (error || !data || !data.activo) return sinHabilitar(error);
    perfil = data;
    barraUsuario();
    mostrarApp();
    avisarListo();
  }

  async function verificarPerfil(uid) {
    const { data, error } = await sb.from("perfiles").select("*").eq("id", uid).maybeSingle();
    if (error) { if (/JWT|token|expired/i.test(error.message)) salir(); return; }
    if (!data || !data.activo) { cache.borrar(); return salir(); }
    if (data.admin !== perfil.admin) { perfil = data; guardarCache(); location.reload(); return; }
    perfil = data;
    const n = document.querySelector(".dde-user span");
    if (n) n.textContent = perfil.nombre || perfil.email;
    guardarCache();
    window.dispatchEvent(new Event("dde-perfil"));
  }

  function sinHabilitar(error) {
    mostrarApp();
    const d = capa(`<div class="dde-card">${logo}<h2>Cuenta sin habilitar</h2>
      <p>${error ? "No se pudo leer tu perfil: " + esc(error.message) : "Tu cuenta existe pero todavía no está habilitada. Pedile a quien administra la app que la active."}</p>
      <button class="dde-btn dde-sec" data-dde-s>Salir</button></div>`);
    d.querySelector("[data-dde-s]").onclick = salir;
  }

  async function salir() {
    cache.borrar();
    await sb.auth.signOut();
    location.reload();
  }

  // ---------- barra de usuario ----------
  function barraUsuario() {
    const top = document.querySelector("header.top") || document.body;
    const d = document.createElement("div");
    d.className = "dde-user";
    d.innerHTML = `<span>${esc(perfil.nombre || perfil.email)}</span>${perfil.admin ? `<button data-dde-a>Usuarios y datos</button>` : ""}<button data-dde-c>Cambiar contraseña</button><button data-dde-s>Salir</button>`;
    top.appendChild(d);
    d.querySelector("[data-dde-s]").onclick = salir;
    d.querySelector("[data-dde-c]").onclick = cambiarClave;
    const a = d.querySelector("[data-dde-a]");
    if (a) a.onclick = panelAdmin;
  }

  function cambiarClave() {
    const d = capa(`<form class="dde-card">${logo}<h2>Cambiar contraseña</h2>
      <label>Contraseña nueva<input type="password" name="c1" minlength="8" required autocomplete="new-password"></label>
      <label>Repetila<input type="password" name="c2" minlength="8" required autocomplete="new-password"></label>
      <div class="dde-fila"><button class="dde-btn" type="submit">Guardar</button><button class="dde-btn dde-sec" type="button" data-dde-x>Cancelar</button></div>
      <div class="dde-msg" data-dde-m></div></form>`, true);
    const f = d.querySelector("form"), m = d.querySelector("[data-dde-m]");
    d.querySelector("[data-dde-x]").onclick = () => d.remove();
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      if (f.c1.value !== f.c2.value) { m.textContent = "Las contraseñas no coinciden."; return; }
      const { error } = await sb.auth.updateUser({ password: f.c1.value });
      if (error) { m.textContent = error.message; return; }
      m.className = "dde-msg ok"; m.textContent = "Contraseña cambiada.";
      setTimeout(() => d.remove(), 1200);
    };
  }

  // ---------- panel de administración ----------
  const AREAS = [["mesa", "Mesa de entradas y documentación"], ["tecnica", "Control técnico-presupuestario"], ["legales", "Legales"], ["dde", "Contratos y correcciones (DDE)"], ["contable", "Contable"], ["firmas", "Firmas, convenios y decretos"], ["insp", "Inspección de obras"], ["pagos", "Anticipos y pagos"]];
  const INSP = ["Alippi", "Díaz Rojo", "Gabas", "Ruaimi", "Ugarte"];
  async function panelAdmin() {
    const d = capa(`<div class="dde-card dde-ancha">
      <div class="dde-fila" style="justify-content:space-between;align-items:center"><h2>Usuarios y datos</h2><button class="dde-btn dde-sec" data-dde-x>Cerrar</button></div>
      <h3>Usuarios</h3><div data-dde-l>Cargando…</div>
      <h3>Dar de alta un usuario</h3>
      <p>Le das una contraseña inicial; después la puede cambiar desde “Cambiar contraseña”.</p>
      <form class="dde-fila" data-dde-n>
        <label>Nombre y apellido<input type="text" name="nombre" required></label>
        <label>Email<input type="email" name="email" required></label>
        <label>Contraseña inicial<input type="text" name="clave" minlength="8" required autocomplete="off"></label>
        <label style="flex:0 0 auto"><input type="checkbox" name="admin"> Administrador</label>
        <button class="dde-btn" type="submit">Crear</button>
      </form>
      <div class="dde-msg" data-dde-m></div>
      <div data-dde-inv hidden style="margin-top:10px;border:1px solid var(--line,#dde2dc);border-radius:8px;padding:12px;background:var(--zone,#f0f0e6)">
        <textarea data-dde-it readonly rows="8" style="width:100%;font:inherit;font-size:14px;border:0;background:transparent;color:var(--ink);resize:vertical"></textarea>
        <div class="dde-fila" style="align-items:center"><button class="dde-btn" type="button" data-dde-ic>Copiar invitación</button><span data-dde-im class="mut"></span></div>
      </div>
      <hr class="dde-sep">
      <h3>Cargar respaldo</h3>
      <p>Sube un archivo de respaldo (.json) descargado de la app. Los expedientes del archivo reemplazan a los que tengan el mismo número interno; los demás no se tocan.</p>
      <label class="dde-btn dde-sec" style="display:inline-block">Elegir archivo<input type="file" accept=".json,application/json" hidden data-dde-r></label>
      <div class="dde-msg" data-dde-rm></div>
    </div>`, true);
    const m = d.querySelector("[data-dde-m]");
    d.querySelector("[data-dde-x]").onclick = () => d.remove();

    async function lista() {
      const { data, error } = await sb.from("perfiles").select("*").order("creado");
      const L = d.querySelector("[data-dde-l]");
      if (error) { L.textContent = "Error: " + error.message; return; }
      L.innerHTML = `<div class="dde-tw"><table class="dde-tabla"><thead><tr><th>Nombre</th><th>Email</th><th>Habilitado</th><th>Admin</th><th>Áreas (Mis pendientes)</th><th>Inspector</th><th></th></tr></thead><tbody>${data.map((p) => `<tr data-dde-id="${p.id}">
        <td><input type="text" value="${esc(p.nombre)}" data-dde-f="nombre" style="width:100%;min-width:150px;font:inherit;padding:4px;border:1px solid var(--line);border-radius:4px;background:var(--bg);color:var(--ink)"></td>
        <td class="dde-em">${esc(p.email || "")}</td>
        <td data-dde-l="Habilitado"><input type="checkbox" data-dde-f="activo" ${p.activo ? "checked" : ""} ${p.id === perfil.id ? "disabled" : ""}></td>
        <td data-dde-l="Administrador"><input type="checkbox" data-dde-f="admin" ${p.admin ? "checked" : ""} ${p.id === perfil.id ? "disabled" : ""}></td>
        <td data-dde-l="Áreas">${p.admin ? `<span class="mut">Todas (administrador)</span>` : `<details><summary>${(p.areas || []).length ? (p.areas || []).map((a) => (AREAS.find((x) => x[0] === a) || [a, a])[1]).join(", ") : "Ninguna"}</summary><div style="display:flex;flex-direction:column;gap:4px;padding:6px 0">${AREAS.map(([k, l]) => `<label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" data-dde-ar="${k}" ${(p.areas || []).includes(k) ? "checked" : ""}> ${l}</label>`).join("")}</div></details>`}</td>
        <td data-dde-l="Inspector"><input type="text" list="dde-insp" value="${esc(p.insp || "")}" data-dde-f="insp" placeholder="Si inspecciona" style="width:100%;min-width:120px;font:inherit;padding:4px;border:1px solid var(--line);border-radius:4px;background:var(--bg);color:var(--ink)"></td>
        <td>${p.id === perfil.id ? `<span class="mut">(vos)</span>` : `<div class="dde-acc"><button class="dde-lnk" data-dde-k>Nueva contraseña</button><button class="dde-lnk" data-dde-b>Borrar</button></div>`}</td></tr>`).join("")}</tbody></table></div><datalist id="dde-insp">${INSP.map((x) => `<option value="${x}">`).join("")}</datalist>`;
      for (const tr of L.querySelectorAll("tr[data-dde-id]")) {
        const id = tr.dataset.ddeId;
        for (const cb of tr.querySelectorAll("[data-dde-ar]")) cb.onchange = async () => {
          const areas = [...tr.querySelectorAll("[data-dde-ar]:checked")].map((x) => x.dataset.ddeAr);
          const { error } = await sb.from("perfiles").update({ areas }).eq("id", id);
          m.className = "dde-msg" + (error ? "" : " ok");
          m.textContent = error ? "No se pudo guardar: " + error.message : "Guardado.";
          const sm = tr.querySelector("summary"); if (sm && !error) sm.textContent = areas.length ? areas.map((a) => (AREAS.find((x) => x[0] === a) || [a, a])[1]).join(", ") : "Ninguna";
        };
        for (const inp of tr.querySelectorAll("[data-dde-f]")) {
          inp.onchange = async () => {
            const v = inp.type === "checkbox" ? inp.checked : inp.value.trim() || (inp.dataset.ddeF === "insp" ? null : "");
            const { error } = await sb.from("perfiles").update({ [inp.dataset.ddeF]: v }).eq("id", id);
            if (!error && inp.dataset.ddeF === "admin") lista();
            m.className = "dde-msg" + (error ? "" : " ok");
            m.textContent = error ? "No se pudo guardar: " + error.message : "Guardado.";
          };
        }
        const k = tr.querySelector("[data-dde-k]");
        if (k) k.onclick = async () => {
          const clave = prompt("Contraseña nueva para este usuario (mínimo 8 caracteres):");
          if (!clave) return;
          const r = await llamar({ accion: "clave", id, clave });
          if (r) { m.className = "dde-msg ok"; m.textContent = "Contraseña cambiada. Copiá el aviso y mandáselo."; invitacion(tr.querySelector('[data-dde-f="nombre"]').value.trim(), tr.children[1].textContent.trim(), clave, true); }
        };
        const b = tr.querySelector("[data-dde-b]");
        if (b) b.onclick = async () => {
          if (!confirm("¿Borrar este usuario? No va a poder ingresar más. Los expedientes no se tocan.")) return;
          if (await llamar({ accion: "borrar", id })) { m.className = "dde-msg ok"; m.textContent = "Usuario borrado."; lista(); }
        };
      }
    }
    async function llamar(body) {
      m.className = "dde-msg"; m.textContent = "Procesando…";
      const { data, error } = await sb.functions.invoke("admin-usuarios", { body });
      const err = error ? await errorFuncion(error) : data?.error;
      if (err) { m.textContent = err; return null; }
      return data || {};
    }
    function invitacion(nombre, email, clave, nueva) {
      const web = location.origin + "/";
      const txt = (nueva
        ? `Hola${nombre ? " " + nombre : ""}, te cambié la contraseña de Seguimiento de obras DDE.`
        : `Hola${nombre ? " " + nombre : ""}, ya tenés acceso a Seguimiento de obras DDE.`) +
        `\n\nWeb: ${web}\nUsuario: ${email}\nContraseña: ${clave}\n\nDespués de entrar podés cambiar la contraseña desde "Cambiar contraseña", arriba a la derecha.`;
      const box = d.querySelector("[data-dde-inv]");
      box.hidden = false;
      d.querySelector("[data-dde-it]").value = txt;
      d.querySelector("[data-dde-im]").textContent = "";
      box.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    d.querySelector("[data-dde-ic]").onclick = async () => {
      const ta = d.querySelector("[data-dde-it]"), im = d.querySelector("[data-dde-im]");
      try { await navigator.clipboard.writeText(ta.value); }
      catch { ta.select(); document.execCommand("copy"); }
      im.textContent = "Copiada. Pegala en un mail o WhatsApp.";
    };
    const fn = d.querySelector("[data-dde-n]");
    const sugerir = () => { const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint32Array(10)); fn.clave.value = Array.from(r, (x) => a[x % a.length]).join(""); };
    sugerir();
    fn.onsubmit = async (ev) => {
      ev.preventDefault();
      const nombre = fn.nombre.value.trim(), email = fn.email.value.trim().toLowerCase(), clave = fn.clave.value;
      const r = await llamar({ accion: "crear", nombre, email, clave, admin: fn.admin.checked });
      if (r) { m.className = "dde-msg ok"; m.textContent = "Usuario creado. Copiá la invitación y mandásela."; invitacion(nombre, email, clave); fn.reset(); sugerir(); lista(); }
    };
    d.querySelector("[data-dde-r]").onchange = async (ev) => {
      const f = ev.target.files[0]; ev.target.value = "";
      const rm = d.querySelector("[data-dde-rm]");
      if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        const A = Array.isArray(j) ? j : j.exps;
        if (!Array.isArray(A)) throw new Error("el archivo no es un respaldo de la app");
        const filas = A.filter((e) => e && e.id).map(({ id, ...r }) => ({ id: String(id), data: r }));
        if (!confirm(`El respaldo${j.f ? " del " + j.f : ""} tiene ${filas.length} expedientes. ¿Cargarlos?`)) return;
        for (let i = 0; i < filas.length; i += 100) {
          rm.className = "dde-msg"; rm.textContent = `Cargando ${Math.min(i + 100, filas.length)} de ${filas.length}…`;
          const { error } = await sb.from("exps").upsert(filas.slice(i, i + 100));
          if (error) throw error;
        }
        rm.className = "dde-msg ok"; rm.textContent = `Listo: ${filas.length} expedientes cargados.`;
        recargar("exps", true);
      } catch (e) { rm.className = "dde-msg"; rm.textContent = "No se pudo cargar: " + (e.message || e); }
    };
    lista();
  }

  // ---------- base de datos (forma de colección/documento) ----------
  const colecciones = {}; // nombre -> { mapa: Map, oyentes: [], canal }
  async function leerTodo(t, desde) {
    const out = [];
    for (let i = 0; ; i += 1000) {
      let q = sb.from(t).select("id,data,updated_at").order("id").range(i, i + 999);
      if (desde) q = q.gte("updated_at", desde);
      const { data, error } = await q;
      if (error) throw error;
      out.push(...data);
      if (data.length < 1000) break;
    }
    return out;
  }
  async function leerIds(t) {
    const out = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await sb.from(t).select("id").order("id").range(i, i + 999);
      if (error) throw error;
      out.push(...data.map((x) => x.id));
      if (data.length < 1000) break;
    }
    return out;
  }
  function emitir(c) {
    const col = colecciones[c];
    if (!col) return;
    clearTimeout(col.t);
    col.t = setTimeout(() => {
      const snap = { docs: [...col.mapa].map(([id, d]) => ({ id, data: () => clon(d) })) };
      for (const [ok] of col.oyentes) try { ok(snap); } catch (e) { console.error(e); }
    }, 30);
  }
  // Trae solo lo que cambió desde la última vez (y la lista de ids, para enterarse de los borrados).
  async function recargar(c, completo) {
    const col = colecciones[c];
    if (!col) return;
    if (col.cargando) return col.cargando;
    col.cargando = (async () => {
      try {
        const desde = !completo && col.max ? col.max : null;
        const [filas, ids] = await Promise.all([leerTodo(c, desde), desde ? leerIds(c) : null]);
        if (!desde) col.mapa = new Map();
        for (const f of filas) { col.mapa.set(f.id, f.data); if (f.updated_at > (col.max || "")) col.max = f.updated_at; }
        if (ids) { const vivos = new Set(ids); for (const id of [...col.mapa.keys()]) if (!vivos.has(id)) col.mapa.delete(id); }
        col.ultima = Date.now();
        if (!desde || filas.length || ids) emitir(c);
        guardarCache();
      } catch (e) {
        if (!col.ultima) for (const [, er] of col.oyentes) er && er(e);
      } finally { col.cargando = null; }
    })();
    return col.cargando;
  }
  function coleccion(c) {
    return {
      onSnapshot(ok, er) {
        let col = colecciones[c];
        if (!col) {
          const guardado = C0 && C0.cols && C0.cols[c];
          col = colecciones[c] = { mapa: new Map(guardado ? guardado.filas : []), max: guardado ? guardado.max : "", oyentes: [], ultima: guardado ? 1 : 0 };
          col.canal = sb.channel("cambios-" + c)
            .on("postgres_changes", { event: "*", schema: "public", table: c }, (p) => {
              if (p.eventType === "DELETE") col.mapa.delete(p.old.id);
              else if (p.new && p.new.data) { col.mapa.set(p.new.id, p.new.data); if (p.new.updated_at > (col.max || "")) col.max = p.new.updated_at; }
              else return recargar(c);
              emitir(c);
              guardarCache();
            })
            .subscribe((estado) => { if (estado === "SUBSCRIBED" && col.ultima > 1) recargar(c); });
          if (guardado) setTimeout(() => ok({ docs: [...col.mapa].map(([id, d]) => ({ id, data: () => clon(d) })) }));
          recargar(c);
        } else if (col.ultima) setTimeout(() => ok({ docs: [...col.mapa].map(([id, d]) => ({ id, data: () => clon(d) })) }));
        const par = [ok, er];
        col.oyentes.push(par);
        return () => { col.oyentes = col.oyentes.filter((x) => x !== par); };
      },
    };
  }
  // Al volver a la pestaña después de un rato, releer por si se perdió algún cambio.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    for (const c in colecciones) if (Date.now() - colecciones[c].ultima > 120000) recargar(c);
  });

  const db = {
    collection: coleccion,
    doc(ruta) {
      const [c, id] = String(ruta).split("/");
      return {
        async set(v) {
          const data = clon(v);
          const { error } = await sb.from(c).upsert({ id, data });
          if (error) throw new Error(error.message);
          const col = colecciones[c];
          if (col) { col.mapa.set(id, data); emitir(c); guardarCache(); }
        },
        async delete() {
          const { error } = await sb.from(c).delete().eq("id", id);
          if (error) throw new Error(error.message);
          const col = colecciones[c];
          if (col) { col.mapa.delete(id); emitir(c); guardarCache(); }
        },
      };
    },
  };

  const nombres = {};
  const user = {
    id: async () => perfil.id,
    isOwner: async () => !!perfil.admin,
    perfil: async () => ({ admin: !!perfil.admin, areas: perfil.areas || [], insp: perfil.insp || "" }),
    async profiles(ids) {
      const out = {};
      const pedir = ids.filter((i) => UUID.test(i) && !(i in nombres));
      if (pedir.length) {
        const { data } = await sb.from("perfiles").select("id,nombre,email").in("id", pedir);
        for (const p of data || []) nombres[p.id] = p.nombre || p.email;
      }
      for (const i of ids) if (nombres[i]) out[i] = { name: nombres[i] };
      return out;
    },
  };

  const downloads = {
    async save({ filename, data }) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([data]));
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    },
  };

  // Fotos: bucket privado "fotos". La app pinta /_blob/<id>; acá se cambia por un enlace firmado.
  const assets = {
    async upload(file) {
      const ext = (file.name.match(/\.[a-z0-9]{1,5}$/i) || [""])[0].toLowerCase();
      const id = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("")) + ext;
      const { error } = await sb.storage.from("fotos").upload(id, file, { contentType: file.type || undefined });
      if (error) throw new Error(error.message);
      return { id };
    },
    async get(id) {
      const { data, error } = await sb.storage.from("fotos").download(id);
      if (error) throw new Error(error.message);
      return new Uint8Array(await data.arrayBuffer());
    },
    async remove(ids) {
      const { error } = await sb.storage.from("fotos").remove(ids);
      if (error) throw new Error(error.message);
    },
  };
  const firmadas = new Map();
  async function urlFirmada(id) {
    const c = firmadas.get(id);
    if (c && c.vence > Date.now()) return c.url;
    const { data, error } = await sb.storage.from("fotos").createSignedUrl(id, 3600);
    if (error) return null;
    firmadas.set(id, { url: data.signedUrl, vence: Date.now() + 3000 * 1000 });
    return data.signedUrl;
  }
  new MutationObserver(() => {
    for (const el of document.querySelectorAll('img[src^="/_blob/"],a[href^="/_blob/"]')) {
      const at = el.tagName === "IMG" ? "src" : "href";
      const v = el.getAttribute(at);
      const id = decodeURIComponent(v.slice(7));
      el.setAttribute(at, "data:,");
      urlFirmada(id).then((u) => { if (u) el.setAttribute(at, u); });
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  const servicios = { db, user, downloads, assets };
  window.claude = { use: async (k) => { await listo; return servicios[k] || null; } };

  const arrancar = () => entrar().catch((e) => { console.error(e); pantallaIngreso(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar);
  else arrancar();
})();
