export interface PiezaDespiece {
  id: number;
  descripcion: string;
  noParte: string;
  x: number; // Porcentaje X (0-100)
  y: number; // Porcentaje Y (0-100)
  polygon?: [number, number][]; // 4 puntos en porcentaje: [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]
  polygons?: [number, number][][]; // Múltiples zonas de 4 lados para piezas compuestas (ej. varios tornillos)
}

export interface VistaDespiece {
  id: string;
  nombre: string;
  imagen: string;
  piezas?: PiezaDespiece[];
}

export interface ModeloDespiece {
  id: string; // clave del diagrama, se guarda en DespieceCoordenadas.clave
  nombre: string;
  modeloNombre?: string; // nombre del registro en Modelos al que corresponde el diagrama
  subtitulo?: string;
  imagen: string;
  imagenes?: string[]; // Múltiples ángulos/fotos del mismo equipo
  vistas?: VistaDespiece[]; // Vistas nombradas del mismo equipo
  piezas: PiezaDespiece[];
}

export const PIEZAS_DESTROYER: PiezaDespiece[] = [
  {
    "id": 1,
    "descripcion": "TAPA VÁLVULA DESTROYER",
    "noParte": "2CAR-TPA-DES-AL",
    "x": 67.5,
    "y": 42.4,
    "polygon": [
      [
        29.7,
        39.7
      ],
      [
        29.1,
        43.9
      ],
      [
        69.6,
        43.9
      ],
      [
        68.9,
        39.6
      ]
    ],
    "polygons": [
      [
        [
          29.7,
          39.7
        ],
        [
          68.9,
          39.6
        ],
        [
          69.6,
          43.9
        ],
        [
          29.1,
          43.9
        ]
      ]
    ]
  },
  {
    "id": 2,
    "descripcion": "COJINETE DE BRONCE",
    "noParte": "2CAR-BU-DES-BRO",
    "x": 49.5,
    "y": 36.3,
    "polygon": [
      [
        47.8,
        35.6
      ],
      [
        51.1,
        35.7
      ],
      [
        47.6,
        37.6
      ],
      [
        51.2,
        37.7
      ]
    ],
    "polygons": [
      [
        [
          47.8,
          35.6
        ],
        [
          51.1,
          35.7
        ],
        [
          51.2,
          37.7
        ],
        [
          47.6,
          37.6
        ]
      ]
    ]
  },
  {
    "id": 3,
    "descripcion": "RESORTE DE VÁLVULA DE ESCAPE",
    "noParte": "2CAR-MO-VED-A",
    "x": 47.7,
    "y": 31.9,
    "polygon": [
      [
        45,
        31.4
      ],
      [
        44.9,
        34.5
      ],
      [
        53.8,
        31.4
      ],
      [
        53.9,
        34.6
      ]
    ],
    "polygons": [
      [
        [
          45,
          31.4
        ],
        [
          53.8,
          31.4
        ],
        [
          53.9,
          34.6
        ],
        [
          44.9,
          34.5
        ]
      ]
    ]
  },
  {
    "id": 4,
    "descripcion": "PISTÓN VÁLVULA DE ESCAPE",
    "noParte": "2CAR-PT-VED-AL",
    "x": 49.9,
    "y": 29.5,
    "polygon": [
      [
        43.8,
        29.2
      ],
      [
        43.8,
        30.1
      ],
      [
        55.2,
        29.2
      ],
      [
        55.2,
        30.1
      ]
    ],
    "polygons": [
      [
        [
          43.8,
          29.2
        ],
        [
          55.2,
          29.2
        ],
        [
          55.2,
          30.1
        ],
        [
          43.8,
          30.1
        ]
      ]
    ]
  },
  {
    "id": 5,
    "descripcion": "DIAFRÁGMA VALVULA DE ESCAPE",
    "noParte": "2CAR-DER-DES-PU",
    "x": 50.1,
    "y": 27,
    "polygon": [
      [
        43.4,
        27.2
      ],
      [
        55.1,
        27.2
      ],
      [
        55.3,
        28
      ],
      [
        43.4,
        28
      ]
    ],
    "polygons": [
      [
        [
          43.4,
          27.2
        ],
        [
          55.1,
          27.2
        ],
        [
          55.3,
          28
        ],
        [
          43.4,
          28
        ]
      ]
    ]
  },
  {
    "id": 6,
    "descripcion": "ÉMBOLO VALVULA D ESCAPE",
    "noParte": "2CAR-EV-VED-ALT",
    "x": 48.5,
    "y": 51.6,
    "polygon": [
      [
        48,
        51.4
      ],
      [
        50.4,
        51.5
      ],
      [
        52.9,
        58.4
      ],
      [
        45.8,
        58.4
      ]
    ],
    "polygons": [
      [
        [
          48,
          51.4
        ],
        [
          50.4,
          51.5
        ],
        [
          52.9,
          58.4
        ],
        [
          45.8,
          58.4
        ]
      ]
    ]
  },
  {
    "id": 7,
    "descripcion": "ARANDELA DE PRESIÓN DE 1/4\"",
    "noParte": "5FIX-AR-P-1/4-AG",
    "x": 47.5,
    "y": 25.8,
    "polygon": [
      [
        31.9,
        42.5
      ],
      [
        34.9,
        42.5
      ],
      [
        34.9,
        42.2
      ],
      [
        31.9,
        42.2
      ]
    ],
    "polygons": [
      [
        [
          31.9,
          42.2
        ],
        [
          34.9,
          42.2
        ],
        [
          34.9,
          42.5
        ],
        [
          31.9,
          42.5
        ]
      ]
    ]
  },
  {
    "id": 8,
    "descripcion": "TORNILLO GALVANIZADO DE 1/4\" x 7/8\"",
    "noParte": "5FIX-PF-SX-1/4X7/8-AG",
    "x": 49,
    "y": 24.2,
    "polygon": [
      [
        33,
        41.1
      ],
      [
        34.1,
        41.1
      ],
      [
        32.2,
        38.9
      ],
      [
        34.7,
        38.9
      ]
    ],
    "polygons": [
      [
        [
          32.2,
          38.9
        ],
        [
          34.7,
          38.9
        ],
        [
          34.1,
          41.1
        ],
        [
          33,
          41.1
        ]
      ]
    ]
  },
  {
    "id": 9,
    "descripcion": "EMBOLO DE DISPARO MANUAL",
    "noParte": "2CAR-ED-VED-AL",
    "x": 49,
    "y": 19.2,
    "polygon": [
      [
        48.1,
        18.2
      ],
      [
        50.6,
        18.1
      ],
      [
        51.1,
        21
      ],
      [
        47.7,
        20.9
      ]
    ],
    "polygons": [
      [
        [
          48.1,
          18.2
        ],
        [
          50.6,
          18.1
        ],
        [
          51.1,
          21
        ],
        [
          47.7,
          20.9
        ]
      ]
    ]
  },
  {
    "id": 10,
    "descripcion": "ANILLO “O”RING TAPA VÁLVULA ESCAPE",
    "noParte": "5VE-AO-VED-2.86X1.03-BO",
    "x": 49.1,
    "y": 21.6,
    "polygon": [
      [
        42.2,
        22.1
      ],
      [
        56.7,
        22
      ],
      [
        56.7,
        21.8
      ],
      [
        42.3,
        21.8
      ]
    ],
    "polygons": [
      [
        [
          42.3,
          21.8
        ],
        [
          56.7,
          21.8
        ],
        [
          56.7,
          22
        ],
        [
          42.2,
          22.1
        ]
      ]
    ]
  },
  {
    "id": 11,
    "descripcion": "TAPA VÁLVULA DE ESCAPE",
    "noParte": "2CAR-TER-DES-AL",
    "x": 54.6,
    "y": 14.3,
    "polygon": [
      [
        40.3,
        15.6
      ],
      [
        58.7,
        15.7
      ],
      [
        40.6,
        14.5
      ],
      [
        58.7,
        14.3
      ]
    ],
    "polygons": [
      [
        [
          40.6,
          14.5
        ],
        [
          58.7,
          14.3
        ],
        [
          58.7,
          15.7
        ],
        [
          40.3,
          15.6
        ]
      ]
    ]
  },
  {
    "id": 12,
    "descripcion": "ANILLO “O”RING EMBOLO VALVULA DE ESCAPE",
    "noParte": "5VE-AO-VED-0.48X0.13-BO",
    "x": 49.1,
    "y": 17,
    "polygon": [
      [
        47.7,
        17.1
      ],
      [
        51.2,
        17.1
      ],
      [
        50.8,
        16.8
      ],
      [
        47.9,
        16.7
      ]
    ],
    "polygons": [
      [
        [
          47.9,
          16.7
        ],
        [
          50.8,
          16.8
        ],
        [
          51.2,
          17.1
        ],
        [
          47.7,
          17.1
        ]
      ]
    ]
  },
  {
    "id": 13,
    "descripcion": "PALANCA DE DISPARO MANUAL",
    "noParte": "12CAR-EDVED-AL",
    "x": 52.6,
    "y": 11.9,
    "polygon": [
      [
        55.5,
        12.9
      ],
      [
        46.4,
        12.8
      ],
      [
        55.1,
        11.8
      ],
      [
        46.8,
        11.8
      ]
    ],
    "polygons": [
      [
        [
          46.8,
          11.8
        ],
        [
          55.1,
          11.8
        ],
        [
          55.5,
          12.9
        ],
        [
          46.4,
          12.8
        ]
      ]
    ]
  },
  {
    "id": 14,
    "descripcion": "PIN PASADOR",
    "noParte": "5FIX-PIL1/4X1.1/4",
    "x": 49.9,
    "y": 3.1,
    "polygon": [
      [
        47.6,
        3.7
      ],
      [
        53.2,
        3.7
      ],
      [
        53.1,
        3.1
      ],
      [
        47.5,
        3.1
      ]
    ],
    "polygons": [
      [
        [
          47.5,
          3.1
        ],
        [
          53.1,
          3.1
        ],
        [
          53.2,
          3.7
        ],
        [
          47.6,
          3.7
        ]
      ]
    ]
  },
  {
    "id": 15,
    "descripcion": "SEGURO DEL PASADOR",
    "noParte": "2CAR-PIS-VED-A",
    "x": 50.7,
    "y": 5.3,
    "polygon": [
      [
        45.6,
        5.3
      ],
      [
        45.6,
        5.9
      ],
      [
        56.6,
        6.7
      ],
      [
        56.7,
        4.6
      ]
    ],
    "polygons": [
      [
        [
          45.6,
          5.3
        ],
        [
          45.6,
          5.9
        ],
        [
          56.6,
          6.7
        ],
        [
          56.7,
          4.6
        ]
      ]
    ]
  },
  {
    "id": 16,
    "descripcion": "TORNILLO TAPA VÁLVULA DE ESCAPE",
    "noParte": "5FIX-PF-SX-1/4X1-AG",
    "x": 43.2,
    "y": 9.7,
    "polygon": [
      [
        41.2,
        8.8
      ],
      [
        58.2,
        8.7
      ],
      [
        57.9,
        11.1
      ],
      [
        41.5,
        11.2
      ]
    ],
    "polygons": [
      [
        [
          41.2,
          8.8
        ],
        [
          58.2,
          8.7
        ],
        [
          57.9,
          11.1
        ],
        [
          41.5,
          11.2
        ]
      ]
    ]
  },
  {
    "id": 17,
    "descripcion": "AMORTIGUADOR DE IMPACTO VÁLVULA",
    "noParte": "2CAR-APD-DES-BO",
    "x": 48.7,
    "y": 61.3,
    "polygon": [
      [
        41.2,
        60.3
      ],
      [
        41.5,
        62.7
      ],
      [
        57.9,
        60.6
      ],
      [
        57.8,
        62.8
      ]
    ],
    "polygons": [
      [
        [
          41.2,
          60.3
        ],
        [
          57.9,
          60.6
        ],
        [
          57.8,
          62.8
        ],
        [
          41.5,
          62.7
        ]
      ]
    ]
  },
  {
    "id": 18,
    "descripcion": "ANILLO DE IMPACTO RESORTE",
    "noParte": "2CAR-AIM-DES-BO",
    "x": 49.1,
    "y": 64.8,
    "polygon": [
      [
        35.8,
        64.6
      ],
      [
        63,
        64.6
      ],
      [
        35.8,
        65.5
      ],
      [
        63,
        65.6
      ]
    ],
    "polygons": [
      [
        [
          35.8,
          64.6
        ],
        [
          63,
          64.6
        ],
        [
          63,
          65.6
        ],
        [
          35.8,
          65.5
        ]
      ]
    ]
  },
  {
    "id": 19,
    "descripcion": "RESORTE PISTÓN",
    "noParte": "2CAR-MO-DES-BO",
    "x": 49.9,
    "y": 69.6,
    "polygon": [
      [
        36.6,
        66.9
      ],
      [
        36.6,
        71.9
      ],
      [
        62.6,
        67.1
      ],
      [
        62.4,
        72
      ]
    ],
    "polygons": [
      [
        [
          36.6,
          66.9
        ],
        [
          62.6,
          67.1
        ],
        [
          62.4,
          72
        ],
        [
          36.6,
          71.9
        ]
      ]
    ]
  },
  {
    "id": 20,
    "descripcion": "PISTÓN",
    "noParte": "2CAR-PT-DES-AL",
    "x": 51.5,
    "y": 78,
    "polygon": [
      [
        34.2,
        76.8
      ],
      [
        34.4,
        80.3
      ],
      [
        64,
        76.7
      ],
      [
        64.2,
        80.6
      ]
    ],
    "polygons": [
      [
        [
          34.2,
          76.8
        ],
        [
          64,
          76.7
        ],
        [
          64.2,
          80.6
        ],
        [
          34.4,
          80.3
        ]
      ]
    ]
  },
  {
    "id": 21,
    "descripcion": "ANILLO “O”RING TAPA VALVULA DESTROYER",
    "noParte": "5VE-AO-VED-6.73X0.09-BO",
    "x": 42.4,
    "y": 49.8,
    "polygon": [
      [
        33.4,
        49.9
      ],
      [
        33.4,
        50.5
      ],
      [
        65.4,
        49.7
      ],
      [
        65.6,
        50.6
      ]
    ],
    "polygons": [
      [
        [
          33.4,
          49.9
        ],
        [
          65.4,
          49.7
        ],
        [
          65.6,
          50.6
        ],
        [
          33.4,
          50.5
        ]
      ]
    ]
  },
  {
    "id": 22,
    "descripcion": "ASIENTO DEL PISTÓN",
    "noParte": "2CAR-SED-DES-AL",
    "x": 35.2,
    "y": 86.1,
    "polygon": [
      [
        33,
        83.7
      ],
      [
        66.4,
        84
      ],
      [
        66.4,
        89.6
      ],
      [
        32.8,
        89.4
      ]
    ],
    "polygons": [
      [
        [
          33,
          83.7
        ],
        [
          66.4,
          84
        ],
        [
          66.4,
          89.6
        ],
        [
          32.8,
          89.4
        ]
      ]
    ]
  },
  {
    "id": 23,
    "descripcion": "SILENCIADOR",
    "noParte": "2CAR-ABAF-DES-AL",
    "x": 65,
    "y": 34,
    "polygon": [
      [
        61.9,
        32.2
      ],
      [
        71.3,
        32.8
      ],
      [
        67.3,
        38.3
      ],
      [
        62.1,
        38.1
      ]
    ],
    "polygons": [
      [
        [
          61.9,
          32.2
        ],
        [
          71.3,
          32.8
        ],
        [
          67.3,
          38.3
        ],
        [
          62.1,
          38.1
        ]
      ],
      [
        [
          30.9,
          31.8
        ],
        [
          41.5,
          32.1
        ],
        [
          36.8,
          38.2
        ],
        [
          31.5,
          38.4
        ]
      ]
    ]
  },
  {
    "id": 24,
    "descripcion": "FIJADOR DE TAPA DE 3/8\"",
    "noParte": "5FE-TP-SX-3/8-G",
    "x": 47.7,
    "y": 40.4,
    "polygon": [
      [
        50.9,
        41.7
      ],
      [
        48,
        41.7
      ],
      [
        50.8,
        40.7
      ],
      [
        48,
        40.7
      ]
    ],
    "polygons": [
      [
        [
          48,
          40.7
        ],
        [
          50.8,
          40.7
        ],
        [
          50.9,
          41.7
        ],
        [
          48,
          41.7
        ]
      ]
    ]
  },
  {
    "id": 25,
    "descripcion": "ANILLO “O”RING DE SELLADO ASIENTO DE TUBO",
    "noParte": "5VE-AO-VED-4.5X0.27-BO",
    "x": 46,
    "y": 97.5,
    "polygon": [
      [
        38.4,
        98.8
      ],
      [
        61.4,
        99
      ],
      [
        61.1,
        96.7
      ],
      [
        38.4,
        96.7
      ]
    ],
    "polygons": [
      [
        [
          38.4,
          96.7
        ],
        [
          61.1,
          96.7
        ],
        [
          61.4,
          99
        ],
        [
          38.4,
          98.8
        ]
      ]
    ]
  },
  {
    "id": 26,
    "descripcion": "ANILLO “O”RING DE SELLADO ASIENTO PISTÓN",
    "noParte": "5VE-AO-VED-7.48X0.1-BO",
    "x": 57.9,
    "y": 95.2,
    "polygon": [
      [
        31.7,
        95.7
      ],
      [
        67.3,
        95.7
      ],
      [
        67.5,
        95
      ],
      [
        31.5,
        95
      ]
    ],
    "polygons": [
      [
        [
          31.5,
          95
        ],
        [
          67.5,
          95
        ],
        [
          67.3,
          95.7
        ],
        [
          31.7,
          95.7
        ]
      ]
    ]
  }
];

