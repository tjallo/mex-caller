import { getWebGpuDevice, loadAndCompile, loadLiteRt, Tensor } from '@litertjs/core';
import type { CompiledModel } from '@litertjs/core';
import { letterbox, toPlanes } from './letterbox.ts';
import type { Accelerator, Reply, Request } from './protocol.ts';

const scope = self as unknown as {
  postMessage(reply: Reply, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  importScripts: (url: string) => void;
  Module?: { locateFile: (file: string) => string };
};

if (import.meta.env.DEV) {
  // The dev server only has module workers, where importScripts is not allowed. LiteRT needs it.
  scope.importScripts = (url) => {
    const request = new XMLHttpRequest();
    request.open('GET', url, false);
    request.send();
    (0, eval)(request.responseText);
  };
}

let model: CompiledModel;
let size: number;
let input: Float32Array<ArrayBuffer>;
let context: OffscreenCanvasRenderingContext2D;

async function download(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`Could not load ${url}: ${response.status}`);
  const total = Number(response.headers.get('content-length'));
  const chunks: Uint8Array[] = [];
  let received = 0;
  const reader = response.body.getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    chunks.push(part.value);
    received += part.value.length;
    // The length is missing or too small when the server compresses the file.
    if (total) scope.postMessage({ type: 'progress', fraction: Math.min(1, received / total) });
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

async function load(runtimeUrl: string, modelUrl: string, accelerator: Accelerator) {
  // LiteRT would otherwise look for its .wasm file next to this worker.
  scope.Module = { locateFile: (file) => `${runtimeUrl}${file}` };
  const [bytes] = await Promise.all([download(modelUrl), loadLiteRt(runtimeUrl)]);
  if (accelerator === 'webgpu' && !getWebGpuDevice()) throw new Error('No WebGPU device');
  model = await loadAndCompile(bytes, { accelerator, cpuOptions: { numThreads: 1 } });

  const shape = [...(model.getInputDetails()[0]?.shape ?? [])];
  size = shape[2] ?? 0;
  if (shape.join() !== [1, 3, size, size].join()) throw new Error(`Unexpected input: ${shape}`);
  input = new Float32Array(3 * size * size);
  const canvas = new OffscreenCanvas(size, size);
  const created = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!created) throw new Error('No canvas in the worker');
  context = created;
  scope.postMessage({
    type: 'loaded',
    info: { size, fullyAccelerated: accelerator === 'wasm' || model.isFullyAccelerated },
  });
}

async function run(frame: ImageBitmap) {
  const fit = letterbox(frame.width, frame.height, size);
  context.fillStyle = 'rgb(114 114 114)'; // the padding the model was trained with
  context.fillRect(0, 0, size, size);
  context.drawImage(frame, fit.x, fit.y, fit.w, fit.h);
  frame.close();
  toPlanes(context.getImageData(0, 0, size, size).data, input);

  const started = performance.now();
  const tensor = new Tensor(input, [1, 3, size, size]);
  const outputs = await model.run(tensor);
  const output = outputs[0];
  if (!output) throw new Error('The model gave no output');
  // Copied, because the original may be a view of the runtime's own memory.
  const rows = new Float32Array((await output.data()) as Float32Array);
  const modelMs = performance.now() - started;

  // LiteRT does not free tensors by itself.
  for (const each of [tensor, ...outputs]) if (!each.deleted) each.delete();
  scope.postMessage({ type: 'result', rows, fit, modelMs }, [rows.buffer]);
}

scope.onmessage = ({ data }) => {
  const work =
    data.type === 'load' ? load(data.runtimeUrl, data.modelUrl, data.accelerator) : run(data.frame);
  work.catch((error: unknown) => {
    scope.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  });
};
