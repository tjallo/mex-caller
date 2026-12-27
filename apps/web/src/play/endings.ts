import type { Ending } from '../lib/game/engine';

/** What can be chosen before a game. The first one is the default. */
export const ENDINGS: readonly { label: string; ending?: Ending }[] = [
  { label: 'when you stop it' },
  { label: 'after 5 rounds', ending: { type: 'rounds', count: 5 } },
  { label: 'after 10 rounds', ending: { type: 'rounds', count: 10 } },
  { label: 'after 20 rounds', ending: { type: 'rounds', count: 20 } },
  { label: 'when someone has 20 sips', ending: { type: 'sips', count: 20 } },
];
