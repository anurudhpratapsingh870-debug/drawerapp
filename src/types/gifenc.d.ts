declare module 'gifenc' {
  export type GifColorFormat = 'rgb565' | 'rgb444' | 'rgba4444';
  export type GifRgbColor = [number, number, number] | [number, number, number, number];

  export interface GifQuantizeOptions {
    format?: GifColorFormat;
    clearAlpha?: boolean;
    clearAlphaColor?: number;
    clearAlphaThreshold?: number;
    oneBitAlpha?: boolean | number;
    useSqrt?: boolean;
  }

  export interface GifPrequantizeOptions {
    roundRGB?: number;
    roundAlpha?: number;
    oneBitAlpha?: boolean | number | null;
  }

  export interface GifWriteFrameOptions {
    transparent?: boolean;
    transparentIndex?: number;
    delay?: number;
    palette?: GifRgbColor[] | null;
    repeat?: number;
    colorDepth?: number;
    dispose?: number;
    first?: boolean;
  }

  export interface GifEncoderInstance {
    reset(): void;
    finish(): void;
    bytes(): Uint8Array;
    bytesView(): Uint8Array;
    readonly buffer: ArrayBufferLike;
    readonly stream: unknown;
    writeHeader(): void;
    writeFrame(index: Uint8Array, width: number, height: number, opts?: GifWriteFrameOptions): void;
  }

  export function GIFEncoder(opts?: { initialCapacity?: number; auto?: boolean }): GifEncoderInstance;
  export function quantize(
    rgba: Uint8Array | Uint8ClampedArray,
    maxColors: number,
    opts?: GifQuantizeOptions
  ): GifRgbColor[];
  export function prequantize(
    rgba: Uint8Array | Uint8ClampedArray,
    opts?: GifPrequantizeOptions
  ): void;
  export function applyPalette(
    rgba: Uint8Array | Uint8ClampedArray,
    palette: GifRgbColor[],
    format?: GifColorFormat
  ): Uint8Array;
  export function nearestColorIndex(
    palette: GifRgbColor[],
    pixel: number[],
    format?: GifColorFormat
  ): number;
  export function nearestColor(palette: GifRgbColor[], pixel: number[]): GifRgbColor;
  export function nearestColorIndexWithDistance(
    palette: GifRgbColor[],
    pixel: number[]
  ): [number, number];
  export function snapColorsToPalette(
    palette: GifRgbColor[],
    threshold?: number
  ): void;

  export default GIFEncoder;
}
