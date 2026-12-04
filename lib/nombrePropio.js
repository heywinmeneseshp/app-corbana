// «JUAN pérez» → «Juan Pérez»: mayúscula la primera letra de cada palabra y minúscula el resto.
export const nombrePropio = (n) =>
  String(n || "")
    .trim()
    .toLocaleLowerCase("es-CO")
    .replace(/(^|\s)(\p{L})/gu, (_, esp, l) => esp + l.toLocaleUpperCase("es-CO"));
