# Genera el manual de usuario:
#   - lib/manual.json: la ayuda de cada página (la muestra el botón «i» de components/AyudaPagina.js).
#   - public/manuales/manual-corbana.pdf: el manual completo (novedades, cada módulo y la app móvil).
# Uso (desde app-corbana): python scripts/manual/generar.py
# Requiere Node (para leer las ayudas que ya están dentro de las páginas) y reportlab.
import json
import re
import os
import subprocess
import sys
import tempfile
from datetime import date

sys.path.insert(0, os.path.dirname(__file__))
from contenido import APP_MOVIL, MODULOS, NOVEDADES  # noqa: E402

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

# Páginas que ya traen su ayuda en el código: (módulo, título) y en qué orden van dentro del módulo.
EXISTENTES = [
    ("Sanidad Vegetal", "/sanidad-vegetal/evaluaciones", "Evaluaciones"),
    ("Sanidad Vegetal", "/sanidad-vegetal/graficos", "Gráficos"),
    ("Sanidad Vegetal", "/sanidad-vegetal/labores", "Evaluación de labores"),
    ("Sanidad Vegetal", "/sanidad-vegetal/alertas", "Alertas"),
    ("Sanidad Vegetal", "/sanidad-vegetal/objetivos", "Objetivos de evaluación"),
    ("Sanidad Vegetal", "/sanidad-vegetal/aspersiones", "Programación de aspersiones"),
    ("Sanidad Vegetal", "/sanidad-vegetal/comprobantes-aspersion", "Comprobante de aspersiones"),
    ("Sanidad Vegetal", "/sanidad-vegetal/mezclas", "Mezclas"),
    ("Sanidad Vegetal", "/sanidad-vegetal/ingredientes-activos", "Ingredientes activos"),
    ("Sanidad Vegetal", "/sanidad-vegetal/ingredientes-activos/insumos", "Insumos"),
    ("Sanidad Vegetal", "/sanidad-vegetal/frac", "FRAC"),
    ("Inventarios", "/inventarios/conteos", "Conteo de inventario"),
    ("Equipos y mantenimiento", "/inventarios/equipos", "Equipos"),
    ("Equipos y mantenimiento", "/inventarios/repuestos", "Piezas y repuestos"),
    ("Equipos y mantenimiento", "/inventarios/planes-mantenimiento", "Planes de mantenimiento"),
    ("Equipos y mantenimiento", "/inventarios/programaciones-mantenimiento", "Programaciones de mantenimiento"),
    ("Equipos y mantenimiento", "/inventarios/ordenes-mantenimiento", "Órdenes de mantenimiento"),
]

# Agregados a contenido.py para estas páginas (novedades que la ayuda del código todavía no dice).
EXTRA = {
    "/sanidad-vegetal/aspersiones": [
        {"titulo": "Sello de la mezcla (aspersiones con dron)", "items": [
            "1. Preparar y sellar la mezcla: en la aspersión programada con dron, pulsa el candado «Preparar y sellar la mezcla». Toda la mezcla sale del inventario. Escribe el serial del sello, la fecha y la hora, y toma de 1 a 3 fotos del sello puesto (solo con la cámara; la ubicación, la fecha y la hora quedan escritas en la foto).",
            "Si no hay saldo suficiente, el sistema avisa y puedes «Preparar de todas formas»: el saldo queda en negativo.",
            "2. Verificar el sello: antes de ejecutar, quien recibe la mezcla ve el serial, la fecha, la hora y las fotos de quien la preparó. Revisa que el serial coincida y que el sello no esté roto, toma una foto y marca Normal o Con novedad.",
            "3. Con novedad: la aspersión queda bloqueada (triángulo de alerta) y no se puede ejecutar hasta que alguien con permiso resuelva la novedad.",
            "4. Ejecutar: con el sello verificado como normal se registra la aplicación.",
            "Revertir la preparación (con el motivo) devuelve la mezcla al inventario.",
            "El escudo de cada aspersión abre la trazabilidad del sello: quién lo puso, verificaciones, novedades y fotos (se amplían en la misma pantalla).",
            "En la app móvil se puede preparar, verificar y ejecutar sin señal.",
        ]},
    ],
    "/sanidad-vegetal/comprobantes-aspersion": [
        {"titulo": "Observación de reentrada", "texto": "Se pone sola al editar el comprobante o al cargar su KML, si la observación está vacía. Puedes cambiarla."},
    ],
}


