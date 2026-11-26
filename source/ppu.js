const _variables = require('./variables.json');
const _letterDvDb = require('./letterDvDB.json');
const _letterDvMnqDb = require('./letterDvMnqDB.json');

// Consonants of the Registro Civil instructivo (no vowels, M, N, Ñ, Q).
const LETTERS = 'B-DF-HJ-LPR-TV-Z';
// Moto series that may also use M, N and Q (instructivo, section 4).
const MNQ_LETTERS = 'B-DF-HJ-NP-TV-Z';
// Decreto 114 de 2025: neither the decree nor the instructivo defines the allowed letters or the
// DV algorithm of LLLLL.N and LLLL.N yet. Provisional: same letters and DV as LLLL.NN.
const DECRETO_114_LETTERS = LETTERS;

const PROVISIONAL_FORMATS = [ _variables.auto2026Format.name, _variables.moto2026Format.name ];
const DV_WEIGHTS = [ 2, 3, 4, 5, 6, 7 ];

class Ppu {
  constructor (ppu) {
    this.ppu = Ppu.normalize(ppu);
    this.format = this.verifyPpuType(this.ppu);
    this.numbers = this.transformInPreNumber(this);
    this.dv = this.calculateDv(this);
  }

  // Trim, uppercase, drop dots and the DV typed after the hyphen: " bb.bb01-9 " -> "BBBB01".
  static normalize (ppu) {
    if (typeof ppu !== 'string') {
      throw new Error('Ppu no corresponde a ningun formato válido');
    }
    return Ppu.splitDv(ppu)[ 0 ];
  }

  static splitDv (ppu) {
    const [ plate, dv ] = ppu.trim().toUpperCase().replace(/\./g, '').split('-');
    return [ plate, dv === undefined || dv.trim() === '' ? null : dv.trim() ];
  }

  // Like the constructor, but also checks the DV typed after the hyphen against the calculated one.
  // The Decreto 114 formats have no official DV yet, so their typed DV is not checked.
  static verify (ppu) {
    const result = new Ppu(ppu);
    if (result.isProvisional()) return result;

    const typedDv = Ppu.splitDv(ppu)[ 1 ];
    if (typedDv === null) throw new Error('Dígito verificador no informado');
    if (typedDv !== result.dv) throw new Error('Dígito verificador inválido');
    return result;
  }

  // Pads a moto written without its zero, as the instructivo uses it (6 characters):
  // LLL.NN -> LLL0NN and LL.NNN -> LL0NNN. The Decreto 114 moto (LLLL.N) is kept as is.
  static padMoto (ppu) {
    if (typeof ppu !== 'string') return ppu;
    return Ppu.normalize(ppu).replace(/^(?:([A-Z]{3})([0-9]{2})|([A-Z]{2})([0-9]{3}))$/,
      (_m, l3, n2, l2, n3) => l3 ? `${l3}0${n2}` : `${l2}0${n3}`);
  }

  // True for the formats of the Decreto 114 (letters and DV not yet official).
  isProvisional () {
    return PROVISIONAL_FORMATS.includes(this.format.name);
  }

  verifyPpuType (ppu) {
    // 5 characters is only valid for the Decreto 114 moto: the current moto must come padded.
    if (ppu.length === 5 && this.constructor.isMoto2026(ppu)) {
      return _variables.moto2026Format;
    }

    if (ppu.length !== _variables.MAX_LENGTH) {
      throw new Error("La patente(ppu) ingresada es de largo inválido")
    }

    // Decreto 114 Auto Format
    if (this.constructor.isAuto2026(ppu)) {
      return _variables.auto2026Format;
    }

    // New Moto Format
    if (this.constructor.isMotoNew(ppu)) {
      return _variables.motoNewFormat;
    }

    // Old Moto Format
    if (this.constructor.isMotoOld(ppu)) {
      return _variables.motoOldFormat;
    }

    // New Auto Format
    if (this.constructor.isAutoMovilNew(ppu)) {
      return _variables.autoNewFormat;
    }
    // Old Auto Format
    if (this.constructor.isAutoMovilOld(ppu)) {
      return _variables.autoOldFormat;
    }
    // Carro Arrastre Format
    if (this.constructor.isCarroArrastre(ppu)) {
      throw new Error("CARRO DE ARRASTRE no es un formato válido.")
    }
    throw new Error("Ppu no corresponde a ningun formato válido")
  }

