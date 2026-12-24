import { CALL_KEYS, type CallKey } from '../scoring/score.ts';
import { parseManifest } from './pack.ts';

/** Fetches a sound pack and decodes one clip per call, so playback starts at once. */
export async function loadClips(
  packUrl: string,
  context: Pick<BaseAudioContext, 'decodeAudioData'>,
  fetchFile: typeof fetch = fetch,
): Promise<Map<CallKey, AudioBuffer>> {
  const get = async (file: string) => {
    const response = await fetchFile(`${packUrl}${file}`);
    if (!response.ok) throw new Error(`Could not load ${file}: ${response.status}`);
    return response;
  };

  const result = parseManifest(await (await get('manifest.json')).json());
  if ('errors' in result) throw new Error(`Bad sound pack: ${result.errors.join(', ')}`);

  const clips = await Promise.all(
    CALL_KEYS.map(async (key) => {
      // One take per call for now; choosing between takes is M7.3.
      const file = result.pack.calls[key][0] as string;
      const data = await (await get(file)).arrayBuffer();
      return [key, await context.decodeAudioData(data)] as const;
    }),
  );
  return new Map(clips);
}

/** Plays one call at a time: a new call cuts off the previous one. */
export class CallPlayer {
  private current: AudioBufferSourceNode | null = null;
  private silent = false;
  private readonly context: AudioContext;
  private readonly clips: ReadonlyMap<CallKey, AudioBuffer>;

  constructor(context: AudioContext, clips: ReadonlyMap<CallKey, AudioBuffer>) {
    this.context = context;
    this.clips = clips;
  }

  get muted(): boolean {
    return this.silent;
  }

  /** Muting also cuts off the current call. */
  set muted(muted: boolean) {
    this.silent = muted;
    if (muted) this.current?.stop();
  }

  play(key: CallKey): void {
    const buffer = this.clips.get(key);
    if (!buffer || this.silent) return;

    this.current?.stop();
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);
    source.start();
    this.current = source;
  }
}