def slug(t):
    import unicodedata
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def seccion(s):
    if isinstance(s, dict):
        return {k: v for k, v in s.items() if k in ("titulo", "texto", "items") and v}
    titulo, cuerpo = s
    return {"titulo": titulo, "texto": cuerpo} if isinstance(cuerpo, str) else {"titulo": titulo, "items": cuerpo}


def construir():
    tmp = os.path.join(tempfile.gettempdir(), "ayudas-existentes.json")
    subprocess.run(["node", "scripts/manual/extraer-ayudas.cjs", tmp], cwd=RAIZ, check=True)
    existentes = json.load(open(tmp, encoding="utf-8"))

    modulos = []
    por_nombre = {}
    for nombre, paginas in MODULOS:
        m = {"modulo": nombre, "paginas": []}
        for ruta, titulo, resumen, secciones in paginas:
            m["paginas"].append({"ruta": ruta, "titulo": titulo, "resumen": resumen, "secciones": [seccion(s) for s in secciones]})
        modulos.append(m)
        por_nombre[nombre] = m

    for nombre, ruta, titulo in EXISTENTES:
        if ruta not in existentes:
            raise SystemExit(f"No se encontró la ayuda de {ruta} en el código")
        secciones = [seccion(s) for s in existentes[ruta][0]["secciones"] if isinstance(s, dict)]
        resumen = ""
        if secciones and secciones[0].get("texto") and not secciones[0].get("items"):
            resumen = secciones.pop(0)["texto"]
        secciones += EXTRA.get(ruta, [])
        m = por_nombre.get(nombre)
        if not m:
            m = {"modulo": nombre, "paginas": []}
            # Equipos va después de Inventarios.
            modulos.insert([x["modulo"] for x in modulos].index("Inventarios") + 1, m)
            por_nombre[nombre] = m
        pagina = {"ruta": ruta, "titulo": titulo, "resumen": resumen, "secciones": secciones, "deCodigo": True}
        if ruta == "/inventarios/conteos":
            # Antes del detalle del conteo.
            i = [p["ruta"] for p in m["paginas"]].index("/inventarios/conteos/[uuid]")
            m["paginas"].insert(i, pagina)
        elif nombre == "Sanidad Vegetal":
            # Las de Sanidad con ayuda propia van primero, en el orden del menú.
            m.setdefault("_n", 0)
            m["paginas"].insert(m["_n"], pagina)
            m["_n"] += 1
        else:
            m["paginas"].append(pagina)
    for m in modulos:
        m.pop("_n", None)
        m["slug"] = slug(m["modulo"])
        m["pdf"] = "/manuales/modulos/" + m["slug"] + ".pdf"

    return {
        "generado": date.today().isoformat(),
        "pdf": "/manuales/manual-corbana.pdf",
        "novedades": {"fecha": NOVEDADES["fecha"], "secciones": [seccion(s) for s in NOVEDADES["secciones"]]},
        "modulos": modulos,
        "appMovil": [seccion(s) for s in APP_MOVIL],
    }


