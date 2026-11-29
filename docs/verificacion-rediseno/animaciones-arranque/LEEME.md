# Animación de la pantalla de arranque · variante «Se dibuja» (29 nov 2026)

Solo teléfono (≤ 768 px); desde 769 px la capa sigue en `display:none`. Medido con `tests/e2e-menus/arranque.js` (Chrome real a 390 px, simulador del portal con `__lento=ms` en `/api/portal/me`). Los fotogramas de esta carpeta son de esa corrida; `tiempos.json` trae las fases con su instante en ms.

## Inventario de lo que se anima
| Qué | Propiedad | Duración y curva | Dónde |
|---|---|---|---|
| Trazo del anillo (SVG, `pathLength="1"`) | **`stroke-dashoffset` 1 → 0** | 30 % de 5,4 s ≈ 1,6 s, `cubic-bezier(.5,0,.2,1)` | `.anillo path` · `arranqueTraza` |
| Marca que se revela de izquierda a derecha | `transform` (`translateX`; el contenedor entra y la marca hace el movimiento inverso) | del 12 % al 36 % del ciclo, `--anc-ease-drawer` | `.revela` · `arranqueRevelaA`, `.marca` · `arranqueRevelaB` |
| Desvanecer la marca completa y repetir | `opacity` | 88 % → 97 % del ciclo de 5,4 s, lineal | `.marco` · `arranqueCiclo` |
| Salida de toda la capa | `opacity` | `--anc-dur-fast` (160 ms ≤ 200 ms), `--ease-out` | `.raiz[data-fase="saliendo"]` |

**Excepción declarada:** `stroke-dashoffset` no es `transform` ni `opacity`; un trazo SVG no se puede dibujar con `transform`. Está anotada en el CSS (`/* excepción: trazo SVG, no se puede con transform */`) y es lo único de esta pantalla fuera de `transform`/`opacity`. Todo lo demás cumple la regla; la duración del ciclo (5,4 s) no es un token porque es una animación de espera, no de interfaz (el fundido de salida sí usa `--anc-dur-fast`).

**«Reducir movimiento»:** las animaciones solo existen dentro de `prefers-reduced-motion: no-preference`; con reducir, el logo aparece completo y quieto (sin trazo, sin barrido ni repetición). Sigue valiendo la regla de los 300 ms.

## Cuándo se muestra (un solo hook: `lib/useArranque.ts`, tiempos en `lib/arranque.ts`)
- Desde el primer pintado la capa cubre con el fondo del tema del teléfono (claro `#FAFAFA`, oscuro `#1E1E1E`): fase `espera`, sin logo y sin destello (a 150 ms: 250,250,250 en claro y 30,30,30 en oscuro).
- El logo aparece **solo si la carga pasa de 300 ms** (fase `visible`). Una vez visible, **no sale hasta completar el trazado (~1,6 s)**; luego fundido de opacidad y la capa se desmonta.
- Mediciones (`tiempos.json`, ms desde la navegación; la cuenta de 300 ms empieza al hidratar la pantalla, ≈ 130 ms después de pedir la página):
  - **Carga rápida** (sin retraso): nunca pasa a `visible`; solo el fondo y un fundido de 160–175 ms.
  - **Carga de 0,9 s:** `visible` a ≈ 460 ms, `saliendo` a ≈ 2060 ms (= visible + 1600: se espera el trazado), `fuera` ≈ 160 ms después.
  - **Carga de 5 s:** `visible` ≈ 440 ms, `saliendo` ≈ 5207 ms (cuando termina la carga), `fuera` a ≈ 5370 ms.
  - **Reducir movimiento (2,5 s):** sale al terminar la carga (2773 ms), sin esperar trazado.
- Las cuatro pantallas de carga (`/`, `/home`, `/admin` y el portal) montan siempre el mismo componente en el mismo lugar (`key="arranque"`) y le pasan `activa`; así la salida se anima en vez de desaparecer de golpe.

## Colores (solo de esta pantalla; el dorado de otros lugares no cambió)
Anillo: `#A8842F` en claro (3,35:1 sobre `#FAFAFA`) y `#D6B872` en oscuro (8,70:1 sobre `#1E1E1E`). Marca: el PNG original `public/logo-icon-green.png` (400×400) como máscara, coloreada `#3A4C3A` en claro (8,84:1) y `#A9C4AC` en oscuro (8,87:1). Si aparece un SVG original, se cambia sin tocar la animación.

## Fotogramas
`fotogramas/{light,dark}-1-solo-fondo-150ms` · `-2-traza-700ms` · `-3-ciclo-30pc` (~1,5 s tras aparecer) · `-4-ciclo-60pc` · `-5-reducir-movimiento`.
