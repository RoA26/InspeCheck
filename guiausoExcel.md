# 📊 Guía Completa de Exportación a Excel en el Proyecto (InspeCheck)

Esta guía documenta la arquitectura, librerías, dependencias, flujo técnico y el paso a paso necesario para implementar y exportar reportes en formato Excel (`.xlsx`) en la aplicación.

---

## 📑 Tabla de Contenidos
1. [Stack Tecnológico y Dependencias](#1-stack-tecnológico-y-dependencias)
2. [Estrategia de Exportación: Enfoque Basado en Plantillas](#2-estrategia-de-exportación-enfoque-basado-en-plantillas)
3. [Estructura del Proyecto y Archivos Clave](#3-estructura-del-proyecto-y-archivos-clave)
4. [Flujo Técnico de Extremo a Extremo (End-to-End)](#4-flujo-técnico-de-extremo-a-extremo-end-to-end)
5. [Paso a Paso para Crear una Nueva Exportación](#5-paso-a-paso-para-crear-una-nueva-exportación)
6. [Técnicas Avanzadas Implementadas](#6-técnicas-avanzadas-implementadas)
   - [Paginación y Clonación Profunda de Hojas](#paginación-y-clonación-profunda-de-hojas)
   - [Mapeo Dinámico de Columnas](#mapeo-dinámico-de-columnas)
   - [Estilos Condicionales (Colores ARGB y Formato)](#estilos-condicionales-colores-argb-y-formato)
   - [Formateo de Fechas en UTC](#formateo-de-fechas-en-utc)
7. [Buenas Prácticas y Resolución de Errores Comunes](#7-buenas-prácticas-y-resolución-de-errores-comunes)

---

## 1. Stack Tecnológico y Dependencias

Para la manipulación y generación de archivos Excel se utiliza:

* **Librería Principal:** [`exceljs`](https://github.com/exceljs/exceljs) (`^4.4.0`)
  * Permite leer, manipular estilos, fusionar celdas, clonar hojas, configurar impresión y escribir buffers binarios en formato XLSX.
* **ORM:** [`@prisma/client`](prisma/schema.prisma) para consultar la base de datos PostgreSQL.
* **Framework:** Next.js 16+ (App Router con Route Handlers / API Routes).
* **Módulos Nativos de Node.js:** `fs` y `path` para ubicar y validar la existencia de las plantillas en el servidor.

---

## 2. Estrategia de Exportación: Enfoque Basado en Plantillas

En lugar de construir el diseño del Excel desde cero mediante código (lo cual es tedioso y difícil de mantener para formatos corporativos o membretados oficiales), el proyecto utiliza un **enfoque basado en plantillas fijas (`.xlsx`)**:

1. Se diseña la plantilla en Microsoft Excel con el membrete, logos, bordes, tipografías y anchos de columna oficiales.
2. La plantilla se guarda en la carpeta [`/templates`](templates).
3. El backend lee la plantilla en memoria mediante `ExcelJS.Workbook.readFile()`.
4. Se inyectan los valores en las celdas correspondientes (por coordenadas como `C3`, `A6`, `row.getCell('A')`, etc.).
5. Se aplica la lógica de paginación o color condicional según los datos.
6. Se genera un buffer en memoria (`workbook.xlsx.writeBuffer()`) y se envía al navegador como una descarga binaria.

**Excepción: la hoja de vida.** Su estructura (secciones, ítems, mediciones y fallas) depende de la plantilla configurada para cada tipo de equipo, así que no puede vivir en celdas fijas. Su Excel se genera desde cero con ExcelJS (`addWorksheet`, `addRow`, `mergeCells`) usando los colores de la marca: una hoja con el registro elegido y otra con el historial del equipo.

---

## 3. Estructura del Proyecto y Archivos Clave

```
my-app/
├── templates/                                # 📁 Plantillas Excel base oficiales
│   └── formato_inspeccion.xlsx               # Plantilla para checklist diario
├── lib/
│   ├── prisma.ts                             # Cliente singleton de base de datos
│   ├── generarExcelJornada.ts                # Helper modular para armar el workbook
│   └── hoja-vida-db.ts                       # Carga de plantilla y registros de hoja de vida
├── app/
│   ├── api/
│   │   ├── reportes/inspeccion/[id]/excel/
│   │   │   └── route.ts                      # Route Handler HTTP GET (Exportación Jornada)
│   │   └── equipos/hojaVida/excel/
│   │       └── route.ts                      # GET ?equipoId=&registroId= (Hoja de Vida, generada sin plantilla)
│   └── components/
│       ├── reportes/
│       │   └── Impresion.tsx                 # Botón y trigger de descarga en el frontend
│       └── equipo/
│           └── hojaVida.tsx                  # Botón y trigger para Hoja de Vida
```

---

## 4. Flujo Técnico de Extremo a Extremo (End-to-End)

```mermaid
sequenceDiagram
    autonumber
    actor Usuario as 👤 Usuario (Navegador)
    participant Componente as ⚛️ Frontend (React / Client Component)
    participant API as 🚀 Next.js API Route (/api/.../excel)
    participant DB as 🗄️ Base de Datos (Prisma)
    participant FS as 📄 Plantilla (.xlsx en /templates)
    participant ExcelJS as 📊 Motor ExcelJS

    Usuario->>Componente: Clic en "Exportar Excel"
    Componente->>API: fetch('/api/reportes/inspeccion/123/excel')
    API->>DB: Consulta datos (jornada, inspecciones, equipos, respuestas)
    DB-->>API: Retorna registros
    API->>FS: Verifica y lee plantilla (readFile)
    FS-->>ExcelJS: Carga Workbook
    API->>ExcelJS: Rellena celdas, aplica colores, pagina y clona hojas
    ExcelJS->>API: Genera binario (writeBuffer)
    API-->>Componente: Response con ArrayBuffer + Headers de descarga
    Componente->>Componente: Crea Blob y ObjectURL (URL.createObjectURL)
    Componente->>Usuario: Dispara descarga automática del archivo .xlsx
```

---

## 5. Paso a Paso para Crear una Nueva Exportación

### Paso 1: Crear y ubicar la plantilla
Guarda tu archivo de plantilla en `templates/mi_reporte.xlsx`.

### Paso 2: Crear el Route Handler (Backend)
Crea tu endpoint en `app/api/mi-reporte/[id]/excel/route.ts`:

```typescript
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import ExcelJS from "exceljs";
import path from "path";
import fs from "fs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const { id } = await params;
    const registroId = Number(id);

    // 1. Consultar los datos
    const data = await prisma.miModelo.findUnique({
      where: { id: registroId },
    });

    if (!data) {
      return NextResponse.json({ message: "No encontrado" }, { status: 404 });
    }

    // 2. Cargar plantilla
    const templatePath = path.join(process.cwd(), "templates", "mi_reporte.xlsx");
    if (!fs.existsSync(templatePath)) {
      return NextResponse.json({ message: "Plantilla no encontrada" }, { status: 500 });
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    const sheet = workbook.worksheets[0];

    // 3. Escribir valores en celdas
    sheet.getCell("B3").value = data.nombre;
    sheet.getCell("D3").value = new Date(data.fecha).toLocaleDateString("es-CO");

    // 4. Generar el buffer binario
    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `Reporte_${data.id}.xlsx`;

    // 5. Retornar respuesta HTTP con headers de descarga
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al exportar: " + error.message },
      { status: 500 }
    );
  }
}
```

### Paso 3: Consumir y descargar en el Frontend (React)
En tu componente cliente (`"use client"`):

```tsx
const descargarExcel = async (id: number) => {
  try {
    const res = await fetch(`/api/mi-reporte/${id}/excel`);
    if (!res.ok) throw new Error("Error al generar el archivo Excel");

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement("a");
    link.href = url;
    link.download = `Reporte_${id}.xlsx`;
    document.body.appendChild(link);
    link.click();
    
    // Limpieza
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error: any) {
    alert(error.message);
  }
};
```

---

## 6. Técnicas Avanzadas Implementadas

### Paginación y Clonación Profunda de Hojas
Cuando un reporte tiene más filas de las que caben en una página de la plantilla (por ejemplo, más de 17 equipos por hoja), se clona la hoja base preservando:
1. **Dimensiones de vista y configuración de página** (`views`, `properties`, `pageSetup`).
2. **Alturas exactas de cada fila** (`row.height`).
3. **Celdas combinadas (Merges)** (`baseSheet.model.merges`).
4. **Anchos de columna** (`col.width`).
5. **Copia profunda de estilos** (`JSON.parse(JSON.stringify(cell.style))`) para evitar mutaciones compartidas entre celdas.

```typescript
const sheet = workbook.addWorksheet(`Parte ${p + 1}`);

sheet.views = baseSheet.views;
sheet.properties = baseSheet.properties;
sheet.pageSetup = baseSheet.pageSetup;

// Copiar filas y estilos
baseSheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
  const newRow = sheet.getRow(rowNumber);
  if (row.height !== undefined) newRow.height = row.height;

  row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    const newCell = newRow.getCell(colNumber);
    newCell.value = cell.value;
    if (cell.style) {
      newCell.style = JSON.parse(JSON.stringify(cell.style));
    }
  });
});

// Copiar combinaciones de celdas
if (baseSheet.model.merges) {
  baseSheet.model.merges.forEach((merge) => {
    sheet.mergeCells(merge);
  });
}

// Copiar anchos de columnas
baseSheet.columns.forEach((col, idx) => {
  if (col) {
    const targetCol = sheet.getColumn(idx + 1);
    if (col.width !== undefined) targetCol.width = col.width;
  }
});
```
Al finalizar, se elimina la hoja base plantilla con `workbook.removeWorksheet("Checklist Diario")` para que solo se exporten las páginas con datos.

---

### Mapeo Dinámico de Columnas
Para items de checklist configurables en base de datos, cada item tiene una relación `columnMapping` que especifica a qué columna de Excel corresponde (ej: `"C"`, `"D"`, `"E"`, etc.):

```typescript
insp.respuestas.forEach((resp) => {
  const colLetter = resp.item.columnMapping?.column;
  if (colLetter) {
    const cell = row.getCell(colLetter);
    let val = resp.estado.toUpperCase();
    if (val === "CHULO") val = "✓";
    else if (val === "MALO") val = "MAL";
    cell.value = val;
  }
});
```

---

### Estilos Condicionales (Colores ARGB y Formato)
ExcelJS requiere formatos de color en **ARGB hexadecimal** (Alpha, Red, Green, Blue):

| Estado / Tipo | Color ARGB | Hexadecimal Web | Uso |
|---|---|---|---|
| **Falla / Defectuoso** | `FFFEE2E2` / `FEE2E2` | `#FEE2E2` (Rojo claro) | Resalta anomalías |
| **Bueno / Válido** | `FFDCFCE7` / `DCFCE7` | `#DCFCE7` (Verde claro) | Resalta cumplimiento |
| **No Aplica (N/A)** | `FFF4F4F5` / `F4F4F5` | `#F4F4F5` (Gris claro) | Sin evaluación |

**Ejemplo de aplicación de relleno y centrado:**
```typescript
cell.fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "DCFCE7" }, // Verde claro
};
cell.alignment = { vertical: "middle", horizontal: "center" };
```

---

### Formateo de Fechas en UTC
Para evitar desajustes de 1 día provocados por la zona horaria del servidor o del cliente, las fechas de Prisma/PostgreSQL se formatean extrayendo componentes UTC:

```typescript
const d = new Date(registro.fecha);
const day = String(d.getUTCDate()).padStart(2, "0");
const month = String(d.getUTCMonth() + 1).padStart(2, "0");
const year = d.getUTCFullYear();
const fechaFormateada = `${day}/${month}/${year}`;
```

---

## 7. Buenas Prácticas y Resolución de Errores Comunes

| Situación / Problema | Causa | Solución |
|---|---|---|
| **El archivo descargado está dañado** | Retornar `JSON` por error o no enviar el tipo MIME correcto. | Usar `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` y retornar `buffer` directamente. |
| **Nombre con tildes o espacios se corta** | Codificación inadecuada en `Content-Disposition`. | Usar `filename*=UTF-8''${encodeURIComponent(filename)}`. |
| **Al cambiar el estilo de una celda se modifican otras** | En ExcelJS, las celdas clonadas comparten referencia de estilo. | Clonar el objeto de estilo con `JSON.parse(JSON.stringify(cell.style))`. |
| **Plantilla no encontrada en producción** | Rutas relativas que cambian según el entorno de ejecución. | Utilizar siempre `path.join(process.cwd(), "templates", "archivo.xlsx")`. |
| **Filas vacías retienen datos de la plantilla** | La plantilla traía datos de muestra. | Limpiar los rangos de datos iterando antes de rellenar (`row.getCell("A").value = ""`, `cell.fill = undefined`). |

---

## 📌 Resumen Rápido de Comandos

* **Instalar ExcelJS:**
  ```bash
  npm install exceljs
  ```
* **Ruta de plantillas:** `templates/`
* **MIME Type Oficial:** `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
