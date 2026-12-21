import { NextResponse, type NextRequest } from "next/server";

// Se usa el mismo secreto que en auth.ts para validar el token firmado.
const JWT_SECRET = process.env.JWT_SECRET;

// Definimos los permisos de acceso a ubicaciones según el rol del usuario.
// El rol viene por el payload del JWT, que se guarda en la cookie "token" al iniciar sesión.
const permissions: Record<string, string[]> = {
  "/dashboard": ["admin", "usuario", "ingeniero"],
  "/ubicaciones": ["admin", "usuario"],
  "/equipos": ["admin", "usuario"],
  "/reportes": ["admin", "usuario", "ingeniero"],
  "/usuario": ["admin"],
  "/checklist": ["admin", "usuario"],
  "/inspeccion": ["admin", "usuario"],
  "/configuracion": ["admin"],
  // Admin e ingeniero crean y emiten; el usuario solo ve
  "/ordenes-compra": ["admin", "ingeniero", "usuario"],

  /* movil */
};

// Helpers para trabajar con JWT en formato base64url dentro de Edge Runtime.
const encoder = new TextEncoder();

// Convierte una cadena base64url a texto plano.
function base64UrlToString(base64url: string): string {
  let base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");

  while (base64.length % 4) {
    base64 += "=";
  }

  return atob(base64);
}

// Verifica firma y expiración del token usando HMAC SHA-256.
async function verifyJWT(
  token: string,
  secret: string,
): Promise<Record<string, unknown> & { role?: string }> {
  const parts = token.split(".");

  if (parts.length !== 3) {
    throw new Error("El token no tiene la estructura de un JWT válida.");
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const message = `${headerB64}.${payloadB64}`;

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: { name: "SHA-256" } },
    false,
    ["verify"],
  );

  const signatureBase64 = signatureB64.replace(/-/g, "+").replace(/_/g, "/");
  const signatureBytes = Uint8Array.from(
    atob(
      signatureBase64.padEnd(Math.ceil(signatureBase64.length / 4) * 4, "="),
    ),
    (char) => char.charCodeAt(0),
  );

  const isValid = await crypto.subtle.verify(
    "HMAC",
    key,
    signatureBytes,
    encoder.encode(message),
  );

  if (!isValid) {
    throw new Error("Firma de token inválida.");
  }

  const payload = JSON.parse(base64UrlToString(payloadB64)) as Record<
    string,
    unknown
  > & { exp?: number };

  if (typeof payload.exp === "number") {
    const now = Math.floor(Date.now() / 1000);
    if (now > payload.exp) {
      throw new Error("El token ha expirado.");
    }
  }

  return payload;
}

// Devuelve los roles permitidos para una ruta específica, o null si no hay restricciones.
function getAllowedRoles(pathname: string): string[] | null {
  const normalizedPath = pathname.replace(/\/$/, "");

  for (const [route, allowedRoles] of Object.entries(permissions)) {
    if (normalizedPath === route || normalizedPath.startsWith(`${route}/`)) {
      return allowedRoles;
    }
  }

  return null;
}

/**
 * Middleware que intercepta cada navegación para proteger el sitio.
 * Si no hay sesión válida, redirige al login.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const allowedRoles = getAllowedRoles(pathname);
  const userAgent = request.headers.get("user-agent") || "";
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);

  // Rutas privadas: requieren que el usuario tenga sesión válida (token).
  const isProtectedRoute =
    pathname === "/" ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/inspeccion") ||
    pathname.startsWith("/ubicaciones") ||
    pathname.startsWith("/equipos") ||
    pathname.startsWith("/checklist") ||
    pathname.startsWith("/reportes") ||
    pathname.startsWith("/usuario") ||
    pathname.startsWith("/configuracion") ||
    pathname.startsWith("/ordenes-compra") ||
    // Movil
    pathname.startsWith("/movil");

  // Ruta pública de acceso.
  const isAuthRoute = pathname === "/login";

  // Leemos la cookie donde guardamos el JWT.
  const token = request.cookies.get("token")?.value;

  // Si entran a una ruta protegida sin token, van al login.
  if (isProtectedRoute) {
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      return NextResponse.redirect(loginUrl);
    }

    try {
      if (!JWT_SECRET) {
        throw new Error("JWT_SECRET no está configurado.");
      }

      const payload = await verifyJWT(token, JWT_SECRET);

      if (
        allowedRoles &&
        (!payload.role || !allowedRoles.includes(payload.role))
      ) {
        const homeUrl = new URL("/", request.url);
        return NextResponse.redirect(homeUrl);
      }

      // Si el token es válido y es una solicitud a la raíz "/" desde móvil, redirigir a la vista móvil
      if (pathname === "/" && isMobile) {
        const homeMovilUrl = new URL("/movil/homeMovil", request.url);
        return NextResponse.redirect(homeMovilUrl);
      }

      return NextResponse.next();
    } catch (error) {
      const loginUrl = new URL("/login", request.url);
      const response = NextResponse.redirect(loginUrl);
      response.cookies.delete("token");
      return response;
    }
  }

  // Si ya hay sesión válida, no dejamos que vuelva al login.
  if (isAuthRoute) {
    if (token) {
      try {
        if (!JWT_SECRET) {
          throw new Error("JWT_SECRET no está configurado.");
        }

        await verifyJWT(token, JWT_SECRET);
        const targetUrl = isMobile ? "/movil/homeMovil" : "/";
        const homeUrl = new URL(targetUrl, request.url);
        return NextResponse.redirect(homeUrl);
      } catch (error) {
        const response = NextResponse.next();
        response.cookies.delete("token");
        return response;
      }
    }
  }

  return NextResponse.next();
}

// Configuración de matcher: excluye API de auth, estáticos y archivos públicos.
export const config = {
  matcher: [
    /*
     * Coincide con todas las rutas excepto:
     * - api/auth: endpoints públicos de login/logout.
     * - _next/static: archivos estáticos compilados de Next.js.
     * - _next/image: optimización automática de imágenes.
     * - favicon.ico y cualquier archivo con extensión pública.
     */
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\..*$).*)",
  ],
};
