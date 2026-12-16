# Arma public/index.html a partir de la app original (src/index.html), agregándole la conexión a Supabase.
# Uso: python3 build.py
import pathlib
d = pathlib.Path(__file__).parent
s = (d / "src" / "index.html").read_text(encoding="utf-8")
s = s.replace("Revisá que hayas iniciado sesión en Claude.", "Revisá tu conexión a internet.")
s = s.replace("Iniciá sesión en Claude para ver y cargar expedientes.", "Revisá tu conexión a internet.")
head = ('<link rel="icon" href="favicon.svg" type="image/svg+xml">\n<link rel="icon" href="favicon-32.png" sizes="32x32" type="image/png">\n'
        '<style id="dde-cubre">body>*:not(.dde-ov){visibility:hidden}</style>\n'
        '<link rel="preconnect" href="https://rrbwuaypmjfoucrorlol.supabase.co" crossorigin>\n'
        '<link rel="preload" href="vendor/supabase.js" as="script">\n'
        '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="manifest" href="site.webmanifest">\n<meta name="theme-color" content="#64B44B">\n')
s = s.replace("</title>", "</title>\n" + head, 1)
tags = '<script src="vendor/supabase.js"></script>\n<script src="config.js"></script>\n<script src="adaptador.js"></script>\n'
i = s.rindex("<script>")
(d / "public" / "index.html").write_text(s[:i] + tags + s[i:], encoding="utf-8")
print("public/index.html listo")
