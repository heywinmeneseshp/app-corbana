import { obtenerMarca } from "@/lib/marca";

// Logo de los formatos PDF: el que se sube en Configuración → Marca de la App; si no hay ninguno guardado, la hoja del logo
// de la app (components/CorbanaLogo.js), rasterizada porque jsPDF no admite SVG.
const LOGO_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 1 22 22" width="96" height="96">' +
  '<path d="M12 21C7 21 3 17.5 3 12.5C3 7 7.5 3 13 3C13 9 9.5 12.5 5 13.5C7.5 15.5 11 16 12 21Z" ' +
  'stroke="#198754" stroke-width="1.6" stroke-linejoin="round" fill="none"/></svg>';

function hojaApp() {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(new Blob([LOGO_SVG], { type: "image/svg+xml" }));
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 96;
        canvas.height = 96;
        canvas.getContext("2d").drawImage(img, 0, 0, 96, 96);
        URL.revokeObjectURL(url);
        resolve({ dataUrl: canvas.toDataURL("image/png"), formato: "PNG" });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

export async function obtenerLogoPdf() {
  try {
    const marca = await obtenerMarca();
    if (marca?.logoUrl) return { dataUrl: marca.logoUrl, formato: marca.logoUrl.match(/^data:image\/(\w+)/)?.[1]?.toUpperCase() || "PNG" };
  } catch {
    // Sin marca: la hoja de la app.
  }
  return hojaApp();
}

export default obtenerLogoPdf;
