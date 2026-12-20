import bcrypt from "bcryptjs";

const ROUNDS = 10;
const BCRYPT_RE = /^\$2[aby]\$\d{2}\$/;

export function esHash(valor: string): boolean {
  return BCRYPT_RE.test(valor);
}

export function hashPassword(plano: string): Promise<string> {
  return bcrypt.hash(plano, ROUNDS);
}

/**
 * Compara una contraseña con la guardada. Acepta contraseñas antiguas en texto
 * plano (heredadas de SIGIC) e indica si hay que volver a guardarlas con hash.
 */
export async function verificarPassword(
  plano: string,
  guardada: string
): Promise<{ ok: boolean; requiereRehash: boolean }> {
  if (esHash(guardada)) {
    return { ok: await bcrypt.compare(plano, guardada), requiereRehash: false };
  }
  const ok = plano === guardada;
  return { ok, requiereRehash: ok };
}
