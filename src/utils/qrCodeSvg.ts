/**
 * Pure, zero-dependency QR Code encoder (Byte mode, ECC-L, Versions 1..6)
 * generating deterministic QR bit matrices and inline SVG strings.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: number[], eccCount: number): number[] {
  const gen = rsGeneratorPoly(eccCount);
  const msg = [...data, ...new Array<number>(eccCount).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return msg.slice(data.length);
}

interface QrVersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  eccCodewordsPerBlock: number;
  blocks: number;
  alignmentCenters: number[];
}

const QR_VERSION_SPECS: QrVersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 19, eccCodewordsPerBlock: 7, blocks: 1, alignmentCenters: [] },
  { version: 2, size: 25, dataCodewords: 34, eccCodewordsPerBlock: 10, blocks: 1, alignmentCenters: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, eccCodewordsPerBlock: 15, blocks: 1, alignmentCenters: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, eccCodewordsPerBlock: 20, blocks: 1, alignmentCenters: [6, 26] },
  { version: 5, size: 37, dataCodewords: 108, eccCodewordsPerBlock: 26, blocks: 1, alignmentCenters: [6, 30] },
  { version: 6, size: 41, dataCodewords: 136, eccCodewordsPerBlock: 18, blocks: 2, alignmentCenters: [6, 34] },
];

// Format info bits (ECC-L=01, masks 0..7) precomputed with BCH(15,5) & XOR 0x5412
const FORMAT_INFO_BY_MASK = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
];

function pushBits(bits: number[], val: number, count: number) {
  for (let i = count - 1; i >= 0; i--) {
    bits.push((val >> i) & 1);
  }
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text || 'https://calque.app'));
  const spec =
    QR_VERSION_SPECS.find((s) => bytes.length + 2 <= s.dataCodewords) ||
    QR_VERSION_SPECS[QR_VERSION_SPECS.length - 1];
  const boundedBytes = bytes.slice(0, Math.max(1, spec.dataCodewords - 2));

  const bits: number[] = [];
  // Byte mode indicator (0100) + 8-bit length (for V1..V9)
  pushBits(bits, 0b0100, 4);
  pushBits(bits, boundedBytes.length, 8);
  for (const b of boundedBytes) {
    pushBits(bits, b, 8);
  }

  const maxBits = spec.dataCodewords * 8;
  const terminator = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < terminator; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) {
      byte = (byte << 1) | (bits[i + j] || 0);
    }
    dataBytes.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataBytes.length < spec.dataCodewords) {
    dataBytes.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // Split into blocks and interleave
  const blockSize = Math.floor(spec.dataCodewords / spec.blocks);
  const dataBlocks: number[][] = [];
  const eccBlocks: number[][] = [];
  let offset = 0;
  for (let b = 0; b < spec.blocks; b++) {
    const len = b === spec.blocks - 1 ? spec.dataCodewords - offset : blockSize;
    const chunk = dataBytes.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(chunk);
    eccBlocks.push(rsEncode(chunk, spec.eccCodewordsPerBlock));
  }

  const interleaved: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) interleaved.push(blk[i]);
    }
  }
  for (let i = 0; i < spec.eccCodewordsPerBlock; i++) {
    for (const blk of eccBlocks) {
      if (i < blk.length) interleaved.push(blk[i]);
    }
  }

  const N = spec.size;
  const matrix: (boolean | null)[][] = Array.from({ length: N }, () =>
    new Array<boolean | null>(N).fill(null)
  );
  const reserved: boolean[][] = Array.from({ length: N }, () =>
    new Array<boolean>(N).fill(false)
  );

  const setModule = (r: number, c: number, dark: boolean, isFunc = true) => {
    if (r < 0 || r >= N || c < 0 || c >= N) return;
    matrix[r][c] = dark;
    if (isFunc) reserved[r][c] = true;
  };

  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          setModule(rr, cc, false, true);
        } else {
          const dark =
            r === 0 ||
            r === 6 ||
            c === 0 ||
            c === 6 ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4);
          setModule(rr, cc, dark, true);
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, N - 7);
  drawFinder(N - 7, 0);

  // Alignment patterns
  const centers = spec.alignmentCenters;
  for (const rCenter of centers) {
    for (const cCenter of centers) {
      const overlapsFinder =
        (rCenter < 9 && cCenter < 9) ||
        (rCenter < 9 && cCenter > N - 10) ||
        (rCenter > N - 10 && cCenter < 9);
      if (overlapsFinder) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setModule(rCenter + dr, cCenter + dc, dark, true);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < N - 8; i++) {
    const dark = i % 2 === 0;
    if (!reserved[6][i]) setModule(6, i, dark, true);
    if (!reserved[i][6]) setModule(i, 6, dark, true);
  }

  // Dark module
  setModule(N - 8, 8, true, true);

  // Reserve format info coordinates
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][N - 1 - i] = true;
    if (i < 7) reserved[N - 1 - i][8] = true;
  }

  // Convert interleaved bytes to bitstream
  const stream: number[] = [];
  for (const b of interleaved) {
    pushBits(stream, b, 8);
  }

  // Place data bits (mask 0: (r + c) % 2 === 0)
  const maskId = 0;
  let bitIdx = 0;
  let goingUp = true;
  for (let rightCol = N - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let step = 0; step < N; step++) {
      const r = goingUp ? N - 1 - step : step;
      for (const dc of [0, -1]) {
        const c = rightCol + dc;
        if (!reserved[r][c]) {
          const rawBit = bitIdx < stream.length ? stream[bitIdx++] : 0;
          const masked = (r + c) % 2 === 0 ? rawBit ^ 1 : rawBit;
          matrix[r][c] = masked === 1;
        }
      }
    }
    goingUp = !goingUp;
  }

  // Write format info
  const fmt = FORMAT_INFO_BY_MASK[maskId];
  for (let i = 0; i < 15; i++) {
    const bit = ((fmt >> (14 - i)) & 1) === 1;
    // Horizontal
    if (i < 6) setModule(8, i, bit, true);
    else if (i === 6) setModule(8, 7, bit, true);
    else if (i === 7) setModule(8, 8, bit, true);
    else setModule(8, N - 15 + i, bit, true);

    // Vertical
    if (i < 7) setModule(N - 1 - i, 8, bit, true);
    else if (i === 7) setModule(8, 8, bit, true);
    else if (i === 8) setModule(7, 8, bit, true);
    else setModule(14 - i, 8, bit, true);
  }

  return matrix.map((row) => row.map((cell) => Boolean(cell)));
}

export function buildQrSvgString(
  text: string,
  options?: { fg?: string; bg?: string; size?: number }
): string {
  const matrix = generateQrMatrix(text);
  const modules = matrix.length;
  const quiet = 3;
  const viewSize = modules + quiet * 2;
  const fg = options?.fg || '#000000';
  const bg = options?.bg || '#ffffff';
  const px = options?.size || 180;

  const rects: string[] = [];
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (matrix[r][c]) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges"><rect width="${viewSize}" height="${viewSize}" fill="${bg}"/><g fill="${fg}">${rects.join('')}</g></svg>`;
}
