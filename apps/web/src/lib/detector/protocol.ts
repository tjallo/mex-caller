import type { Letterbox } from './letterbox.ts';

export type Accelerator = 'wasm' | 'webgpu';

export interface ModelInfo {
  /** Width and height of the model input, in pixels. */
  size: number;
  /** False when a WebGPU model runs partly or fully on the CPU. */
  fullyAccelerated: boolean;
}

export interface Inference {
  /** x1, y1, x2, y2, score, class; repeated. In input pixels. */
  rows: Float32Array;
  fit: Letterbox;
  /** Time in the model alone, without preparing the frame. */
  modelMs: number;
}

export type Request =
  | { type: 'load'; runtimeUrl: string; modelUrl: string; accelerator: Accelerator }
  | { type: 'run'; frame: ImageBitmap };

export type Reply =
  | { type: 'progress'; fraction: number }
  | { type: 'loaded'; info: ModelInfo }
  | ({ type: 'result' } & Inference)
  | { type: 'error'; message: string };
