import { CALL_KEYS, type CallKey } from '../scoring/score.ts';
import { parseManifest } from './pack.ts';

/** The takes of every call. */
export type Clips = ReadonlyMap<CallKey, readonly AudioBuffer[]>;

/** Fetches a sound pack and decodes all takes of every call, so playback starts at once. */
export async function loadClips(
  packUrl: string,
  context: Pick<BaseAudioContext, 'decodeAudioData'>,
  fetchFile: typeof fetch = fetch,
): Promise<Clips> {
  const get = async (file: string) => {
    const response = await fetchFile(`${packUrl}${file}`);
    if (!response.ok) throw new Error(`Could not load ${file}: ${response.status}`);
    return response;
  };

  const result = parseManifest(await (await get('manifest.json')).json());
  if ('errors' in result) throw new Error(`Bad sound pack: ${result.errors.join(', ')}`);

  const clips = await Promise.all(
    CALL_KEYS.map(async (key) => {
      const takes = result.pack.calls[key].map(async (file) =>
        context.decodeAudioData(await (await get(file)).arrayBuffer()),
      );
      return [key, await Promise.all(takes)] as const;
    }),
  );
  return new Map(clips);
}

/** Plays one call at a time: a new call cuts off the previous one. */
export class CallPlayer {
  private current: AudioBufferSourceNode | null = null;
  private silent = false;
  private readonly context: AudioContext;
  private readonly clips: Clips;
  private readonly random: () => number;
  private readonly lastTake = new Map<CallKey, AudioBuffer>();

  constructor(context: AudioContext, clips: Clips, random = Math.random) {
    this.context = context;
    this.clips = clips;
    this.random = random;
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
    if (this.silent) return;
    const buffer = this.chooseTake(key);
    if (!buffer) return;

    this.current?.stop();
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);
    source.start();
    this.current = source;
  }

  /** Any take, but not the same one twice in a row. */
  private chooseTake(key: CallKey): AudioBuffer | undefined {
    const takes = this.clips.get(key) ?? [];
    const others = takes.filter((take) => takes.length === 1 || take !== this.lastTake.get(key));
    const take = others[Math.floor(this.random() * others.length)];
    if (take) this.lastTake.set(key, take);
    return take;
  }
}
