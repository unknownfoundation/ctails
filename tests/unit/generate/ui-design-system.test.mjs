// Prove generation, freshness and the document move on the held tree and on planted copies.
import { copySourceTree, resolveSourcePath } from '../../lib/roots.mjs';
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, describe, test } from 'node:test';
import { balloonSpecimens } from '../../../scripts/generate/design-system/balloon-specimens.mjs';
import { forestSpecimens } from '../../../scripts/generate/design-system/forest-specimens.mjs';
import { sunsetSpecimens } from '../../../scripts/generate/design-system/sunset-specimens.mjs';
import { parseSource } from '../../../scripts/generate/design-system/source.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const generator = 'scripts/generate/ui-design-system.mjs';
const checker = 'scripts/check/ui-design-system.mjs';
const family = 'docs/family/ui-design-system';
const soup = 'docs/cloudsoup/ui-design-system';
const palette = 'src/family/tokens/palettes.tokens.json';
const sheet = 'src/family/components/sheet/sheet.mjs';
const read = (path, folder = root) => readFileSync(openSourceFiles(folder).resolvePhysicalFile(path), 'utf8');
const run = (script, folder = root, ...args) => spawnSync(process.execPath, [join(folder, script), ...args], { cwd: folder, encoding: 'utf8' });
const pass = result => assert.equal(result.status, 0, result.stderr || result.stdout || result.error?.message);
const held = [family, soup];

