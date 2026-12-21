/**
 * Semilla de despieces (solo la usa prisma/seed.ts).
 *
 * Es el despiece que antes vivía aquí y se calibraba sobre public/diagramas.
 * El seed lo carga en un modelo con ese nombre que aún no tenga planos: crea
 * las piezas que falten (por número de ítem) y un globo por pieza. La imagen
 * no viene en el repo: el plano apunta a uploads/legado/ y, si el archivo no
 * está, se vuelve a subir desde Configuración › Tipos de equipo › Despiece.
 */

export type PiezaSemilla = { item: number; nombre: string; codigoParte: string; x: number; y: number };

export type DespieceSemilla = {
  modeloNombre: string;
  plano: { nombre: string; archivo: string; mime: string; ancho: number; alto: number };
  piezas: PiezaSemilla[];
};

export const DESPIECES_SEMILLA: DespieceSemilla[] = [
  {
    modeloNombre: "DESTROY",
    plano: { nombre: "Vista 1", archivo: "legado/destroyerDespiece.png", mime: "image/png", ancho: 802, alto: 1961 },
    piezas: [
      { item: 1, nombre: "TAPA VÁLVULA DESTROYER", codigoParte: "2CAR-TPA-DES-AL", x: 67.5, y: 42.4 },
      { item: 2, nombre: "COJINETE DE BRONCE", codigoParte: "2CAR-BU-DES-BRO", x: 49.5, y: 36.3 },
      { item: 3, nombre: "RESORTE DE VÁLVULA DE ESCAPE", codigoParte: "2CAR-MO-VED-A", x: 47.7, y: 31.9 },
      { item: 4, nombre: "PISTÓN VÁLVULA DE ESCAPE", codigoParte: "2CAR-PT-VED-AL", x: 49.9, y: 29.5 },
      { item: 5, nombre: "DIAFRÁGMA VALVULA DE ESCAPE", codigoParte: "2CAR-DER-DES-PU", x: 50.1, y: 27 },
      { item: 6, nombre: "ÉMBOLO VALVULA D ESCAPE", codigoParte: "2CAR-EV-VED-ALT", x: 48.5, y: 51.6 },
      { item: 7, nombre: "ARANDELA DE PRESIÓN DE 1/4\"", codigoParte: "5FIX-AR-P-1/4-AG", x: 47.5, y: 25.8 },
      { item: 8, nombre: "TORNILLO GALVANIZADO DE 1/4\" x 7/8\"", codigoParte: "5FIX-PF-SX-1/4X7/8-AG", x: 49, y: 24.2 },
      { item: 9, nombre: "EMBOLO DE DISPARO MANUAL", codigoParte: "2CAR-ED-VED-AL", x: 49, y: 19.2 },
      { item: 10, nombre: "ANILLO “O”RING TAPA VÁLVULA ESCAPE", codigoParte: "5VE-AO-VED-2.86X1.03-BO", x: 49.1, y: 21.6 },
      { item: 11, nombre: "TAPA VÁLVULA DE ESCAPE", codigoParte: "2CAR-TER-DES-AL", x: 54.6, y: 14.3 },
      { item: 12, nombre: "ANILLO “O”RING EMBOLO VALVULA DE ESCAPE", codigoParte: "5VE-AO-VED-0.48X0.13-BO", x: 49.1, y: 17 },
      { item: 13, nombre: "PALANCA DE DISPARO MANUAL", codigoParte: "12CAR-EDVED-AL", x: 52.6, y: 11.9 },
      { item: 14, nombre: "PIN PASADOR", codigoParte: "5FIX-PIL1/4X1.1/4", x: 49.9, y: 3.1 },
      { item: 15, nombre: "SEGURO DEL PASADOR", codigoParte: "2CAR-PIS-VED-A", x: 50.7, y: 5.3 },
      { item: 16, nombre: "TORNILLO TAPA VÁLVULA DE ESCAPE", codigoParte: "5FIX-PF-SX-1/4X1-AG", x: 43.2, y: 9.7 },
      { item: 17, nombre: "AMORTIGUADOR DE IMPACTO VÁLVULA", codigoParte: "2CAR-APD-DES-BO", x: 48.7, y: 61.3 },
      { item: 18, nombre: "ANILLO DE IMPACTO RESORTE", codigoParte: "2CAR-AIM-DES-BO", x: 49.1, y: 64.8 },
      { item: 19, nombre: "RESORTE PISTÓN", codigoParte: "2CAR-MO-DES-BO", x: 49.9, y: 69.6 },
      { item: 20, nombre: "PISTÓN", codigoParte: "2CAR-PT-DES-AL", x: 51.5, y: 78 },
      { item: 21, nombre: "ANILLO “O”RING TAPA VALVULA DESTROYER", codigoParte: "5VE-AO-VED-6.73X0.09-BO", x: 42.4, y: 49.8 },
      { item: 22, nombre: "ASIENTO DEL PISTÓN", codigoParte: "2CAR-SED-DES-AL", x: 35.2, y: 86.1 },
      { item: 23, nombre: "SILENCIADOR", codigoParte: "2CAR-ABAF-DES-AL", x: 65, y: 34 },
      { item: 24, nombre: "FIJADOR DE TAPA DE 3/8\"", codigoParte: "5FE-TP-SX-3/8-G", x: 47.7, y: 40.4 },
      { item: 25, nombre: "ANILLO “O”RING DE SELLADO ASIENTO DE TUBO", codigoParte: "5VE-AO-VED-4.5X0.27-BO", x: 46, y: 97.5 },
      { item: 26, nombre: "ANILLO “O”RING DE SELLADO ASIENTO PISTÓN", codigoParte: "5VE-AO-VED-7.48X0.1-BO", x: 57.9, y: 95.2 },
    ],
  },
];
