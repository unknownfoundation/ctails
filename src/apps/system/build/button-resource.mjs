// Snapshots use product-relative destinations and the SVG bytes those destinations identify.
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { builtOf } from './paths.mjs';

export function readBuiltFile(address) {
  const [product, ...segments] = address.split('/');
  return readFileSync(join(builtOf(product), ...segments), 'utf8');
}

export function extractControl(markup, tag, attribute) {
  const elements = /<(button|a|label)\b([^>]*)>[\s\S]*?<\/\1>/g;
  for (const [html, name, attributes] of markup.matchAll(elements)) {
    if (name === tag && attributes.includes(' ' + attribute)) return html;
  }
  throw new Error('No button specimen for ' + attribute);
}

export function resolveControlAddresses(markup, source) {
  return markup.replace(/\b(src|href)="([^"]+)"/g, (original, attribute, address) => {
    if (/^(?:[a-z]+:|#)/i.test(address)) return original;
    const destination = posix.normalize(posix.join(posix.dirname(source), address));
    if (attribute === 'href') return `href="${posix.relative('system', destination)}" target="_blank" rel="noopener"`;
    const product = source.split('/')[0];
    const svg = readFileSync(join(builtOf(product), '..', destination));
    return `src="data:image/svg+xml;base64,${svg.toString('base64')}"`;
  });
}