describe('Design system pages', () => {
  let fixture;
  before(() => {
    fixture = mkdtempSync(join(tmpdir(), 'design-system-'));
    for (const folder of ['scripts', 'docs', 'tests']) {
      cpSync(join(root, folder), join(fixture, folder), { recursive: true, filter: path => !path.endsWith('/dist') });
    }
    copySourceTree(fixture, ['src/apps', 'src/family']);
    cpSync(join(root, 'package.json'), join(fixture, 'package.json'));
  });
  after(() => rmSync(fixture, { recursive: true, force: true }));

  function planted(path, transform, inspect) {
    const original = read(path, fixture);
    const modified = transform(original);
    assert.notEqual(modified, original, path);
    writeFileSync(openSourceFiles(fixture).resolvePhysicalFile(path), modified);
    try { inspect(); } finally { writeFileSync(openSourceFiles(fixture).resolvePhysicalFile(path), original); }
  }

  test('VF.03 R06 refuses an unknown option before writing either guide and generates fresh guides twice', () => {
    const pages = held.map(path => path + '.html');
    const before = pages.map(path => read(path, fixture));
    const stale = before.map((page, index) => page + `<!-- held probe ${index} -->\n`);
    pages.forEach((path, index) => writeFileSync(openSourceFiles(fixture).resolvePhysicalFile(path), stale[index]));
    try {
      const refused = run(generator, fixture, '--unknown');
      pages.forEach((path, index) => assert.ok(read(path, fixture) === stale[index], `${path} was written`));
      assert.equal(refused.status, 2, refused.stdout || refused.stderr);
      assert.match(refused.stderr, /usage: node scripts\/generate\/ui-design-system\.mjs/);
      assert.equal(refused.stdout, '');

      for (let generation = 0; generation < 2; generation++) {
        const rendered = run(generator, fixture);
        pass(rendered);
        assert.match(rendered.stdout, /5 pages generated/);
        assert.deepEqual(pages.map(path => read(path, fixture)), before);
      }
      const fresh = run(checker, fixture);
      pass(fresh);
      assert.match(fresh.stdout, /5 pages read, 0 findings/);
    } finally {
      pages.forEach((path, index) => writeFileSync(openSourceFiles(fixture).resolvePhysicalFile(path), before[index]));
    }
  });

  test('DS.01 the same inputs give the same pages without a generation date', () => {
    pass(run(generator, fixture));
    const first = held.map(path => read(path + '.html', fixture));
    pass(run(generator, fixture));
    assert.deepEqual(held.map(path => read(path + '.html', fixture)), first);
    for (const page of first) assert.doesNotMatch(page, /generated (?:at|on) \d/i);
  });

  test('DS.02 invalid directives name the source, line and missing reference before either page is written', () => {
    pass(run(generator, fixture));
    const first = held.map(path => read(path + '.html', fixture));
    const bad = [
      ['tokens absent-group', 'absent-group'],
      ['specimen missing/render.mjs rest | Missing component', 'missing/render.mjs'],
      ['specimen src/family/components/source-links/source-links.mjs absent-state | Missing state', 'absent-state'],
      ['rule Missing test | tests/absent.test.mjs', 'tests/absent.test.mjs'],
    ];
    for (const [directive, name] of bad) {
      const path = soup + '.source.md';
      const line = read(path, fixture).split('\n').length + 1;
      planted(path, original => original + '\n@' + directive + '\n', () => {
        const result = run(generator, fixture);
        assert.notEqual(result.status, 0);
        assert.ok(result.stderr.includes(path + ':' + line + ':'), result.stderr);
        assert.ok(result.stderr.includes(name), result.stderr);
        assert.deepEqual(held.map(page => read(page + '.html', fixture)), first);
      });
    }
  });

  test('DS.03 a palette change reaches the value table and styles of the specimen', () => {
    planted(palette, original => original.replace('"#8cc5f0"', '"#8cc5ef"'), () => {
      pass(run(generator, fixture));
      const page = read(family + '.html', fixture);
      assert.match(page, /<code>#8cc5ef<\/code>/);
      assert.match(page, /--ground:\s*#8cc5ef/);
    });
  });

  test('DS.04 specimen markup follows its render module', () => {
    planted(sheet, original => original.replace('class="family-sheet family-sheet-', 'data-planted-sheet="yes" class="family-sheet family-sheet-'), () => {
      pass(run(generator, fixture));
      assert.match(read(family + '.html', fixture), /data-planted-sheet/);
      assert.doesNotMatch(read(family + '.source.md', fixture), /<dialog|data-planted-sheet/);
    });
  });

  test('DS.05 freshness counts one stale page, then zero after regeneration', () => {
    pass(run(generator, fixture));
    planted(family + '.html', original => original + '<!-- stale -->\n', () => {
      const result = run(checker, fixture);
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stdout, /docs\/family\/ui-design-system\.html/);
      assert.match(result.stdout, /1 finding/);
    });
    const fresh = run(checker, fixture);
    pass(fresh);
    assert.match(fresh.stdout, /5 pages read, 0 findings/);
  });

  test('DS.06 page assets are embedded and the preview denies independent requests', () => {
    for (const path of held) {
      const page = read(path + '.html');
      assert.match(page, /data:font\/woff2;base64,/);
      assert.match(page, /data:image\/svg\+xml/);
      assert.match(page, /default-src 'none'/);
      assert.doesNotMatch(page, /<(?:link|script) [^>]*\b(?:src|href)=/i);
    }
  });

  test('DS.08 palette rows show swatches and ratios and reject a failing pair', () => {
    const page = read(family + '.html');
    assert.match(page, /class="token-swatch"/);
    assert.match(page, /18\.6:1/);
    planted(palette, original => original.replace('"#8cc5f0"', '"#15203a"'), () => {
      const result = run(generator, fixture);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /--ink.*--ground.*1\.00:1.*4\.5/);
    });
  });

  test('DS.09 each family type step has a styled line and token-derived metrics', () => {
    const page = read(family + '.html');
    for (let step = 1; step <= 7; step++) assert.match(page, new RegExp('data-type-step="--t-' + step + '"'));
    assert.match(page, /Face<\/th>.*Weight<\/th>.*Size<\/th>.*Leading<\/th>/);
  });

  test('DS.10 controls show named states and their floors, and undersized targets fail', () => {
    for (const state of ['rest', 'hover', 'pressed', 'focus', 'disabled', 'open']) {
      assert.ok(held.some(path => read(path + '.html').includes('data-state="' + state + '"')), state);
    }
    assert.match(read(soup + '.html'), /data-target="--target" data-floor="44"/);
    planted('src/family/tokens/scale.tokens.json', original => original.replace('"2.75rem"', '"1rem"'), () => {
      const result = run(generator, fixture);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /--target.*16 px.*44 px/);
    });
  });

  test('DS.10 a short declared source link is rejected when the palette and floor stay the same', () => {
    planted('src/family/components/source-links/source-links.css', original =>
      original.replace('min-block-size: var(--s-6)', 'min-block-size: 20px'), () => {
      const result = run(generator, fixture);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /\.source-link declares 20 px, below the 32 px floor/);
    });
  });

  test('DS.11 reading and confirmation specimens use all four grounds', () => {
    const page = read(family + '.html');
    for (const site of ['cloudsoup', 'cloudballoon', 'cloudforest', 'cloudsunset']) {
      for (const state of ['reading-open', 'confirmation-open']) {
        assert.match(page, new RegExp('data-state="' + state + '" data-product="' + site + '"'));
      }
    }
  });

  test('DS.12 responsive specimens declare real desktop and phone viewports', () => {
    for (const path of held) {
      const page = read(path + '.html');
      assert.match(page, /<iframe [^>]+width="1440"/);
      assert.match(page, /<iframe [^>]+width="360"/);
    }
  });

  test('DS.13 every design rule links to executable evidence', () => {
    for (const path of held) {
      const page = read(path + '.html');
      const rules = [...page.matchAll(/<tr class="design-rule">.*?<\/tr>/gs)];
      assert.equal(rules.length, 13);
      for (const [rule] of rules) assert.match(rule, /href="[^"]+\/(?:tests|scripts)\/[^"]+\.mjs/);
    }
  });

  test('DS.14 Soup links to family values and leaves the shared palette and type scale there', () => {
    const page = read(soup + '.html');
    assert.match(page, /href="\.\.\/family\/ui-design-system\.html#/);
    assert.doesNotMatch(page, /data-token="--(?:ground|face-head|t-[1-7]|r-[1-4]|s-[1-8])"/);
  });

  test('DS.15 the two pages retain the original domains and the legacy reference topics', () => {
    for (const path of held) {
      const page = read(path + '.html');
      for (const id of ['colour', 'type', 'spacing', 'controls', 'components', 'windows', 'phone', 'rules', 'values']) {
        assert.match(page, new RegExp('id="' + id + '"'));
      }
    }
    for (const id of ['accessibility', 'press-sound', 'source-links', 'page-frame']) {
      assert.match(read(family + '.html'), new RegExp('id="' + id + '"'));
    }
  });

  test('RF.06 the family guides describe content-sized actions and name CTales in the bar', () => {
    const retired = /\b(?:328|108|160) px\b|--(?:window-actions-|action-min|main-action-min)/;
    for (const path of ['docs/family/acceptance.md', family + '.source.md', family + '.html']) {
      assert.doesNotMatch(read(path), retired, path);
    }
    for (const path of ['docs/family/contract.md', family + '.source.md', family + '.html']) {
      assert.match(read(path), /(?:family )?bar[^.!?\n]*\bCTales\b/i, path);
    }
  });

  test('DS.16 removed folders and links stay out of the site tree', () => {
    for (const path of [...held, 'docs/family/design-system.md']) assert.equal(existsSync(join(root, path)), false, path);
    const paths = ['README.md', ...['docs', 'scripts'].flatMap(folder =>
      readdirSync(join(root, folder), { recursive: true }).filter(name => /\.(?:md|json|html)$/.test(name)).map(name => join(folder, name)))];
    for (const path of paths) assert.doesNotMatch(read(path), /(?:ui-design-system\/[a-z-]+\.md|(?:^|\/)family\/design-system\.md)/m, path);
  });

  test('DS.17 the Build guide and both directory mappings lead to the HTML pages', () => {
    for (const path of held) assert.ok(read('docs/repository/build.md').includes('(../' + path.replace('docs/', '') + '.html)'));
    const mappings = JSON.parse(read('scripts/check/docpaths.json'));
    for (const path of ['src/apps/<site>/components/', 'src/family/']) assert.equal(mappings[path], family + '.html');
  });

  test('DS.18 general native semantics and the content edge belong to repository conventions', () => {
    const guide = read('docs/repository/conventions.md');
    for (const term of ['fieldset', 'legend', 'details', 'summary', 'aria-expanded', 'caption', 'row headings', 'content edge']) {
      assert.ok(guide.includes(term), term);
    }
  });

  test('DS.19 Forest and Balloon own their contrast rules and Forest owns the board stacking rule', () => {
    const forest = read('docs/cloudforest/ui-design-system.html');
    const balloon = read('docs/cloudballoon/ui-design-system.html');
    assert.match(forest, /full contrast/);
    assert.match(balloon, /full contrast/);
    assert.match(forest, /board.s stacking context/);
    assert.doesNotMatch(read(family + '.html'), /board.s stacking context|at full contrast/);
  });

  test('DS.20 Soup names the executable measurement for the menu icon', () => {
    const check = read('tests/addresses/soup-sheet.mjs');
    assert.match(check, /menu-icon/);
    assert.match(read(soup + '.html'), /menu-icon[^<]*<\/a>/);
  });

  test('DS.21 the contents go straight to the design domains and use tables for values', () => {
    for (const path of held) {
      const page = read(path + '.html');
      assert.doesNotMatch(page, /<h2[^>]*>(?:Introduction|Overview|Summary)<\/h2>/i);
      assert.ok([...page.matchAll(/<table\b/g)].length >= 9);
      assert.match(page, /<nav[^>]+aria-label="Sections"/);
    }
  });
});

