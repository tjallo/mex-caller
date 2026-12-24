import { toDice } from './rows.ts';
import type { Detector, Die } from './types.ts';
import { WorkerModel } from './workerModel.ts';

const MIN_CONFIDENCE = 0.25;

/** Reads dice with a YOLO model. Its six classes must be the faces 1 to 6, in order. */
export class YoloDetector implements Detector {
  private readonly model = new WorkerModel();
  private readonly modelUrl: string;

  constructor(modelUrl: string) {
    this.modelUrl = modelUrl;
  }

  async load(onProgress?: (fraction: number) => void): Promise<void> {
    await this.model.load(this.modelUrl, 'wasm', onProgress);
  }

  async detect(frame: ImageBitmap): Promise<Die[]> {
    const { rows, fit } = await this.model.run(frame);
    return toDice(rows, fit, MIN_CONFIDENCE);
  }

  dispose(): void {
    this.model.dispose();
  }
}
