import { FACES } from '../scoring/score.ts';
import type { Accelerator } from './protocol.ts';
import { toDice } from './rows.ts';
import type { Detector, Die } from './types.ts';
import { WorkerModel } from './workerModel.ts';

const MIN_CONFIDENCE = 0.25;
const MODELS_URL = `${import.meta.env.BASE_URL}models/`;

interface Variant {
  size: number;
  accelerator: Accelerator;
}
const GPU: Variant = { size: 640, accelerator: 'webgpu' };
const CPU: Variant = { size: 416, accelerator: 'wasm' };

/** Throws unless class 0 is face 1, class 1 is face 2, and so on. */
export function checkFaces(info: unknown): void {
  const faces = (info as { faces?: unknown } | null)?.faces;
  if (!Array.isArray(faces) || faces.join() !== FACES.join()) {
    throw new Error('The model does not list the faces 1 to 6 in order');
  }
}

/** Whether there is a real GPU, not one that the processor imitates. */
export async function hasGpu(gpu = (navigator as Partial<Navigator>).gpu): Promise<boolean> {
  try {
    const adapter = await gpu?.requestAdapter();
    return !!adapter && !adapter.info?.isFallbackAdapter;
  } catch {
    return false;
  }
}

/** Reads dice on the GPU, or on the CPU with a smaller model when the GPU is missing or fails. */
export class YoloDetector implements Detector {
  private model: WorkerModel | null = null;
  private running: Variant = CPU;
  private disposed = false;

  /** What it runs on, for the debug view. */
  get description(): string {
    const { accelerator, size } = this.running;
    return `${accelerator === 'webgpu' ? 'GPU' : 'CPU'}, ${size} px`;
  }

  async load(onProgress?: (fraction: number) => void): Promise<void> {
    const response = await fetch(`${MODELS_URL}dice.json`);
    if (!response.ok) throw new Error(`Could not load dice.json: ${response.status}`);
    checkFaces(await response.json());

    if (await hasGpu()) {
      try {
        await this.open(GPU, onProgress);
        return;
      } catch {
        // The CPU always works.
      }
    }
    await this.open(CPU, onProgress);
  }

  async detect(frame: ImageBitmap): Promise<Die[]> {
    if (!this.model) {
      frame.close();
      throw new Error('The detector is not loaded');
    }
    try {
      const { rows, fit } = await this.model.run(frame);
      return toDice(rows, fit, MIN_CONFIDENCE);
    } catch (error) {
      if (this.disposed || this.running === CPU) throw error;
      // The browser can take the GPU away, for example after a long pause.
      await this.open(CPU);
      return [];
    }
  }

  dispose(): void {
    this.disposed = true;
    this.model?.dispose();
    this.model = null;
  }

  private async open(variant: Variant, onProgress?: (fraction: number) => void): Promise<void> {
    this.model?.dispose();
    this.model = null;
    const model = new WorkerModel();
    try {
      const url = `${MODELS_URL}dice-${variant.size}.tflite`;
      const info = await model.load(url, variant.accelerator, onProgress);
      if (!info.fullyAccelerated) throw new Error('The GPU cannot run the whole model');
      // The first run is slow, and shows whether it really works.
      await model.run(await createImageBitmap(new ImageData(variant.size, variant.size)));
    } catch (error) {
      model.dispose();
      throw error;
    }
    if (this.disposed) {
      model.dispose();
      throw new Error('The detector was disposed');
    }
    this.model = model;
    this.running = variant;
  }
}