describe('Product design system references', () => {
  const products = ['cloudballoon', 'cloudforest', 'cloudsunset'];
  const reference = product => `docs/${product}/ui-design-system`;
  const registries = { cloudballoon: balloonSpecimens, cloudforest: forestSpecimens, cloudsunset: sunsetSpecimens };

  test('BN.04 the wrong verdict specimen gives each EFS choice its own recorded statement', () => {
    const question = 'src/apps/cloudballoon/components/question/question.mjs';
    const { patches } = balloonSpecimens[question].wrong();
    const choices = patches.find(patch => patch.selector === '.choices');
    assert.deepEqual([...choices.html.matchAll(/<p class="choice-say" data-field="([^"]+)">([^<]+)<\/p>/g)].map(match => match.slice(1)), [
      ['cloudballoon/groups/file-system.json#questions[8].choices[0].statement.text',
        'A shared file system that many servers mount over NFS (Network File System)'],
      ['cloudballoon/groups/file-system.json#questions[8].choices[1].statement.text',
        'Stages file data from separate storage systems in an AWS cache for fast processing'],
      ['cloudballoon/groups/file-system.json#questions[8].choices[2].statement.text',
        'File storage in four options based on widely used file systems: Windows File Server, Lustre, NetApp file system and OpenZFS'],
    ]);
  });

  test('DT.01 the specimen inventory names existing inputs and matches the source directives (SB.04)', () => {
    for (const product of products) {
      const source = reference(product) + '.source.md';
      const { sections } = parseSource(source, read(source));
      const directives = sections.flatMap(section => section.blocks.filter(block => block.kind === 'specimen'));
      assert.ok(directives.length > 0, source);
      assert.ok(existsSync(resolveSourcePath(join('src/apps', product, 'build.json'))), product);
      const page = read(reference(product) + '.html');
      const { specimens } = specimenPayload(page);
      const figures = [...page.matchAll(/data-module="([^"]+)" data-state="([^"]+)"[^>]*data-specimen="(\d+)"[^\n]*?<iframe[^>]+width="(\d+)"/g)];
      const listed = new Set();
      for (const { argument, at } of directives) {
        const [reference, label] = argument.split(' | ');
        const [module, names] = reference.split(' ');
        assert.ok(label && names && existsSync(resolveSourcePath(module)), at);
        for (const state of names.split(',')) {
          const name = `${module} · ${state}`;
          assert.ok(!listed.has(name), name);
          listed.add(name);
          const render = registries[product][module]?.[state];
          assert.equal(typeof render, 'function', name);
          const { measure } = render(product);
          assert.ok(measure?.selector && Number.isFinite(measure.floor) && measure.floor > 0, name);
          const matches = figures.filter(([, path, name]) => path === module && name === state);
          assert.deepEqual(matches.map(([, , , , width]) => width), ['1440', '360'], name);
          for (const [, , , index] of matches) {
            const specimen = specimens[index];
            assert.equal(specimen.style, product, name);
            assert.equal(specimen.measure.selector, measure.selector, name);
            assert.equal(specimen.measure.floor, measure.floor, name);
          }
        }
      }
      assert.equal(figures.length, listed.size * 2, product);
      assert.equal(specimens.length, listed.size, product);
    }
  });

  function specimenPayload(page) {
    return JSON.parse(page.match(/id="specimen-data" type="application\/json">(.*?)<\/script>/s)[1]);
  }

  let fixture;
  before(() => {
    fixture = mkdtempSync(join(tmpdir(), 'product-design-systems-'));
    for (const folder of ['scripts', 'docs', 'tests']) {
      cpSync(join(root, folder), join(fixture, folder), { recursive: true, filter: path => !path.endsWith('/dist') });
    }
    copySourceTree(fixture, ['src/apps', 'src/family']);
    for (const file of ['package.json', 'README.md', 'LICENSE', 'LICENSE-CONTENT']) {
      cpSync(join(root, file), join(fixture, file));
    }
  });
  after(() => rmSync(fixture, { recursive: true, force: true }));

  function generate() {
    const result = run(generator, fixture);
    pass(result);
    assert.match(result.stdout, /5 pages generated/);
  }

  function planted(files, inspect) {
    const originals = files.map(([path]) => [path, read(path, fixture)]);
    try {
      for (const [index, [path, before, after]] of files.entries()) {
        const [, original] = originals[index];
        assert.ok(original.includes(before), path);
        writeFileSync(openSourceFiles(fixture).resolvePhysicalFile(path), original.replace(before, after));
      }
      inspect();
    } finally {
      for (const [path, original] of originals) writeFileSync(openSourceFiles(fixture).resolvePhysicalFile(path), original);
    }
  }

  test('VF.03 DT.02 the existing generator uses each source and produces the same bytes twice', () => {
    generate();
    const pages = products.map(product => reference(product) + '.html');
    const original = pages.map(path => read(path, fixture));
    generate();
    assert.deepEqual(pages.map(path => read(path, fixture)), original);
    assert.deepEqual(pages.map(path => read(path)), original);
    const sources = products.map(product => [reference(product) + '.source.md', '# Cloud', '# Example Cloud']);
    planted(sources, () => {
      generate();
      for (const path of pages) {
        const page = read(path, fixture);
        assert.match(page, /<title>Example Cloud/);
        assert.doesNotMatch(page, /generated (?:at|on) \d/i);
      }
    });
  });

  test('DT.03 every specimen uses its registered production renderer and product style bundle', () => {
    const plants = {
      cloudballoon: [
        ['question/question', 'class="question"'],
        ['end-report/end-report', 'class="screen end"'],
        ['dialogs/dialogs', 'id="d-away"'],
      ],
      cloudforest: [
        ['shared/card/last-card-face', 'class="card last-card-face"'],
        ['table/pile/pile', 'class="cb"'],
        ['table/table/table', 'class="owl-prompt"'],
        ['table/question/question', 'class="family-sheet question-window"'],
        ['table/pause/pause', 'class="cover"'],
      ],
      cloudsunset: [
        ['entry-row/entry-row', 'class="row-head"'],
        ['entry-card/entry-card', 'class="source-links"'],
        ['date-dial/date-dial', 'class="dial"'],
        ['search/search', 'class="finder"'],
        ['period-tiles/period-tiles', 'class="ends-bar"'],
      ],
    };
    const modules = Object.entries(plants).flatMap(([product, parts]) => parts.map(([part, marker]) =>
      [`src/apps/${product}/components/${part}.mjs`, marker]));
    const styles = products.map(product => [`src/apps/${product}/${product}.tokens.json`,
      '"items": [', '"items": [{"selector":":root","tokens":[{"name":"--specimen-build-probe","$value":"1px"}]},']);
    planted([...modules.map(([path, marker], index) => [path, marker, `data-render-probe="${index}" ${marker}`]), ...styles], () => {
      generate();
      for (const product of products) {
        const page = read(reference(product) + '.html', fixture);
        assert.match(page, /--specimen-build-probe:\s*1px/);
        const payload = specimenPayload(page);
        const figures = [...page.matchAll(/data-module="([^"]+)"[^>]*data-specimen="(\d+)"/g)];
        assert.ok(figures.length > 0, product);
        for (const [, module, index] of figures) {
          const probe = modules.findIndex(([path]) => path === module);
          assert.ok(probe >= 0, module);
          assert.ok(payload.specimens[index].markup.includes(`data-render-probe="${probe}"`), module);
          assert.equal(payload.specimens[index].style, product);
        }
      }
    });
  });

  test('DT.04 product value tables follow a planted change in each token registry', () => {
    const tokens = ['--c-navy', '--gold', '--coral'];
    const value = '#a1b2c3';
    const files = products.map((product, index) => {
      const path = `src/apps/${product}/${product}.tokens.json`;
      const old = new RegExp(`"name"\\s*:\\s*"${tokens[index]}"\\s*,\\s*"\\$value"\\s*:\\s*"[^"]+"`).exec(read(path, fixture));
      assert.ok(old, tokens[index]);
      return [path, old[0], old[0].replace(/"[^"]+"$/, JSON.stringify(value))];
    });
    planted(files, () => {
      generate();
      for (const [index, product] of products.entries()) {
        const page = read(reference(product) + '.html', fixture);
        assert.match(page, new RegExp(`data-token="${tokens[index]}"[^\\n]+<code>${value}</code>`));
      }
    });
  });

  test('DT.06 freshness checks all five pages and docs checks each new fragment', () => {
    generate();
    const fresh = run(checker, fixture);
    pass(fresh);
    assert.match(fresh.stdout, /5 pages read, 0 findings/);
    for (const site of ['family', 'cloudsoup', ...products]) {
      const path = reference(site) + '.html';
      planted([[path, '</html>', '<!-- stale --></html>']], () => {
        const result = run(checker, fixture);
        assert.equal(result.status, 1, result.stdout + result.stderr);
        assert.ok(result.stdout.includes(path), result.stdout);
        assert.match(result.stdout, /5 pages read, 1 finding/);
        if (products.includes(site)) {
          const focused = spawnSync(process.execPath, [checker, site], { cwd: fixture, encoding: 'utf8' });
          assert.equal(focused.status, 1, focused.stdout + focused.stderr);
          assert.match(focused.stdout, /1 page read, 1 finding/);
        }
      });
    }
    const links = products.map(site => [`docs/${site}/overview.md`, 'ui-design-system.html#', 'ui-design-system.html#absent-']);
    planted(links, () => {
      const docs = run('scripts/check/docs.mjs', fixture);
      assert.equal(docs.status, 1, docs.stdout + docs.stderr);
      for (const [path] of links) assert.match(docs.stdout, new RegExp(path + '.*has no matching heading fragment'));
    });
    const docs = run('scripts/check/docs.mjs', fixture);
    pass(docs);
    assert.match(docs.stdout, /0 findings/);
  });

  test('DT.07 appearance moves to the design reference while play and configuration keep their homes', () => {
    const moves = [
      ['cloudballoon', 'overview.md', 'answer-paint', 'verdict', 'Keep the answered outcome at full contrast'],
      ['cloudforest', 'overview.md', 'board-paint', 'table', 'the board’s stacking context'],
      ['cloudsunset', 'config.md', 'entry-spacing', 'entries', 'the gap between the name, date and replacement'],
    ];
    for (const [site, doc, oldId, id, text] of moves) {
      const guide = read(`docs/${site}/${doc}`);
      assert.ok(!guide.includes(text), doc);
      assert.ok(guide.includes(`ui-design-system.html#${id}`), doc);
      const page = read(reference(site) + '.html');
      assert.ok(page.includes(`id="${id}"`) && page.includes(text), site);
      for (const path of readdirSync(join(root, 'docs'), { recursive: true }).filter(name => name.endsWith('.md'))) {
        assert.ok(!read(join('docs', path)).includes(`${doc}#${oldId}`), path);
      }
    }
    for (const [path, headings] of [
      ['cloudballoon/overview.md', ['Play a Sitting', 'Review a Quiz State', 'Maintain the Quiz']],
      ['cloudforest/overview.md', ['Choose a Game', 'Set the Table', 'Draw Cards', 'Play and Resume', 'Review a Table', 'Maintain the Game']],
      ['cloudforest/config.md', ['Table Layout', 'Game Rules']],
      ['cloudsunset/config.md', ['Register and Dial Settings', 'Artwork and Rename Addresses']],
      ['cloudsunset/overview.md', ['Read the Register', 'Review the Date Dial', 'Maintain the Register']],
    ]) {
      for (const heading of headings) assert.ok(read('docs/' + path).includes('## ' + heading + '\n'), heading);
    }
  });
});
