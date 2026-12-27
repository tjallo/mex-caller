/** Everything in the app that somebody else made. */
import svelte from '../../../../node_modules/svelte/LICENSE.md?raw';
import uqr from '../../../../node_modules/uqr/LICENSE?raw';
import zod from '../../../../node_modules/zod/LICENSE?raw';

export interface Part {
  name: string;
  about: string;
  licence: string;
  /** Where it comes from. */
  url: string;
  /** The text of the licence: a file or page, or the text itself. */
  textUrl?: string;
  text?: string;
}

const APACHE = `${import.meta.env.BASE_URL}licenses/Apache-2.0.txt`;
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/';

export const PARTS: readonly Part[] = [
  {
    name: 'Ultralytics YOLO26n',
    about: 'The dice model is trained on top of it, and has the same licence.',
    licence: 'AGPL-3.0',
    url: 'https://docs.ultralytics.com/models/yolo26/',
    textUrl: 'https://www.gnu.org/licenses/agpl-3.0.html',
  },
  {
    name: 'DiceDetection',
    about: 'Photos by mso3255. The dice model learned from a selection of them, resized.',
    licence: 'CC BY 4.0',
    url: 'https://universe.roboflow.com/mso3255/dicedetection-a70dv',
    textUrl: CC_BY,
  },
  {
    name: 'Dice Tracker D6',
    about: 'Photos by bbdicetracker. The dice model learned from a selection of them, resized.',
    licence: 'CC BY 4.0',
    url: 'https://universe.roboflow.com/bbdicetracker/dice-tracker-d6',
    textUrl: CC_BY,
  },
  {
    name: '6 Sided Dice',
    about: 'Photos by Roboflow. The dice model learned from them.',
    licence: 'Public domain',
    url: 'https://universe.roboflow.com/roboflow-gw7yv/dice',
  },
  {
    name: 'Kokoro-82M',
    about: 'The computer voice that made the calls.',
    licence: 'Apache-2.0',
    url: 'https://huggingface.co/hexgrad/Kokoro-82M',
    textUrl: APACHE,
  },
  {
    name: 'LiteRT.js',
    about: 'Runs the dice model. By Google.',
    licence: 'Apache-2.0',
    url: 'https://github.com/google-ai-edge/LiteRT',
    textUrl: APACHE,
  },
  {
    name: 'Barlow',
    about: 'The letters. By The Barlow Project Authors.',
    licence: 'OFL-1.1',
    url: 'https://github.com/jpt/barlow',
    textUrl: `${import.meta.env.BASE_URL}licenses/OFL-Barlow.txt`,
  },
  {
    name: 'Svelte',
    about: 'Builds the screens.',
    licence: 'MIT',
    url: 'https://svelte.dev',
    text: svelte,
  },
  {
    name: 'Zod',
    about: 'Checks the messages between phones.',
    licence: 'MIT',
    url: 'https://zod.dev',
    text: zod,
  },
  {
    name: 'uqr',
    about: 'Draws the QR code.',
    licence: 'MIT',
    url: 'https://github.com/unjs/uqr',
    text: uqr,
  },
];
