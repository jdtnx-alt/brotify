const fs = require('fs');
const path = require('path');
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  ImageRun,
  AlignmentType,
  Header,
  Footer,
  PageNumber,
  HeadingLevel,
  SectionType,
  WidthType,
  BorderStyle,
  ShadingType
} = require('docx');

// --- Paleta de Colores de Brotify (Corporativos Neutros / No Verdes) ---
const COLOR_PRIMARY = "000000";      // Negro / Texto Principal
const COLOR_TITLE_BLUE = "4F81BD";   // Azul Suave para Portada (Estilo Kliksy)
const COLOR_SECONDARY = "1E293B";    // Gris Pizarra
const COLOR_TEXT = "334155";         // Gris Oscuro para texto de cuerpo
const COLOR_BORDER = "CBD5E1";       // Gris de borde
const COLOR_LIGHT_BG = "F8FAFC";     // Gris muy claro para celdas/destacados

// --- Funciones Auxiliares para Generar Párrafos Estilizados en Arial 10 ---

function createTitle(text) {
  return new Paragraph({
    heading: HeadingLevel.TITLE,
    spacing: { before: 200, after: 100 },
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({
        text: text,
        bold: true,
        size: 32, // 16pt
        color: COLOR_PRIMARY,
        font: "Arial"
      })
    ]
  });
}

function createHeading1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 300, after: 120 },
    keepWithNext: true,
    children: [
      new TextRun({
        text: text,
        bold: true,
        size: 24, // 12pt (Subtítulo un poco más grande)
        color: COLOR_PRIMARY,
        font: "Arial"
      })
    ]
  });
}

function createHeading2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 100 },
    keepWithNext: true,
    children: [
      new TextRun({
        text: text,
        bold: true,
        size: 22, // 11pt
        color: COLOR_SECONDARY,
        font: "Arial"
      })
    ]
  });
}

function createHeading3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 180, after: 80 },
    keepWithNext: true,
    children: [
      new TextRun({
        text: text,
        bold: true,
        size: 20, // 10pt (Igual al texto base pero en negrita)
        color: "000000",
        font: "Arial"
      })
    ]
  });
}

function createBodyParagraph(text, isItalic = false) {
  return new Paragraph({
    spacing: { before: 80, after: 80 },
    lineSpacing: { before: 80, after: 80, line: 240 }, // 1.15 line spacing
    children: [
      new TextRun({
        text: text,
        size: 20, // Arial 10 (20 en media escala)
        color: COLOR_TEXT,
        italic: isItalic,
        font: "Arial"
      })
    ]
  });
}

function createBodyParagraphBold(prefix, text) {
  return new Paragraph({
    spacing: { before: 80, after: 80 },
    lineSpacing: { before: 80, after: 80, line: 240 },
    children: [
      new TextRun({
        text: prefix,
        bold: true,
        size: 20, // Arial 10
        color: COLOR_SECONDARY,
        font: "Arial"
      }),
      new TextRun({
        text: text,
        size: 20,
        color: COLOR_TEXT,
        font: "Arial"
      })
    ]
  });
}

function createBulletPoint(text, boldPrefix = "") {
  return new Paragraph({
    bullet: {
      level: 0
    },
    spacing: { before: 60, after: 60 },
    lineSpacing: { before: 60, after: 60, line: 240 },
    children: [
      ...(boldPrefix ? [
        new TextRun({
          text: boldPrefix,
          bold: true,
          size: 20, // Arial 10
          color: COLOR_SECONDARY,
          font: "Arial"
        })
      ] : []),
      new TextRun({
        text: text,
        size: 20,
        color: COLOR_TEXT,
        font: "Arial"
      })
    ]
  });
}

function createNoteBox(text) {
  return new Table({
    width: {
      size: 100,
      type: WidthType.PERCENTAGE
    },
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: "auto" },
      bottom: { style: BorderStyle.NONE, size: 0, color: "auto" },
      left: { style: BorderStyle.SINGLE, size: 24, color: COLOR_SECONDARY }, // Borde izquierdo
      right: { style: BorderStyle.NONE, size: 0, color: "auto" }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            children: [
              new Paragraph({
                spacing: { before: 100, after: 100 },
                children: [
                  new TextRun({
                    text: "NOTA: ",
                    bold: true,
                    color: COLOR_SECONDARY,
                    size: 18, // 9pt (Más pequeño para notas)
                    font: "Arial"
                  }),
                  new TextRun({
                    text: text,
                    italic: true,
                    color: COLOR_TEXT,
                    size: 18, // 9pt
                    font: "Arial"
                  })
                ]
              })
            ],
            shading: {
              fill: COLOR_LIGHT_BG,
              type: ShadingType.CLEAR,
              color: "auto"
            },
            margins: {
              top: 100,
              bottom: 100,
              left: 140,
              right: 140
            }
          })
        ]
      })
    ]
  });
}

// --- Funciones para Generar Celdas de Tablas Estilizadas ---

function createTableHeaderCell(text, percentageWidth) {
  return new TableCell({
    width: {
      size: percentageWidth,
      type: WidthType.PERCENTAGE
    },
    shading: {
      fill: COLOR_SECONDARY,
      type: ShadingType.CLEAR,
      color: "auto"
    },
    margins: {
      top: 120,
      bottom: 120,
      left: 120,
      right: 120
    },
    children: [
      new Paragraph({
        alignment: AlignmentType.LEFT,
        children: [
          new TextRun({
            text: text,
            bold: true,
            size: 20, // Arial 10
            color: "FFFFFF",
            font: "Arial"
          })
        ]
      })
    ]
  });
}

function createTableCell(text, percentageWidth, isBold = false, isRightAligned = false, isBackground = false) {
  return new TableCell({
    width: {
      size: percentageWidth,
      type: WidthType.PERCENTAGE
    },
    shading: isBackground ? {
      fill: COLOR_LIGHT_BG,
      type: ShadingType.CLEAR,
      color: "auto"
    } : undefined,
    margins: {
      top: 80,
      bottom: 80,
      left: 120,
      right: 120
    },
    children: [
      new Paragraph({
        alignment: isRightAligned ? AlignmentType.RIGHT : AlignmentType.LEFT,
        spacing: { before: 40, after: 40 },
        children: [
          new TextRun({
            text: text,
            bold: isBold,
            size: 20, // Arial 10
            color: COLOR_TEXT,
            font: "Arial"
          })
        ]
      })
    ]
  });
}

