import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { cargarFirmaRecortada } from "@/lib/firmaRecortada";
import { firmaDesdeTrazos } from "@/lib/capacitacionExport";
import { obtenerMarca } from "@/lib/marca";

// Registro de capacitación en PDF: el contenido de la hoja REGISTRO del formato (filas 1 a 46) con el estilo de los demás PDF
// (franja verde con el logo, recuadros de datos, bandas de sección y tabla con encabezado verde claro, como la visita y el
// comprobante de aspersión). Tabla de 33 asistentes por hoja (Nº, nombre, cédula, M, F, cargo/finca, firma) y al pie la firma
// del responsable y la entidad.

const FILAS = 33;
const VERDE = [22, 101, 52];
const VERDE_CLARO = [240, 253, 244];
const COLOR_BORDE = [222, 226, 230];
const GRIS_TEXTO = [55, 65, 81];

const fechaCorta = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const fechaHora = (iso) =>
  iso ? new Date(iso).toLocaleString("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

function bandaSeccion(doc, x, y, ancho, titulo) {
  doc.setFillColor(...VERDE);
  doc.roundedRect(x, y, ancho, 16, 3, 3, "F");
  doc.setFont(undefined, "bold");
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(titulo.toUpperCase(), x + 8, y + 11);
  doc.setTextColor(0);
  return y + 16 + 6;
}

// Fila de recuadros (título en franja verde clara + dato), como los del comprobante y la visita.
function filaDatos(doc, { marginX, pageWidth, cursorY, items }) {
  const gap = 6;
  const ancho = (pageWidth - marginX * 2 - gap * (items.length - 1)) / items.length;
  const altoTitulo = 13;
  const altoDato = 20;
  items.forEach((it, i) => {
    const x = marginX + i * (ancho + gap);
    doc.setFillColor(...VERDE_CLARO);
    doc.roundedRect(x, cursorY, ancho, altoTitulo, 3, 3, "F");
    doc.rect(x, cursorY + altoTitulo - 3, ancho, 3, "F");
    doc.setDrawColor(...COLOR_BORDE);
    doc.roundedRect(x, cursorY, ancho, altoTitulo + altoDato, 3, 3, "S");
    doc.setFont(undefined, "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(...VERDE);
    doc.text(it.titulo.toUpperCase(), x + ancho / 2, cursorY + 9, { align: "center" });
    doc.setFontSize(9);
    doc.setTextColor(...GRIS_TEXTO);
    const valor = doc.splitTextToSize(String(it.valor || "—"), ancho - 8)[0];
    doc.text(valor, x + ancho / 2, cursorY + altoTitulo + 13, { align: "center" });
  });
  doc.setTextColor(0);
  return cursorY + altoTitulo + altoDato + 8;
}

// Logo: el de la marca del sistema; si no hay, el de la plantilla del formato.
async function obtenerLogo() {
  try {
    const marca = await obtenerMarca();
    if (marca?.logoUrl) return { dataUrl: marca.logoUrl, formato: marca.logoUrl.match(/^data:image\/(\w+)/)?.[1]?.toUpperCase() || "PNG" };
  } catch {
    // Se intenta con la plantilla.
  }
  try {
    const res = await fetch("/plantillas/registro-capacitaciones.xlsx");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await res.arrayBuffer());
    const img = wb.getWorksheet("REGISTRO")?.getImages()?.[0];
    if (!img) return null;
    const { buffer, extension } = wb.getImage(img.imageId);
    const bytes = new Uint8Array(buffer);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    return { dataUrl: `data:image/${extension};base64,${btoa(bin)}`, formato: extension.toUpperCase() };
  } catch {
    return null;
  }
}

async function construir(cap) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const ancho = pageWidth - marginX * 2;

  const ubicacion = cap.finca?.nombre || cap.lugar?.nombre || "";
  const anio = String(cap.fecha || "").slice(0, 4);
  // El capacitador no es necesariamente quien programó la capacitación (puede no tener usuario): su nombre es el escrito en ella.
  const capacitador = cap.capacitadorNombre || "";
  const asistentes = (cap.invitados || []).filter((i) => i.asistioEn);

  const [logo, firmaResp, firmasPerfil] = await Promise.all([
    obtenerLogo(),
    // Solo la firma que el capacitador dibujó en App Finca (nunca la del perfil de quien la programó).
    Promise.resolve(firmaDesdeTrazos(cap.firmaCapacitador)),
    (async () => {
      const m = new Map();
      await Promise.all(
        asistentes
          .filter((a) => a.usuarioUuid && a.tieneFirma && !a.firmaTrazos)
          .map(async (a) => {
            const f = await cargarFirmaRecortada(`/auth/firmas/${a.usuarioUuid}`);
            if (f) m.set(a.uuid, f);
          }),
      );
      return m;
    })(),
  ]);

  const paginas = Math.max(1, Math.ceil(asistentes.length / FILAS));
  for (let pg = 0; pg < paginas; pg += 1) {
    if (pg) doc.addPage();
    let cursorY = 45;

    // Franja verde del encabezado con el logo sobre un cuadro blanco (como la visita y el comprobante).
    doc.setFillColor(...VERDE);
    doc.roundedRect(marginX, cursorY - 20, ancho, 44, 4, 4, "F");
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(marginX + 8, cursorY - 14, 32, 32, 4, 4, "F");
    if (logo) {
      try {
        doc.addImage(logo.dataUrl, logo.formato, marginX + 10, cursorY - 12, 28, 28);
      } catch {
        // Sin logo.
      }
    }
    doc.setTextColor(255, 255, 255);
    doc.setFont(undefined, "bold");
    doc.setFontSize(12.5);
    doc.text("REGISTRO DE CAPACITACIONES", marginX + 48, cursorY - 1);
    doc.setFont(undefined, "normal");
    doc.setFontSize(8);
    doc.text(doc.splitTextToSize(String(cap.tema || "").toUpperCase(), ancho - 160)[0] || "", marginX + 48, cursorY + 12);
    doc.setFontSize(7);
    doc.text(paginas > 1 ? `HOJA ${pg + 1} DE ${paginas}` : "", pageWidth - marginX - 10, cursorY - 1, { align: "right" });
    doc.setFont(undefined, "bold");
    doc.setFontSize(9);
    doc.text(fechaCorta(cap.fecha), pageWidth - marginX - 10, cursorY + 12, { align: "right" });
    doc.setTextColor(0);
    cursorY += 32;

    cursorY = filaDatos(doc, {
      marginX,
      pageWidth,
      cursorY,
      items: [
        { titulo: "Finca", valor: ubicacion },
        { titulo: "Año", valor: anio },
        { titulo: "Cultivo", valor: "Banano" },
        { titulo: "Variedad", valor: "Cavendish" },
      ],
    });
    cursorY = filaDatos(doc, {
      marginX,
      pageWidth,
      cursorY,
      items: [
        { titulo: "Fecha", valor: `${fechaCorta(cap.fecha)}${cap.hora ? ` ${cap.hora}` : ""}` },
        { titulo: "Capacitador", valor: capacitador },
        { titulo: "Duración", valor: cap.duracion },
        { titulo: "Competencias", valor: cap.competencias },
      ],
    });
    cursorY = filaDatos(doc, { marginX, pageWidth, cursorY, items: [{ titulo: "Tema de capacitación", valor: cap.tema }] });

    cursorY = bandaSeccion(doc, marginX, cursorY + 2, ancho, "Asistentes");
    const bloque = asistentes.slice(pg * FILAS, (pg + 1) * FILAS);
    const cuerpo = Array.from({ length: FILAS }, (_, k) => {
      const a = bloque[k];
      return a
        ? [pg * FILAS + k + 1, a.nombre, a.documento || "", a.sexo === "M" ? "X" : "", a.sexo === "F" ? "X" : "", [a.cargo, a.fincaNombre].filter(Boolean).join(" / "), ""]
        : [pg * FILAS + k + 1, "", "", "", "", "", ""];
    });
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [["Nº", "Nombre y apellidos", "N° de cédula", "M", "F", "Cargo / Finca", "Firma"]],
      body: cuerpo,
      theme: "grid",
      styles: { fontSize: 7.5, cellPadding: 2, minCellHeight: 14.5, valign: "middle", textColor: GRIS_TEXTO, lineColor: COLOR_BORDE, lineWidth: 0.5 },
      headStyles: { fillColor: VERDE_CLARO, textColor: VERDE, fontStyle: "bold", fontSize: 7.5, halign: "center" },
      columnStyles: {
        0: { cellWidth: 24, halign: "center" },
        1: { cellWidth: 140 },
        2: { cellWidth: 70 },
        3: { cellWidth: 20, halign: "center" },
        4: { cellWidth: 20, halign: "center" },
        5: { cellWidth: "auto" },
        6: { cellWidth: 95 },
      },
      didDrawCell: (d) => {
        if (d.section !== "body" || d.column.index !== 6) return;
        const a = bloque[d.row.index];
        if (!a) return;
        // Firma: la dibujada en App Finca (ficha del colaborador) o la del perfil del usuario.
        const f = (a.firmaTrazos && firmaDesdeTrazos(a.firmaTrazos)) || firmasPerfil.get(a.uuid);
        if (f) {
          const alto = d.cell.height - 3;
          const w = Math.min(d.cell.width - 4, (f.width / f.height) * alto);
          try {
            doc.addImage(f.dataUrl, "PNG", d.cell.x + (d.cell.width - w) / 2, d.cell.y + 1.5, w, alto);
          } catch {
            // Firma ilegible.
          }
        } else {
          doc.setFontSize(6.5);
          doc.setTextColor(...GRIS_TEXTO);
          doc.text(`${a.metodo === "BIOMETRICO" ? "Biométrico" : "App"} ${fechaHora(a.asistioEn)}`, d.cell.x + d.cell.width / 2, d.cell.y + d.cell.height / 2 + 2, { align: "center" });
          doc.setTextColor(0);
        }
      },
    });

    // Firma del responsable (izquierda) y entidad (derecha), con el rótulo en franja verde clara como las firmas de la visita.
    const firmaY = doc.lastAutoTable.finalY + 58;
    const colWidth = ancho / 2;
    const columnas = [
      { cx: marginX + colWidth / 2, f: firmaResp, nombre: capacitador || "—", sub: "Capacitador", rotulo: "RESPONSABLE DE CAPACITACIÓN" },
      { cx: marginX + colWidth * 1.5, f: null, nombre: cap.entidad || "—", sub: "", rotulo: "ENTIDAD" },
    ];
    columnas.forEach((c) => {
      if (c.f) {
        const alto = 40;
        const w = Math.min(170, (c.f.width / c.f.height) * alto);
        try {
          doc.addImage(c.f.dataUrl, "PNG", c.cx - w / 2, firmaY - alto - 2, w, alto);
        } catch {
          // Firma ilegible.
        }
      }
      doc.setDrawColor(0);
      doc.line(c.cx - 90, firmaY, c.cx + 90, firmaY);
      doc.setFontSize(9);
      doc.setFont(undefined, "bold");
      doc.setTextColor(0);
      doc.text(doc.splitTextToSize(c.nombre, 180)[0], c.cx, firmaY + 14, { align: "center" });
      doc.setFont(undefined, "normal");
      doc.setTextColor(100);
      doc.text(c.sub, c.cx, firmaY + 27, { align: "center" });
      doc.setFillColor(...VERDE_CLARO);
      doc.roundedRect(c.cx - 90, firmaY + 33, 180, 13, 3, 3, "F");
      doc.setFont(undefined, "bold");
      doc.setFontSize(7);
      doc.setTextColor(...VERDE);
      doc.text(c.rotulo, c.cx, firmaY + 42, { align: "center" });
      doc.setTextColor(0);
    });
  }
  return doc;
}

export async function descargarRegistroCapacitacionPdf(cap) {
  const doc = await construir(cap);
  doc.save(`Registro capacitación ${cap.tema} ${fechaCorta(cap.fecha).replaceAll("/", "-")}.pdf`);
}

// Para pruebas (genera el documento sin descargarlo).
export const construirRegistroCapacitacionPdf = construir;
