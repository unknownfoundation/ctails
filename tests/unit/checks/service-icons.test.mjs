// Checks artwork and sprite reachability through the same scan used for the assembled site.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, describe, it } from 'node:test';
import { makeTree, removeTrees, runCheck } from './tree.mjs';

const SITE = 'src/apps/cloudsunset';
const PAGE = SITE + '/dist/cloudsunset/index.html';
const SPRITE = SITE + '/assets/aws-icons.html';
const ICONS = 'src/family/assets/icons/';
const OUTPUT = SITE + '/dist/family/icons/';
const ACTIVE = 'Arch_Amazon-Quick_64.svg';
const UNUSED = 'Arch_AWS-Chatbot_64.svg';

const artwork = '<svg viewBox="0 0 64 64"><path fill="#abcdef" d="M0 0h64v64z"/></svg>';
const manifest = (...icons) => ({ files: Object.fromEntries(icons.map(icon => [icon, createHash('sha256').update(artwork).digest('hex')])) });
const MANIFEST = 'src/family/config/aws-icon-files.json';
const image = '<img src="../family/icons/aws/' + ACTIVE + '" alt="">';
const symbol = id => '<symbol id="' + id + '"><path d="M0 0h24v24z"/></symbol>';
const use = id => '<svg><use href="#' + id + '"/></svg>';

function run(html, files = {}) {
  return runCheck('service-icons', makeTree({
    [MANIFEST]: manifest(ACTIVE, UNUSED),
    [PAGE]: html,
    [ICONS + 'aws/' + ACTIVE]: artwork,
    [OUTPUT + 'aws/' + ACTIVE]: artwork,
    ...files,
  }));
}

function deferredIcon(site, markup, icon) {
  const app = 'src/apps/' + site;
  const registration = `window.FamilyParts.register("sample", ${JSON.stringify(markup)});`;
  return {
    [MANIFEST]: manifest(icon),
    [app + '/build.json']: { parts: { out: 'parts', files: [{ name: 'sample', source: app + '/sample.js' }] } },
    [app + '/sample.js']: registration,
    [app + `/dist/${site}/index.html`]: '<p>Home</p>',
    [app + '/dist/parts/sample.js']: registration,
    [app + '/dist/family/icons/aws/' + icon]: artwork,
    [ICONS + 'aws/' + icon]: artwork,
    ['dist/family/icons/aws/' + icon]: artwork,
  };
}