export const PIEZAS_DESTROYER_VISTA2: PiezaDespiece[] = PIEZAS_DESTROYER.map((p, idx) => {
  // Despiece de ejemplo visiblemente diferente para la Vista 2
  const col = idx % 3;
  const row = Math.floor(idx / 3);
  const newX = parseFloat((25 + col * 25).toFixed(1));
  const newY = parseFloat((10 + row * 9).toFixed(1));

  return {
    ...p,
    x: newX,
    y: newY,
    polygon: [
      [parseFloat((newX - 8).toFixed(1)), parseFloat((newY - 3).toFixed(1))],
      [parseFloat((newX + 8).toFixed(1)), parseFloat((newY - 3).toFixed(1))],
      [parseFloat((newX + 8).toFixed(1)), parseFloat((newY + 3).toFixed(1))],
      [parseFloat((newX - 8).toFixed(1)), parseFloat((newY + 3).toFixed(1))],
    ],
    polygons: [
      [
        [parseFloat((newX - 8).toFixed(1)), parseFloat((newY - 3).toFixed(1))],
        [parseFloat((newX + 8).toFixed(1)), parseFloat((newY - 3).toFixed(1))],
        [parseFloat((newX + 8).toFixed(1)), parseFloat((newY + 3).toFixed(1))],
        [parseFloat((newX - 8).toFixed(1)), parseFloat((newY + 3).toFixed(1))],
      ]
    ]
  };
});

