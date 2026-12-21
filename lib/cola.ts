/**
 * Cola de trabajos pesados: corre uno a la vez y los demás esperan su turno.
 * En el VPS (1 GB de RAM) evita que varias conversiones o fichas a la vez se
 * coman la memoria. Si ya hay demasiados esperando, rechaza con ColaLlena.
 */
export class ColaLlena extends Error {
  constructor(message: string) {
    super(message);
  }
}

export function crearCola(maxEnEspera: number, mensajeLlena: string) {
  let cola: Promise<unknown> = Promise.resolve();
  let enEspera = 0;
  return function enCola<T>(tarea: () => Promise<T>): Promise<T> {
    if (enEspera >= maxEnEspera) return Promise.reject(new ColaLlena(mensajeLlena));
    enEspera++;
    // Cada trabajo espera a que termine el anterior, salga bien o mal
    const turno = cola.then(tarea, tarea);
    cola = turno.then(
      () => undefined,
      () => undefined,
    );
    return turno.finally(() => {
      enEspera--;
    });
  };
}
