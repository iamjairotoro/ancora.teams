#!/usr/bin/env python3
# Genera (sin librerías) lo que usa la apertura en el teléfono:
#   lib/apertura/logo.ts  — la silueta del logo de la app (public/logo-icon-cream.png) en blanco y a 300 px, para ir DENTRO del HTML
#   public/splash/*.png   — imágenes de inicio de iOS: solo el fondo #1B1B1B
#   lib/apertura/splash.ts — sus tamaños
import base64, struct, zlib, os
RAIZ = os.path.join(os.path.dirname(__file__), '..', '..')

def leer(ruta):
    d = open(ruta, 'rb').read(); i = 8; idat = b''
    while i < len(d):
        n = struct.unpack('>I', d[i:i+4])[0]; t = d[i+4:i+8]; b = d[i+8:i+8+n]; i += 12 + n
        if t == b'IHDR': w, h, bits, tipo = struct.unpack('>IIBB', b[:10]); assert (bits, tipo) == (8, 6)
        if t == b'IDAT': idat += b
    raw = zlib.decompress(idat); paso = w * 4; prev = bytearray(paso); filas = []; p = 0
    for _ in range(h):
        f = raw[p]; l = bytearray(raw[p+1:p+1+paso]); p += 1 + paso
        for x in range(paso):
            a = l[x-4] if x >= 4 else 0; u = prev[x]; c = prev[x-4] if x >= 4 else 0
            if f == 1: l[x] = (l[x] + a) & 255
            elif f == 2: l[x] = (l[x] + u) & 255
            elif f == 3: l[x] = (l[x] + (a + u) // 2) & 255
            elif f == 4:
                q = a + u - c; pa, pb, pc = abs(q-a), abs(q-u), abs(q-c)
                l[x] = (l[x] + (a if pa <= pb and pa <= pc else u if pb <= pc else c)) & 255
        filas.append(l); prev = l
    return w, h, [[l[x*4+3] for x in range(w)] for l in filas]

def trozo(t, b): return struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b) & 0xffffffff)
def png(w, h, tipo, filas, extra=b''):
    return b'\x89PNG\r\n\x1a\n' + trozo(b'IHDR', struct.pack('>IIBBBBB', w, h, 8 if tipo != 3 else 1, tipo, 0, 0, 0)) + extra + trozo(b'IDAT', zlib.compress(filas, 9)) + trozo(b'IEND', b'')

def reducir(alfa, w, h, n):
    fx, fy = w / n, h / n; out = []
    def pesos(i, f):
        a, b = i * f, (i + 1) * f
        return [(k, min(b, k + 1) - max(a, k)) for k in range(int(a), int(b - 1e-9) + 1)]
    px = [pesos(i, fx) for i in range(n)]; py = [pesos(i, fy) for i in range(n)]
    for y in range(n):
        out.append([round(sum(alfa[j][k] * a * b for j, b in py[y] for k, a in px[x]) / (fx * fy)) for x in range(n)])
    return out

w, h, alfa = leer(os.path.join(RAIZ, 'public/logo-icon-cream.png'))
N = 300
chico = reducir(alfa, w, h, N)
datos = png(N, N, 4, b''.join(b'\x00' + bytes(v for a in f for v in (255, a)) for f in chico))
open(os.path.join(RAIZ, 'lib/apertura/logo.ts'), 'w').write('// Generado por scripts/apertura/generar.py desde public/logo-icon-cream.png: la silueta del logo, en blanco. No editar a mano.\nexport const LOGO_APERTURA = \'data:image/png;base64,' + base64.b64encode(datos).decode() + '\'\n')

# iPhone en vertical: (ancho css, alto css, densidad)
TAM = [(320,568,2),(375,667,2),(414,736,3),(375,812,3),(414,896,2),(414,896,3),(390,844,3),(428,926,3),(393,852,3),(430,932,3),(402,874,3),(440,956,3),(420,912,3)]
for a, b, d in TAM:
    W, H = a * d, b * d
    fila = b'\x00' + bytes((W + 7) // 8)      # 1 bit por punto con paleta de un solo color
    open(os.path.join(RAIZ, 'public/splash/%dx%d.png' % (W, H)), 'wb').write(png(W, H, 3, fila * H, trozo(b'PLTE', b'\x1b\x1b\x1b')))
open(os.path.join(RAIZ, 'lib/apertura/splash.ts'), 'w').write('// Generado por scripts/apertura/generar.py. Imágenes de inicio de iOS: solo el fondo #1B1B1B, para que el dibujo empiece sin salto.\nexport const IMAGENES_DE_INICIO = [\n' + ''.join(
    "  { url: '/splash/%dx%d.png', media: '(device-width: %dpx) and (device-height: %dpx) and (-webkit-device-pixel-ratio: %d) and (orientation: portrait)' },\n" % (a*d, b*d, a, b, d) for a, b, d in TAM) + ']\n')
print('logo', len(datos), 'bytes')
