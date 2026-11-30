import ExcelJS from "exceljs";
import { cargarFirmaRecortada } from "@/lib/firmaRecortada";

// Llena la plantilla del registro de capacitaciones (public/plantillas/registro-capacitaciones.xlsx) con una capacitación:
// hoja FICHA (fecha, finca, objetivos, temas, a quién va dirigida con N° de hombres y mujeres, frecuencia, duración y material)
// y hoja REGISTRO (encabezado y una fila por asistente en bloques de 33, con la firma del perfil cuando la tiene).
// Estilos, celdas combinadas y logos de la plantilla quedan tal cual.

// Bloques de la hoja REGISTRO (cada uno con su encabezado, 33 filas y la línea de firma del responsable).
const BLOQUES = [
  { finca: "C3", anio: "G3", fecha: "A6", duracion: "A7", tema: "A8", primera: 10, firma: "A44" },
  { finca: "C53", anio: "G53", fecha: "A56", duracion: "A57", tema: "A58", primera: 60, firma: "A94" },
  { finca: "C101", anio: "G101", fecha: "A104", duracion: "A105", tema: "A106", primera: 108, firma: "A142" },
  { finca: "C151", anio: "G151", fecha: "A154", duracion: "A155", tema: "A156", primera: 158, firma: "A192" },
];
const FILAS_POR_BLOQUE = 33;

const fechaCorta = (iso) => {
  if (!iso) return "";
  const [a, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};
const fechaHora = (iso) =>
  iso ? new Date(iso).toLocaleString("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

// Firma del capacitador dibujada en App Finca (trazos) → imagen PNG recortada al trazo.
function firmaDesdeTrazos(f) {
  const trazos = f?.trazos || [];
  const puntos = trazos.flat();
  if (!puntos.length) return null;
  const xs = puntos.map((p) => p[0]);
  const ys = puntos.map((p) => p[1]);
  const m = 6;
  const x0 = Math.min(...xs) - m;
  const y0 = Math.min(...ys) - m;
  const w = Math.max(...xs) - x0 + m;
  const h = Math.max(...ys) - y0 + m;
  const escala = 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * escala);
  canvas.height = Math.ceil(h * escala);
  const ctx = canvas.getContext("2d");
  ctx.scale(escala, escala);
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const t of trazos) {
    ctx.beginPath();
    t.forEach(([x, y], i) => (i ? ctx.lineTo(x - x0, y - y0) : ctx.moveTo(x - x0, y - y0)));
    ctx.stroke();
  }
  return { dataUrl: canvas.toDataURL("image/png"), width: w, height: h };
}