function createFolderTreeBox(treeString) {
  const lines = treeString.split('\n');
  const cellChildren = lines.map(line => {
    return new Paragraph({
      spacing: { before: 20, after: 20 },
      children: [
        new TextRun({
          text: line,
          font: "Consolas",
          size: 18, // 9pt
          color: "1E293B"
        })
      ]
    });
  });

  return new Table({
    width: {
      size: 100,
      type: WidthType.PERCENTAGE
    },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      left: { style: BorderStyle.SINGLE, size: 12, color: COLOR_SECONDARY }, // Borde izquierdo
      right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            children: cellChildren,
            shading: {
              fill: COLOR_LIGHT_BG,
              type: ShadingType.CLEAR,
              color: "auto"
            },
            margins: {
              top: 100,
              bottom: 100,
              left: 140,
              right: 140
            }
          })
        ]
      })
    ]
  });
}

// --- GENERACIÓN DEL DOCUMENTO ---

function buildDocument() {
  const logoPath = path.join(__dirname, 'brotify-logo-word.png');
  let logoBuffer = null;
  try {
    logoBuffer = fs.readFileSync(logoPath);
    console.log("✓ Logotipo cargado con éxito para su inserción.");
  } catch (e) {
    console.warn("⚠️ Advertencia: No se encontró 'brotify-logo-word.png'. El documento se generará sin logo.");
  }

  // --- SECCIÓN 1: PORTADA ESTILO SENA (SEGÚN LA IMAGEN) ---
  const coverPageChildren = [
    new Paragraph({ spacing: { before: 600 } }), // Espacio inicial superior
    
    // Institución SENA
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: "SERVICIO NACIONAL DE APRENDIZAJE — SENA",
          bold: true,
          size: 22, // 11pt
          color: "1E293B",
          font: "Arial"
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 1200 },
      children: [
        new TextRun({
          text: "Centro de Gestión Tecnológica de Servicios",
          size: 20, // 10pt
          color: "475569",
          font: "Arial"
        })
      ]
    }),
    
    // Título del Documento
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: "ESPECIFICACIÓN DE REQUISITOS DE SOFTWARE",
          bold: true,
          size: 36, // 18pt
          color: COLOR_TITLE_BLUE,
          font: "Arial"
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 1400 },
      children: [
        new TextRun({
          text: "(IEEE Std 830-1998)",
          bold: true,
          size: 24, // 12pt
          color: "475569",
          font: "Arial"
        })
      ]
    }),
    
    // Proyecto y Nombre del Sistema
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: "Proyecto:",
          size: 20, // 10pt
          color: "475569",
          font: "Arial"
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: "BROTIFY",
          bold: true,
          size: 48, // 24pt
          color: COLOR_TITLE_BLUE,
          font: "Arial"
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 1400 },
      children: [
        new TextRun({
          text: "Plataforma de Gestión y Telemetría Cafetera",
          size: 20, // 10pt
          color: "475569",
          font: "Arial"
        })
      ]
    }),
    
    // Versión y Fecha
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: "Revisión 1.0.0",
          size: 20, // 10pt
          color: "475569",
          font: "Arial"
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 1400 },
      children: [
        new TextRun({
          text: "Mayo de 2026",
          size: 20, // 10pt
          color: "475569",
          font: "Arial"
        })
      ]
    }),
    
    // Autores e Instructores (Alineado en el fondo)
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: "Autor: Juan David Trujillo Naranjo",
          bold: true,
          size: 20, // 10pt
          color: "1E293B",
          font: "Arial"
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: "Instructor: Oscar Yanguas",
          bold: true,
          size: 20, // 10pt
          color: "1E293B",
          font: "Arial"
        })
      ]
    })
  ];

  // --- ENCABEZADO Y PIE DE PÁGINA PARA LA SECCIÓN PRINCIPAL ESTILO IMAGEN ---
  // El encabezado tiene una tabla de 1 fila y 3 columnas con borde inferior grueso (línea) y borde cuadrado en la celda del logo
  const headerTableCells = [];
  
  if (logoBuffer) {
    headerTableCells.push(
      // Columna 1: Caja cuadrada para el logo
      new TableCell({
        width: { size: 10, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BORDER },
          bottom: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BORDER },
          left: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BORDER },
          right: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BORDER }
        },
        margins: { top: 40, bottom: 40, left: 40, right: 40 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new ImageRun({
                data: logoBuffer,
                transformation: {
                  width: 25,
                  height: 25
                }
              })
            ]
          })
        ]
      })
    );
  } else {
    // Si no hay logo, colocar una celda vacía con borde para simular el cuadro
    headerTableCells.push(
      new TableCell({
        width: { size: 10, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BORDER },
          bottom: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BORDER },
          left: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BORDER },
          right: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BORDER }
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: "B", bold: true, size: 20, font: "Arial", color: COLOR_TITLE_BLUE })
            ]
          })
        ]
      })
    );
  }

  headerTableCells.push(
    // Columna 2: Título del sistema y especificaciones del documento
    new TableCell({
      width: { size: 68, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: "auto" },
        bottom: { style: BorderStyle.NONE, size: 0, color: "auto" },
        left: { style: BorderStyle.NONE, size: 0, color: "auto" },
        right: { style: BorderStyle.NONE, size: 0, color: "auto" }
      },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 20 },
          children: [
            new TextRun({
              text: "BROTIFY",
              bold: true,
              size: 20, // 10pt
              color: COLOR_TITLE_BLUE, // Use the soft blue to match KLIKSY logo header
              font: "Arial"
            })
          ]
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: "Especificación de Requisitos de Software",
              bold: true,
              size: 16, // 8pt
              color: "1E293B",
              font: "Arial"
            })
          ]
        })
      ]
    }),
    
    // Columna 3: Versión y Número de Página
    new TableCell({
      width: { size: 22, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: "auto" },
        bottom: { style: BorderStyle.NONE, size: 0, color: "auto" },
        left: { style: BorderStyle.NONE, size: 0, color: "auto" },
        right: { style: BorderStyle.NONE, size: 0, color: "auto" }
      },
      children: [
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { after: 20 },
          children: [
            new TextRun({
              text: "Rev. 1.0.0",
              size: 16, // 8pt
              color: "64748B",
              font: "Arial"
            })
          ]
        }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [
            new TextRun({
              text: "Pág. ",
              size: 16, // 8pt
              color: "64748B",
              font: "Arial"
            }),
            new TextRun({
              children: [PageNumber.CURRENT],
              size: 16,
              color: "64748B",
              font: "Arial"
            })
          ]
        })
      ]
    })
  );

  const mainHeader = new Header({
    children: [
      new Table({
        width: {
          size: 100,
          type: WidthType.PERCENTAGE
        },
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: "auto" },
          bottom: { style: BorderStyle.SINGLE, size: 8, color: "000000" }, // Línea negra inferior continua
          left: { style: BorderStyle.NONE, size: 0, color: "auto" },
          right: { style: BorderStyle.NONE, size: 0, color: "auto" },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "auto" },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: "auto" }
        },
        rows: [
          new TableRow({
            children: headerTableCells
          })
        ]
      })
    ]
  });

  const mainFooter = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120 },
        children: [
          new TextRun({
            text: "Brotify | SENA Centro de Gestión Tecnológica de Servicios | Mayo 2026 | Página ",
            size: 18, // 9pt
            color: "64748B",
            font: "Arial"
          }),
          new TextRun({
            children: [PageNumber.CURRENT],
            size: 18,
            color: "64748B",
            font: "Arial"
          }),
          new TextRun({
            text: " de ",
            size: 18,
            color: "64748B",
            font: "Arial"
          }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            size: 18,
            color: "64748B",
            font: "Arial"
          })
        ]
      })
    ]
  });

  // --- CONTENIDO DE LA SECCIÓN PRINCIPAL (ARIAL 10) ---
  const mainSectionChildren = [
    
    // =========================================================================
    // 1. FICHA TÉCNICA
    // =========================================================================
    createHeading1("1. FICHA TÉCNICA DEL SOFTWARE"),
    createBodyParagraph("La presente Ficha Técnica detalla las especificaciones de diseño, compatibilidad y capacidades operativas del sistema Brotify, una plataforma web y móvil diseñada específicamente para el sector caficultor colombiano, permitiendo la digitalización de procesos de cultivo mediante telemetría IoT y optimización basada en inteligencia artificial."),
    
    createHeading2("1.1. Información General del Producto"),
    createBulletPoint("Brotify", "Nombre Comercial: "),
    createBulletPoint("1.0.0 (Estable)", "Versión del Software: "),
    createBulletPoint("Software as a Service (SaaS)", "Modelo de Licenciamiento: "),
    createBulletPoint("Pitalito, La Plata y municipios del Huila, Colombia", "Ámbito Geográfico de Despliegue: "),
    createBulletPoint("Propietarios/Empresarios Cafeteros (OWNER) y Cosechadores/Operarios Agrícolas (WORKER)", "Usuarios Destinatarios: "),

    createHeading2("1.2. Tecnologías de Implementación (Stack Tecnológico)"),
    createBulletPoint("React 18+ (Vite) estructurado con variables personalizadas CSS, diseño adaptativo para móviles, arquitectura Single Page Application (SPA) y capacidades PWA para instalación de escritorio y móvil mediante deep-linking (PWA Protocol: web+brotify://).", "Componente Frontend: "),
    createBulletPoint("Node.js con Express, arquitectura RESTful estructurada en endpoints modulares de autenticación, gestión de fincas, controladores de telemetría IoT, simulación de pagos de nómina y asistentes inteligentes.", "Componente Backend: "),
    createBulletPoint("Prisma ORM sobre base de datos SQLite para la etapa de desarrollo y pruebas, estructurado en relaciones de integridad referencial rígida y transacciones atómicas interactivas.", "Persistencia y Base de Datos: "),
    createBulletPoint("Integración nativa mediante el SDK oficial de Google Generative AI (Modelo gemini-2.5-flash) para el análisis contextual de variables meteorológicas locales e inyección de datos históricos de actividades.", "Motor de Inteligencia Artificial: "),
    createBulletPoint("Protocolo de transporte HTTP/REST para ingesta de datos JSON en tiempo real desde hardware perimetral (ESP32/Arduino).", "Infraestructura de Ingesta IoT: "),

    createHeading2("1.3. Requisitos Operativos Mínimos"),
    createBulletPoint("Servidor virtualizado Linux (Ubuntu Server 20.04 LTS o superior), 1 vCPU, 2 GB de memoria RAM, 20 GB de almacenamiento SSD para la base de datos local y registros históricos de telemetría.", "Infraestructura de Servidor Backend: "),
    createBulletPoint("Dispositivos móviles Android 9.0+ o iOS 13+ con navegadores modernos (Google Chrome, Apple Safari) compatibles con especificaciones PWA (Progressive Web Apps), soporte para notificaciones web y almacenamiento local de tokens JWT.", "Navegadores y Dispositivos Clientes: "),
    createBulletPoint("Microcontrolador ESP32 con módulo Wi-Fi integrado o pasarela celular/LoRaWAN, sensor de humedad y temperatura DHT22 o SHT31, pluviómetro de pulso de balancín y alimentación autónoma mediante celda solar y batería LiPo integrada.", "Especificación de Nodos IoT: "),

    new Paragraph({ spacing: { before: 200 } }),
    createNoteBox("Brotify se encuentra optimizado para operar en condiciones climáticas variables de la región andina colombiana. La telemetría IoT realiza lecturas ambientales periódicas y las transmite de manera directa hacia la API REST del backend, la cual procesa la información para la toma de decisiones agrónomas inmediatas."),

    // =========================================================================
    // 2. MANUAL DE USUARIO
    // =========================================================================
    createHeading1("2. MANUAL DE USUARIO"),
    createBodyParagraph("Este manual de usuario sirve como guía de operación para los dos perfiles principales contemplados en el ecosistema Brotify: Propietario (Dueño) y Trabajador."),
    
    createHeading2("2.1. Registro de Cuentas y Control de Acceso"),
    createBodyParagraph("El sistema implementa una lógica de autenticación segura que diferencia los flujos de registro por rol:"),
    createBulletPoint("El propietario se registra ingresando su nombre completo, correo, contraseña y el nombre de su finca fundadora. El sistema realiza una transacción atómica que crea su usuario con rol OWNER, inicializa su finca y le asigna el plan gratuito de demostración de manera automática.", "Registro de Propietario: "),
    createBulletPoint("Los operarios agrícolas se registran utilizando un código de invitación de 7 caracteres generado por el propietario (ej. AT-XXXXX). La plataforma verifica que el código esté activo y que la finca asociada no haya superado su límite máximo de trabajadores según su plan de suscripción antes de permitir el registro del usuario con rol WORKER.", "Registro de Trabajador: "),
    
    createHeading3("2.1.1. Restablecimiento de Contraseñas (Flujo de Seguridad)"),
    createBodyParagraph("En caso de pérdida de credenciales, el sistema cuenta con un flujo seguro de restablecimiento de contraseña integrado:"),
    createBulletPoint("El usuario solicita la recuperación ingresando su correo electrónico registrado. El sistema genera un código numérico aleatorio de 6 dígitos con validez exclusiva de 15 minutos, el cual es enviado a la cuenta del usuario.", "Solicitud de Código: "),
    createBulletPoint("El sistema permite un máximo de dos reenvíos de código para mitigar ataques de denegación de servicio de correo. El primer reenvío se procesa al instante, mientras que el segundo reenvío requiere que el usuario espere un periodo de enfriamiento (cooldown) de 5 minutos.", "Reenvío y Periodo de Enfriamiento: "),
    createBulletPoint("Una vez que el usuario ingresa el código numérico correcto dentro de la ventana de tiempo de validez, el sistema valida la transacción y le permite ingresar y confirmar su nueva clave (mínimo 6 caracteres).", "Validación y Cambio de Clave: "),

    createHeading2("2.2. Operación y Gestión para Propietarios (Dueños)"),
    createBodyParagraph("Los propietarios tienen acceso a la totalidad de las herramientas de analítica y configuración de la plataforma:"),
    createBulletPoint("Acceso directo a gráficas en tiempo real de temperatura y humedad generadas por los sensores IoT enlazados. El sistema realiza una lectura fluida de los últimos 100 registros almacenados.", "Monitoreo Climático IoT: "),
    createBulletPoint("Capacidad de personalizar los umbrales climáticos máximos y mínimos de temperatura y humedad. El sistema genera una alerta visual y registra un incidente en base de datos si la telemetría excede los límites (ej. temperatura mayor a 30°C o menor a 15°C).", "Umbrales y Alertas Climáticas: "),
    createBulletPoint("Permite definir actividades (riego, poda, fumigación, fertilización, recolección de café) y asignarlas a operarios específicos, estableciendo una fecha de inicio, una hora de inicio y si la tarea se realiza por horas definidas o 'hasta la finalización de la actividad'.", "Gestión de Actividades: "),
    createBulletPoint("Configuración de tarifas salariales por hora específicas para cada tipo de tarea de mantenimiento, así como una tarifa por kilogramo de café recolectado.", "Gestión de Tarifas Salariales: "),
    createBulletPoint("Acceso al pesaje diario de café. Los propietarios ingresan el peso recolectado por operario día a día. El sistema calcula y acumula de manera automática el total y el pago correspondiente.", "Control de Recolección Diario: "),
    createBulletPoint("Los propietarios pueden invocar consultas inteligentes a la IA para analizar el comportamiento climático de las últimas 24 horas y recibir recomendaciones agronómicas prácticas. En planes avanzados, pueden simular escenarios climáticos hipotéticos con datos manuales para predecir plagas.", "Agro IA y Simulaciones: "),

    createHeading2("2.3. Operación para Trabajadores"),
    createBodyParagraph("El perfil de operario agrícola ha sido diseñado con una interfaz optimizada y simplificada:"),
    createBulletPoint("Muestra en una vista limpia las actividades que el propietario le ha encomendado, detallando la fecha, la descripción y los parámetros de la tarea.", "Lista de Tareas Asignadas: "),
    createBulletPoint("Al concluir sus labores, el trabajador presiona el botón de completación. Si la tarea fue asignada sin fecha de fin (hasta finalización), el sistema captura la fecha y hora de cierre del dispositivo y calcula automáticamente los días de ejecución multiplicados por las horas pactadas al día para computar el valor salarial acumulado.", "Cierre de Actividades y Cálculo Salarial: "),
    createBulletPoint("Visualización clara de su historial de cobros acumulados, clasificando las tareas en estado 'pendiente' o 'pagado' para mantener transparencia laboral.", "Historial de Pagos y Cobros: "),
    createBulletPoint("Un canal directo para registrar incidentes técnicos en la finca (como fallas en sensores, averías de herramientas o sospechas de brotes de plagas) que llegan al panel de control del propietario de forma inmediata.", "Reporte de Incidentes: "),

    createHeading2("2.4. Gestión de Pagos y Exportación de Datos"),
    createBodyParagraph("La interfaz de pagos del propietario permite revisar un consolidado de todas las actividades completadas y en estado de pago 'pendiente'. Al seleccionar pagar, el sistema liquida la actividad, la pasa al estado 'pagado' e inserta la marca temporal exacta de la transacción. En planes avanzados, el propietario puede exportar todo el histórico de telemetría ambiental filtrado por rango de fechas directamente a un archivo plano de formato CSV."),

    // =========================================================================
    // 3. MANUAL TÉCNICO
    // =========================================================================
    createHeading1("3. MANUAL TÉCNICO"),
    createBodyParagraph("El Manual Técnico está dirigido al equipo de ingeniería a cargo del mantenimiento, despliegue y escalabilidad del sistema Brotify."),
    
    createHeading2("3.1. Arquitectura del Sistema y Flujo de Datos"),
    createBodyParagraph("Brotify se implementa mediante un patrón de diseño desacoplado de cliente-servidor:"),
    createBulletPoint("Dispositivos de campo basados en ESP32 que miden las variables de temperatura, humedad y precipitación, y envían un paquete HTTP POST JSON al endpoint público del backend.", "Capa de Telemetría (Edge): "),
    createBulletPoint("API REST construida sobre Express que recibe los datos de telemetría, ejecuta las verificaciones de umbrales climáticos de manera asíncrona, escribe los datos históricos y genera alertas si se vulnera la seguridad del cultivo.", "Capa de Servidor (Ingesta): "),
    createBulletPoint("Prisma ORM actúa como capa de abstracción de datos para interactuar con SQLite, garantizando el aislamiento de base de datos y facilitando la migración rápida a motores empresariales (PostgreSQL).", "Capa de Persistencia (Base de Datos): "),
    createBulletPoint("React carga de forma fluida los paneles del propietario y del trabajador mediante llamadas fetch asíncronas con persistencia de sesión JWT. El sistema PWA almacena en caché local los elementos estructurales (assets) para un arranque inmediato.", "Capa de Visualización (Cliente): "),

    // =========================================================================
    // NUEVA SECCIÓN: ESTRUCTURA DE DIRECTORIOS (ORDEN DE CARPETAS)
    // =========================================================================
    createHeading2("3.2. Estructura de Directorios del Proyecto (Orden de Carpetas)"),
    createBodyParagraph("A continuación se describe la estructura formal y organización física de las carpetas y archivos clave que componen el ecosistema técnico de Brotify:"),
    
    createFolderTreeBox(
      "c:\\Brotify\\\n" +
      "├── backend\\                     (Servidor de API REST y persistencia)\n" +
      "│   ├── middleware\\              (Middlewares de autenticación y control)\n" +
      "│   │   └── auth.js              (Verificación de JWT y roles de usuario)\n" +
      "│   ├── prisma\\                  (Modelado y base de datos local)\n" +
      "│   │   ├── schema.prisma        (Definición del modelo Entidad-Relación)\n" +
      "│   │   └── dev.db               (Base de datos SQLite persistente)\n" +
      "│   ├── routes\\                  (Controladores y endpoints de la API)\n" +
      "│   │   ├── activities.js        (Gestión de tareas y cálculos salariales)\n" +
      "│   │   ├── ai.js                (Integración de Agro IA y simulaciones)\n" +
      "│   │   ├── auth.js              (Registro, login y recuperación de OTP)\n" +
      "│   │   ├── farm.js              (Configuración de fincas, sensores e invitados)\n" +
      "│   │   ├── iot.js               (Ingesta de telemetría y exportación CSV)\n" +
      "│   │   └── payment.js           (Checkout simulado de pasarela)\n" +
      "│   ├── utils\\                   (Funciones de utilidad asíncronas)\n" +
      "│   │   └── email.js             (Módulo mock para envío de OTP por mail)\n" +
      "│   ├── index.js                 (Archivo de entrada del servidor Express)\n" +
      "│   ├── simulator.js             (Simulador continuo de telemetría IoT)\n" +
      "│   └── package.json             (Dependencias backend: Express, Prisma)\n" +
      "│\n" +
      "└── frontend\\                    (Cliente web interactivo en React)\n" +
      "    ├── public\\                  (Activos estáticos públicos)\n" +
      "    │   ├── brotify-logo.svg     (Logotipo tecnológico oficial)\n" +
      "    │   ├── favicon.svg          (Icono de pestaña del navegador)\n" +
      "    │   └── icons.svg            (Colección de iconos del cliente)\n" +
      "    ├── src\\                     (Código fuente de la aplicación React)\n" +
      "    │   ├── assets\\              (Recursos visuales locales)\n" +
      "    │   │   └── hero.png         (Imagen ilustrativa del panel del sistema)\n" +
      "    │   ├── components\\          (Componentes comunes de interfaz UI)\n" +
      "    │   ├── pages\\               (Vistas principales del sistema)\n" +
      "    │   │   ├── Landing.jsx      (Página de inicio comercial y planes)\n" +
      "    │   │   ├── Login.jsx        (Portal de acceso y recuperación)\n" +
      "    │   │   ├── MockCheckout.jsx (Simulación de pasarela de pago)\n" +
      "    │   │   ├── PaymentSuccess.jsx (Página de confirmación de éxito)\n" +
      "    │   │   ├── owner\\            (Módulo privado para Propietarios)\n" +
      "    │   │   │   ├── AISimulation.jsx (Simulador interactivo con IA)\n" +
      "    │   │   │   ├── Activities.jsx   (Creación y control de tareas)\n" +
      "    │   │   │   ├── Alerts.jsx       (Registro de alertas críticas)\n" +
      "    │   │   │   ├── Config.jsx       (Tarifas salariales y umbrales)\n" +
      "    │   │   │   ├── Dashboard.jsx    (Gráficas IoT y telemetría)\n" +
      "    │   │   │   ├── Historical.jsx   (Historial y descargas CSV)\n" +
      "    │   │   │   ├── Payments.jsx     (Liquidación de pagos a personal)\n" +
      "    │   │   │   └── Workers.jsx      (Invitación y desvinculación)\n" +
      "    │   │   └── worker\\           (Módulo privado para Operarios Agrícolas)\n" +
      "    │   │       ├── Activities.jsx   (Lista de tareas asignadas y completado)\n" +
      "    │   │       ├── Dashboard.jsx    (Resumen diario de labores)\n" +
      "    │   │       └── Payments.jsx     (Historial de cobros realizados)\n" +
      "    │   ├── App.jsx              (Rutas y enrutador principal de React)\n" +
      "    │   └── main.jsx             (Punto de entrada de la aplicación web)\n" +
      "    ├── vite.config.js           (Configuración de compilación Vite)\n" +
      "    └── package.json             (Dependencias frontend: React, Lucide)\n"
    ),

    createHeading2("3.3. Modelo Entidad-Relación y Estructura de Datos"),
    createBodyParagraph("El esquema de base de datos gestionado por Prisma cuenta con diez entidades clave que mantienen una rígida integridad referencial:"),
    createBulletPoint("Almacena las credenciales hash Bcrypt de dueños y operarios, su rol operativo (OWNER / WORKER) y su asociación a la finca (farmId). Implementa campos para el control seguro de la recuperación de contraseña (resetCode, resetCodeExpires, resetCodeSentAt, resetCodeCount).", "User: "),
    createBulletPoint("Entidad central que modela la finca. Contiene la configuración de plan de suscripción actual (Cultivo, Cafetal, Productor), umbrales de temperatura y humedad, y las tarifas salariales específicas para catorce tipos de actividades agrícolas distintas.", "Farm: "),
    createBulletPoint("Representa los nodos de sensores físicos instalados en la finca, asociados de forma uno a muchos con los datos de telemetría.", "Sensor: "),
    createBulletPoint("Registra la telemetría periódica de temperatura, humedad y precipitación acumulada enviada por los sensores.", "EnvironmentalData: "),
    createBulletPoint("Registra violaciones a los umbrales térmicos o hídricos de la finca para visualización y gestión del dueño.", "Alert: "),
    createBulletPoint("Modela las asignaciones de trabajo. Almacena las variables de tiempo (duración en horas, horas diarias), producción física (peso acumulado de café recolectado), el estatus de completación, el estatus de pago (pendiente / pagado) y el valor salarial calculado de forma dinámica.", "Activity: "),
    createBulletPoint("Permite un control granular diario del café recolectado por un operario para una actividad de cosecha en particular, acumulándose de manera automática en el peso total de la actividad.", "DailyCoffeeRecord: "),
    createBulletPoint("Almacena las sugerencias de manejo y alertas emitidas por la inteligencia artificial de Google Gemini.", "Recommendation: "),
    createBulletPoint("Almacena los problemas operacionales o alertas manuales que los trabajadores reportan al propietario.", "Report: "),
    createBulletPoint("Modela los tokens de invitación autogenerados por el propietario para registrar trabajadores de manera segura.", "InvitationCode: "),

    createHeading2("3.4. Algoritmos Clave y Lógica del Sistema"),
    createHeading3("3.4.1. Prevención y Control de Alertas Repetitivas (Deduplicación)"),
    createBodyParagraph("Para evitar que una anomalía persistente en un sensor sature la base de datos de alertas y el panel del propietario, la ruta de ingesta `/api/iot/data` ejecuta una lógica de control de cooldown de 30 minutos:"),
    createBulletPoint("Cuando se detecta un valor fuera de umbral (ej. temperatura de 33°C con un máximo permitido de 30°C), el backend busca alertas del mismo tipo (ej. 'Temperatura Alta') en la misma finca que sigan en estado 'sin leer' (isRead: false) y que hayan sido creadas en los últimos 30 minutos.", "Lógica de Búsqueda: "),
    createBulletPoint("Si existe una alerta reciente bajo estas características, el sistema omite el registro físico en la base de datos y procesa el dato ambiental con normalidad.", "Lógica de Omisión: "),
    createBulletPoint("Solo en caso de no encontrarse una alerta similar activa dentro del periodo de 30 minutos, se registra formalmente la nueva alerta.", "Creación de Alerta: "),

    createHeading3("3.4.2. Simulación de Sensores IoT Realista (`simulator.js`)"),
    createBodyParagraph("El simulador de red IoT perimetral utiliza una lógica matemática continua que evita variaciones bruscas de temperatura o humedad:"),
    createBulletPoint("Define curvas objetivo basadas en la hora solar: temperatura mínima a las 5:00 AM (~17°C) y máxima a las 1:00 PM (~27°C). La humedad sigue una curva inversa, rozando el rocío de madrugada (~88%) y cayendo al mediodía (~62%).", "Curvas Objetivo Diurnas: "),
    createBulletPoint("Cada 60 segundos, el estado se actualiza en base a la aproximación al objetivo diario del periodo, sumando un pequeño componente aleatorio generado mediante la transformación gaussiana de Box-Muller (ruido de sensor real).", "Aproximación Continua y Ruido Gaussiano: "),
    createBulletPoint("Evalúa variables de estacionalidad (mes actual) para simular eventos de lluvia controlada. Si se gatilla un aguacero, la precipitación aumenta gradualmente, la humedad converge de forma inmediata al 100% y la intensidad decae paulatinamente durante un tiempo de duración aleatoria (10 a 55 minutos).", "Control de Precipitación y Lluvia: "),

    createHeading3("3.4.3. Algoritmo de Transacción Interactiva de Registro"),
    createBodyParagraph("Durante el registro del propietario, se implementa una transacción atómica interactiva de base de datos (`prisma.$transaction`) que asegura que el usuario OWNER, la finca fundadora (FARM) y la posterior vinculación de las llaves foráneas se realicen de forma completa o se cancelen por completo en caso de cualquier fallo en la red, asegurando consistencia absoluta."),

    // =========================================================================
    // 4. ESPECIFICACIÓN TÉCNICA
    // =========================================================================
    createHeading1("4. ESPECIFICACIÓN TÉCNICA"),
    createBodyParagraph("Las especificaciones de software establecen las reglas de desarrollo y los contratos de comunicación que rigen la interacción entre el cliente frontend y el servidor backend de Brotify."),
    
    createHeading2("4.1. Calidad y Estándares del Código"),
    createBulletPoint("El desarrollo backend se realiza con la sintaxis CommonJS tradicional de Node.js, garantizando compatibilidad inmediata sin transpiladores y modularización de rutas por responsabilidad.", "Arquitectura Modular CommonJS: "),
    createBulletPoint("Las contraseñas de todos los perfiles se encriptan de forma irreversible en base de datos mediante el algoritmo Bcrypt con factor de costo 10 antes de persistirse.", "Seguridad de Contraseñas: "),
    createBulletPoint("Toda ruta sensible requiere un encabezado HTTP de autorización portador de token JWT (Authorization: Bearer <token>) firmado con una clave secreta del servidor de alta entropía. El token codifica el id de usuario, su rol y su farmId activo.", "Autenticación por Tokens JWT: "),
    createBulletPoint("Configuraciones sensibles, puertos de red, secretos JWT y credenciales externas de la API de Google Gemini se administran exclusivamente mediante un archivo local de variables de entorno `.env` no público.", "Aislamiento de Entorno: "),

    createHeading2("4.2. Especificación de la API de Servicios (Endpoints Clave)"),
    createHeading3("4.2.1. Servicios de Autenticación y Cuentas (`/api/auth`)"),
    createBulletPoint("Permite crear cuentas OWNER e inicializar fincas.", "POST /register/owner: "),
    createBulletPoint("Valida códigos de invitación de finca y límites de personal para crear cuentas WORKER.", "POST /register/worker: "),
    createBulletPoint("Autentica credenciales y emite tokens JWT de 24 horas de validez, inyectando la configuración de fincas del dueño.", "POST /login: "),
    createBulletPoint("Para propietarios con plan Productor, permite cambiar de finca activa firmando un nuevo token JWT.", "POST /switch-farm/:id: "),
    createBulletPoint("Vincula a un trabajador a una finca validando que no posea ya otra vinculación activa.", "POST /link-worker-farm: "),
    createBulletPoint("Genera y envía un código numérico temporal de 6 dígitos a la dirección de correo para restablecimiento de claves.", "POST /forgot-password: "),
    createBulletPoint("Reenvía el código numérico controlando que no se superen tres envíos y aplicando un cooldown de 5 minutos al tercero.", "POST /resend-code: "),
    createBulletPoint("Compara el código enviado con el código ingresado por el usuario asegurando que no haya expirado.", "POST /verify-reset-code: "),

    createHeading3("4.2.2. Servicios de Gestión de Fincas (`/api/farm`)"),
    createBulletPoint("Obtiene los detalles estructurales de la finca del propietario autenticado.", "GET /: "),
    createBulletPoint("Permite actualizar la información de precios de mano de obra y límites de alertas de la finca.", "PUT /config: "),
    createBulletPoint("Cambia de plan de suscripción entre Cultivo, Cafetal y Productor.", "PUT /plan: "),
    createBulletPoint("Crea un código de invitación nuevo para trabajadores, validando los límites vigentes del plan.", "POST /codes: "),
    createBulletPoint("Obtiene el listado de sensores físicos enlazados en la finca del propietario.", "GET /sensors: "),
    createBulletPoint("Registra un nuevo sensor IoT físico validando que no se violen las capacidades de almacenamiento del plan activo.", "POST /sensors: "),

    createHeading3("4.2.3. Ingesta de Telemetría y Exportación (`/api/iot`)"),
    createBulletPoint("Ruta pública de ingesta que procesa datos ambientales, ejecuta deduplicación de alertas y las persiste.", "POST /data: "),
    createBulletPoint("Genera un flujo de datos estructurado en formato CSV con el histórico climático filtrado por fechas (Exclusivo plan Cafetal y Productor).", "GET /export/:farmId: "),
    createBulletPoint("Obtiene las últimas 100 mediciones ambientales de la finca para el renderizado de gráficos.", "GET /history/:farmId: "),

    createHeading3("4.2.4. Agro IA y Simulación (`/api/ai`)"),
    createBulletPoint("Analiza los datos climáticos del último día, las últimas actividades e inyecta un prompt agrónomo avanzado a Google Gemini para sugerencias en campo (Límite: 3 consultas mensuales en plan Cultivo).", "POST /recommendation: "),
    createBulletPoint("Evalúa un escenario climático con parámetros definidos a mano mediante Gemini para planificar siembras (Exclusivo plan Cafetal y Productor).", "POST /simulate: "),

    createHeading2("4.3. Vinculación con Especificación de Requisitos de Software (Norma IEEE 830)"),
    createBodyParagraph("Con el objetivo de garantizar la trazabilidad de los requisitos de ingeniería y mantener la modularidad documental, esta sección establece las bases para la integración del documento formal de requisitos bajo el estándar IEEE 830 (SRS - Software Requirements Specification)."),
    
    createBodyParagraph("El documento independiente IEEE 830 que detalla los Requisitos Funcionales (ej. RF53: Gestión de trabajadores, RF79: Multi-fincas, RF80: Límites por plan, RF26: Exportación de datos, etc.) y Requisitos No Funcionales (ej. RNF01: Ingesta de telemetría IoT) debe insertarse íntegramente a continuación de esta sección, o en su defecto, referenciarse formalmente bajo el siguiente esquema de trazabilidad:"),
    
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER }
      },
      rows: [
        new TableRow({
          children: [
            createTableHeaderCell("ID Requisito (IEEE 830)", 30),
            createTableHeaderCell("Módulo del Sistema Brotify", 35),
            createTableHeaderCell("Endpoint / Componente Técnico Asociado", 35)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("RF09 / RF55", 30, true),
            createTableCell("Gestión de Personal", 35),
            createTableCell("POST /api/farm/codes (Generación)", 35)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("RF80", 30, true),
            createTableCell("Control de Capacidad de Planes", 35),
            createTableCell("Middleware de verificación de límites en registro de personal y sensores.", 35)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("RF79", 30, true),
            createTableCell("Consola Multi-finca", 35),
            createTableCell("POST /api/auth/switch-farm/:id (Dueño)", 35)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("RNF01", 30, true),
            createTableCell("Ingesta IoT de Alta Compatibilidad", 35),
            createTableCell("POST /api/iot/data (Procesamiento y alertas)", 35)
          ]
        })
      ]
    }),

    new Paragraph({ spacing: { before: 200 } }),
    createNoteBox("ESPACIO DE INTEGRACIÓN IEEE 830: En caso de requerirse una compilación consolidada del proyecto, el archivo IEEE 830 de Requisitos del Sistema debe anexarse en esta sección para mantener la concordancia formal y la trazabilidad de los módulos técnicos detallados."),

    // =========================================================================
    // 5. ANÁLISIS FINANCIERO (4 TABLAS EN PÁGINAS DIFERENTES)
    // =========================================================================
    createHeading1("5. ANÁLISIS FINANCIERO DEL PROYECTO"),
    createBodyParagraph("El siguiente análisis financiero describe la estructura detallada de inversiones de arranque, gastos recurrentes de operación, los flujos proyectados de ingresos bajo el esquema de suscripción SaaS de Brotify y la estimación cuantitativa del Retorno de Inversión (ROI) para una finca de café estándar en territorio colombiano (Huila). Todo el desglose de costos se presenta formalmente mediante tablas profesionales e independientes."),
    
    // --- CORRECCIÓN DE LA TABLA 1: COSTOS DE ARRANQUE (AJUSTADO POR HARDWARE EXISTENTE) ---
    createHeading2("5.1. Tabla de Costos de Arranque (Inversión Inicial)"),
    createBodyParagraph("Representa el desembolso único de capital requerido para desplegar e instrumentar la infraestructura tecnológica. NOTA: Dado que la finca cafetera ya cuenta con los dispositivos físicos de sensorización IoT preinstalados en el campo, el costo de adquisición de hardware físico es de cero pesos, registrándose únicamente los costos asociados al despliegue lógico de software, la integración de APIs y capacitación:"),
    
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER }
      },
      rows: [
        new TableRow({
          children: [
            createTableHeaderCell("Rubro de Inversión", 40),
            createTableHeaderCell("Descripción Técnica", 40),
            createTableHeaderCell("Costo Total (COP)", 20)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Integración y Calibración de Sensores", 40, true),
            createTableCell("Mano de obra de ingeniería para la vinculación técnica de los microcontroladores preexistentes a la nueva API REST de Brotify, pruebas de envío de telemetría y ajuste de umbrales en caliente.", 40),
            createTableCell("$ 700,000", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Configuración Nube e Infraestructura", 40, true),
            createTableCell("Despliegue y configuración del backend en servidor VPS, inicialización de base de datos Prisma/SQLite de producción, generación de certificados SSL y llaves de Gemini API.", 40),
            createTableCell("$ 800,000", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Capacitación Técnica y Adopción", 40, true),
            createTableCell("Talleres presenciales en campo dirigidos al propietario (Owner) y a los operarios agrícolas (Worker) para el uso óptimo del panel administrativo PWA.", 40),
            createTableCell("$ 500,000", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("TOTAL INVERSIÓN DE ARRANQUE", 40, true, false, true),
            createTableCell("Estructura completa de despliegue lógico de software adaptada a hardware preexistente.", 40, false, false, true),
            createTableCell("$ 2,000,000", 20, true, true, true)
          ]
        })
      ]
    }),

    new Paragraph({ spacing: { before: 200 } }),
    createHeading2("5.2. Tabla de Costos Operativos Mensuales (Sostenimiento)"),
    createBodyParagraph("Detalla las tarifas recurrentes necesarias para garantizar la continuidad y el correcto funcionamiento en línea de la plataforma de telemetría y software:"),
    
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER }
      },
      rows: [
        new TableRow({
          children: [
            createTableHeaderCell("Servicio Operativo", 40),
            createTableHeaderCell("Detalle del Gasto Recurrente", 40),
            createTableHeaderCell("Costo Mensual (COP)", 20)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Alojamiento de Nube (VPS)", 40, true),
            createTableCell("Servidor VPS y Base de Datos con almacenamiento SSD para registros históricos y copias de seguridad automáticas diarias en la nube.", 40),
            createTableCell("$ 120,000", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Cuota API Google Gemini", 40, true),
            createTableCell("Consumo estimado de tokens mensuales por las consultas automatizadas de Agro IA y las simulaciones interactivas del propietario.", 40),
            createTableCell("$ 80,000", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Conectividad IoT Celular", 40, true),
            createTableCell("Plan de datos mensual industrial M2M de cobertura múltiple nacional para el módem 4G LTE de la pasarela LoRaWAN.", 40),
            createTableCell("$ 45,000", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Soporte y Mantenimiento Físico", 40, true),
            createTableCell("Provisión mensual para mantenimiento preventivo, limpieza física de sensores y cambio anual de baterías en campo.", 40),
            createTableCell("$ 100,000", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("TOTAL COSTO OPERATIVO MENSUAL", 40, true, false, true),
            createTableCell("Costo fijo recurrente de operación técnica y analítica de datos en campo.", 40, false, false, true),
            createTableCell("$ 345,000", 20, true, true, true)
          ]
        })
      ]
    }),

    new Paragraph({ spacing: { before: 200 } }),
    createHeading2("5.3. Tabla del Modelo de Ingresos y Planes de Suscripción (SaaS)"),
    createBodyParagraph("Describe la estructura de monetización por niveles de la plataforma SaaS de Brotify, la cual controla dinámicamente las capacidades de los usuarios registrados en el backend:"),
    
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER }
      },
      rows: [
        new TableRow({
          children: [
            createTableHeaderCell("Nivel de Suscripción", 25),
            createTableHeaderCell("Precio Mensual (COP)", 20),
            createTableHeaderCell("Capacidades Técnicas Incluidas", 35),
            createTableHeaderCell("Restricciones del Nivel", 20)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Plan Cultivo (Demo)", 25, true),
            createTableCell("Gratuito ($ 0)", 20, false, true),
            createTableCell("Hasta 2 trabajadores activos, hasta 3 sensores IoT instalados, registro de hasta 150 kg de café recolectado al mes, 3 recomendaciones mensuales Agro IA, historial de variables de 7 días y alertas climáticas básicas.", 35),
            createTableCell("Sin simulación IA, sin exportación de CSV y monounidad (una sola finca).", 20)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Plan Cafetal (Crecimiento)", 25, true),
            createTableCell("$ 49,900 / mes", 20, false, true),
            createTableCell("Hasta 15 trabajadores activos, hasta 10 sensores IoT perimetrales, recolección de café sin límite de peso, consultas y recomendaciones Agro IA ilimitadas, simulación de escenarios climáticos y exportación de datos históricos a CSV.", 35),
            createTableCell("Monounidad (una sola finca).", 20)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Plan Productor (Corporativo)", 25, true),
            createTableCell("$ 99,900 / mes", 20, false, true),
            createTableCell("Trabajadores y sensores ilimitados, administración y conmutación ágil de múltiples fincas desde una sola consola unificada, asistente experto en el mercado de precios del café por IA y soporte técnico prioritario 24/7.", 35),
            createTableCell("Ninguna restricción operativa.", 20)
          ]
        })
      ]
    }),

    new Paragraph({ spacing: { before: 200 } }),
    createHeading2("5.4. Tabla de Retorno de Inversión (ROI) y Beneficio Económico"),
    createBodyParagraph("Proyección detallada para una finca mediana estándar en Huila (aprox. 10 hectáreas) que implementa Brotify para la tecnificación de sus procesos productivos y nómina agraria:"),
    
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
        right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER }
      },
      rows: [
        new TableRow({
          children: [
            createTableHeaderCell("Origen del Ahorro / Beneficio", 35),
            createTableHeaderCell("Explicación y Justificación Agrónoma / Operativa", 45),
            createTableHeaderCell("Beneficio Anual Proyectado", 20)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Mitigación de Pérdida por Plagas", 35, true),
            createTableCell("El monitoreo microclimático IoT predictivo y las alertas tempranas por IA previenen brotes masivos de Broca y Roya, reduciendo la merma física del grano de un 12% promedio a un 3%. Para 15,000 kg anuales, se salvan 1,350 kg de café pergamino.", 45),
            createTableCell("$ 20,250,000 COP", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Optimización de Mano de Obra", 35, true),
            createTableCell("La asignación exacta de tareas mediante la PWA móvil y la validación en tiempo real de recolección previenen ineficiencias horarias y errores en los pesajes manuales tradicionales, optimizando el costo de nómina agrícola en un 15% mensual.", 45),
            createTableCell("$ 8,400,000 COP", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("Ahorro de Tiempo Administrativo", 35, true),
            createTableCell("Automatización de pesaje acumulado, cálculo salarial exacto de finalización de actividades y liquidación transparente del personal mediante software, reduciendo 10 horas de trabajo administrativo de oficina a la semana.", 45),
            createTableCell("$ 1,800,000 COP", 20, false, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("BENEFICIO ECONÓMICO ANUAL TOTAL", 35, true, false, true),
            createTableCell("Suma acumulada de retornos monetarios anuales derivados de la digitalización del cultivo.", 45, false, false, true),
            createTableCell("$ 30,450,000 COP", 20, true, true, true)
          ]
        }),
        new TableRow({
          children: [
            createTableCell("ANÁLISIS DE PUNTO DE EQUILIBRIO", 35, true, false, true),
            createTableCell("Inversión de arranque ajustada: $2,000,000 COP. Costo operativo anual: $4,140,000 COP. Costo total primer año: $6,140,000 COP. Beneficios primer año: $30,450,000 COP. Retorno de Inversión (ROI) primer año: 395.9% (ROI sumamente alto debido a no requerirse gasto en hardware físico).", 45, false, false, true),
            createTableCell("Punto de Equilibrio: 2.4 Meses", 20, true, true, true)
          ]
        })
      ]
    }),

    new Paragraph({ spacing: { before: 200 } }),
    createNoteBox("Este análisis demuestra que la tecnificación a través de Brotify se autofinancia de forma casi inmediata gracias a que la finca cafetera ya posee los sensores e infraestructura de telemetría física (Edge) instalada de antemano. Los costos se concentran únicamente en la habilitación del software SaaS, reduciendo enormemente la barrera de entrada.")
  ];

  // --- SECCIÓN 2: MAIN DOCUMENT ---
  const doc = new Document({
    sections: [
      {
        // Portada sin encabezado ni pie de página
        properties: {
          type: SectionType.NEXT_PAGE
        },
        children: coverPageChildren
      },
      {
        // Documento con encabezado y pie de página en Arial
        properties: {
          type: SectionType.NEXT_PAGE
        },
        headers: {
          default: mainHeader
        },
        footers: {
          default: mainFooter
        },
        children: mainSectionChildren
      }
    ]
  });

  return doc;
}

// --- ESCRIBIR EL ARCHIVO ---

function generate() {
  const doc = buildDocument();
  const outputPath = path.join(__dirname, '..', 'Brotify_Documentacion_Sistema.docx');
  
  console.log("Creando el archivo de Word...");
  Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync(outputPath, buffer);
    console.log(`✓ ¡Éxito! Documentación formal de software de Brotify generada en:\n  ${outputPath}`);
  }).catch((err) => {
    console.error("❌ Error al empaquetar el documento de Word:", err);
  });
}

generate();