# ───────────────────────── PDF ─────────────────────────
def pdf(manual, destino, modulo=None):
    # Diseño limpio (como el manual de DGV): portada con logo, barra de color, «Manual de uso» y versión; títulos con una
    # barra gruesa debajo; viñetas con la parte antes de «:» en negrita; pie centrado «Corbana · Manual de uso · n / N».
    # `modulo`: solo ese módulo (manual de la sección); sin él, el manual completo.
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER
    from reportlab.lib.pagesizes import letter
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import cm
    from reportlab.pdfgen import canvas as rl_canvas
    from reportlab.platypus import (CondPageBreak, HRFlowable, Image, KeepTogether, ListFlowable, ListItem, PageBreak, Paragraph, Spacer)
    from reportlab.platypus.doctemplate import BaseDocTemplate, PageTemplate
    from reportlab.platypus.frames import Frame
    from reportlab.platypus.tableofcontents import TableOfContents

    acento = colors.HexColor("#15803d")
    negro = colors.HexColor("#1f2328")
    texto = colors.HexColor("#30363d")
    gris = colors.HexColor("#6b7280")
    st = {
        "portada": ParagraphStyle("portada", fontName="Helvetica-Bold", fontSize=30, leading=36, textColor=negro, alignment=TA_CENTER),
        "sub": ParagraphStyle("sub", fontName="Helvetica", fontSize=13, leading=18, textColor=negro, alignment=TA_CENTER),
        "version": ParagraphStyle("version", fontName="Helvetica", fontSize=9, leading=12, textColor=gris, alignment=TA_CENTER),
        "h1": ParagraphStyle("h1", fontName="Helvetica-Bold", fontSize=22, leading=27, textColor=negro, spaceAfter=0),
        "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=15, leading=19, textColor=negro, spaceBefore=14, spaceAfter=4),
        "ruta": ParagraphStyle("ruta", fontName="Helvetica", fontSize=8.5, leading=11, textColor=gris, spaceAfter=4),
        "h3": ParagraphStyle("h3", fontName="Helvetica-Bold", fontSize=11, leading=15, textColor=negro, spaceBefore=6, spaceAfter=2),
        "p": ParagraphStyle("p", fontName="Helvetica", fontSize=10, leading=14.5, textColor=texto),
        "toc1": ParagraphStyle("toc1", fontName="Helvetica-Bold", fontSize=11, leading=17, textColor=negro),
        "toc2": ParagraphStyle("toc2", fontName="Helvetica", fontSize=9.5, leading=13.5, leftIndent=16, textColor=texto),
    }
    pie_texto = "Corbana · Manual de uso" + (" · " + modulo["modulo"] if modulo else "")

    def esc(t):
        return str(t).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    def con_negrita(t):
        # «Resumen de la semana: …» → la parte antes de los dos puntos en negrita (si es corta).
        t = esc(t)
        i = t.find(": ")
        if 0 < i <= 60 and "«" not in t[:i]:
            return "<b>" + t[:i + 1] + "</b>" + t[i + 1:]
        return t

    class Doc(BaseDocTemplate):
        def afterFlowable(self, f):
            if isinstance(f, Paragraph) and f.style.name in ("h1", "h2"):
                nivel = 0 if f.style.name == "h1" else 1
                clave = "k%d" % id(f)
                self.canv.bookmarkPage(clave)
                self.canv.addOutlineEntry(f.getPlainText(), clave, level=nivel, closed=nivel == 0)
                self.notify("TOCEntry", (nivel, f.getPlainText(), self.page, clave))

    # Canvas que conoce el total de páginas para el pie «n / N».
    class Lienzo(rl_canvas.Canvas):
        def __init__(self, *a, **k):
            super().__init__(*a, **k)
            self._paginas = []

        def showPage(self):
            self._paginas.append(dict(self.__dict__))
            self._startPage()

        def save(self):
            total = len(self._paginas)
            for estado in self._paginas:
                self.__dict__.update(estado)
                self.setFont("Helvetica", 8)
                self.setFillColor(gris)
                self.drawCentredString(letter[0] / 2, 1.1 * cm, "%s · %d / %d" % (pie_texto, self._pageNumber, total))
                super().showPage()
            super().save()

    doc = Doc(destino, pagesize=letter, leftMargin=2.2 * cm, rightMargin=2.2 * cm, topMargin=2 * cm, bottomMargin=2 * cm,
              title="Manual de uso Corbana", author="Corbana")
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")
    doc.addPageTemplates([PageTemplate(id="p", frames=[frame])])

    def titulo(t):
        # Título de capítulo con la barra de color debajo (siempre en página nueva salvo al inicio).
        return [Paragraph(esc(t), st["h1"]), Spacer(1, 4), HRFlowable(width="100%", thickness=3, color=acento, spaceBefore=0, spaceAfter=12)]

    def vinetas(items):
        return ListFlowable([ListItem(Paragraph(con_negrita(i), st["p"]), leftIndent=14, value="•") for i in items],
                            bulletType="bullet", start="•", leftIndent=14, bulletFontSize=9, spaceBefore=2, spaceAfter=4)

    def secciones(lista):
        out = []
        for s in lista:
            bloque = [Paragraph(esc(s["titulo"]), st["h3"])] if s.get("titulo") else []
            if s.get("texto"):
                bloque.append(Paragraph(con_negrita(s["texto"]), st["p"]))
            if s.get("items"):
                bloque.append(vinetas(s["items"]))
            out.append(KeepTogether(bloque))
        return out

    h = []
    fecha = esc(manual["novedades"]["fecha"])
    # Portada
    logo = os.path.join(RAIZ, "scripts", "manual", "logo-manual.png")
    h += [Spacer(1, 5 * cm)]
    if os.path.exists(logo):
        h += [Image(logo, width=2.4 * cm, height=2.4 * cm * 334 / 200)]
    h += [Spacer(1, 0.5 * cm), HRFlowable(width="28%", thickness=6, color=acento, hAlign="CENTER", spaceAfter=0.9 * cm),
          Paragraph("Manual de uso", st["portada"]), Spacer(1, 0.5 * cm),
          Paragraph(esc(modulo["modulo"]) if modulo else "Corbana — sistema web y app móvil", st["sub"]), Spacer(1, 0.3 * cm),
          Paragraph("Versión " + manual["generado"] + " · " + fecha, st["version"]),
          PageBreak()]

    modulos = [modulo] if modulo else manual["modulos"]
    if not modulo:
        # Introducción con las novedades y el contenido
        h += titulo("Introducción")
        h.append(Paragraph("Corbana reúne en la web y en la app móvil el trabajo de las fincas: sanidad vegetal, racimos y producción, labores, "
                           "inventarios y equipos, clima, reportes y la administración del sistema. En cada página, el botón de información (i) "
                           "muestra esta misma ayuda.", st["p"]))
        h.append(Paragraph("Novedades de esta versión", st["h2"]))
        for s in manual["novedades"]["secciones"]:
            h += secciones([{"titulo": s["titulo"], **{k: v for k, v in s.items() if k != "titulo"}}])
        h.append(CondPageBreak(6 * cm))
        h.append(Paragraph("Uso general", st["h2"]))
        h += secciones([
            {"titulo": "", "items": ["Entrar: con tu usuario y contraseña. Si la olvidaste, usa «¿Olvidaste tu contraseña?» en la pantalla de inicio.",
                                     "Secciones: al entrar eliges la sección de trabajo; el menú muestra solo lo que tus roles te permiten.",
                                     "Botones habituales: lápiz para editar, papelera para eliminar; los filtros de arriba de cada tabla acotan lo que ves.",
                                     "Excel / PDF: descargan lo que estás viendo con los filtros aplicados.",
                                     "Ayuda: el botón (i) junto al título o abajo a la derecha abre la ayuda de esa página y el manual de su sección."]},
        ])
        h.append(PageBreak())
        toc = TableOfContents()
        toc.levelStyles = [st["toc1"], st["toc2"]]
        toc.dotsMinLevel = 0
        h += [Paragraph("Contenido", ParagraphStyle("ct", parent=st["h1"])), Spacer(1, 4), HRFlowable(width="100%", thickness=3, color=acento, spaceAfter=12), toc, PageBreak()]

    for m in modulos:
        h += titulo(m["modulo"])
        for p in m["paginas"]:
            cab = [Paragraph(esc(p["titulo"]), st["h2"]), Paragraph("Menú: " + esc(m["modulo"]) + " → " + esc(p["titulo"]), st["ruta"])]
            if p.get("resumen"):
                cab.append(Paragraph(esc(p["resumen"]), st["p"]))
            h.append(KeepTogether(cab))
            h += secciones(p["secciones"])
        h.append(PageBreak())
    if not modulo:
        h += titulo("App móvil")
        for s in manual["appMovil"]:
            h.append(Paragraph(esc(s["titulo"]), st["h2"]))
            h += secciones([{k: v for k, v in s.items() if k != "titulo"}])
    elif h and isinstance(h[-1], PageBreak):
        h.pop()
    doc.multiBuild(h, canvasmaker=Lienzo)

if __name__ == "__main__":
    manual = construir()
    with open(os.path.join(RAIZ, "lib", "manual.json"), "w", encoding="utf-8") as f:
        json.dump(manual, f, ensure_ascii=False, indent=1)
    os.makedirs(os.path.join(RAIZ, "public", "manuales"), exist_ok=True)
    pdf(manual, os.path.join(RAIZ, "public", "manuales", "manual-corbana.pdf"))
    # Un PDF por módulo (el «manual de la sección» que abre el ícono de información).
    carpeta = os.path.join(RAIZ, "public", "manuales", "modulos")
    os.makedirs(carpeta, exist_ok=True)
    for m in manual["modulos"]:
        pdf(manual, os.path.join(carpeta, m["slug"] + ".pdf"), modulo=m)
    total = sum(len(m["paginas"]) for m in manual["modulos"])
    print(f"Listo: {len(manual['modulos'])} módulos, {total} páginas → lib/manual.json y public/manuales/manual-corbana.pdf")