export const PIEZAS_XHV: PiezaDespiece[] = [];

export const DIAGRAMAS_DESPIECE: Record<string, ModeloDespiece> = {
  destroyer: {
    id: 'destroyer',
    nombre: 'Destroyer',
    modeloNombre: 'DESTROY',
    subtitulo: 'Diagrama de despiece interactivo y catálogo de repuestos del modelo Destroyer.',
    imagen: '/diagramas/destroyerDespiece.png',
    piezas: PIEZAS_DESTROYER,
    vistas: [
      {
        id: 'vista1',
        nombre: 'Vista 1 (Despiece Principal)',
        imagen: '/diagramas/destroyerDespiece.png',
        piezas: PIEZAS_DESTROYER,
      },
      {
        id: 'vista2',
        nombre: 'Vista 2 (Ángulo de Prueba)',
        imagen: '/diagramas/prueba.png',
        piezas: PIEZAS_DESTROYER_VISTA2,
      },
    ],
  },

  xhv: {
    id: 'xhv',
    nombre: 'XHV',
    modeloNombre: 'XHV',
    subtitulo: 'Diagrama de despiece interactivo y catálogo de repuestos del modelo XHV.',
    imagen: '/diagramas/prueba.png',
    piezas: PIEZAS_XHV,
  },
};
