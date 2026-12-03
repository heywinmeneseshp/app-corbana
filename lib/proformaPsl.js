// Proforma de un comprobante de aspersión: pedido de consumo de PSL con la plantilla «PSL_Pedidos Comerciales y de Consumo»
// (public/plantillas/psl_pedidos_consumo.xlsx). Se conservan las hojas de ayuda y los títulos (filas 1 a 9) y se reemplazan
// los datos de ejemplo de las hojas Encabezado y Detalle por los del comprobante.

const FILA_DATOS = 10;

// Número del comprobante como consecutivo del pedido: «CMP-0043» → "43".
export function consecutivoDe(numero) {
  const m = String(numero || "").match(/(\d+)\s*$/);
  return m ? String(Number(m[1])) : String(numero || "");
}

// Fecha del comprobante (día de la aspersión) como Date a mediodía, para que Excel la muestre igual en cualquier zona.
function fechaDe(comprobante) {
  const dia = String(comprobante.aspersion?.fechaEjecucion || comprobante.aspersion?.fecha || comprobante.ejecutadoEn || comprobante.emitidoEn || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return new Date();
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d, 12));
}

function limpiarDesde(ws, fila) {
  for (let r = ws.rowCount; r >= fila; r--) ws.spliceRows(r, 1);
}

// `comprobante`: detalle de GET /comprobantes-aspersion/:uuid (con insumos). `config`: GET /comprobantes-aspersion/proformas/config.
// Devuelve { blob, nombre, avisos }.
export async function generarProformaPsl(comprobante, config) {
  const ExcelJS = (await import("exceljs")).default;
  const res = await fetch("/plantillas/psl_pedidos_consumo.xlsx");
  if (!res.ok) throw new Error("No se encontró la plantilla de PSL");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await res.arrayBuffer());
  const enc = wb.getWorksheet("Encabezado");
  const det = wb.getWorksheet("Detalle");
  if (!enc || !det) throw new Error("La plantilla de PSL no tiene las hojas Encabezado y Detalle");

  const avisos = [];
  const finca = comprobante.aspersion?.finca;
  const centroDestino = (finca?.uuid && config.centrosPorFinca?.[finca.uuid]) || "";
  if (!centroDestino) avisos.push(`La finca ${finca?.nombre || ""} no tiene centro de costos destino configurado.`);
  const consecutivo = consecutivoDe(comprobante.numero);
  const fecha = fechaDe(comprobante);
  const comentario = `Comprobante ${comprobante.numero} · ${finca?.nombre || ""} · aspersión ${comprobante.aspersion?.numero || ""}`.slice(0, 1024);

  limpiarDesde(enc, FILA_DATOS + 1);
  limpiarDesde(det, FILA_DATOS);
  // Encabezado (fila 10): solo las columnas que se usan en el pedido de consumo.
  const e = enc.getRow(FILA_DATOS);
  for (let c = 1; c <= 47; c++) e.getCell(c).value = null;
  const valoresEnc = {
    A: config.control,
    B: config.compania,
    C: config.tipoDocumento,
    D: config.tipoConsecutivo,
    E: consecutivo,
    F: fecha,
    G: config.bodega,
    J: config.centroCosto,
    K: config.cliente,
    L: config.establecimiento,
    N: config.moneda,
    S: comentario,
    U: new Date(fecha.getTime()),
    Y: centroDestino || null,
  };
  for (const [col, v] of Object.entries(valoresEnc)) {
    const celda = enc.getCell(`${col}${FILA_DATOS}`);
    celda.value = v === "" ? null : v;
    if (v instanceof Date) celda.numFmt = "dd/mm/yyyy";
    else celda.numFmt = "@";
  }
  e.commit();

  // Detalle: un renglón por insumo con su código PSL y la cantidad descontada al ejecutar.
  // El agua no es un ítem de inventario en PSL: no va en el pedido.
  const esAgua = (i) => String(i.codigo || "").toUpperCase() === "WTR" || /^agua$/i.test(String(i.nombre || "").trim());
  const insumos = (comprobante.insumos || []).filter((i) => Number(i.cantidad) > 0 && !esAgua(i));
  if (!insumos.length) avisos.push("El comprobante no tiene insumos con cantidad.");
  insumos.forEach((ins, i) => {
    if (!ins.codigo) avisos.push(`«${ins.nombre}» no tiene código: revisa el artículo.`);
    const r = FILA_DATOS + i;
    const fila = {
      A: config.control,
      B: config.compania,
      C: config.tipoConsecutivo,
      D: consecutivo,
      E: ins.codigo || "",
      J: Math.round(Number(ins.cantidad) * 100) / 100,
      P: String(ins.nombre || "").slice(0, 50),
    };
    for (const [col, v] of Object.entries(fila)) {
      const celda = det.getCell(`${col}${r}`);
      celda.value = v === "" ? null : v;
      celda.numFmt = typeof v === "number" ? "0.00" : "@";
    }
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const nombre = `Proforma_${comprobante.numero}_${(finca?.nombre || "").replace(/[^\p{L}\p{N}]+/gu, "_")}.xlsx`;
  return { blob, nombre, avisos };
}

export function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
