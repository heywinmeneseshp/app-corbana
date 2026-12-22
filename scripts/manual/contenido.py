# Textos del manual de usuario de Corbana: una entrada por página (ruta) del sistema web, agrupadas por módulo,
# más las novedades y la app móvil. De aquí salen `lib/manual.json` (ayuda «i» de cada página) y el PDF del manual.
# Las páginas que ya tenían su propia ayuda dentro del código se toman de ella (ver generar.py).
# Formato de cada sección: (titulo, [items]) o (titulo, "texto").

NOVEDADES = {
    "fecha": "Diciembre de 2026",
    "secciones": [
        ("Secciones de trabajo (web)", [
            "Al entrar a la web eliges la sección con la que vas a trabajar: Sanidad Vegetal, Inventarios y Equipos, Fincas, Comercializadora, Gestión de personal, Incidentes y PQRS, Clima o Reportes.",
            "El menú muestra solo los módulos de esa sección; Maestros y Configuración se ven siempre.",
            "Para cambiar de sección usa el botón «Cambiar» arriba en el menú. Cada vez que abres la web se vuelve a preguntar.",
        ]),
        ("Certificaciones y auditorías (nuevo)", [
            "Nueva sección con las normas de certificación configurables y su lista de chequeo.",
            "Certificados por finca con aviso de vencimiento, auditorías con puntaje de cumplimiento y hallazgos con acción, responsable, fecha límite y evidencias.",
        ]),
        ("Caja menor (nuevo)", [
            "Nueva sección «Caja menor» con Configurar cajas y Conceptos de gasto: cada caja tiene un fondo fijo, un responsable y, si se quiere, otros usuarios.",
            "Quien maneja la caja registra gastos con la foto de la factura (se ven en una ventana con zoom), los legaliza y saca el PDF con los soportes de cada factura.",
            "Cada legalización se envía por correo con un clic a los correos configurados en la caja, con copia al responsable y a los otros usuarios.",
            "Cada caja puede empezar sus legalizaciones en el número que se necesite.",
            "Quien administra las cajas marca las legalizaciones como reembolsadas y el saldo se repone.",
        ]),
        ("Contenedores por transportadora (Proyección)", [
            "Nuevo maestro Maestros → Transportadoras, sincronizado desde Logística con «Sincronizar con Logística».",
            "En Proyección semanal, la sección «Contenedores por transportadora» estima los contenedores de cada semana por transportadora.",
            "Cada finca se asigna a una transportadora en «Fincas y transportadoras».",
            "El sistema aprende de Programación de corte qué productos hace cada finca y en qué proporción; el total cuadra con Cajas por producto.",
        ]),
        ("Apertura de almacén (precinto de seguridad)", [
            "Nueva opción «Apertura de almacén» en Inventarios (web) y en la app móvil.",
            "Al cerrar la bodega o almacén se registra el serial del precinto, con fotos, firma, fecha y hora.",
            "Al abrir se confirma que el precinto sea el mismo. Si no coincide o está roto queda como novedad y se avisa a los supervisores.",
            "Queda el histórico de todas las aperturas y cierres, con sus fotos y firmas.",
            "En el celular funciona sin señal: se sube solo cuando vuelve la conexión, con la hora real en que se hizo.",
            "Para sellar un almacén por primera vez usa «Cerrar un almacén con precinto» y elígelo: desde ese cierre queda con el protocolo.",
        ]),
        ("Conteo de inventario con aprobación", [
            "El conteo se puede hacer en la web o en la app móvil, incluso sin señal.",
            "Al terminar, el conteo se envía a aprobación: en ese momento queda fijada la diferencia de cada artículo.",
            "Quien tiene el permiso «Aprobar conteos» y tiene habilitado ese almacén recibe una notificación en el celular.",
            "Al abrirla ve solo los artículos contados con diferencia y decide: «Aprobar y aplicar ajustes» o «Devolver para corregir» con el motivo.",
            "El ajuste que se registra en el kárdex es la diferencia encontrada en el conteo.",
        ]),
        ("Aspersión con dron", [
            "Preparar y sellar la mezcla: se registra el serial del sello, la fecha, la hora y las fotos del sello puesto. Es la preejecución: salen del inventario los insumos y entra al inventario la mezcla preparada.",
            "Al ejecutar la aspersión sale del inventario la mezcla (en una ejecución parcial, solo la de las hectáreas aplicadas).",
            "Al verificar y al ejecutar se ven las fotos del sello que tomó quien preparó la mezcla.",
            "Cada aspersión tiene su botón de trazabilidad del sello; las fotos se amplían en la misma pantalla.",
            "Preparar, verificar y ejecutar funcionan sin señal en la app móvil.",
            "Si al subir la preparación no hay saldo suficiente, en Pendientes aparece «Preparar de todas formas».",
        ]),
        ("Comprobante de aspersión", [
            "La observación de reentrada («Cuatro horas después…») ya no se pone al ejecutar: se pone al editar el comprobante o al cargar su KML, si la observación está vacía.",
        ]),
        ("Ayuda en cada página", [
            "Todas las páginas tienen el botón de información (i) abajo a la derecha con la explicación de cómo se usa y el enlace a este manual.",
        ]),
    ],
}

