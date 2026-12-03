// Exercise source checking through the same discovery and command used by check.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const CHECKS = fileURLToPath(new URL('../../../scripts/check/all.mjs', import.meta.url));
const WORDS = 'Service selection';

const PLANTS = {
  'src/family/features/write.js': [
    "node.textContent = 'Text written by script';",
    'node.innerText = "Another script word";',
    "node['outerHTML'] = '<strong>Replacement text</strong>';",
    "node.setAttribute(\n  'aria-label', 'Attribute written by script');",
    "node.insertAdjacentHTML('beforeend', '<span title=\"Inserted label\">Inserted markup</span>');",
    'node.placeholder = enabled ? `Enter a name` : word("player.name");',
    "node.ariaLabel = 'Reflected label';",
    "const TITLE = 'Named literal'; node.title = TITLE;",
    "node.append('Appended text', document.createTextNode('Created text'));",
  ].join('\n'),
  'src/apps/sample/components/heading.mjs': [
    'export const heading = title => `<h2>Template text ${title}</h2>`;',
    'export const option = active => `<li>${active ? "Conditional text" : ""}</li>`;',
    'export const image = `<img alt="Component image" title="Component title">`;',
  ].join('\n'),
  'src/apps/sample/components/heading.html': '<h1>Component markup</h1><input placeholder=Search>',
  'src/apps/sample/components/heading.css': 'h2::before { content: "Generated text" / "Spoken generated text"; }',
};

function withSources(sources, examine) {
  const root = mkdtempSync(join(tmpdir(), 'interface-words-'));
  try {
    for (const [name, source] of Object.entries(sources)) {
      const path = join(root, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, source);
    }
    examine(spawnSync(process.execPath, [CHECKS, '--check=interface-words', '--root=' + root], { encoding: 'utf8' }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('WC.01 check discovers and refuses letters in scripts, templates, markup and CSS content', () => {
  withSources(PLANTS, ({ status, stdout, stderr }) => {
    assert.equal(status, 1, stdout + stderr);
    for (const word of ['Text written by script', 'Another script word', 'Replacement text', 'Attribute written by script',
      'Inserted label', 'Inserted markup', 'Enter a name', 'Reflected label', 'Named literal', 'Appended text',
      'Created text', 'Template text', 'Conditional text', 'Component image', 'Component title', 'Component markup',
      'Search', 'Generated text', 'Spoken generated text']) {
      assert.ok(stdout.includes(JSON.stringify(word)), stdout);
    }
    assert.match(stdout, /19 findings/);
  });
});

test('WC.02 identical letters pass from a record and fail when written as a literal', () => {
  const files = {
    'src/apps/sample/data/cards.json': JSON.stringify([{ name: WORDS, line: WORDS }]),
    'src/apps/sample/components/card.mjs': [
      'import cards from "../../data/cards.json" with {type: "json"};',
      'const [card] = cards;',
      'export const markup = `<h2 title="${card.name}">${card.line}</h2><span>${cards.length}</span>`;',
      'node.textContent = card.line; node.title = player.name;',
      'node.className = "card-title"; node.setAttribute("aria-labelledby", "card-title");',
      '// node.textContent = "A comment";',
    ].join('\n'),
    'src/family/components/card.css': '/* content: "comment"; */ .card::after { content: attr(data-heading); }',
  };
  withSources(files, ({ status, stdout, stderr }) => {
    assert.equal(status, 0, stdout + stderr);
    assert.match(stdout, /interface-words: .*0 findings/);
  });
  files['src/apps/sample/components/card.mjs'] += '\nnode.textContent = ' + JSON.stringify(WORDS) + ';';
  withSources(files, ({ status, stdout, stderr }) => {
    assert.equal(status, 1, stdout + stderr);
    assert.match(stdout, /card\.mjs:7: textContent "Service selection"/);
    assert.match(stdout, /1 finding\b/);
  });
});

test('WC.05 the production templates take their words from the locale files', () => {
  const result = spawnSync(process.execPath, [CHECKS, '--check=interface-words'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /interface-words: [1-9]\d* family sources read, [1-9]\d* site sources read, .*0 findings/);
  assert.match(result.stdout, /all: 1 checks run, 0 failed/);
});
