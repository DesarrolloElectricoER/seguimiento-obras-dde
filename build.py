# Arma public/index.html a partir de la app original (src/index.html), agregándole la conexión a Supabase.
# Uso: python3 build.py
import pathlib
d = pathlib.Path(__file__).parent
s = (d / "src" / "index.html").read_text(encoding="utf-8")
s = s.replace("Revisá que hayas iniciado sesión en Claude.", "Revisá tu conexión a internet.")
s = s.replace("Iniciá sesión en Claude para ver y cargar expedientes.", "Revisá tu conexión a internet.")
tags = '<script src="vendor/supabase.js"></script>\n<script src="config.js"></script>\n<script src="adaptador.js"></script>\n'
i = s.rindex("<script>")
(d / "public" / "index.html").write_text(s[:i] + tags + s[i:], encoding="utf-8")
print("public/index.html listo")
