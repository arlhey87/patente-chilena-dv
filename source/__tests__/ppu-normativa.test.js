'use strict';
const Ppu = require('../ppu');

const dv = (ppu) => new Ppu(ppu).dv;
const formatName = (ppu) => new Ppu(ppu).format.name;

describe('Ejemplos oficiales del instructivo del Registro Civil (docs/)', () => {
  test.each([
    [ 'BBBB01', '9' ], [ 'BBBC01', '5' ], [ 'BBBR01', '5' ], [ 'BBBZ01', 'K' ], [ 'BBCB01', '4' ],
    [ 'ZZZZ99', 'K' ], [ 'BBC011', '5' ], [ 'BBZ011', '3' ], [ 'YYN055', '5' ], [ 'ZBQ010', '5' ]
  ])('%s -> DV %s', (ppu, expected) => {
    expect(dv(ppu)).toBe(expected);
  });
});

describe('Motos con letras M, N y Q (instructivo, sección 4)', () => {
  test('se reconocen como moto vigente', () => {
    for (const ppu of [ 'MMN010', 'NBC012', 'QZZ099', 'YYN055', 'ZBQ010' ]) {
      expect(formatName(ppu)).toBe('motoNewFormat');
    }
  });

  test('Y/Z sin M, N ni Q usan la tabla base', () => {
    expect(dv('YZG052')).toBe('0');
  });

  test('M, N y Q no son válidas en autos', () => {
    expect(() => new Ppu('MBCD12')).toThrow();
  });
});

describe('Formatos del Decreto 114 (provisionales)', () => {
  test('auto LLLLL.N', () => {
    const ppu = new Ppu('klwsd7');
    expect(ppu.format).toEqual({ name: 'auto2026Format', type: 'LLLLL.N' });
    expect(ppu.isProvisional()).toBe(true);
  });

  test('moto LLLL.N, sin relleno', () => {
    const ppu = new Ppu('BBBB1');
    expect(ppu.ppu).toBe('BBBB1');
    expect(ppu.format).toEqual({ name: 'moto2026Format', type: 'LLLL.N' });
  });

  test('DV provisional: misma tabla de letras y módulo 11', () => {
    expect(dv('BBBBB1')).toBe('6');
    expect(dv('KLWSD7')).toBe('1');
    expect(dv('GHJKL0')).toBe('0');
    expect(dv('BBBB1')).toBe('2');
    expect(dv('PZXR5')).toBe('K');
    expect(dv('ZZZZ9')).toBe('7');
  });

  test('los formatos vigentes no son provisionales', () => {
    expect(new Ppu('FTYY33').isProvisional()).toBe(false);
  });

  test('inválidos de 5 caracteres', () => {
    for (const ppu of [ 'BBBBB', 'BBB1B', 'BBB12', 'AB123', 'AEIO1', 'BBBQ1', '12345', 'YZG52' ]) {
      expect(() => new Ppu(ppu)).toThrow();
    }
  });

  test('5 letras + 2 números es largo inválido', () => {
    expect(() => new Ppu('BBBBB12')).toThrow('La patente(ppu) ingresada es de largo inválido');
  });
});

describe('Normalización de la entrada', () => {
  test('trim, mayúsculas, puntos y DV digitado', () => {
    const ppu = new Ppu(' bb.bb01-5 ');
    expect(ppu.ppu).toBe('BBBB01');
    expect(ppu.dv).toBe('9');
  });

  test('lo que no es texto es inválido', () => {
    expect(() => new Ppu(null)).toThrow();
  });
});

describe('Ppu.verify', () => {
  test('acepta el DV correcto, también en minúscula', () => {
    expect(Ppu.verify(' bb.bz01-k ').dv).toBe('K');
    expect(Ppu.verify('AB1234-K').format.name).toBe('autoOldFormat');
  });

  test('rechaza un DV distinto del calculado', () => {
    expect(() => Ppu.verify('YYN055-4')).toThrow('Dígito verificador inválido');
  });

  test('exige el DV', () => {
    for (const ppu of [ 'BBBB01', 'BBBB01-', 'BBBB01- ' ]) {
      expect(() => Ppu.verify(ppu)).toThrow('Dígito verificador no informado');
    }
  });

  test('no verifica el DV provisional del Decreto 114', () => {
    expect(Ppu.verify('BBBBB1-9').dv).toBe('6');
    expect(Ppu.verify('BBBB1').ppu).toBe('BBBB1');
  });

  test('propaga los errores de formato', () => {
    expect(() => Ppu.verify('CFVTD29-1')).toThrow('La patente(ppu) ingresada es de largo inválido');
  });
});

describe('Ppu.padMoto', () => {
  test('rellena la moto vigente y la antigua', () => {
    expect(Ppu.padMoto('yzg52')).toBe('YZG052');
    expect(Ppu.padMoto(' lu.183-k ')).toBe('LU0183');
    expect(new Ppu(Ppu.padMoto('LU183')).format.name).toBe('motoOldFormat');
  });

  test('no rellena la moto del Decreto 114, las ya rellenas ni los autos', () => {
    for (const ppu of [ 'BBBB1', 'BBBBB1', 'BBBB10', 'AB1234', 'YZG052', 'LU0183', 'AB12', 'ABCD123' ]) {
      expect(Ppu.padMoto(ppu)).toBe(ppu);
    }
  });

  test('lo que no es texto pasa igual', () => {
    expect(Ppu.padMoto(null)).toBe(null);
  });
});