describe('service icon use', () => {
  after(removeTrees);

  it('N163 compares each app’s built copy with the one source even when both filenames match', () => {
    const second = 'src/apps/cloudsoup/dist/family/icons/aws/' + ACTIVE;
    const checkCopies = copy => run(image, {
      'src/apps/cloudsoup/dist/cloudsoup/index.html': image,
      [second]: copy,
    });
    const planted = checkCopies(artwork.replace('#abcdef', '#abcdee'));
    assert.equal(planted.code, 1, planted.stderr);
    assert.deepEqual(planted.lines, [
      `service-icons: ${second}: differs from the source artwork`,
      'service-icons: 2 built pages read, 1 source icons read, 2 built icons read, 0 symbols read, 1 finding',
    ]);
    const lawful = checkCopies(artwork);
    assert.equal(lawful.code, 0, lawful.stderr);
    assert.equal(lawful.last, 'service-icons: 2 built pages read, 1 source icons read, 2 built icons read, 0 symbols read, 0 findings');
  });

  it('counts embedded source artwork', () => {
    const inline = 'data:image/svg+xml;base64,' + Buffer.from(artwork).toString('base64');
    const result = runCheck('service-icons', makeTree({
      [MANIFEST]: manifest(ACTIVE),
      [PAGE]: `<img src="${inline}">`,
      [ICONS + 'aws/' + ACTIVE]: artwork,
    }));
    assert.equal(result.code, 0, result.stderr || result.lines.join('\n'));
    assert.equal(result.last, 'service-icons: 1 built pages read, 1 source icons read, 0 built icons read, 0 symbols read, 0 findings');
  });

  it('leaves external artwork outside the local scan', () => {
    const result = run(image + '<img src="https://example.test/family/icons/aws/remote.svg">');
    assert.equal(result.code, 0, result.stderr || result.lines.join('\n'));
    assert.equal(result.last, 'service-icons: 1 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 0 findings');
  });

  it('counts AWS symbols in a sprite by their names and element kinds', () => {
    const result = run(image, { [SPRITE]: '<svg><symbol id="local-shape"></symbol><g id="a-decoration"></g></svg>' });
    assert.equal(result.code, 0, result.stderr || result.lines.join('\n'));
    assert.equal(result.last, 'service-icons: 1 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 0 findings');
  });

  it('carries public deferred artwork into the assembly', () => {
    const result = runCheck('service-icons', makeTree({
      ...deferredIcon('cloudforest', `<button data-icon="aws/${ACTIVE.replace('.svg', '')}">Choose</button>`, ACTIVE),
      'dist/cloudforest/index.html': '<p>Home</p>',
    }));
    assert.equal(result.code, 0, result.stderr || result.lines.join('\n'));
    assert.equal(result.last, 'service-icons: 2 built pages read, 1 source icons read, 2 built icons read, 0 symbols read, 0 findings');
  });

  it('keeps deferred System artwork local to its own build', () => {
    const result = runCheck('service-icons', makeTree({
      ...deferredIcon('system', `<img src="../family/icons/aws/${UNUSED}">`, UNUSED),
      'dist/index.html': '<p>Home</p>',
    }));
    assert.equal(result.code, 1, result.stderr);
    assert.deepEqual(result.lines, [
      `service-icons: dist/family/icons/aws/${UNUSED}: no page uses this icon`,
      'service-icons: 2 built pages read, 1 source icons read, 2 built icons read, 0 symbols read, 1 finding',
    ]);
  });

  it('counts an original file and a symbol reached by the page', () => {
    const sprite = '<svg>' + symbol('a-used') + '</svg>';
    const result = run(image + sprite + use('a-used'), { [SPRITE]: sprite });
    assert.equal(result.code, 0, result.lines.join('\n'));
    assert.match(result.last, /1 source icons read, 1 built icons read, 2 symbols read, 0 findings$/);
  });

  it('refuses an unused source icon even when a page mentions its filename', () => {
    const result = run(image + '<p>' + UNUSED + '</p>', { [ICONS + 'aws/' + UNUSED]: artwork });
    assert.equal(result.code, 1);
    assert.match(result.lines.join('\n'), /Arch_AWS-Chatbot_64\.svg: no page uses this icon/);
  });

  it('refuses an unused built copy even if a different app uses the source', () => {
    const result = run(image, {
      'src/apps/cloudsoup/dist/cloudsoup/index.html': '<p>Reference</p>',
      ['src/apps/cloudsoup/dist/family/icons/aws/' + ACTIVE]: artwork,
    });
    assert.equal(result.code, 1);
    assert.match(result.lines.join('\n'), /src\/apps\/cloudsoup\/dist\/family\/icons\/aws\/Arch_Amazon-Quick_64\.svg: no page uses this icon/);
  });

  it('refuses a dormant source sprite symbol and an unused symbol in the built page', () => {
    const unused = symbol('a-unused');
    const result = run(image + '<svg>' + unused + '</svg><!-- ' + use('a-unused') + ' -->', { [SPRITE]: unused });
    assert.equal(result.code, 1);
    assert.equal(result.lines.filter(line => line.includes('no page uses symbol #a-unused')).length, 2);
  });

  it('refuses changed artwork even when the filename is correct', () => {
    const result = run(image, { [OUTPUT + 'aws/' + ACTIVE]: artwork.replace('#abcdef', '#000000') });
    assert.equal(result.code, 1);
    assert.match(result.lines.join('\n'), /differs from the source artwork/);
  });

  it('fails when no page was built', () => {
    const result = runCheck('service-icons', makeTree({ [MANIFEST]: manifest(ACTIVE), [ICONS + 'aws/' + ACTIVE]: artwork }));
    assert.equal(result.code, 1);
    assert.match(result.lines.join('\n'), /no built page/);
  });

  it('names a registered product with no built page', () => {
    const result = run(image, { 'src/apps/cloudsoup/build.json': {} });
    assert.equal(result.code, 1, result.stderr);
    assert.deepEqual(result.lines, [
      'service-icons: cloudsoup: no built page',
      'service-icons: 1 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 1 finding',
    ]);
  });
});

it('refuses unused artwork added to the assembled site', () => {
  const result = run(image, {
    'dist/cloudsunset/index.html': image,
    ['dist/family/icons/aws/' + ACTIVE]: artwork,
    ['dist/family/icons/aws/' + UNUSED]: artwork,
  });
  assert.equal(result.code, 1);
  assert.match(result.lines.join('\n'), /dist\/family\/icons\/aws\/Arch_AWS-Chatbot_64\.svg: no page uses this icon/);
});

it('refuses an edit to a package original even when the build copies the edit', () => {
  const result = run(image, {
    'src/family/config/aws-icon-files.json': { files: { [ACTIVE]: '2eb32002dc47d2d78d2ca005f933794c996ea9b3eca3a8cc0bda9c74daab229e9' } },
  });
  assert.equal(result.code, 1);
  assert.match(result.lines.join('\n'), /Arch_Amazon-Quick_64\.svg: differs from the package digest/);
});

it('counts a Forest choice icon the result screen draws after a wrong pick', () => {
  const result = run(image, {
    'src/apps/cloudforest/dist/cloudforest/index.html': '<button data-icon="aws/Arch_Amazon-Quick_64">Choice</button>',
    ['src/apps/cloudforest/dist/family/icons/aws/' + ACTIVE]: artwork,
  });
  assert.equal(result.code, 0, result.lines.join('\n'));
});

it('refuses missing package digest authority even when the source and built icon match', () => {
  const root = makeTree({
    [PAGE]: image,
    [ICONS + 'aws/' + ACTIVE]: artwork,
    [OUTPUT + 'aws/' + ACTIVE]: artwork,
  });
  const result = runCheck('service-icons', root);
  assert.equal(result.code, 1, result.lines.join('\n'));
  assert.ok(result.lines.includes('service-icons: src/family/config/aws-icon-files.json: missing package digest authority'));
});