export async function descargarRegistroCapacitacion(cap) {
  const res = await fetch("/plantillas/registro-capacitaciones.xlsx");
  if (!res.ok) throw new Error("No se encontró la plantilla del registro de capacitaciones");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await res.arrayBuffer());
  const ficha = wb.getWorksheet("FICHA");
  const reg = wb.getWorksheet("REGISTRO");
  if (!ficha || !reg) throw new Error("La plantilla no tiene las hojas FICHA y REGISTRO");

  const ubicacion = cap.finca?.nombre || cap.lugar?.nombre || "";
  const asistentes = (cap.invitados || []).filter((i) => i.asistioEn);
  const hombres = asistentes.filter((i) => i.sexo === "M").length;
  const mujeres = asistentes.filter((i) => i.sexo === "F").length;
  const capacitador = cap.capacitadorNombre || cap.creador?.nombre || "";

  // ── FICHA ──
  ficha.getCell("D3").value = fechaCorta(cap.fecha) + (cap.hora ? `  ${cap.hora}` : "");
  ficha.getCell("D4").value = ubicacion;
  ficha.getCell("A7").value = cap.objetivos || "";
  ficha.getCell("A15").value = cap.temasTratados || cap.tema || "";
  ficha.getCell("A21").value = `${cap.dirigidaA || "Todos los trabajadores y puestos de trabajo"}\nN° de hombres participantes: ${hombres}\nN° de mujeres participantes: ${mujeres}`;
  ficha.getCell("C25").value = cap.frecuencia || "";
  ficha.getCell("C28").value = cap.duracion || "";
  // Material didáctico: los enlaces de estudio (títulos aquí y las direcciones debajo).
  ficha.getCell("C30").value = cap.materialDidactico || (cap.enlaces || []).map((e) => e.titulo || "Enlace").join(", ");
  if (cap.enlaces?.length) ficha.getCell("A31").value = cap.enlaces.map((e) => `${e.titulo ? `${e.titulo}: ` : ""}${e.url}`).join("\n");

  // ── REGISTRO ──
  const anio = String(cap.fecha || "").slice(0, 4);
  const firmas = new Map();
  await Promise.all(
    asistentes
      .filter((i) => i.usuarioUuid && i.tieneFirma && i.metodo === "APP")
      .map(async (i) => {
        const f = await cargarFirmaRecortada(`/auth/firmas/${i.usuarioUuid}`);
        if (f) firmas.set(i.uuid, f);
      }),
  );
  // Firma del responsable: la que dibujó en App Finca al cerrar; si no, la de su perfil.
  const firmaResponsable =
    firmaDesdeTrazos(cap.firmaCapacitador) || (cap.creador?.uuid && cap.creador.tieneFirma ? await cargarFirmaRecortada(`/auth/firmas/${cap.creador.uuid}`) : null);

  const usados = Math.max(1, Math.ceil(asistentes.length / FILAS_POR_BLOQUE));
  BLOQUES.forEach((b, bi) => {
    if (bi >= usados) return;
    reg.getCell(b.finca).value = `Finca: ${ubicacion}`;
    reg.getCell(b.anio).value = `       Año: ${anio}`;
    reg.getCell(b.fecha).value = `    Fecha: ${fechaCorta(cap.fecha)}${cap.hora ? ` ${cap.hora}` : ""}               Capacitador: ${capacitador}`;
    reg.getCell(b.duracion).value = `   Duración: ${cap.duracion || ""}            Competencias: ${cap.competencias || ""}`;
    reg.getCell(b.tema).value = ` Tema de Capacitación: ${cap.tema || ""}`;
    reg.getCell(b.firma).value = `Firma Responsable de Capacitacion: ${capacitador}                                 Entidad: ${cap.entidad || ""}`;
    if (firmaResponsable) {
      const fila = Number(b.firma.slice(1));
      const id = wb.addImage({ base64: firmaResponsable.dataUrl, extension: "png" });
      reg.addImage(id, { tl: { col: 2.3, row: fila - 1.6 }, ext: { width: Math.min(150, (firmaResponsable.width / firmaResponsable.height) * 26), height: 26 } });
    }
    asistentes.slice(bi * FILAS_POR_BLOQUE, (bi + 1) * FILAS_POR_BLOQUE).forEach((a, k) => {
      const fila = b.primera + k;
      reg.getCell(`B${fila}`).value = a.nombre;
      reg.getCell(`C${fila}`).value = a.documento || "";
      reg.getCell(`D${fila}`).value = a.sexo === "M" ? "X" : "";
      reg.getCell(`E${fila}`).value = a.sexo === "F" ? "X" : "";
      reg.getCell(`F${fila}`).value = [a.cargo, a.fincaNombre].filter(Boolean).join(" / ");
      const firma = firmas.get(a.uuid);
      if (firma) {
        const id = wb.addImage({ base64: firma.dataUrl, extension: "png" });
        const alto = 16;
        reg.addImage(id, { tl: { col: 6.05, row: fila - 1 + 0.1 }, ext: { width: Math.min(110, (firma.width / firma.height) * alto), height: alto } });
      } else {
        reg.getCell(`G${fila}`).value = `${a.metodo === "BIOMETRICO" ? "Biométrico" : "App"} ${fechaHora(a.asistioEn)}`;
      }
    });
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Registro capacitación ${cap.tema} ${fechaCorta(cap.fecha).replaceAll("/", "-")}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
  return { asistentes: asistentes.length, bloques: usados, excedidos: Math.max(0, asistentes.length - BLOQUES.length * FILAS_POR_BLOQUE) };
}
