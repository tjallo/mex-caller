/** Checks that every internal link of the built site leads to a page, and to a heading on it. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '.vitepress/dist');
const base = '/mex-caller/';
const pages = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.html') && file !== '404.html',
);
const idsOf = (html: string) =>
  new Set([...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]));

let checked = 0;
const errors: string[] = [];
for (const page of pages) {
  const html = readFileSync(join(root, page), 'utf8');
  const url = new URL(page.replace(/(index)?\.html$/, ''), `http://site${base}`);
  for (const [, link = ''] of html.matchAll(/<a [^>]*?href="([^"]+)"/g)) {
    const target = new URL(link, url);
    if (target.origin !== url.origin) continue;
    checked += 1;
    const path = decodeURI(target.pathname).slice(base.length);
    const file = [`${path}.html`, join(path, 'index.html'), path].find(
      (name) => name && /\.\w+$/.test(name) && existsSync(join(root, name)),
    );
    if (!target.pathname.startsWith(base) || !file) errors.push(`${page}: no page for ${link}`);
    else if (target.hash) {
      const ids = idsOf(readFileSync(join(root, file), 'utf8'));
      if (!ids.has(decodeURIComponent(target.hash.slice(1)))) {
        errors.push(`${page}: no heading for ${link}`);
      }
    }
  }
}
for (const error of new Set(errors)) console.error(error);
console.log(`${checked} links on ${pages.length} pages checked, ${errors.length} broken`);
process.exit(errors.length > 0 || checked === 0 ? 1 : 0);