  static isAuto2026 (ppu) {
    // Validate format XXXXX1 (Decreto 114, provisional)
    return new RegExp(`^[${DECRETO_114_LETTERS}]{5}[0-9]$`, 'i').test(ppu);
  }

  static isMoto2026 (ppu) {
    // Validate format XXXX1 (Decreto 114, provisional, never padded)
    return new RegExp(`^[${DECRETO_114_LETTERS}]{4}[0-9]$`, 'i').test(ppu);
  }

  static isAutoMovilNew (ppu) {
    // Validate format XXXX11
    const regexAutomovil = new RegExp(/^[b-d,f-h,j-l,p,r-t,v-z]{2}[\-\. ]?[b-d,f-h,j-l,p,r-t,v-z]{2}[\.\- ]?[0-9]{2}$/, 'i');
    return regexAutomovil.test(ppu);
  }

  static isAutoMovilOld (ppu) {
    // Validate format XX1111
    const regexAutomovil = new RegExp(/^[a-z]{2}[\.\- ]?[0-9]{2}[\.\- ]?[0-9]{2}$/, 'i');
    return regexAutomovil.test(ppu);
  }

  static isMotoOld (ppu) {
    // Validate format XX0111
    const regexMoto = new RegExp(/^[a-z]{2}0[0-9]{3}$/, 'i');
    return regexMoto.test(ppu);
  }

  static isMotoNew (ppu) {
    // Validate format XXX011, including the M, N, Q series of the instructivo (section 4)
    const regexMoto = new RegExp(
      `^[MNQ][${MNQ_LETTERS}]{2}0[0-9]{2}$|^[YZ][${MNQ_LETTERS}]{2}0[0-9]{2}$|^[${LETTERS}]{3}0[0-9]{2}$`, 'i');
    return regexMoto.test(ppu);
  }

  // Motos whose series starts with M, N or Q, or with Y/Z and contains M, N or Q, use the
  // letter table of section 4 of the instructivo.
  static isMnqMoto (ppu) {
    const series = ppu.substring(0, 3).toUpperCase();
    return /^[MNQ]/.test(series) || (/^[YZ]/.test(series) && /[MNQ]/.test(series));
  }

  static isCarroArrastre (ppu) {
    // Validate format XXX111
    const regexCarroArrastre = new RegExp(/^[a-zA-Z]{3}[1-9]{1}[0-9]{2}$/, 'i');
    return regexCarroArrastre.test(ppu);
  }

  transformInPreNumber (ppu) {
    const type = ppu.format.type;

    if (type === 'LL.NNNN') {
      const ppuLetters = this.lettersToNumbers(ppu.ppu.substring(0, 2).toUpperCase());
      return Array.from(ppuLetters + ppu.ppu.substring(2, 6)).map((n) => parseInt(n, 10));
    }

    // LLL.NNN, LLLL.NN, LLLLL.N and LLLL.N: every letter has its own digit.
    const isMotoNew = ppu.format.name === undefined || ppu.format.name === _variables.motoNewFormat.name;
    const table = type === 'LLL.NNN' && isMotoNew && Ppu.isMnqMoto(ppu.ppu) ? _letterDvMnqDb : _letterDvDb;

    return Array.from(ppu.ppu).map((char) => {
      const digit = parseInt(char, 10);
      return Number.isInteger(digit) ? digit : parseInt(table[ char.toUpperCase() ], 10);
    });
  }

  lettersToNumbers (ppuLetters) {
    let transformedPpuLetters = _letterDvDb[ ppuLetters ]
    if (typeof transformedPpuLetters === 'string') {
      return transformedPpuLetters;
    } else {
      throw new Error("Letras de Ppu de Auto Antiguo inválidas");
    }
  }

  // Modulo 11 of the instructivo: weights 2..7 from the least significant digit, repeating for
  // the 7 digits of the LL.NNNN formats; 11 -> "0", 10 -> "K".
  calculateDv (ppu) {
    const sum = ppu.numbers
      .slice()
      .reverse()
      .reduce((acc, n, i) => acc + Number(n) * DV_WEIGHTS[ i % DV_WEIGHTS.length ], 0);
    const rf = 11 - (sum % 11);
    if (rf === 11) return "0";
    if (rf === 10) return "K";
    return rf.toString();
  }
}

module.exports = Ppu;
