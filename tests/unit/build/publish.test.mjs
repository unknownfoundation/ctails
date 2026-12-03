// The publish step renames every style and script by its bytes' hash and rewrites the references to them.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { findPublishProblems, hashedName, publishSite, withBuildCheck } from '../../../scripts/build/publish.mjs';

const BUILT = {
  'game/index.html': '<head></head><link rel="stylesheet" href="game.css"><link rel="stylesheet" href="../family/fonts.css"><script src="board.js" defer></script>',
  'game/game.css': '.a { background: url("tile.svg"); }',
  'game/board.js': "const PART_LIST_SCRIPT = 'parts.js'; sheet.href = 'table.css'; // the parts.js list and old-table.css stay as words",
  'game/table.css': '.t { color: red; }',
  'game/parts/parts.js': 'declare([{"name":"deck","file":"deck.js"}]);',
  'game/parts/deck.js': 'register("deck", 1);',
  'game/tile.svg': '<svg/>',
  'family/fonts.css': '@font-face { src: url("face.woff2"); }',
  'family/face.woff2': 'font',
  '.ctales-build.json': '{"files":["game/board.js"]}',
};

function site(files) {
  const root = mkdtempSync(join(tmpdir(), 'publish-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
const listAll = (root, folder = '') => readdirSync(join(root, folder), { withFileTypes: true })
  .flatMap(entry => entry.isDirectory() ? listAll(root, folder + entry.name + '/') : [folder + entry.name]).sort();

describe('publishing the site under hashed names', () => {
  it('renames every style and script by a hash of its bytes and keeps pages, pictures and fonts at their names', () => {
    const out = join(site({}), 'out');
    publishSite(site(BUILT), out);
    const files = listAll(out);
    assert.ok(files.includes('game/index.html') && files.includes('game/tile.svg') && files.includes('family/face.woff2'));
    assert.deepEqual(files.filter(path => /\.(?:css|js)$/.test(path)).filter(path => !/\.[0-9a-f]{8}\.(?:css|js)$/.test(path)), []);
    assert.equal(files.includes('.ctales-build.json'), false);
  });

  it('rewrites a page, a style, a script and the parts list to the new names, and leaves a name inside words alone', () => {
    const out = join(site({}), 'out');
    const { names } = publishSite(site(BUILT), out);
    const page = readFileSync(join(out, 'game/index.html'), 'utf8');
    assert.match(page, new RegExp('href="' + names.get('game/game.css').split('/').pop().replace('.', '\\.') + '"'));
    assert.match(page, /href="\.\.\/family\/fonts\.[0-9a-f]{8}\.css"/);
    const board = readFileSync(join(out, names.get('game/board.js')), 'utf8');
    assert.match(board, /PART_LIST_SCRIPT = 'parts\.[0-9a-f]{8}\.js'/);
    assert.match(board, /sheet\.href = 'table\.[0-9a-f]{8}\.css'/);
    assert.match(board, /the parts\.js list and old-table\.css stay as words/);
    assert.match(readFileSync(join(out, names.get('game/parts/parts.js')), 'utf8'), /"file":"deck\.[0-9a-f]{8}\.js"/);
  });

  it('gives the same names to the same bytes and a new name to changed bytes', () => {
    const first = publishSite(site(BUILT), join(site({}), 'out')).names;
    const again = publishSite(site(BUILT), join(site({}), 'out')).names;
    assert.deepEqual([...first], [...again]);
    const changed = publishSite(site({ ...BUILT, 'game/parts/deck.js': 'register("deck", 2);' }), join(site({}), 'out')).names;
    assert.notEqual(changed.get('game/parts/deck.js'), first.get('game/parts/deck.js'));
    // a part's new name changes the list that names it, and the script that names the list
    assert.notEqual(changed.get('game/parts/parts.js'), first.get('game/parts/parts.js'));
    assert.notEqual(changed.get('game/board.js'), first.get('game/board.js'));
    assert.equal(changed.get('game/game.css'), first.get('game/game.css'));
    assert.equal(hashedName('a/b.js', 'x'), hashedName('a/b.js', 'x'));
  });

  it('refuses a page that names a style or script the build did not make', () => {
    assert.throws(() => publishSite(site({ ...BUILT, 'game/index.html': '<script src="missing.js"></script>' }), join(site({}), 'out')),
      /names no built file/);
  });

  it('finds a published reference that still names an unhashed style or script', () => {
    const out = join(site({}), 'out');
    publishSite(site(BUILT), out);
    assert.deepEqual(findPublishProblems(out), []);
    writeFileSync(join(out, 'game/plain.js'), '');
    writeFileSync(join(out, 'game/index.html'), '<script src="plain.js"></script>');
    assert.deepEqual(findPublishProblems(out).sort(), ['game/index.html: names game/plain.js, which carries no hash', 'game/plain.js: published without a hash']);
  });
});

describe('the published site’s one build value',() => {
  it('is written once for the site, changes with any published file, and every page carries it with its check',() => {
    const out = join(site({}), 'out');
    const { build } = publishSite(site(BUILT), out);
    assert.match(build, /^[0-9a-f]{8}$/);
    assert.deepEqual(JSON.parse(readFileSync(join(out, 'version.json'), 'utf8')), { build });
    const page = readFileSync(join(out, 'game/index.html'), 'utf8');
    assert.ok(page.includes('<meta name="ctales-build" content="' + build + '">'));
    assert.match(page, /fetch\("\.\.\/version\.json",\{cache:"no-store"\}\)/);
    const again = publishSite(site(BUILT), join(site({}), 'out')).build;
    assert.equal(again, build);
    const changed = publishSite(site({ ...BUILT, 'game/table.css': '.t { color: blue; }' }), join(site({}), 'out')).build;
    assert.notEqual(changed, build);
  });

  it('S1.01 page and picture changes keep the build value when scripts and styles stay the same',()=>{
    const first=publishSite(site(BUILT),site({})).build;
    const editorial={...BUILT,'game/page.html':'<head></head>','game/tile.svg':'<svg><circle/></svg>'};
    assert.equal(publishSite(site(editorial),site({})).build,first);
  });

  it('refuses a page with no head to carry the check',() => {
    assert.throws(() => withBuildCheck('a/index.html', '<p>no head</p>', 'abcdef12'), /no <\/head>/);
  });
});

describe('the files a published page loads', () => {
  it('S1.01 loads the search index through the shared loader and catches a missing list', async () => {
    const { runInNewContext } = await import('node:vm');
    const { createHash } = await import('node:crypto');
    const { rmSync } = await import('node:fs');
    const page = '<head></head><div data-loader="../family/loader.js" data-base="parts/"></div>';
    const content = ['Amazon S3'];
    const checksum = createHash('sha256').update(JSON.stringify(content)).digest('hex');
    const root = site({
      'cloudsoup/index.html': page,
      'family/loader.js': readFileSync(new URL('../../../src/family/features/loader.js',import.meta.url),'utf8'),
      'cloudsoup/parts/parts.js': 'window.FamilyParts.declare('+JSON.stringify([{name:'search-index',file:'search.js',checksum}])+');',
      'cloudsoup/parts/search.js': 'window.FamilyParts.register("search-index",'+JSON.stringify(content)+');',
    });
    const out = site({});
    const { names } = publishSite(root,out);
    const context = {window:{},TextEncoder,document:{createElement:()=>({remove(){}}),head:{appendChild(tag){
      try { runInNewContext(readFileSync(join(out,'cloudsoup',tag.src),'utf8'),context); }
      catch { tag.onerror(); return; }
      tag.onload();
    }}}};
    const loader = readFileSync(join(out,names.get('family/loader.js')),'utf8');
    runInNewContext(loader,context);
    const result = await context.window.FamilyParts.start({base:'parts/'}).load('search-index');
    assert.equal(result.state,'ready',result.reason);
    assert.deepEqual([...result.content],content);
    rmSync(join(out,names.get('cloudsoup/parts/parts.js')));
    assert.match(findPublishProblems(out).join('\n'),/parts\..*\.js.*no built file/);
  });

  it('S1.01 a second page cannot borrow a missing parts list from the first page',()=>{
    const out=site({
      'family/loader.12345678.js':"load('parts.11111111.js')",
      'soup/parts/parts.11111111.js':'declare([])',
      'soup/index.html':'<div data-loader="../family/loader.12345678.js" data-base="parts/"></div>',
      'other/index.html':'<div data-base="parts/" data-loader="../family/loader.12345678.js"></div>',
    });
    assert.match(findPublishProblems(out).join('\n'),/other\/parts\/parts\.11111111\.js/);
  });

  it('a publish from a review build omits the review catalogue and keeps the public page',()=>{
    const out=site({});
    publishSite(site({'cloudforest/review-cases.html':'<head></head>', 'cloudforest/index.html':'<head></head>'}),out);
    assert.deepEqual(listAll(out),['cloudforest/index.html','version.json']);
  });

  it('refuses an input inside the output before replacing any files',()=>{
    const out=site({'public/input/index.html':'<head></head>','keep.txt':'keep'});
    assert.throws(()=>publishSite(join(out,'public/input'),out),/overlap/);
    assert.deepEqual(listAll(out),['keep.txt','public/input/index.html']);
  });

  it('refuses a new output beneath a symlink to the input',()=>{
    const root=site({'index.html':'<head></head>'});
    const alias=join(site({}),'alias');
    symlinkSync(root,alias,'dir');
    assert.throws(()=>publishSite(root,join(alias,'new','output')),/overlap/);
    assert.deepEqual(listAll(root),['index.html']);
  });

  it('S1.05 refuses overlapping input and output before changing either', () => {
    for (const suffix of ['', 'nested/out']) {
      const root = site(BUILT);
      assert.throws(()=>publishSite(root,join(root,suffix)),/overlap/);
      assert.equal(readFileSync(join(root,'game/index.html'),'utf8'),BUILT['game/index.html']);
    }
  });

  it('S1.06 renames and checks both quote styles with query strings and fragments', () => {
    for (const quote of ["'",'"']) for (const suffix of ['', '?v=1', '#fragment', '?v=1#fragment']) {
      const tag = name => '<script src='+quote+name+suffix+quote+'></script>';
      const root = site({'index.html':'<head></head>'+tag('app.js'),'app.js':'import "./child.js'+suffix+'"','child.js':'',
        'page.css':'@import '+quote+'other.css'+suffix+quote+'; body {background:url('+quote+'other.css'+suffix+quote+')}','other.css':''});
      const out = site({});
      const {names} = publishSite(root,out);
      assert.ok(readFileSync(join(out,'index.html'),'utf8').includes(tag(names.get('app.js'))));
      assert.ok(readFileSync(join(out,names.get('app.js')),'utf8').includes('./'+names.get('child.js')+suffix));
      const css=readFileSync(join(out,names.get('page.css')),'utf8');
      assert.equal(css.split(quote+names.get('other.css')+suffix+quote).length-1,2);
      writeFileSync(join(out,names.get('page.css')),css.replaceAll(names.get('other.css'),'missing.css'));
      assert.ok(findPublishProblems(out).some(problem=>problem.includes('missing.css')));
      writeFileSync(join(out,'index.html'),tag('missing.js'));
      writeFileSync(join(out,names.get('app.js')),'import "./missing.js'+suffix+'"');
      assert.equal(findPublishProblems(out).filter(problem=>problem.includes('missing.js')).length,2);
    }
  });
});
