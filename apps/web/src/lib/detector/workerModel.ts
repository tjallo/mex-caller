import ModelWorker from './model.worker.ts?worker';
import type { Accelerator, Inference, ModelInfo, Reply, Request } from './protocol.ts';

const RUNTIME_URL = new URL(`${import.meta.env.BASE_URL}litert/`, document.baseURI).href;

/** Runs a model in its own worker, so the screen never freezes. Handles one request at a time. */
export class WorkerModel {
  private readonly worker = new ModelWorker();
  private pending: { resolve: (reply: Reply) => void; reject: (error: Error) => void } | null =
    null;
  private onProgress: ((fraction: number) => void) | undefined;

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.type === 'progress') {
        this.onProgress?.(data.fraction);
        return;
      }
      const pending = this.pending;
      this.pending = null;
      if (data.type === 'error') pending?.reject(new Error(data.message));
      else pending?.resolve(data);
    };
    this.worker.onerror = (event) => this.fail(event.message || 'The worker failed');
  }

  async load(
    modelUrl: string,
    accelerator: Accelerator = 'wasm',
    onProgress?: (fraction: number) => void,
  ): Promise<ModelInfo> {
    this.onProgress = onProgress;
    const reply = await this.request({
      type: 'load',
      runtimeUrl: RUNTIME_URL,
      modelUrl: new URL(modelUrl, document.baseURI).href,
      accelerator,
    });
    if (reply.type !== 'loaded') throw new Error(`Unexpected reply: ${reply.type}`);
    return reply.info;
  }

  /** Takes ownership of the frame. */
  async run(frame: ImageBitmap): Promise<Inference> {
    const reply = await this.request({ type: 'run', frame }, [frame]);
    if (reply.type !== 'result') throw new Error(`Unexpected reply: ${reply.type}`);
    return reply;
  }

  dispose(): void {
    this.worker.terminate();
    this.fail('The model was disposed');
  }

  private request(message: Request, transfer: Transferable[] = []): Promise<Reply> {
    if (this.pending) return Promise.reject(new Error('The model is busy'));
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
      this.worker.postMessage(message, transfer);
    });
  }

  private fail(message: string): void {
    this.pending?.reject(new Error(message));
    this.pending = null;
  }
}