# (módulo, [(ruta, título, resumen, [secciones])])
MODULOS = [
    ("Inicio y perfil", [
        ("/", "Inicio", "Tablero con el resumen de producción de las fincas que tienes asignadas. Al entrar eliges la sección de trabajo (solo aparecen las que tienen módulos a los que tienes acceso) y el menú muestra solo sus módulos; se cambia con «Cambiar» arriba en el menú.", [
            ("Qué muestra", [
                "Indicadores de la semana: cajas producidas, racimos cortados, ratio (cajas por racimo) y aprovechamiento.",
                "Tabla por finca con embolse, repique, recusado, procesado y ratio.",
                "Gráficos del año elegido.",
            ]),
            ("Cómo usarlo", [
                "Elige la semana, el año de los gráficos y las fincas, y pulsa «Aplicar filtros».",
                "Solo ves las fincas que tienes asignadas en tu usuario (sin fincas asignadas ves todas).",
            ]),
        ]),
        ("/profile", "Mi perfil", "Tus datos personales, tu firma y tu contraseña.", [
            ("Información personal", "Cambia tu nombre, apellido y correo y pulsa Guardar."),
            ("Mi firma", [
                "Sube una imagen de tu firma (PNG, JPG o WEBP). El fondo claro se vuelve transparente.",
                "La firma se usa en los documentos que firmas: comprobantes, sellos, precintos, labores, etc.",
                "Si no tienes firma, el sistema te pide dibujarla la primera vez que la necesita.",
            ]),
            ("Cambiar contraseña", "Mínimo 8 caracteres, con letras y números. Escribe la actual y repite la nueva."),
        ]),
    ]),
    ("Maestros", [
        ("/maestros/fincas", "Fincas", "Las fincas de la empresa con sus lotes, áreas y planos.", [
            ("Crear o editar una finca", [
                "«Nueva Finca»: nombre, código, grupo de finca, coordenadas (para el clima), tipo (convencional u orgánica) y si es externa.",
                "A una finca orgánica no se le pueden programar mezclas convencionales.",
                "«Permite tomar asistencia»: si la desmarcas, la finca no aparece en la app para marcar asistencia.",
            ]),
            ("Lotes y áreas", [
                "En cada finca, el botón de lotes muestra sus lotes con área bruta, en producción y de fumigación.",
                "«Actualizar áreas» cambia el área en producción desde una semana; queda el histórico de áreas.",
                "Junto a cada lote dice «Orgánico» o «Convencional»: haz clic para cambiarlo. El cambio rige desde la semana actual o, si el lote ya tiene embolses de esa cinta, desde la siguiente. Los racimos ya embolsados no cambian.",
                "«Importar KMZ» carga los polígonos (plot) de los lotes desde Google Earth.",
            ]),
            ("Sincronización con Logística", "Trae o actualiza las fincas desde el sistema de Logística."),
        ]),
        ("/maestros/productos", "Productos", "Catálogo de productos (fruta) con sus datos de empaque.", [
            ("Datos", ["Peso neto y bruto por caja, cajas por palet y por minipalet.", "Clientes de Logística a los que se vende el producto (para ver las cajas por cliente)."]),
            ("Sincronización con Logística", "Elige los combos de Logística que quieres traer como productos."),
        ]),
        ("/maestros/cajas-nacionales", "Cajas nacionales", "Tipos de caja nacional con su peso bruto y neto (los usa el registro de Caja nacional).", [
            ("Datos", ["Nombre de la caja.", "Peso bruto y peso neto en kg (el neto no puede ser mayor que el bruto)."]),
            ("Cómo usarlo", [
                "«Nueva caja» crea un tipo de caja; el lápiz la edita.",
                "Una caja que ya tiene registros no se puede eliminar; si ya no se usa, desactívala.",
            ]),
        ]),
        ("/maestros/grupos-finca", "Grupos de finca", "Agrupa fincas que se manejan juntas (por ejemplo, María Margarita / Marbella).", [
            ("Cómo usarlo", [
                "Crea el grupo aquí con «Nuevo grupo».",
                "Luego asigna cada finca a su grupo en Maestros → Fincas (al editar la finca).",
                "Los grupos eliminados se pueden ver y restaurar con «Mostrar grupos eliminados».",
            ]),
        ]),
        ("/maestros/transportadoras", "Transportadoras", "Transportadoras que llevan la fruta de las fincas. Vienen de Logística; no se crean a mano.", [
            ("Cómo usarlo", [
                "Usa «Sincronizar con Logística» para traer las transportadoras nuevas o actualizar las existentes. Las bloqueadas en Logística quedan como «Bloqueada».",
                "La transportadora de cada finca se asigna en Proyección → Contenedores por transportadora → «Fincas y transportadoras».",
            ]),
        ]),
        ("/maestros/zonas", "Zonas", "Agrupa fincas en zonas geográficas u operativas.", [
            ("Cómo usarlo", ["Crea la zona y con «Asignar fincas» elige sus fincas.", "Una finca puede estar en varias zonas."]),
        ]),
        ("/maestros/area-lotes-config", "Área de lotes", "Configura cuándo deben reportar el área de los lotes y aprueba los cambios de área.", [
            ("Configuración", [
                "«Nueva configuración»: elige fincas y roles, la fecha objetivo y si se repite. Se crea una por cada combinación finca + rol.",
                "En la fecha, a los usuarios de esos roles les aparece un aviso para confirmar o corregir las áreas.",
            ]),
            ("Cambios pendientes de aprobación", "Cuando alguien sin permiso de aprobar cambia un área, la solicitud llega aquí para «Aprobar» o «Rechazar»."),
        ]),
        ("/maestros/usuarios", "Usuarios", "Usuarios del sistema, sus roles y lo que pueden ver.", [
            ("Crear un usuario", [
                "«Nuevo Usuario»: nombre, usuario, correo, cargo (sale en las firmas) y roles.",
                "Los permisos dependen de los roles asignados. El rol Administrador tiene acceso a todo.",
            ]),
            ("Restringir lo que ve", [
                "Fincas, lugares y almacenes asignados restringen lo que el usuario ve.",
                "Sin ninguno asignado ve todos (la restricción es opcional). El Administrador siempre ve todo.",
            ]),
            ("Contraseña", "«Restablecer contraseña» le envía al usuario una contraseña nueva por correo y le pide cambiarla al entrar."),
        ]),
        ("/maestros/cargos", "Cargos", "Cargos de usuarios y colaboradores; así salen en las firmas de los documentos.", [
            ("Cómo usarlo", [
                "Crea el cargo con su nombre y descripción.",
                "Inactivo: ya no se puede elegir, pero quien lo tiene lo conserva.",
                "Para eliminar uno en uso, el sistema pide a qué cargo pasar a sus personas.",
            ]),
        ]),
        ("/maestros/roles", "Roles", "Roles y los permisos que incluye cada uno.", [
            ("Cómo usarlo", [
                "«Nuevo Rol» crea un rol vacío; con «Permisos» marcas qué puede hacer en cada pantalla (Acceso, Ver, Crear, Editar, Eliminar y especiales).",
                "«Copiar permisos de otro rol» sirve para partir de uno parecido.",
                "«Ver como» muestra el menú y las pantallas tal como las vería ese rol, sin cerrar tu sesión.",
                "En Notificaciones defines qué avisos recibe el rol.",
            ]),
        ]),
        ("/maestros/semanas", "Semanas", "Semanas del año (lunes a domingo) con su código y color de cinta.", [
            ("Cómo usarlo", [
                "«Generar año»: indica el primer lunes de la semana 1 y si el año tiene 52 o 53 semanas.",
                "Genera el año siguiente con tiempo: las estimaciones y proyecciones solo llegan hasta la última semana generada.",
            ]),
        ]),
        ("/maestros/calendario", "Calendario", "Calendario anual con el número de semana y el color de cinta de embolse de cada semana.", []),
        ("/maestros/motivos-repique", "Motivos de repique", "Motivos por los que se repica un racimo (viento, sigatoka, quema de sol…).", [
            ("Datos", "Nombre, descripción y código externo (el código que usa el sistema externo para esa novedad)."),
        ]),
        ("/maestros/motivos-recuse", "Motivos de recuse", "Motivos por los que se recusa un racimo cosechado por calidad.", [
            ("Datos", "Nombre, descripción y código externo."),
        ]),
        ("/maestros/categorias-labor", "Categorías de labor", "Agrupan las labores (Campo, Cosecha, etc.) y definen su orden.", []),
        ("/maestros/labores", "Labores", "Labores de campo con su categoría, color, ícono y duración por defecto.", [
            ("Uso", "Las labores se programan en el Calendario de labores y se evalúan en Sanidad Vegetal → Evaluación de labores."),
        ]),
        ("/maestros/estadios-sigatoka", "Estadios de Sigatoka", "Valores por estadio y por hoja (L3, L4, L5) para calcular la Suma Bruta.", [
            ("Uso", "Los cambios se aplican de inmediato a los cálculos de las evaluaciones de Sigatoka."),
        ]),
    ]),
    ("Racimos", [
        ("/racimos/movimientos", "Movimientos de racimos", "Historial de embolses, repiques, corte (procesado y recusado) y ajustes por cohorte.", [
            ("Cómo usarlo", [
                "Filtra por semanas de registro, finca, lote, semana de embolse, tipo y usuario.",
                "«Exportar Excel» descarga lo filtrado.",
                "«Nuevo Movimiento» lleva a registrar embolse, repique, corte o ajuste.",
            ]),
        ]),
        ("/racimos/embolses", "Registrar embolse", "Racimos embolsados por lote en la semana.", [
            ("Pasos", [
                "Elige la semana de embolse, la finca y la fecha de registro.",
                "Agrega una línea por lote con la cantidad de racimos y pulsa registrar.",
                "Si el lote no tiene área en producción, el sistema la pide ahí mismo.",
                "Lo digitado queda guardado en el navegador hasta que registras.",
            ]),
        ]),
        ("/racimos/repiques", "Registrar repiques", "Racimos rechazados antes de cosecha (viento, sigatoka, quema de sol, etc.).", [
            ("Pasos", [
                "Elige la semana de registro (la semana en que se repica), la finca y la fecha.",
                "Por cada línea: lote, cinta (semana de embolse), motivo y cantidad. Se muestra el saldo resultante.",
            ]),
        ]),
        ("/racimos/corte", "Registrar corte", "Racimos cosechados: procesados (van a la caja) y recusados (rechazados por calidad).", [
            ("Pasos", [
                "Elige la semana de registro, la finca y la fecha.",
                "Tabla Procesado: lote, cinta y cantidad.",
                "Tabla Recusado: lote, cinta, motivo de recuse y cantidad.",
                "No se puede cortar más de lo que hay en el saldo de la cinta.",
            ]),
        ]),
        ("/racimos/ajustes", "Registrar ajuste", "Corrige cantidades de embolse, repique, procesado o recusado.", [
            ("Pasos", [
                "Por cada línea: tipo a corregir, lote, cinta, cantidad (+ suma, - resta) y el motivo.",
                "Requiere el permiso de ajustar movimientos.",
            ]),
        ]),
        ("/racimos/saldos-lotes-cintas", "Saldos por lotes y cintas", "Movimientos y saldos de racimos por cohorte (cinta) de embolse.", [
            ("Cómo leerlo", [
                "Cada columna es una cinta (semana de embolse); las filas son embolsado, repicado, recusado y procesado, con recobros, aprovechamiento y saldo.",
                "Despliega cada concepto para verlo por lote. «Ver porcentajes» muestra los valores en %.",
                "Saldo negativo aparece en rojo.",
                "Si hay lotes orgánicos, el saldo se separa en orgánico y convencional según cómo estaba el lote en la semana de embolse de la cinta.",
            ]),
        ]),
        ("/racimos/liquidacion", "Liquidación de semanas", "Cierra (liquida) las semanas de una finca para que no se modifiquen.", [
            ("Cómo usarlo", [
                "Elige la finca para ver el estado de sus semanas (Abierta / Liquidada) y liquida la que corresponda.",
                "«Liquidación masiva» liquida todas las fincas hasta una semana.",
                "Solo un Administrador puede reabrir una semana liquidada.",
            ]),
        ]),
    ]),
    ("Labores", [
        ("/calendario-labores", "Calendario de labores", "Programa labores puntuales o recurrentes por lote.", [
            ("Vistas", "Anual por semanas, Semanal y Diaria. La leyenda muestra los colores de las labores en pantalla."),
            ("Cómo usarlo", [
                "Haz clic en un espacio para programar una labor: lote, hora y si se repite.",
                "Arrastrar o cambiar el tamaño de un evento cambia solo esa ocurrencia, no toda la serie.",
                "Al editar un evento recurrente eliges si el cambio es solo para ese evento o para la serie.",
            ]),
        ]),
        ("/labores/estados", "Estados de labores", "Labores programadas por estado: programadas, completadas, con retraso y canceladas.", [
            ("Cómo usarlo", "Elige la finca, el estado y la labor. La tabla muestra fecha, lote, ejecución, retraso y colaboradores."),
        ]),
    ]),
    ("Producción y clima", [
        ("/precipitacion-diaria", "Precipitación diaria", "Lluvia registrada por finca y día.", [
            ("Registros", "Últimos registros con fecha, finca, milímetros y quién registró. Los filtros aplican a todas las tablas."),
            ("Inconsistencias con clima", "Cuando el dato de la finca no coincide con el del analista, eliges «Usar dato Finca» o «Usar dato Analista»."),
            ("Configurar", "Define desde qué semana es obligatorio el registro para cada finca y rol. Al entrar, a esos usuarios se les pide la lluvia del día."),
        ]),
        ("/produccion-semanal", "Producción semanal", "Cajas de 20 kg registradas por finca y semana.", [
            ("Cómo usarlo", [
                "Filtra por finca y semana.",
                "Se carga por cargue masivo o manual. Solo el Administrador puede sobrescribir cajas ya cargadas de una finca y semana.",
            ]),
        ]),
        ("/estimaciones", "Estimaciones de fincas", "Estimación de racimos y cajas por finca para las próximas semanas.", [
            ("Pestañas", [
                "Cargar estimaciones: se carga y guarda una finca a la vez.",
                "Ver estimaciones: consulta lo guardado.",
                "Comparativo vs. real: compara lo estimado con lo cortado.",
            ]),
            ("Conceptos", [
                "Patrón de corte: % histórico de cada edad (8 a 12 semanas) sobre lo cortado.",
                "Sugerido próximas 8 semanas: cada celda es editable y arrastra el saldo a las semanas siguientes.",
                "Ratio: cajas por racimo para convertir racimos en cajas.",
            ]),
            ("Manual detallado", "El ícono de información de la página tiene el manual completo de estimaciones en PDF."),
        ]),
        ("/pronostico", "Proyección", "Proyección semanal y anual de cajas por finca a partir de las estimaciones.", [
            ("Cómo usarlo", [
                "Elige fincas y semana inicial. Puedes repartir las cajas proyectadas y usar el patrón de corte o el promedio.",
                "Guarda versiones con nombre, exporta a Excel o envíala por correo a los destinatarios.",
            ]),
            ("Cajas por cliente", [
                "Despliega «Productos del reparto» y elige el cliente de cada producto en la columna «Cliente» (puede tener varios). Se guarda al instante, también en Maestros → Productos.",
                "Con el filtro «Cliente», la tabla y el Excel muestran solo los productos de ese cliente. El reparto no cambia.",
            ]),
            ("Contenedores por transportadora", [
                "Abre la sección debajo de «Cajas por producto». Muestra por semana los contenedores estimados de cada transportadora, con decimales.",
                "En «Fincas y transportadoras» elige la transportadora de cada finca; se guarda al instante.",
                "Con «Productos» marcas o desmarcas los productos que puede hacer la finca. Por defecto son los que ha programado en los últimos 12 meses.",
                "Los contenedores de cada producto se reparten entre las fincas que pueden hacerlo según su historial en Programación de corte; el total cuadra con Cajas por producto.",
                "«Acierto del modelo» indica qué tan bien estimó las últimas semanas frente a lo programado real.",
                "Pasa el mouse por una celda para ver el detalle por finca. Descarga la tabla con «Excel».",
                "Con «Transportadora» ves todas o solo una; al elegir una, las columnas son sus fincas.",
                "«Enviar» manda a cada transportadora su Excel a sus correos (editables en «Editar correos»), con copia a los usuarios o correos que elijas.",
            ]),
        ]),
        ("/estacion-meteorologica", "Estación meteorológica", "Datos de la estación meteorológica y del pronóstico Open-Meteo.", [
            ("Pestañas", [
                "Estación: condiciones actuales e histórico diario (lluvia, temperatura, humedad, viento). Se sincroniza sola una vez al día.",
                "Open-Meteo: clima por coordenadas de cada finca.",
                "Gráficas y Cobertura: comparación y días sin datos.",
            ]),
            ("Configuración", "Unidades calóricas y alerta cuando la estación deja de enviar datos."),
        ]),
        ("/programacion-corte", "Programación de corte", "Cajas programadas por finca, fecha y producto.", [
            ("Cómo usarlo", [
                "Se carga por cargue masivo o con «Sincronización con Logística» (trae la programación de una semana y la reemplaza).",
                "«Vista previa» muestra las cajas por producto y semana (y por mes) antes de descargar el Excel.",
                "Productos sin peso neto configurado se avisan, porque no se pueden pasar a kilos.",
            ]),
        ]),
        ("/caja-nacional", "Caja nacional", "Registro de las cajas nacionales que saca cada finca por semana, con sus kilos.", [
            ("Registrar", [
                "Elige primero la semana, luego la finca y la fecha.",
                "Agrega una línea por tipo de caja con la cantidad; los kilos brutos y netos se calculan con los pesos del maestro (Maestros → Cajas nacionales).",
                "«Registrar» guarda todas las líneas.",
            ]),
            ("Registros", [
                "Consulta lo registrado por finca y rango de semanas, con los totales de cajas y kilos.",
                "La papelera elimina un registro (requiere permiso).",
            ]),
            ("Fincas con caja nacional obligatoria", [
                "En Maestros → Fincas, la opción «Caja nacional» obliga a la finca a registrar caja nacional cada semana.",
                "Si a la última semana con racimos le falta la caja nacional, no se pueden registrar racimos (embolse, repique, corte, ajustes) de la semana siguiente; sale un aviso que lleva a esta página.",
            ]),
            ("Dónde se ve", "En el Resumen semanal, como «Cajas nacionales» y «Kg netos caja nacional»."),
        ]),
        ("/precalibracion", "Precalibración", "Racimos que cumplen la medida del calibrador, por lote, cinta y edad (datos de la app de campo).", [
            ("Pestañas", [
                "Visualización: resumen de la semana.",
                "Sesiones: cada recorrido de precalibración con su GPS y hora.",
                "Semanal y Rendimiento: comparación por semana y por precalibrador.",
                "Configuración: parámetros (requiere permiso).",
            ]),
        ]),
    ]),
    ("Certificaciones y auditorías", [
        ("/certificaciones", "Certificaciones y auditorías", "Certificados de cada finca con su vencimiento, auditorías con lista de chequeo, hallazgos y las normas.", [
            ("Resumen", [
                "Cuenta los certificados vigentes, por vencer y vencidos, y los hallazgos abiertos y vencidos.",
                "Lista los certificados que vencen pronto, las auditorías de los próximos 30 días (y las atrasadas) y los hallazgos con la fecha límite vencida.",
            ]),
            ("Normas y checklist", [
                "«Nueva norma» crea una certificación (GlobalG.A.P., Rainforest Alliance, etc.) con los días de aviso antes del vencimiento.",
                "El ícono de portapapeles abre su lista de chequeo: pega los requisitos uno por línea; para ponerles código escríbelo antes con « - » (ej.: «AF 1.1 - Hay registro de…»). Cada requisito tiene nivel Mayor, Menor o Recomendación.",
                "Una norma con certificados o auditorías no se elimina: desactívala.",
            ]),
            ("Certificados", [
                "«Nuevo certificado»: norma, finca, número, ente certificador, fechas de emisión y vencimiento, alcance.",
                "El estado se calcula solo: Vigente, Por vencer (dentro de los días de aviso de la norma) o Vencido.",
                "En la columna «Certificado» se adjunta el PDF o la foto del certificado.",
            ]),
            ("Auditorías", [
                "«Programar auditoría»: norma, finca, tipo (interna, externa o autoevaluación), fecha y auditor.",
                "Al abrirla se responde la lista de chequeo con Cumple, No cumple o N/A; el cumplimiento es el % de Cumple sobre los requisitos que aplican.",
                "«Marcar como realizada» cierra la auditoría con la fecha de hoy; en «Editar datos» se cambia el estado, la fecha y el resultado, y se adjunta el informe.",
            ]),
            ("Hallazgos", [
                "Desde la auditoría, «Nuevo hallazgo» registra una no conformidad (opcionalmente ligada a un requisito) con nivel, acción correctiva, responsable y fecha límite.",
                "Se adjuntan evidencias (fotos o PDF) y se cierra con el visto bueno, escribiendo qué se hizo; se puede reabrir.",
                "La pestaña Hallazgos lista los abiertos o cerrados de todas las auditorías; en rojo los que pasaron la fecha límite.",
            ]),
            ("Permisos", "Ver, crear, editar y eliminar se asignan en Roles → Certificaciones y auditorías. Cada usuario ve solo sus fincas asignadas."),
        ]),
    ]),
    ("Caja menor", [
        ("/caja-menor", "Caja menor", "Gastos pagados con la caja menor, con su soporte, y su legalización para pedir el reembolso.", [
            ("Quién la ve", [
                "El responsable de la caja, los otros usuarios asignados a ella (en Caja menor → Configurar cajas) y quien administra las cajas.",
                "Cada usuario ve únicamente sus cajas; si tiene varias, las elige arriba a la derecha.",
                "La sección aparece sola al asignarle una caja al usuario, desde su próximo inicio de sesión; no hace falta darle permisos.",
            ]),
            ("Resumen", [
                "Fondo: el monto fijo de la caja.",
                "Saldo disponible: fondo menos los gastos que aún no se han reembolsado. La barra se pone roja con menos del 20 %.",
                "Gastos sin legalizar: gastos registrados que todavía no están en una legalización.",
                "Por reembolsar: gastos ya legalizados que esperan el reembolso.",
            ]),
            ("Registrar un gasto", [
                "«Nuevo gasto» abre una ventana por secciones: datos de la factura, conceptos, retenciones, resumen y soportes.",
                "Datos de la factura: fecha, tipo de documento (factura o cuenta de cobro), NIT, proveedor y número. Al escoger un proveedor del catálogo se llena su NIT; si el NIT ya existe, se usa ese proveedor (un NIT no se repite).",
                "Conceptos: cada renglón lleva concepto, cantidad y valor unitario; «Agregar concepto» suma otro. Al escribir aparecen los del catálogo; uno que no existe se marca «+ Nuevo» y se crea al guardar.",
                "Retenciones (opcional): retefuente, reteICA, reteIVA u otra; escribe el porcentaje (sobre el subtotal) o el valor.",
                "El cuadro de resumen muestra subtotal, retenciones y el total a pagar (lo que sale de la caja = subtotal − retenciones).",
                "Soportes: arrastra o elige la foto o el PDF de la factura (hasta 5 archivos); se guardan en Google Drive.",
                "Observaciones (opcional): una nota del gasto. En la tabla, la flecha del concepto despliega los ítems de la factura y la observación.",
                "No se puede registrar un gasto mayor que el saldo disponible.",
                "Mientras no esté legalizado, el gasto se puede editar, eliminar o quitarle soportes.",
            ]),
            ("Ver los soportes", [
                "El clip abre el soporte en una ventana dentro del sistema, sin abrir otra pestaña.",
                "Arriba están los botones de acercar, alejar, ajustar, pantalla completa y descargar; también se acerca con Ctrl + rueda del mouse o con doble clic.",
                "Si la factura tiene varios soportes, se pasa de uno a otro con las flechas.",
            ]),
            ("Legalizar", [
                "Marca los gastos (o ninguno, para tomar todos los que se ven sin legalizar) y toca «Legalizar».",
                "La legalización recibe un número consecutivo por caja (empieza en el número configurado en la caja); sus gastos ya no se pueden cambiar.",
                "En la pestaña Legalizaciones, el ícono de documento abre su PDF: los gastos, las firmas y, al final, los soportes de cada factura, uno por página.",
                "La papelera quita la legalización si sigue pendiente; sus gastos vuelven a quedar sin legalizar.",
            ]),
            ("Enviar la legalización por correo", [
                "El sobre de cada legalización envía su PDF (con los soportes) a los correos configurados en la caja.",
                "En copia van el responsable y los otros usuarios de la caja.",
                "Pide confirmación antes de enviar y al terminar muestra a quién se envió. El sobre queda en verde cuando ya se envió (al pasar el mouse se ve la fecha) y se puede reenviar.",
                "Si la caja no tiene correos de destino, avisa que hay que agregarlos en Configurar cajas.",
            ]),
            ("Reembolso", [
                "Quien administra las cajas marca la legalización como reembolsada (ícono de visto bueno) y el saldo vuelve al fondo.",
            ]),
            ("Reporte", ["«Reporte PDF» saca los gastos y legalizaciones del rango de fechas elegido, con el saldo de la caja."]),
        ]),
        ("/maestros/cajas-menores", "Configurar cajas", "Cajas menores (fondo fijo en efectivo): responsable, usuarios, correos y numeración de cada una.", [
            ("Dónde está", "En la sección Caja menor → Configurar cajas. Requiere el permiso «Crear, editar y reembolsar cajas menores» (Roles → Maestros → Cajas menores)."),
            ("Filtros", ["Buscar por nombre de la caja o del responsable, filtrar por responsable y por estado (por defecto, solo las activas). «Limpiar» los quita."]),
            ("Crear o editar", [
                "«Nueva caja menor» abre una ventana; el lápiz edita la caja en la misma ventana. Los errores se muestran dentro de ella.",
                "Arriba a la derecha está el interruptor Activa / Inactiva: una caja inactiva no admite gastos nuevos y sus usuarios dejan de verla.",
            ]),
            ("Datos de la caja", [
                "Nombre de la caja.",
                "Responsable: el usuario que maneja la caja; es uno solo y su firma sale en el PDF.",
                "Monto del fondo: el valor fijo que se le entrega.",
                "Legalizaciones inician en N.°: número de la primera legalización (para seguir una numeración anterior); las siguientes continúan desde ahí. Si ya hay legalizaciones con un número mayor, sigue desde la última.",
            ]),
            ("Otros usuarios que manejan la caja", [
                "Opcional. Escribe el nombre y elige el usuario de la lista que va apareciendo; queda como etiqueta verde debajo del campo. La × lo quita.",
                "Estos usuarios también registran gastos, soportes y legalizaciones, y reciben copia del correo de cada legalización.",
            ]),
            ("Envío de legalizaciones por correo", [
                "Para: los correos a los que se envía el PDF de cada legalización, separados por coma. Avisa si alguno está mal escrito.",
                "En copia van siempre el responsable y los otros usuarios de la caja.",
            ]),
            ("Tabla", [
                "Muestra de cada caja su responsable, el fondo, lo que falta por legalizar, lo que está por reembolsar y el saldo.",
                "La papelera elimina la caja solo si no tiene gastos sin reembolsar.",
            ]),
        ]),
        ("/caja-menor/conceptos", "Conceptos de gasto", "Catálogo de conceptos que se sugieren al registrar los gastos de caja menor.", [
            ("Dónde está", "En la sección Caja menor → Conceptos de gasto."),
            ("Cómo usarlo", [
                "Los conceptos nuevos se crean solos al registrar un gasto; aquí también se agregan a mano.",
                "El lápiz corrige el nombre (también en los gastos que lo usan); el ícono de unir junta un concepto repetido con otro (sus gastos pasan al que queda).",
                "Activo / Inactivo: un concepto inactivo no sale como sugerencia. Solo se elimina si ningún gasto lo usa.",
                "Los proveedores se administran en Maestros → Proveedores; el NIT no se puede repetir (se compara sin puntos, espacios ni guion).",
            ]),
        ]),
    ]),
    ("Incidentes y accidentes", [
        ("/incidentes", "Incidentes y accidentes", "Reporte, investigación y seguimiento de accidentes de trabajo, incidentes, daños a equipos, casos ambientales y robos.", [
            ("Quién lo usa", [
                "Todos los usuarios ven la sección «Incidentes y PQRS» en el inicio. Entra a «Incidentes y accidentes» para reportar.",
                "Cada usuario ve los que reportó, los que investiga, aquellos donde tiene una acción asignada y los que lo tienen en copia.",
                "La pestaña «Todos» depende de los permisos del rol (Roles → Incidentes y accidentes): «Solo ver los incidentes de sus fincas y lugares» deja consultarlos; «Ver, investigar y cerrar los incidentes de sus fincas y lugares» deja además gestionarlos. Con fincas o lugares asignados se ven solo los enviados a ellos y los que se enviaron a todos.",
            ]),
            ("Reportar", [
                "«Reportar incidente»: elige el tipo, la gravedad, la fecha y la hora, escribe el lugar y cuenta qué pasó. Lo demás (personas, daños) ayuda a la investigación.",
                "«Enviar a»: la finca o el lugar que debe encargarse. Lo ve, investiga y gestiona quien tenga el permiso y esa finca o lugar asignado en Usuarios; quien no tiene fincas ni lugares asignados los ve todos. Si no eliges destino, llega a todos los que gestionan.",
                "Si hubo personas lesionadas, marca la casilla y escribe el detalle. Es un dato reservado: lo ven quien reportó, quien investiga y quien gestiona.",
                "«En copia»: escribe el nombre de los usuarios que deben conocer el caso. Les llega un aviso en la campana y un correo, y pueden consultarlo (sin modificarlo). No ven el detalle de los lesionados.",
                "Si se dañó un equipo, elígelo e indica si quedó fuera de servicio. Si tienes permiso para editar equipos, su estado cambia solo; si no, lo cambia quien gestiona.",
                "Adjunta fotos, videos, PDF, Word o Excel: hasta 10 archivos a la vez, de 60 MB cada uno.",
                "A quienes gestionan les llega un aviso en la campana; si es grave, crítico o hay lesionados, también un correo.",
                "Quien reportó puede corregir el reporte mientras esté en estado «Reportado».",
            ]),
            ("Investigar", [
                "Toca una fila para abrir el incidente. Asigna el responsable, escribe la causa preliminar y, cuando se conozca, la causa definitiva y la conclusión. Toca «Guardar investigación».",
                "Al guardar la investigación o agregar una acción, el incidente pasa a «En investigación».",
                "En el equipo afectado: «Dejar fuera de servicio» y «Crear orden correctiva», que abre una orden de mantenimiento con los datos del incidente.",
            ]),
            ("Acciones", [
                "«Agregar acción»: qué hay que hacer, quién responde (un usuario o alguien externo, como un taller) y la fecha límite. Al usuario le llega el aviso.",
                "El responsable marca la casilla cuando la cumple. Las vencidas salen en rojo.",
            ]),
            ("Cerrar", [
                "Se cierra cuando no hay acciones pendientes y está escrita la causa definitiva. Al cerrar se puede dejar el equipo operativo otra vez.",
                "Un incidente cerrado no se modifica; quien gestiona puede reabrirlo.",
                "«PDF» descarga el informe con los datos, la investigación, las acciones y hasta 12 fotos JPG o PNG.",
            ]),
            ("Historial del equipo", ["En Equipos, el botón del triángulo muestra los incidentes de cada equipo."]),
        ]),
    ]),
    ("PQR", [
        ("/pqr", "PQR", "Peticiones, quejas, reclamos y sugerencias de los usuarios del sistema.", [
            ("Quién la usa", [
                "Todos los usuarios ven la sección «Incidentes y PQRS» en el inicio. Entra a «PQRS» para enviar las tuyas.",
                "Cada usuario ve solo las PQRS que envió.",
                "Quien tiene el permiso «Ver y responder todas las PQRS» (Roles → PQRS) ve también la pestaña «Todas las PQRS», las responde y les cambia el estado.",
            ]),
            ("Enviar una PQR", [
                "«Nueva PQRS»: elige el tipo (petición, queja, reclamo o sugerencia), escribe el asunto y la descripción, y toca «Enviar».",
                "«Adjuntar soportes»: hasta 5 archivos de 10 MB (fotos, PDF, Word o Excel). Es opcional.",
                "Recibe un número consecutivo. A quienes gestionan las PQRS les llega un aviso en la campana y un correo.",
            ]),
            ("Ver y conversar", [
                "Toca una fila para abrir la PQRS: arriba está lo que se envió y abajo la conversación; las respuestas salen en verde.",
                "Quien la envió puede agregar más información mientras no esté cerrada; quien gestiona recibe el aviso.",
                "En la conversación también se pueden adjuntar soportes, con o sin mensaje. Toca un archivo para verlo a pantalla completa o descargarlo.",
                "Cuando hay respuesta o cambia el estado, a quien la envió le llega un aviso en la campana y un correo con el enlace para abrirla.",
            ]),
            ("Responder (con permiso)", [
                "En la pestaña «Todas las PQRS» se ve quién envió cada una.",
                "Escribe la respuesta y toca «Responder». Al responder una PQRS abierta pasa sola a «En proceso».",
                "El selector Estado cambia a Abierta, En proceso o Cerrada (con o sin mensaje). Una PQRS cerrada ya no recibe mensajes de quien la envió.",
            ]),
            ("Filtros", ["Buscar por asunto o descripción, y filtrar por tipo y estado. «Limpiar» los quita."]),
        ]),
    ]),
    ("Sanidad Vegetal", [
        ("/sanidad-vegetal/proformas", "Proformas de Sanidad Vegetal", "El pedido de consumo (PSL) de cada comprobante de aspersión emitido.", [
            ("Cómo usarlo", [
                "Busca por comprobante o aspersión y filtra por finca.",
                "Configura el centro de costos destino de cada finca; sin él la proforma queda «sin configurar».",
            ]),
        ]),
        ("/sanidad-vegetal/informe-ica", "Informe ICA", "Informe fitosanitario trimestral por finca en el formato oficial del ICA.", [
            ("Cómo usarlo", [
                "Elige la finca, el trimestre y la fecha del reporte.",
                "Los datos del predio y del asistente técnico se llenan una vez por finca y quedan guardados.",
                "La producción y las aplicaciones químicas del trimestre salen de los comprobantes de aspersión.",
            ]),
        ]),
        ("/sanidad-vegetal/colaboradores", "Colaboradores de Sanidad Vegetal", "Colaboradores de sanidad (pagados por hectárea): historial, asistencia y hectáreas asperjadas.", [
            ("Pestañas", "Listado de colaboradores, novedades de asistencia, hectáreas asperjadas por día y gráficos."),
        ]),
        ("/sanidad-vegetal/pistas", "Pistas", "Pistas de aviación que hacen las aspersiones aéreas.", [
            ("Datos", [
                "Nombre, responsable (firma el aviso como «Representante de pista»), teléfono y correos.",
                "Los correos reciben el aviso de aspersión. Sin correos no se envía aviso.",
                "Solo las pistas activas se pueden elegir al programar.",
            ]),
        ]),
    ]),
    ("Pruebas de laboratorio (mezclas)", [
        ("/inventarios/mezclas", "Pruebas de laboratorio", "Pruebas de mezcla del laboratorio que generan el artículo elaborado.", [
            ("Cómo usarlo", [
                "«Nueva prueba»: elige el almacén de origen; de ahí se descuentan los insumos al finalizar.",
                "Abre la prueba para registrar componentes, mediciones de pH y CE, fotos y resultado.",
                "Descarga el reporte de la prueba en PDF.",
            ]),
        ]),
        ("/inventarios/mezclas/[uuid]", "Prueba de mezcla", "Detalle de una prueba de laboratorio.", [
            ("Pasos", [
                "Agrega los insumos con su dosis por hectárea y los litros de agua.",
                "Registra las mediciones. Si el pH no es correcto, corrígelo con ACONDICIONADOR (gramos por litro de agua).",
                "La prueba queda ÓPTIMA cuando el pH final está en el rango y la CE no supera el máximo (Configuración → Parámetros de mezclas).",
                "Al finalizar se crea el artículo elaborado y la prueba queda pendiente de aprobación.",
            ]),
        ]),
        ("/inventarios/mezclas/historial", "Historial de pruebas", "Todas las pruebas realizadas con su resultado y trazabilidad.", [
            ("Filtros", "Estado, operador, fechas, producto elaborado y componente usado."),
        ]),
    ]),
    ("Colaboradores", [
        ("/maestros/colaboradores", "Colaboradores", "Personal de campo, su cargo, lugar, rostro y usuario.", [
            ("Cómo usarlo", [
                "«Nuevo colaborador»: nombre, identificación, cargo, lugar y módulo (General o Sanidad Vegetal).",
                "Filtra por lugar, cargo, estado, rostro enrolado y si tiene usuario.",
                "Solicitudes de rostro: aprueba los rostros registrados desde el celular.",
            ]),
        ]),
        ("/maestros/colaboradores/capacitaciones", "Capacitaciones", "Capacitaciones programadas con su asistencia.", [
            ("Cómo usarlo", [
                "«Nueva capacitación»: fecha, tema, finca o lugar, invitados, enlaces de estudio y preguntas opcionales.",
                "Frecuencia: vacía es única vez; con días, al cerrarla se programa sola la siguiente.",
                "La marcación la habilita quien la programó, desde App Finca.",
            ]),
        ]),
        ("/asistencia", "Asistencia", "Marcaciones de entrada y salida con reconocimiento de rostro y GPS.", [
            ("Pestañas", [
                "Marcaciones: cada entrada y salida con ubicación y alertas (fuera del área, sin GPS).",
                "Jornadas y Promedio de horas: horas trabajadas por colaborador.",
                "Lugares: áreas permitidas para marcar.",
            ]),
            ("Quién ve qué", [
                "Sin el permiso «Ver la asistencia de otros» (Roles → Asistencia) cada usuario ve solo sus propias marcaciones, jornadas y horas, aunque marque a otras personas desde su cuenta.",
                "Con ese permiso ve también la de los colaboradores de sus fincas y lugares asignados; sin fincas ni lugares asignados, la de todos.",
            ]),
        ]),
    ]),
    ("Reportes", [
        ("/reportes", "Descargas", "Descargas semanales de racimos y registro de precipitaciones.", [
            ("Pestañas", [
                "Descargas de racimos: elige la semana y descarga embolse, repique, recusados o procesado.",
                "Precipitaciones: lluvia registrada por finca y fechas.",
            ]),
        ]),
        ("/reportes/detalle-semanal", "Producción (saldo y movimientos)", "Movimientos de racimos de una semana de registro por lote y cinta, con saldo inicial y final.", [
            ("Cómo usarlo", "Elige finca y semana. «Por semana» muestra lo movido en la semana; «Escalera» el acumulado."),
        ]),
        ("/reportes/resumen-semanal", "Resumen semanal", "Informe de producción de la semana por finca.", [
            ("Cómo usarlo", [
                "Elige finca y semana: producción, cortes por edad, cinta barrida, repiques, ajustes y saldos.",
                "Descarga en Excel o envíalo por correo («Enviar finca» o «Enviar todas»).",
            ]),
        ]),
        ("/reportes/aprovechamiento", "Aprovechamiento", "(Recusado + Procesado) ÷ Embolsado, por semana, comparado entre años.", [
            ("Cómo usarlo", "Elige fincas o grupos y años. Con una selección ves el ranking de fincas y la variación semanal; con varias, una línea por combinación. «Descargar Excel» baja lo del gráfico."),
        ]),
        ("/reportes/cajas-producidas", "Cajas producidas", "Cajas producidas por semana de registro, comparado entre años.", [
            ("Cómo usarlo", "Igual que los demás gráficos de reportes: elige fincas y años, compara y descarga en Excel."),
        ]),
        ("/reportes/ratio", "Ratio", "Cajas producidas ÷ racimos procesados, por semana.", [
            ("Cómo usarlo", "Elige fincas y años; compara selecciones y descarga en Excel."),
        ]),
        ("/reportes/hectareas", "Hectáreas", "Hectáreas en producción, embolses por hectárea y cajas por hectárea, por semana.", []),
        ("/reportes/grafico-embolses", "Gráfico de embolses", "Racimos embolsados por semana, comparado entre años.", [
            ("Cómo usarlo", "Filtra por finca y semana; «Ver por lotes» desglosa. Haz clic en una finca para filtrar toda la página."),
            ("Orgánico", "Si hay lotes orgánicos, una línea punteada muestra los racimos orgánicos de cada semana (ya incluidos en el total). Los lotes se marcan en Maestros → Fincas → Lotes."),
        ]),
        ("/reportes/grafico-repiques", "Gráfico de repiques", "Racimos repicados por semana, por motivo y por edad.", [
            ("Cómo usarlo", "Clic en un motivo para filtrar por él (Ctrl+clic para varios). «Comparación» compara selecciones."),
        ]),
        ("/reportes/uc-embolse", "UC por embolse", "Unidades calóricas acumuladas desde cada semana de embolse, según la edad.", [
            ("Cómo usarlo", "Elige la fuente de clima, la base UC, el año y las edades a comparar (por ejemplo 6, 8, 10, 12)."),
        ]),
    ]),
    ("Inventarios", [
        ("/inventarios", "Resumen y stock", "Resumen del inventario: indicadores, artículos bajo mínimo y últimos movimientos.", [
            ("Qué muestra", [
                "Artículos activos, valor del inventario y movimientos de los últimos 30 días.",
                "Bajo stock mínimo: define el mínimo en cada artículo para que aparezca aquí.",
                "Próximos mantenimientos de equipos.",
            ]),
        ]),
        ("/inventarios/articulos", "Artículos", "Catálogo de insumos, repuestos y artículos elaborados.", [
            ("Datos", [
                "Código (sugerido), nombre, categoría (define el tipo), unidad, costo, precio, stock mínimo y máximo.",
                "Para insumos: dosis por hectárea. Almacenes donde se maneja.",
                "«Cargar masivo» crea artículos desde Excel.",
            ]),
        ]),
        ("/inventarios/categorias", "Categorías de artículo", "Agrupan los artículos y definen su tipo: insumo, repuesto o elaborado.", []),
        ("/inventarios/unidades", "Unidades de medida", "Unidades de los artículos y sus conversiones.", [
            ("Conversiones", "Define el factor (1 origen = factor × destino). La calculadora convierte cantidades entre unidades."),
        ]),
        ("/inventarios/almacenes", "Almacenes y centros de costo", "Ubicaciones físicas y centros de costo donde se controla el inventario.", [
            ("Datos", [
                "Código, nombre, tipo, almacén padre, finca y responsable.",
                "«Usa precinto de seguridad»: activa el protocolo de cierre y apertura con precinto (se registra en Apertura de almacén).",
            ]),
        ]),
        ("/inventarios/precintos", "Apertura de almacén", "Cierre y apertura de bodegas o almacenes con precinto de seguridad.", [
            ("Cerrar", [
                "Para un almacén nuevo en la lista: «Cerrar un almacén con precinto» y eliges el almacén o bodega.",
                "Para uno de la lista: pulsa el candado «Cerrar con precinto»: escribe el serial del precinto que pones, toma de 1 a 3 fotos y firma.",
                "Queda la fecha y hora real y quién cerró.",
            ]),
            ("Abrir", [
                "Pulsa «Abrir»: verás el serial con que se cerró, quién y cuándo, y sus fotos para comparar.",
                "Escribe el serial que encuentras y marca si el precinto está roto. Toma fotos.",
                "Si el serial no coincide o está roto queda como «Abierto con novedad»: la observación es obligatoria y se avisa a los supervisores.",
            ]),
            ("Histórico", "Todas las aperturas y cierres, filtrables por almacén, tipo y novedades. «Trazabilidad» muestra las fotos y firmas."),
            ("Notas", [
                "No bloquea las entradas ni las salidas de inventario: solo documenta.",
                "En la app móvil funciona sin señal.",
            ]),
        ]),
        ("/inventarios/motivos", "Motivos de inventario", "Motivos de ajuste, salida, transferencia y elaboración.", [
            ("Datos", "Código, nombre, tipo y si requiere observación al usarse."),
        ]),
        ("/inventarios/proformas", "Proformas", "Proformas a clientes con su conversión a factura.", [
            ("Estado", "Módulo en construcción (se completa en la etapa 5 de inventarios). No afecta el inventario."),
        ]),
        ("/inventarios/proveedores", "Proveedores", "Proveedores de repuestos, insumos y servicios de mantenimiento.", []),
        ("/inventarios/existencias", "Existencias", "Saldo de cada artículo por almacén.", [
            ("Cómo usarlo", [
                "Filtra por almacén, categoría y artículo. «Saldo al día» muestra el saldo a una fecha (vacío = hoy).",
                "Puedes ver el saldo en otra unidad y abrir el kárdex del artículo. Exporta a Excel o PDF.",
            ]),
        ]),
        ("/inventarios/kardex", "Kárdex", "Historial de movimientos de un artículo con saldo acumulado.", [
            ("Cómo usarlo", "Elige el artículo, el almacén y las fechas y pulsa «Consultar». Muestra entradas, salidas, saldo y costos. Exporta a Excel."),
        ]),
        ("/inventarios/movimientos", "Movimientos de inventario", "Entradas, salidas, ajustes, transferencias y elaboraciones.", [
            ("Cómo usarlo", [
                "«Nuevo movimiento»: tipo, almacén, artículos, cantidades, unidad, costo y motivo.",
                "«Recepción»: entrada de mercancía de una factura, con su proveedor y varios artículos a la vez.",
                "Transferencia: de un almacén origen a uno destino.",
                "Los movimientos no se editan ni se borran (registro del kárdex): los errores se corrigen con un ajuste.",
            ]),
        ]),
        ("/inventarios/conteos/[uuid]", "Detalle del conteo", "Digitar lo contado y aprobar los ajustes de un conteo.", [
            ("En conteo (borrador)", [
                "Digita lo contado de cada artículo. Filtra por categoría o por pendientes por contar.",
                "«Enviar a aprobación» fija la diferencia de cada artículo contra el saldo de ese momento.",
            ]),
            ("Por aprobar", [
                "Solo se muestran los artículos contados con diferencia.",
                "Quien tiene el permiso «Aprobar conteos» elige el motivo y pulsa «Aprobar y aplicar ajustes», o «Devolver para corregir» con el motivo.",
            ]),
        ]),
    ]),
    ("Configuración (Administrador)", [
        ("/configuracion/logistica", "Conexión con Logística", "Enlace y API key del sistema de Logística.", [
            ("Uso", "Se usa para sincronizar fincas, productos y programación de corte. Solo Administrador."),
        ]),
        ("/configuracion/version-app", "Versión de las apps", "Controla el aviso de actualización de la app móvil.", [
            ("Datos", [
                "Última versión publicada y versión mínima soportada (por debajo, la app se bloquea hasta actualizar).",
                "Enlace de descarga del APK y notas de la versión.",
            ]),
        ]),
        ("/configuracion/cargue", "Cargue masivo", "Carga de fincas, lotes, movimientos de racimos y otros datos desde Excel o CSV.", [
            ("Pasos", [
                "Elige el tipo de cargue y descarga la plantilla (.xlsx).",
                "Llénala, elige el archivo (máximo 10 MB) e inicia la carga.",
                "Al final verás lo creado, actualizado y omitido; los errores se descargan en Excel.",
            ]),
        ]),
        ("/configuracion/importar-pendientes", "Importar pendientes de la app móvil", "Sube los pendientes que un celular no pudo sincronizar.", [
            ("Pasos", [
                "En el celular: Pendientes → «Exportar pendientes» genera un archivo .sql.",
                "Súbelo aquí: se procesan los mismos pasos que haría el celular y ves el resultado de cada fila.",
            ]),
        ]),
        ("/configuracion/comunicados", "Comunicados", "Envía correos a roles, usuarios o direcciones, con adjuntos.", [
            ("Pasos", "Escribe asunto y mensaje, elige destinatarios (roles, usuarios o correos) y adjunta archivos. El historial guarda cada envío."),
        ]),
        ("/configuracion/backup", "Base de datos", "Exporta o restaura un respaldo completo de la base de datos.", [
            ("Cuidado", "Importar reemplaza TODA la base de datos. Exige escribir la frase de confirmación."),
        ]),
        ("/configuracion/conversion", "Tasa de conversión", "Peso de referencia para convertir cajas de Programación de corte a cajas de 20 kg.", []),
        ("/configuracion/mezcla-parametros", "Parámetros de mezclas", "Rango de pH, CE máxima, ACONDICIONADOR y roles que aprueban mezclas.", [
            ("Uso", [
                "Una prueba queda ÓPTIMA si el pH final está en el rango y la CE no supera el máximo.",
                "El ACONDICIONADOR se dosifica en gramos por litro de agua.",
                "Las pruebas ya finalizadas conservan los parámetros con que se aprobaron.",
            ]),
        ]),
        ("/configuracion/marca", "Marca de la app", "Nombre y logo que se muestran en toda la aplicación.", []),
    ]),
]

