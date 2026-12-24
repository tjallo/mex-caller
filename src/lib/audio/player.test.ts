import { describe, expect, it, vi } from 'vitest';
import { CALL_KEYS } from '../scoring/score';
import { CallPlayer, loadClips } from './player';

const manifest = {
  id: 'test',
  name: 'Test',
  language: 'en',
  license: 'CC0-1.0',
  calls: Object.fromEntries(CALL_KEYS.map((key) => [key, [`${key}.mp3`]])),
};

// Each fake file holds its own name, and decoding returns that name.
const fetchFile = (body: unknown, missing = '') =>
  (async (url: string) => {
    const file = url.replace('pack/', '');
    if (file === missing) return new Response(null, { status: 404 });
    return new Response(file === 'manifest.json' ? JSON.stringify(body) : file);
  }) as typeof fetch;

const decoder = {
  decodeAudioData: async (data: ArrayBuffer) =>
    new TextDecoder().decode(data) as unknown as AudioBuffer,
};

describe('loadClips', () => {
  it('decodes a clip for every call', async () => {
    const clips = await loadClips('pack/', decoder, fetchFile(manifest));
    expect(clips.size).toBe(21);
    expect(clips.get('54')).toEqual(['54.mp3']);
  });

  it('fails on a missing file', async () => {
    await expect(loadClips('pack/', decoder, fetchFile(manifest, '21.mp3'))).rejects.toThrow(
      '21.mp3: 404',
    );
  });

  it('fails on a bad manifest', async () => {
    await expect(loadClips('pack/', decoder, fetchFile({}))).rejects.toThrow('Bad sound pack');
  });
});

describe('CallPlayer', () => {
  const setup = () => {
    const sources: { buffer: unknown; start: () => void; stop: () => void }[] = [];
    const context = {
      destination: {},
      createBufferSource: () => {
        const source = { buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
        sources.push(source);
        return source;
      },
    } as unknown as AudioContext;
    const clips = new Map([
      ['21', ['mex' as unknown as AudioBuffer]],
      ['54', ['fifty-four' as unknown as AudioBuffer]],
    ] as const);
    return { player: new CallPlayer(context, clips), context, sources };
  };

  it('cuts off the previous call', () => {
    const { player, sources } = setup();
    player.play('21');
    player.play('54');

    expect(sources.map((s) => s.buffer)).toEqual(['mex', 'fifty-four']);
    expect(sources[0]?.stop).toHaveBeenCalledOnce();
    expect(sources[1]?.start).toHaveBeenCalledOnce();
    expect(sources[1]?.stop).not.toHaveBeenCalled();
  });

  it('ignores a call without a clip', () => {
    const { player, sources } = setup();
    player.play('31');
    expect(sources).toHaveLength(0);
  });

  it('is silent while muted, and cuts off the current call', () => {
    const { player, sources } = setup();
    player.play('21');
    player.muted = true;
    expect(sources[0]?.stop).toHaveBeenCalledOnce();
    player.play('54');
    expect(sources).toHaveLength(1);
    player.muted = false;
    player.play('54');
    expect(sources).toHaveLength(2);
  });

  it('varies the takes, without playing one twice in a row', () => {
    const { context, sources } = setup();
    const takes = ['a', 'b', 'c'] as unknown as AudioBuffer[];
    const player = new CallPlayer(context, new Map([['54', takes]] as const), () => 0);
    for (let i = 0; i < 4; i += 1) player.play('54');
    expect(sources.map((source) => source.buffer)).toEqual(['a', 'b', 'a', 'b']);
    player.play('21');
    expect(sources).toHaveLength(4);
  });
});
