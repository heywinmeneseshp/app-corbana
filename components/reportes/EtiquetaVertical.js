// Etiqueta de valor girada 90° encima de cada barra (recharts LabelList `content`): no se cruzan aunque haya muchas barras.
export default function etiquetaVertical(formato = (v) => v) {
  function Etiqueta({ x, y, width, value }) {
    if (value === null || value === undefined) return null;
    return (
      <text x={x + width / 2} y={y - 4} transform={`rotate(-90 ${x + width / 2} ${y - 4})`} textAnchor="start" dominantBaseline="central" fontSize={10} fill="#374151">
        {formato(value)}
      </text>
    );
  }
  return Etiqueta;
}
