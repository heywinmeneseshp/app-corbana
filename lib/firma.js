// La firma se acepta en cualquier formato de imagen que el navegador pueda abrir (PNG, JPG, WEBP, GIF, BMP...) y se convierte aquí a
// PNG: se reduce si es muy grande y, si la imagen no trae transparencia (p. ej. una foto o un escaneo en JPG), el fondo blanco se
// vuelve transparente para que la firma quede limpia sobre el documento.
export async function firmaComoPng(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () =>
        reject(
          new Error(
            "No se pudo abrir la imagen. Usa PNG, JPG o WEBP (las fotos HEIC del iPhone conviértelas a JPG).",
          ),
        );
      i.src = url;
    });
    const escala = Math.min(
      1,
      1200 / img.naturalWidth,
      600 / img.naturalHeight,
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const datos = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = datos.data;
    let tieneTransparencia = false;
    for (let i = 3; i < px.length; i += 4) {
      if (px[i] < 250) {
        tieneTransparencia = true;
        break;
      }
    }
    if (!tieneTransparencia) {
      for (let i = 0; i < px.length; i += 4) {
        const brillo = (px[i] + px[i + 1] + px[i + 2]) / 3;
        if (brillo > 225)
          px[i + 3] = 0; // fondo claro -> transparente
        else if (brillo > 190)
          px[i + 3] = Math.round(((225 - brillo) / 35) * 255); // borde suave
      }
      ctx.putImageData(datos, 0, 0);
    }
    return await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
