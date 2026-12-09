// The family owns the six spacing and type relationships, the window layers and the control travel.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(resolveSourceUrl('src/family/' + file), 'utf8');
const tokens = file => JSON.parse(read('tokens/' + file + '.tokens.json')).items.flatMap(group => group.tokens ?? []);
const values = (...files) => Object.fromEntries(files.flatMap(tokens).filter(token => token.name).map(token => [token.name, token.$value]));
const sheetStyles = () => ['sheet', 'shapes'].map(name => read('components/sheet/' + name + '.css')).join('\n');

describe('recurring family roles', () => {
  it('F1 gives each spacing relationship its existing scale step and a family reader', () => {
    const roles = {
      'heading-gap': 's-2', 'list-gap': 's-2', 'control-gap': 's-3', 'panel-padding': 's-4',
      'section-gap': 's-5', 'window-row-gap': 's-4',
    };
    const styles = ['row', 'notice'].map(name => read('components/' + name + '/' + name + '.css')).join('\n') + sheetStyles();
    for (const [role, step] of Object.entries(roles)) {
      assert.equal(values('components', 'interaction')['--' + role], 'var(--' + step + ')', role);
      assert.ok(styles.includes('var(--' + role + ')'), role);
    }
  });

  it('F2 gives the six type roles a palette face, scale size, weight and leading', () => {
    const roles = {
      title: ['face-head', 't-4', 'w-head', 'lh-tight'],
      section: ['face-head', 't-3', 'w-head', 'lh-tight'],
      subheading: ['face-head', 't-2', 'w-head', 'lh-tight'],
      body: ['face-text', 't-1', 'text-w', 'lh-text'],
      secondary: ['face-text', 't-1', 'text-w', 'lh-wrap'],
      label: ['face-text', 't-1', 'label-w', 'lh-wrap'],
    };
    for (const [role, steps] of Object.entries(roles)) {
      assert.equal(values('components', 'interaction')['--type-' + role], `var(--${steps[2]}) var(--${steps[1]})/var(--${steps[3]}) var(--${steps[0]})`, role);
    }
    const bar = read('components/bar/bar.css');
    assert.equal(values('components')['--family-wordmark-narrow'], '0.875rem');
    assert.match(bar, /@container fam \(max-width: 40rem\)[\s\S]*\.fam-name \{ --fam-name-size: var\(--family-wordmark-narrow\)/);
  });

  it('F3 gives the family lift its own name and one button both shadow inputs and every state', () => {
    assert.equal(values('components')['--family-hover-lift'], 'calc(var(--family-press-depth) * -1)');
    const button = read('components/button/button.css');
    assert.match(button, /--button-shadow-x/);
    assert.match(button, /--button-shadow-depth/);
    assert.match(button, /var\(--family-hover-lift\)/);
    for (const state of ['hover', 'active', 'focus-visible', 'disabled']) assert.ok(button.includes(':' + state), state);
    for (const name of ['button', 'chip', 'choice', 'tabs']) {
      assert.doesNotMatch(read(`components/${name}/${name}.css`), /var\(--lift\)/);
    }
  });


  it('F4 and F5 give both sheets one layer scale and a named veil', () => {
    const components = values('components', 'interaction');
    assert.ok(Number(components['--layer-bar']) < Number(components['--layer-sheet-veil']));
    assert.ok(Number(components['--layer-sheet-veil']) < Number(components['--layer-sheet']));
    const sheet = sheetStyles();
    assert.match(sheet, /z-index: var\(--layer-sheet\)/);
    assert.match(sheet, /background: var\(--sheet-veil\)/);
    for (const name of ['--waiting-opacity', '--done-opacity']) {
      const token = tokens('interaction').find(token => token.name === name);
      assert.ok(Number(token?.$value) > 0 && Number(token.$value) < 1, name);
      assert.ok(token.$description, name);
    }
  });

  it('keeps the reading measure on the shell body and assigns the veil to the native backdrop', () => {
    const shapes = read('components/sheet/shapes.css');
    assert.match(shapes, /\.family-sheet-reading > \.family-sheet-body[^{}]*\{[^}]*max-inline-size: var\(--measure\)/);
    assert.match(shapes, /\.family-sheet::backdrop \{[^}]*background: var\(--sheet-veil\)/);
    assert.doesNotMatch(shapes, /family-sheet-veil|:not\(dialog/);
    assert.doesNotMatch(shapes, /--family-sheet-inset: var\(--section-gap/);
  });

  it('keeps the heading and list roles responsive without moving a glyph or resizing its chip', () => {
    const search = read('components/search/search.css');
    const signs = read('components/service/service.css');
    const links = read('components/source-links/source-links.css');
    const changedRoles = { ...values('components'), '--heading-gap': '31px', '--list-gap': '29px' };
    const declaration = (css, selector) => css.split(selector + ' {')[1]?.split('}')[0];
    const gap = (css, selector) => /(?:^|;|\s)gap: (var\(--[\w-]+\))/.exec(declaration(css, selector))?.[1];
    const resolve = value => changedRoles[value?.slice(4, -1)] ?? value;
    assert.equal(resolve(gap(search, '.search')), '31px');
    assert.equal(resolve(gap(signs, '.signs')), '29px');
    assert.equal(gap(links, ':is(.source-link, .section-source)'), 'var(--s-2)');
    assert.doesNotMatch(declaration(links, '.source-link'), /padding-inline: var\(--control-gap/);
  });

  it('F7 gives adopters a single reference for the family roles and source links', () => {
    const docs = file => readFileSync(new URL('../../../docs/family/' + file, import.meta.url), 'utf8');
    for (const subject of ['--heading-gap', '--type-title', '--sheet-veil', 'renderAboutBody', 'renderConfirmationSheet', 'renderSourceLinks', 'renderSectionSources']) {
      assert.ok(docs('ui-design-system.html').includes(subject), subject);
    }
    assert.match(docs('contract.md'), /\[Source Links\]\(ui-design-system\.html#source-links\)/);
  });
});
