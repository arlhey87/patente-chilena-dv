## Patente Chilena DV

Validación de placas patentes únicas chilenas (PPU) y cálculo de su dígito verificador (DV)
según el *Instructivo para validación de patentes* del Servicio de Registro Civil e
Identificación y el Decreto Supremo N° 53 de 1984 del MTT, modificado por el Decreto 114 de 2025.

Este repositorio es un fork de [`Esteam85/patente-chilena-dv`](https://github.com/Esteam85/patente-chilena-dv)
de Esteban Contreras Tapia, que se publica en npm como `patente-chilena-dv`. El fork se publica
como **`@arlhey87/patente-chilena-dv`** y agrega lo siguiente:

- La tabla de motos con M, N y Q del instructivo vigente (versión 2024-10-17, sección 4).
- Los formatos provisionales del Decreto 114 (`LLLLL.N` y `LLLL.N`).
- `Ppu.verify()`, `Ppu.padMoto()`, `isProvisional()` y la normalización de la entrada.
- Tests con los ejemplos de DV publicados en el instructivo.
- La normativa en [`docs/`](docs/).

Tiene una versión Elixir equivalente: [`arlhey87/ex_ppu_chilena_dv`](https://github.com/arlhey87/ex_ppu_chilena_dv).

### Formatos soportados

| Tipo | Formato   | Ejemplo        | `format.name`    |
|------|-----------|----------------|------------------|
| Auto | `LLLL.NN` | BBBB01, HWJP59 | `autoNewFormat`  |
| Auto | `LL.NNNN` | VF5302, AA1112 | `autoOldFormat`  |
| Moto | `LLL.NNN` | BBB010, YYN055 | `motoNewFormat`  |
| Moto | `LL.NNNN` | AB0123         | `motoOldFormat`  |
| Auto | `LLLLL.N` | BBBBB1         | `auto2026Format` |
| Moto | `LLLL.N`  | BBBB1          | `moto2026Format` |

- Las motos `LLL.NN` y `LL.NNN` se validan con el cero de relleno del instructivo (`YZG052`,
  `LU0183`): `Ppu.padMoto()` lo agrega. La moto del Decreto 114 (`LLLL.N`) nunca se rellena.
- Las motos cuya serie empieza con M, N o Q, o con Y/Z y contiene M, N o Q, usan la tabla de la
  sección 4 del instructivo.
- Los carros de arrastre (`LLL` + `NNN` sin cero inicial) se rechazan.

### Instalación

**Desde npm** (una vez publicado, ver [Publicación en npm](#publicación-en-npm)):

```bash
npm install @arlhey87/patente-chilena-dv
```

**Desde GitHub, como librería sin publicar en npm.** Es el equivalente a la dependencia
`git:` de la versión Elixir. El paquete no necesita build, así que funciona directo:

```bash
npm install github:arlhey87/patente-chilena-dv          # rama por defecto
npm install github:arlhey87/patente-chilena-dv#v0.1.0   # un tag fijo (recomendado)
```

Esto queda en el `package.json` del proyecto consumidor así:

```json
"dependencies": {
  "@arlhey87/patente-chilena-dv": "github:arlhey87/patente-chilena-dv#v0.1.0"
}
```

**Desde una copia local** (para desarrollar las dos cosas a la vez):

```bash
npm install ../patente-chilena-dv   # o: npm link en este repo y npm link @arlhey87/patente-chilena-dv en el consumidor
```

### Uso

```js
const Ppu = require('@arlhey87/patente-chilena-dv');

const ppu = new Ppu('HWJP59');
ppu.dv      // "8"
ppu.format  // { name: 'autoNewFormat', type: 'LLLL.NN' }
ppu.numbers // [6, 6, 7, 0, 5, 9]

// La entrada se normaliza: espacios, minúsculas, puntos y el DV tras el guion
new Ppu(' hw.jp59-8 ').ppu  // "HWJP59"

// Si la patente es inválida, el constructor lanza un Error con el motivo
try {
  new Ppu('CFVTD29');
} catch (e) {
  e.message  // "La patente(ppu) ingresada es de largo inválido"
}

// El constructor ignora el DV digitado; Ppu.verify además lo compara
Ppu.verify('BBBB01-9')  // instancia de Ppu
Ppu.verify('BBBB01-5')  // Error: "Dígito verificador inválido"
Ppu.verify('BBBB01')    // Error: "Dígito verificador no informado"

// Motos escritas sin el cero
new Ppu(Ppu.padMoto('yzg52')).ppu  // "YZG052"
```

### Formatos del Decreto 114: uso práctico

El Decreto 114 (Diario Oficial 16-01-2026) modificó el artículo 2º bis del DS 53: las
combinaciones `LLLL.NN` (autos) pasarán a `LLLLL.N`, y las `LLL.NN` (motos) a `LLLL.N`, **recién
cuando el Registro Civil declare agotadas las actuales mediante un acto administrativo**. Mientras
eso no ocurra, una patente con esos formatos no debería existir, y el decreto no define sus letras
ni su DV. Por eso la librería los trata como provisionales:

| API                   | Con `auto2026Format` / `moto2026Format`                                      |
|-----------------------|-------------------------------------------------------------------------------|
| `new Ppu()`           | Los acepta y calcula un DV provisional (mismas letras y algoritmo que `LLLL.NN`). |
| `Ppu.verify()`        | Los acepta sin comparar el DV digitado, porque no hay algoritmo oficial.     |
| `Ppu.padMoto()`       | No rellena `LLLL.N`: esa moto siempre tiene 5 caracteres.                   |
| `ppu.isProvisional()` | Devuelve `true`.                                                             |

Cada sistema decide qué hacer con ellos:

```js
// 1. Aceptarlos (comportamiento por defecto): sirve para registrar vehículos nuevos apenas
//    el Registro Civil empiece a emitirlos, sin esperar una nueva versión de la librería.
new Ppu('BBBBB1')  // { ppu: 'BBBBB1', dv: '6', format: { name: 'auto2026Format', ... } }

// 2. Rechazarlos hasta que el Registro Civil los active: evita aceptar como válida una
//    patente mal digitada que por casualidad calza con el formato nuevo.
function validarVigente (entrada) {
  const ppu = new Ppu(entrada);
  if (ppu.isProvisional()) throw new Error('Formato de patente aún no emitido');
  return ppu;
}

// 3. Aceptarlos, pero sin mostrar ni comparar el DV como si fuera oficial.
const ppu = Ppu.verify(entrada);
const dvMostrado = ppu.isProvisional() ? null : ppu.dv;
```

Para una entrada de usuario, normaliza la moto antes de validar: `Ppu.verify(Ppu.padMoto(entrada))`.

Cuando el Registro Civil publique las letras o el DV de estos formatos, basta con ajustar
`DECRETO_114_LETTERS` en `source/ppu.js` y la exclusión en `Ppu.verify()`.

### Arquitectura

![Arquitectura de patente-chilena-dv](docs/diagramas/patente-chilena-dv-arquitectura.svg)

API pública de la clase `Ppu`, pasos del constructor, tablas en JSON y fuente de cada regla
(normativa pública o supuesto provisional).

![Componentes de new Ppu() y Ppu.verify()](docs/diagramas/patente-chilena-dv-componentes.svg)

Pasos del constructor y de `Ppu.verify()`: normalización, detección de formato según el largo,
tabla de letras que se usa en cada caso, módulo 11 y errores que se lanzan.

### Tests

```bash
npm install
npm test       # jest
npm run bdd    # cucumber, con los ejemplos de DV del instructivo
```

### Publicación en npm

El nombre `patente-chilena-dv` pertenece al paquete original, por eso este fork se publica con
scope: `@arlhey87/patente-chilena-dv`. El `package.json` ya trae `publishConfig.access: public`
(los paquetes con scope son privados por defecto) y un `files` que publica solo `source/*.js` y
`source/*.json`, más `README.md`, `LICENSE` y `package.json`.

1. Crea una cuenta en [npmjs.com](https://www.npmjs.com/signup) con el usuario `arlhey87` (el
   scope debe coincidir con tu usuario o una organización tuya) y activa 2FA.
2. Inicia sesión en la terminal y confirma el usuario:
   ```bash
   npm login --registry https://registry.npmjs.org/
   npm whoami --registry https://registry.npmjs.org/
   ```
   Si tu `~/.npmrc` apunta a otro registro (por ejemplo uno corporativo), pasa siempre
   `--registry https://registry.npmjs.org/` en login y publish.
3. Revisa qué se va a publicar, sin subir nada:
   ```bash
   npm pack --dry-run
   ```
4. Sube la versión según [semver](https://semver.org/lang/es/). `npm version` actualiza
   `package.json` y `package-lock.json`, hace el commit y crea el tag `vX.Y.Z`:
   ```bash
   npm version patch   # 0.1.0 -> 0.1.1: correcciones
   npm version minor   # 0.1.0 -> 0.2.0: funciones nuevas compatibles
   npm version major   # 0.1.0 -> 1.0.0: cambios incompatibles
   ```
5. Publica. `prepublishOnly` corre `npm test` y `npm run bdd` antes, y aborta si fallan:
   ```bash
   npm publish --registry https://registry.npmjs.org/
   ```
6. Sube el commit y el tag a GitHub, para que `github:arlhey87/patente-chilena-dv#vX.Y.Z`
   apunte a lo mismo que npm:
   ```bash
   git push origin master --follow-tags
   ```

Para retirar una versión con errores, usa `npm deprecate @arlhey87/patente-chilena-dv@X.Y.Z "motivo"`.
`npm unpublish` solo se permite en las primeras 72 horas y deja ese número de versión inutilizable.

### Referencias oficiales

Copias en [`docs/`](docs/), descargadas el 2026-11-26:

- Servicio de Registro Civil e Identificación, *Instructivo para validación de patentes*
  (versión del 2024-10-17):
  [registrocivil.cl](https://www.registrocivil.cl/PortalOI/Manuales/ValidacionPatentes.pdf) ·
  [copia](docs/registro-civil_instructivo-validacion-patentes_2024-10-17.pdf).
- MTT, Decreto Supremo N° 53 de 1984, texto refundido vigente al 2026-01-16:
  [LeyChile](https://www.bcn.cl/leychile/Navegar?idNorma=133287) ·
  [copia XML](docs/mtt_decreto-53-1984_texto-refundido-bcn-2026-01-16.xml).
- MTT, Decreto N° 114 de 2025, Diario Oficial del 16-01-2026, CVE 2754777:
  [diariooficial.interior.gob.cl](https://www.diariooficial.interior.gob.cl/publicaciones/2026/01/16/44350/01/2754777.pdf) ·
  [copia](docs/mtt_decreto-114-2025_diario-oficial-2026-01-16.pdf).
- BCN, *Placas patentes de vehículos motorizados. Explicación del marco jurídico* (enero 2019):
  [bcn.cl](https://obtienearchivo.bcn.cl/obtienearchivo?id=repositorio%2F10221%2F26862%2F1%2FBCN_patentes_vehiculos_vf.pdf) ·
  [copia](docs/bcn_atp_placas-patentes-marco-juridico-2019.pdf).

El instructivo tiene erratas en algunos ejemplos de NV (pág. 11: `ZZZZ.99 → 999900`; pág. 15:
`NV = ND * 100 + 0nn` y `ZZZ.099 → 999000`); los DV de sus tablas de resultados son correctos y
están cubiertos por los tests.

### Licencia

MIT, ver [LICENSE](LICENSE).