APP_MOVIL = [
    ("Funcionamiento sin señal", [
        "La app guarda en el celular lo necesario para trabajar sin señal (listas, catálogos y fotos).",
        "Lo que haces sin señal queda en «Pendientes» y se sube solo cuando vuelve la conexión, con la hora real en que se hizo.",
        "Si algo no logra subir, en Pendientes se ve el error. Desde ahí puedes reintentar o exportar el archivo para importarlo en la web.",
    ]),
    ("Aspersión con dron", [
        "Preparar y sellar la mezcla: serial del sello, fecha, hora y fotos del sello puesto. Salen los insumos y entra al inventario la mezcla preparada; al ejecutar sale la mezcla.",
        "Verificar: compara el sello con las fotos de quien preparó; si no coincide se reporta la novedad.",
        "Ejecutar: confirma la aplicación. Todo funciona sin señal.",
        "Si no hay saldo suficiente al subir la preparación, en Pendientes toca «Preparar de todas formas».",
    ]),
    ("Apertura de almacén", [
        "En Inicio → «Apertura de almacén» ves los almacenes con precinto y su estado (sellado, abierto, con novedad).",
        "Un almacén nuevo se sella por primera vez desde la web («Cerrar un almacén con precinto»); después aparece en el celular para abrirlo y cerrarlo.",
        "Cerrar: serial, fotos y firma. Abrir: verás el serial y las fotos del cierre para comparar; escribe el serial encontrado.",
        "Si no coincide o el precinto está roto, escribe la observación: se avisa a los supervisores.",
    ]),
    ("Conteo de inventario", [
        "En Inicio → «Conteo de inventario». «Nuevo conteo» necesita señal porque trae los saldos del sistema.",
        "Digita lo contado (también sin señal) y pulsa «Enviar a aprobación».",
        "Quien aprueba recibe una notificación; al tocarla se abre el conteo con solo los artículos con diferencia.",
        "En la lista, quien aprueba ve primero «Por aprobar» (solo conteos con ajustes); «Todos» muestra el resto.",
        "Aprobar o devolver necesita señal.",
    ]),
    ("Notificaciones", [
        "Para recibir avisos, abre la app con tu sesión iniciada; el celular se registra solo.",
        "Al tocar una notificación se abre directamente lo que la generó.",
    ]),
]
