/** The overview as a picture, to send to friends. Made on this phone. */
import { APP_NAME } from '../lib/appInfo';
import { factsOf, roundsOf, rowsOf, type Overview } from '../lib/game/overview';
import { sips } from '../lib/game/news';

const WIDTH = 1080;
const EDGE = 72;
const ROW = 92;

function draw(overview: Overview): HTMLCanvasElement {
  const rows = rowsOf(overview);
  const hasEvening = !!overview.evening;
  const facts = factsOf(overview);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = 330 + rows.length * ROW + (facts.length ? 50 + facts.length * 112 : 0) + 110;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  const color = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const write = (text: string, y: number, font: string, fill: string, right = false) => {
    context.font = font;
    context.fillStyle = fill;
    context.textAlign = right ? 'right' : 'left';
    context.fillText(text, right ? WIDTH - EDGE : EDGE, y, right ? 320 : WIDTH - 2 * EDGE);
  };
  const display = (size: number) => `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const small = (size: number) => `500 ${size}px Barlow, sans-serif`;

  context.fillStyle = color('--bg');
  context.fillRect(0, 0, WIDTH, canvas.height);
  write('Who drank what?', 160, display(120), color('--yellow'));
  write(`Mexxen, ${roundsOf(overview)}`, 225, small(42), color('--dim'));

  const column = (text: string, right: number, y: number, font: string, fill: string) => {
    context.font = font;
    context.fillStyle = fill;
    context.textAlign = 'right';
    context.fillText(text, right, y, 200);
  };
  const [first, second] = [WIDTH - EDGE - 230, WIDTH - EDGE];
  let y = 330;
  if (hasEvening) {
    column('This game', first, y - 80, small(34), color('--dim'));
    column('Evening', second, y - 80, small(34), color('--dim'));
  }
  rows.forEach((row, index) => {
    if (index === 0 && row.sips) {
      context.fillStyle = color('--red');
      context.fillRect(EDGE - 24, y - 66, WIDTH - 2 * EDGE + 48, ROW - 4);
    }
    context.font = display(64);
    context.fillStyle = color('--ink');
    context.textAlign = 'left';
    context.fillText(row.name, EDGE, y, WIDTH - 2 * EDGE - (hasEvening ? 450 : 340));
    if (hasEvening) {
      column(String(row.sips ?? '–'), first, y, display(64), color('--ink'));
      column(String(row.evening), second, y, display(64), color('--ink'));
    } else {
      write(sips(row.sips ?? 0), y, display(64), color('--ink'), true);
    }
    y += ROW;
  });
  y += 20;
  for (const { label, value } of facts) {
    write(label, y, small(34), color('--dim'));
    write(value, y + 52, display(52), color('--ink'));
    y += 112;
  }
  write(`${APP_NAME} · ${location.host}`, canvas.height - 48, small(34), color('--dim'));
  return canvas;
}

/** Opens the share menu of the phone. Where that can't share pictures, it saves the picture. */
export async function shareOverview(overview: Overview): Promise<void> {
  const canvas = draw(overview);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No picture');
  const file = new File([blob], 'mexxen.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return; // changed their mind
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
