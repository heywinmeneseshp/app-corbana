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
    # `modulo`: solo ese módulo (manual de la sección); sin él, el manual completo.
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER
    from reportlab.lib.pagesizes import letter
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import cm
    from reportlab.platypus import (KeepTogether, ListFlowable, ListItem, PageBreak, Paragraph, Spacer, Table, TableStyle)
    from reportlab.platypus.doctemplate import BaseDocTemplate, PageTemplate
    from reportlab.platypus.frames import Frame
    from reportlab.platypus.tableofcontents import TableOfContents

    verde = colors.HexColor("#15803d")
    verde_claro = colors.HexColor("#dcfce7")
    gris = colors.HexColor("#475569")
    base = getSampleStyleSheet()
    st = {
        "portada": ParagraphStyle("portada", parent=base["Title"], fontSize=30, leading=36, textColor=verde, alignment=TA_CENTER),
        "sub": ParagraphStyle("sub", parent=base["Normal"], fontSize=14, leading=20, textColor=gris, alignment=TA_CENTER),
        "h1": ParagraphStyle("h1", parent=base["Heading1"], fontSize=20, leading=24, textColor=verde, spaceAfter=10),
        "h2": ParagraphStyle("h2", parent=base["Heading2"], fontSize=14, leading=18, textColor=colors.black, spaceBefore=10, spaceAfter=2),
        "ruta": ParagraphStyle("ruta", parent=base["Normal"], fontSize=8, textColor=gris, spaceAfter=4),
        "resumen": ParagraphStyle("resumen", parent=base["Normal"], fontSize=10, leading=14, textColor=gris, spaceAfter=4),
        "h3": ParagraphStyle("h3", parent=base["Normal"], fontName="Helvetica-Bold", fontSize=10, leading=14, spaceBefore=4, spaceAfter=1),
        "p": ParagraphStyle("p", parent=base["Normal"], fontSize=10, leading=14),
        "toc1": ParagraphStyle("toc1", fontName="Helvetica-Bold", fontSize=11, leading=16, leftIndent=0),
        "toc2": ParagraphStyle("toc2", fontName="Helvetica", fontSize=9.5, leading=13, leftIndent=14),
    }

    def esc(t):
        return str(t).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    class Doc(BaseDocTemplate):
        def afterFlowable(self, f):
            if isinstance(f, Paragraph) and f.style.name in ("h1", "h2"):
                nivel = 0 if f.style.name == "h1" else 1
                clave = "k%d" % id(f)
                self.canv.bookmarkPage(clave)
                self.canv.addOutlineEntry(f.getPlainText(), clave, level=nivel, closed=nivel == 0)
                self.notify("TOCEntry", (nivel, f.getPlainText(), self.page, clave))

    def pie(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(gris)
        if doc.page > 1:
            canvas.drawString(2 * cm, 1.2 * cm, "Manual de usuario Corbana")
            canvas.drawRightString(letter[0] - 2 * cm, 1.2 * cm, "Página %d" % doc.page)
        canvas.restoreState()

    doc = Doc(destino, pagesize=letter, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm,
              title="Manual de usuario Corbana", author="Corbana")
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="f")
    doc.addPageTemplates([PageTemplate(id="p", frames=[frame], onPage=pie)])

    def secciones(lista):
        out = []
        for s in lista:
            bloque = [Paragraph(esc(s["titulo"]), st["h3"])]
            if s.get("texto"):
                bloque.append(Paragraph(esc(s["texto"]), st["p"]))
            if s.get("items"):
                bloque.append(ListFlowable([ListItem(Paragraph(esc(i), st["p"]), leftIndent=12) for i in s["items"]],
                                           bulletType="bullet", start="•", leftIndent=12, bulletFontSize=8))
            out.append(KeepTogether(bloque))
        return out

    h = []
    if modulo:
        h += [Paragraph("Manual de usuario Corbana — " + esc(modulo["modulo"]), st["sub"]),
              Paragraph("Actualizado: " + esc(manual["novedades"]["fecha"]), st["ruta"]), Spacer(1, 0.5 * cm)]
        modulos = [modulo]
    else:
        modulos = manual["modulos"]
    # Portada
    if not modulo:
      h += [Spacer(1, 6 * cm), Paragraph("Manual de usuario", st["portada"]), Spacer(1, 0.4 * cm),
          Paragraph("Corbana — sistema web y app móvil", st["sub"]), Spacer(1, 0.3 * cm),
          Paragraph("Actualizado: " + esc(manual["novedades"]["fecha"]), st["sub"]), Spacer(1, 3 * cm),
          Paragraph("En cada página del sistema, el botón de información (i) abajo a la derecha muestra esta misma ayuda.", st["resumen"]),
          PageBreak()]
    if not modulo:
      # Índice
      toc = TableOfContents()
      toc.levelStyles = [st["toc1"], st["toc2"]]
      h += [Paragraph("Contenido", ParagraphStyle("ct", parent=st["h1"])), toc, PageBreak()]
      # Novedades
      h.append(Paragraph("Novedades — " + esc(manual["novedades"]["fecha"]), st["h1"]))
      for s in manual["novedades"]["secciones"]:
          h.append(Paragraph(esc(s["titulo"]), st["h2"]))
          h += secciones([{"titulo": "", **{k: v for k, v in s.items() if k != "titulo"}}])
      h.append(PageBreak())
      # Uso general
      h.append(Paragraph("Uso general", st["h1"]))
      h += secciones([
          {"titulo": "Entrar", "items": ["Entra con tu usuario y contraseña. Si la olvidaste, usa «¿Olvidaste tu contraseña?» en la pantalla de inicio.",
                                         "El menú de la izquierda muestra solo lo que tus roles te permiten."]},
          {"titulo": "Botones habituales", "items": ["Lápiz: editar. Papelera: eliminar. Los filtros de arriba de cada tabla acotan lo que ves.",
                                                     "Excel / PDF: descargan lo que estás viendo con los filtros aplicados."]},
          {"titulo": "Ayuda", "items": ["El botón (i) abajo a la derecha de cada página (y el (i) junto al título, donde lo hay) abre la ayuda de esa página, el manual de su sección y este manual."]},
      ])
      h.append(PageBreak())
    # Módulos
    for m in modulos:
        h.append(Paragraph(esc(m["modulo"]), st["h1"]))
        for p in m["paginas"]:
            cab = [Paragraph(esc(p["titulo"]), st["h2"]), Paragraph("Menú: " + esc(m["modulo"]) + " → " + esc(p["titulo"]), st["ruta"])]
            if p.get("resumen"):
                cab.append(Paragraph(esc(p["resumen"]), st["resumen"]))
            h.append(KeepTogether(cab))
            h += secciones(p["secciones"])
        h.append(PageBreak())
    if not modulo:
      # App móvil
      h.append(Paragraph("App móvil", st["h1"]))
      for s in manual["appMovil"]:
          h.append(Paragraph(esc(s["titulo"]), st["h2"]))
          h += secciones([{"titulo": "", **{k: v for k, v in s.items() if k != "titulo"}}])

    # Tabla de cierre con fecha de generación.
    h += [Spacer(1, 1 * cm), Table([[Paragraph("Documento generado el " + manual["generado"], st["ruta"])]],
                                   style=TableStyle([("BACKGROUND", (0, 0), (-1, -1), verde_claro)]))]
    doc.multiBuild(h)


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
