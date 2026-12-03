// Read the restricted source format and resolve its prose, section and rule references.
import { existsSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { escapeHtml as escape } from '../../build/escape.mjs';

const code = text => `<code>${escape(text)}</code>`;
const headingId = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const inline = text => text.split(/(`[^`]+`|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g).map(part => {
  if (part.startsWith('`') && part.endsWith('`')) return code(part.slice(1, -1));
  const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
  if (link) {
    if (/^(?:\/\/|[a-z][a-z0-9+.-]*:)/i.test(link[2]) && !/^https?:/.test(link[2])) throw new Error(`Unsupported link ${link[2]}`);
    return `<a href="${escape(link[2])}">${inline(link[1])}</a>`;
  }
  if (part.startsWith('**') && part.endsWith('**')) return `<strong>${escape(part.slice(2, -2))}</strong>`;
  if (part.startsWith('*') && part.endsWith('*')) return `<em>${escape(part.slice(1, -1))}</em>`;
  return escape(part);
}).join('');

function table(headings, rows) {
  return `<div class="table-wrap"><table><thead><tr>${headings.map(heading => `<th scope="col">${heading}</th>`).join('')}</tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>`;
}
const row = (cells, attrs = '') => `<tr${attrs}>${cells.map((cell, i) => i ? `<td>${cell}</td>` : `<th scope="row">${cell}</th>`).join('')}</tr>`;
const splitRow = text => text.trim().slice(1, -1).split(/(?<!\\)\|/).map(cell => inline(cell.trim().replaceAll('\\|', '|')));
const listMarker = /^ *(?<marker>[-*]|\d+\.) (?<text>.+)$/;

function prose(lines) {
  const output = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i++];
    if (!line.trim()) continue;
    if (line.startsWith('```')) {
      const end = lines.indexOf('```', i);
      if (end < 0) throw new Error('Unclosed code block');
      output.push(`<pre>${code(lines.slice(i, end).join('\n'))}</pre>`);
      i = end + 1;
    } else if (line.startsWith('|')) {
      if (!/^\|(?:\s*:?-+:?\s*\|)+$/.test(lines[i++])) throw new Error('A table needs a heading separator');
      const headings = splitRow(line);
      const rows = [];
      while (lines[i]?.startsWith('|')) {
        const cells = splitRow(lines[i++]);
        if (cells.length !== headings.length) throw new Error('A table row must have one cell per heading');
        rows.push(row(cells));
      }
      output.push(table(headings, rows));
    } else if (listMarker.test(line)) {
      const tag = /\d/.test(listMarker.exec(line).groups.marker) ? 'ol' : 'ul';
      const items = [listMarker.exec(line).groups.text];
      while (listMarker.test(lines[i])) items.push(listMarker.exec(lines[i++]).groups.text);
      output.push(`<${tag}>${items.map(item => `<li>${inline(item)}</li>`).join('')}</${tag}>`);
    } else if (/^#{3,4} /.test(line)) {
      const [mark, ...words] = line.split(' ');
      const title = words.join(' ');
      const id = / \{#([a-z0-9-]+)\}$/.exec(title);
      const label = id ? title.slice(0, id.index) : title;
      output.push(`<h${mark.length} id="${id?.[1] ?? headingId(label)}">${inline(label)}</h${mark.length}>`);
    } else {
      const paragraph = [line];
      while (lines[i]?.trim() && !/^(?:\||#{3,4} |```)/.test(lines[i]) && !listMarker.test(lines[i])) paragraph.push(lines[i++]);
      output.push(`<p>${inline(paragraph.join(' '))}</p>`);
    }
  }
  return output.join('\n');
}

function parseSource(file, text) {
  const [heading, ...lines] = text.trimEnd().split(/\r?\n/);
  if (!heading.startsWith('# ')) throw new Error(`${file}:1: the document needs a title`);
  const sections = [];
  let section;
  let fenced = false;
  for (const [i, line] of lines.entries()) {
    const at = `${file}:${i + 2}`;
    if (line.startsWith('```')) fenced = !fenced;
    if (!fenced && line.startsWith('## ')) {
      const match = /^## (?<title>.+) \{#(?<id>[a-z0-9-]+)\}$/.exec(line);
      if (!match) throw new Error(`${at}: the section needs an explicit id`);
      if (sections.some(candidate => candidate.id === match.groups.id)) throw new Error(`${at}: duplicate section ${match.groups.id}`);
      section = { ...match.groups, blocks: [] };
      sections.push(section);
    } else if (section && !fenced && line.startsWith('@')) {
      const match = /^@([a-z-]+) (.+)$/.exec(line);
      if (!match) throw new Error(`${at}: incomplete directive ${line}`);
      section.blocks.push({ at, kind: match[1], argument: match[2] });
    } else if (section) {
      const previous = section.blocks.at(-1);
      if (previous?.kind === 'prose') previous.lines.push(line);
      else section.blocks.push({ at, kind: 'prose', lines: [line] });
    } else if (line.trim()) throw new Error(`${at}: content must belong to a section`);
  }
  if (!sections.length) throw new Error(`${file}:1: the document needs a section`);
  return { title: heading.slice(2), sections };
}

function rule(root, file, argument) {
  const [statement, ...proofs] = argument.split(' | ');
  if (!proofs.length) throw new Error(`Rule needs evidence: ${statement}`);
  const links = proofs.map(proof => {
    const [path, label = path] = proof.split(' :: ');
    if (!/^(?:tests|scripts\/check)\/[a-z0-9/.-]+\.mjs$/.test(path) || path.split('/').includes('..') ||
        !existsSync(join(root, path)) || !statSync(join(root, path)).isFile()) throw new Error(`Unknown test ${path}`);
    return `<a href="${posix.relative(dirname(file), path)}">${escape(label)}</a>`;
  });
  return row([inline(statement), links.join(', ')], ' class="design-rule"');
}

export { code, inline, parseSource, prose, row, rule, table };
