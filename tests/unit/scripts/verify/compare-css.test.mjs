// Exercise the CSS receipt through the same command that compares two built sites.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveScratchParent, ROOT } from '../../../../scripts/build/places.mjs';

const command = fileURLToPath(new URL('../../../../scripts/verify/compare-css.mjs', import.meta.url));

function compare(t, left, right, mode = 'ordinary', env = process.env) {
  const folder = mkdtempSync(join(resolveScratchParent(ROOT), 'css-comparison-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  for (const [side, files] of [['base', left], ['candidate', right]]) {
    const tree = join(folder, side);
    mkdirSync(join(tree, 'built'), { recursive: true });
    const descriptor = { schemaVersion: 1, mode: 'ordinary', buildCommand: 'npm run build', distributions: [{ id: 'specimen', root: 'built' }] };
    writeFileSync(join(tree, 'build-descriptor.json'), JSON.stringify(descriptor));
    for (const [name, value] of Object.entries({ 'page.html': '<link rel="stylesheet" href="page.css">', ...files })) {
      writeFileSync(join(tree, 'built', name), value);
    }
  }
  const receipt = join(folder, 'receipt.json');
  const run = spawnSync(process.execPath, [command, '--base='+join(folder,'base'), '--candidate='+join(folder,'candidate'), '--mode='+mode, '--receipt='+receipt], { encoding: 'utf8', env });
  assert.doesNotMatch(run.stderr, /MODULE_NOT_FOUND/);
  if (run.status === 3 && run.stderr) return { exit: run.status, error: run.stderr };
  const result = JSON.parse(readFileSync(receipt, 'utf8'));
  return { exit: run.status, result };
}

const sheet = css => ({ 'page.css': css });

it('comments in a media prelude preserve both range edges in the census', t => {
  const files = sheet('@media/**/(20rem/**/</**/width <= 40rem){p{color:red}}');
  const {exit,result} = compare(t,files,files);
  assert.equal(exit,0);
  assert.deepEqual(result.base.census.specimen.map(row => row.matches),['width > 20rem','width <= 40rem']);
});
it('an escaped at-rule name requires a complete condition census', t => {
  const files = sheet('@m\\65 dia (width>20rem){p{color:red}}');
  assert.equal(compare(t,files,files).exit,2);
});
it('an import can select a media type without a feature expression', t => {
  const files = { ...sheet('@import/**/url("print.css") print;'), 'print.css':'p{}' };
  const {exit,result} = compare(t,files,files);
  assert.equal(exit,0);
  assert.ok(result.base.census.specimen.some(row => row.matches==='@media print'));
});
it('a referenced stylesheet missing on both sides makes the comparison incomplete', t => {
  const files = { ...sheet('p{}'), 'page.html': '<link rel="stylesheet" href="absent.css">' };
  assert.equal(compare(t,files,files).exit, 2);
});
it('every imported stylesheet must be present', t => {
  const files = sheet('@import "missing.css";');
  assert.equal(compare(t,files,files).exit, 2);
});

for (const [name, context, expectedExit] of [
  ['a stylesheet integrity check observes a change to bytes', { 'page.html': '<link rel="stylesheet" href="page.css" integrity="sha256-digest">' }, 1],
  ['unchanged script can observe the delivered stylesheet', { 'app.js': 'fetch("page.css").then(r=>r.text()).then(s=>document.title=s)' }, 1],
  ['a markup handler can observe the delivered stylesheet', { 'page.html': '<body onload="document.title=document.styleSheets[0].cssRules[0].selectorText">' }, 1],
]) {
  it(name, t => {
    const before = { ...sheet('p{color:red}a{color:blue}'), ...context };
    const after = { ...sheet('a{color:blue}p{color:red}'), ...context };
    // The identical observer passes by itself. Changing the observed stylesheet bytes still matters.
    assert.equal(compare(t,before,before).exit, 0);
    const {exit,result} = compare(t,before,after);
    assert.equal(exit, expectedExit);
    assert.deepEqual(result.changed.map(change => change.path), ['page.css']);
  });
}
it('a changed font resource can change the rendered face', t => {
  const files = sheet('@font-face{font-family:body;src:url(body.woff2)}');
  assert.equal(compare(t,{ ...files, 'body.woff2': 'first' },{ ...files, 'body.woff2': 'second' }).exit, 1);
});
it('the initial byte order mark can affect the first selector', t => {
  assert.equal(compare(t,sheet('\ufeffp{}'),sheet(' \ufeffp{}')).exit, 1);
});
it('a future at-rule retains whitespace in its own grammar', t => {
  assert.equal(compare(t,sheet('@mediaé{a{} /**/ b{}}'),sheet('@mediaé{a{}b{}}')).exit, 1);
});
for (const [name, before, after] of [
  ['a descendant selector can match another element', '.a .b{}', '.a.b{}'],
  ['comments can separate tokens without adding whitespace', 'a/**/b{}', 'ab{}'],
  ['an overlapping rule wins by source order', '.a{color:red}.b{color:blue}', '.b{color:blue}.a{color:red}'],
  ['the same type selector retains its order', 'p{color:red}p{color:blue}', 'p{color:blue}p{color:red}'],
  ['layer order decides precedence', '@layer a,b;', '@layer b,a;'],

  ['a font source retains its face', '@font-face{src:url(a)}', '@font-face{src:url(b)}'],
  ['a keyframe retains its offset', '@keyframes a{40%{opacity:1}}', '@keyframes a{60%{opacity:1}}'],
  ['a custom property retains whitespace in a string', 'p{--word:"a  b";content:var(--word)}', 'p{--word:"a b";content:var(--word)}'],
  ['a custom property use keeps its name', 'p{color:var(--a)}','p{color:var(--b)}'],
  ['a nested condition keeps its enclosing supports rule', '@supports(display:grid){@media(width>1px){p{color:red}}}', '@media(width>1px){p{color:red}}'],
  ['an unknown block keeps its complete contents', '@future{a:b c}', '@future{a:bc}'],
  ['an encoding directive retains its byte position', '@charset "utf-8";p{}',' @charset "utf-8";p{}'],
]) {
  it(name, t => {
    const { exit, result } = compare(t, sheet(before), sheet(after));
    assert.equal(exit, 1);
    assert.deepEqual(result.changed.map(change => change.path), ['page.css']);
  });
}

it('an import retains its position among loaded sheets', t => {
  const imports = { 'a.css':'p{color:red}', 'b.css':'p{color:blue}' };
  const before = { ...imports, ...sheet('@import "a.css";@import "b.css";') };
  const after = { ...imports, ...sheet('@import "b.css";@import "a.css";') };
  assert.equal(compare(t,before,after).exit, 1);
});

it('inter-rule comments and whitespace preserve the cascade', t => {
  assert.equal(compare(t, sheet('p{color:red}\n/* spacing */\na{}'), sheet('p{color:red}a{}')).exit, 0);
});
it('adjacent plain type selectors apply to disjoint elements', t => {
  assert.equal(compare(t, sheet('p{color:red}a{color:blue}'), sheet('a{color:blue}p{color:red}')).exit, 0);
});
it('a missing stylesheet prevents an empty green comparison', t => {
  assert.equal(compare(t, {}, {}).exit, 2);
});
it('a descriptor for a different build mode refuses the request', t => {
  assert.equal(compare(t, sheet('p{}'), sheet('p{}'), 'review').exit, 3);
});
it('moving inline style to another element changes its owner', t => {
  const before = '<b style="color:red"></b><i></i>';
  const after = '<b></b><i style="color:red"></i>';
  assert.equal(compare(t, { ...sheet('p{}'), 'page.html': before }, { ...sheet('p{}'), 'page.html': after }).exit, 1);
});
it('reports CSS in embedded documents and scripts and both edges of a range', t => {
  const html = '<iframe srcdoc="&lt;style&gt;@media (2rem &lt; width &lt;= 6rem){a{color:red}}&lt;/style&gt;"></iframe><b style="opacity:1"></b>';
  const files = { ...sheet('p{}'), 'page.html': html, 'app.js': 'el.style.cssText="color:red";' };
  const { exit, result } = compare(t, files, files);
  assert.equal(exit, 0);
  const site = result.base.population.specimen;
  assert.equal(site.stylesheets, 1);
  assert.equal(site.styleElements, 1);
  assert.equal(site.styleAttributes, 1);
  assert.equal(site.scriptCssTextWrites, 1);
  assert.deepEqual(result.base.census.specimen.map(row => [row.matches, row.otherSide]), [
    ['width > 2rem', 'width <= 2rem'], ['width <= 6rem', 'width > 6rem'],
  ]);
});
it('an identical program preserves its contribution on both sides', t => {
  const files = { ...sheet('p{}'), 'app.js': 'el[k]=makeStyleSheet();' };
  const {exit,result} = compare(t,files,files);
  // Both builds deliver the same program, including its indirect write.
  assert.equal(exit,0);
  assert.deepEqual(result.missing,[]);
});
it('an indirect write quotes the lines that can change CSS', t => {
  const files = sheet('p{}');
  const {exit,result} = compare(t, { ...files, 'app.js': 'o[k]=make("red")' }, { ...files, 'app.js': 'o[k]=make("blue")' });
  assert.equal(exit, 2);
  assert.deepEqual(result.changed.map(change => change.path), ['app.js']);
  assert.deepEqual(result.changed[0].removedLines.map(line => line.text), ['o[k]=make("red")']);
  assert.deepEqual(result.changed[0].addedLines.map(line => line.text), ['o[k]=make("blue")']);
});

for (const [name, path, before, after, removed, added] of [
  ['a local variable rename passes beside an unchanged style write', 'app.js',
    'let left = 1;\nnode.style.color = color;', 'let right = 1;\nnode.style.color = color;', 1, 1],
  ['a dead function with no style token can be deleted', 'app.mjs',
    'function unused() { return 1; }\nrun();', 'run();', 1, 0],
  ['formatting and blank lines on a style write pass', 'app.cjs',
    'node.style.color = color;', '\n  node.style.color  =  color;\n', 0, 0],
  ['an inline script rename preserves surrounding HTML bytes', 'page.html',
    '<b id="a"><script>let left=1;</script></b>', '<b id="a"><script>let right=1;</script></b>', 1, 1],
  ['an event handler rename excludes markup on its line', 'page.html',
    '<b class="a" onclick="left(event)"></b>', '<b class="a" onclick="right(event)"></b>', 1, 1],
  ['a comparison on an indexed property passes', 'app.js', 'ok = tab[k] == left;', 'ok = tab[k] == right;', 1, 1],
  ['a moved existing literal passes', 'app.js', 'run("here");\nwalk();\ngoing();', 'walk();\ngoing();\nrun("here");', 1, 1],
  ['renaming a local in a template expression preserves its literal', 'app.js',
    'run(`hello ${left}`);', 'run(`hello ${right}`);', 1, 1],
]) {
  it(name, t => {
    const files = sheet('p{}');
    const {exit,result} = compare(t, {...files,[path]:before}, {...files,[path]:after});
    assert.equal(exit,0);
    assert.deepEqual(result.changed,[]);
    assert.deepEqual(result.scriptsChangedWithoutStyle,[{distribution:'specimen',path,removedLines:removed,addedLines:added,
      ...(before.includes('let left') ? {renames:[{before:'left',after:'right'}]} : {})}]);
  });
}

for (const [name, line, count] of [
  ['a style property assignment changes its distribution count', 'node.style.color = x;', 'scriptPropertyWrites'],
  ['adding a class changes the applied rules', "node.classList.add('x');"],
  ['setting the hidden attribute changes the applied rules', "node.setAttribute('hidden', '');"],
  ['a style token in a comment is reported', '// CSStext in a comment'],
  ['a computed compound write can change style through an alias', 'o[k] += v;'],
  ['a new literal passed to a function can select a different class', 'render("new");'],
]) {
  it(name, t => {
    const files = sheet('p{}');
    const {exit,result} = compare(t, {...files,'app.js':'run();'}, {...files,'app.js':'run();\n'+line});
    assert.equal(exit, 2);
    const change = result.changed.find(row => row.path === 'app.js');
    assert.deepEqual(change.addedLines.map(entry => entry.text), [line]);
    if (count) assert.ok(result.changed.some(row => row.distribution === 'specimen' && row.count === count && row.before === 0 && row.after === 1));
  });
}

it('a class name changed in a script markup string quotes both versions', t => {
  const files = sheet('p{}');
  const before = "render('<b class=a>');", after = "render('<b class=b>');";
  const {result} = compare(t, {...files,'app.js':before}, {...files,'app.js':after});
  assert.deepEqual(result.changed[0].removedLines.map(line => line.text),[before]);
  assert.deepEqual(result.changed[0].addedLines.map(line => line.text),[after]);
});
it('a new executable is added and requires inspection', t => {
  const files = sheet('p{}');
  const {exit,result} = compare(t, files, {...files,'new.js':'run();'});
  assert.equal(exit,2);
  assert.deepEqual(result.added,[{distribution:'specimen',path:'new.js'}]);
  assert.match(result.missing[0].reason,/script population/);
});
it('a changed handler reports decoded style lines', t => {
  const files = sheet('p{}');
  const {result} = compare(t, {...files,'page.html':'<b onclick="run()">'}, {...files,'page.html':'<b onclick="node.st&#121;le.color=x">'});
  assert.deepEqual(result.changed[0].addedLines.map(line => line.text),['node.style.color=x']);
});
it('markup changes still count alongside a harmless inline rename', t => {
  const files = sheet('p{}');
  const {result} = compare(t, {...files,'page.html':'<b class="a"><script>left()</script>'},
    {...files,'page.html':'<b class="b"><script>right()</script>'});
  assert.deepEqual(result.changed.map(row => row.path),['page.html']);
  assert.deepEqual(result.scriptsChangedWithoutStyle,[]);
});
it('a script-generated sheet still requires a condition census', t => {
  const files = {...sheet('p{}'),'app.js':'const sheet = new CSSStyleSheet();'};
  const {exit,result} = compare(t,files,files);
  assert.equal(exit,2);
  assert.match(result.missing[0].reason,/script-generated stylesheet/);
});
it('a generated sheet introduced on one side also quotes the changed script', t => {
  const files = sheet('p{}');
  const line = 'const sheet = new CSSStyleSheet();';
  const {exit,result} = compare(t, {...files,'app.js':'run();'}, {...files,'app.js':line});
  assert.equal(exit,2);
  assert.deepEqual(result.changed[0].addedLines.map(row => row.text),[line]);
  assert.deepEqual(result.removed,[]);
});
it('a quote in a regular expression leaves a subsequent new literal visible', t => {
  const files = sheet('p{}'), before = 'const quote = /"/; run("red");', after = 'const quote = /"/; run("blue");';
  const {result} = compare(t, {...files,'app.js':before}, {...files,'app.js':after});
  assert.deepEqual(result.changed[0].addedLines.map(row => row.text),[after]);
});
for (const [count,program] of [
  ['scriptCssTextWrites', 'node.style.cssText="color:red";'],
  ['scriptStyleAttributes', 'window.FamilyParts.register("sample",{"markup":"<p style=color:red>"});'],
  ['scriptStyleElements', 'window.FamilyParts.register("sample",{"markup":"<style>p{}</style>"});'],
]) {
  it('names the changed '+count+' count in its distribution', t => {
    const files = sheet('p{}');
    const {result} = compare(t, {...files,'app.js':''}, {...files,'app.js':program});
    assert.deepEqual(result.changed.find(row => row.count === count),{distribution:'specimen',count,before:0,after:1});
  });
}

for (const [name, before, after, exit] of [
  ['a declared local can be renamed on a value line', 'const field = input;\nshow(field.value);', 'const control = input;\nshow(control.value);', 0],
  ['a member name changes the style judgment', 'const field = input;\nshow(field.className);', 'const control = input;\nshow(control.classList);', 2],
  ['two local names cannot merge', 'let first, second;\nshow(first.value, second.value);', 'let control;\nshow(control.value, control.value);', 2],
  ['a rename cannot capture an existing base name', 'let field = input;\nshow(field.value);\nread(control);', 'let control = input;\nshow(control.value);\nread(control);', 2],
  ['a changed string beside a rename stays visible', 'const field = input;\nshow(field.value, "red");', 'const control = input;\nshow(control.value, "blue");', 2],
  ['an object key retains its spelling', 'const field = input;\nshow({field: field.value});', 'const control = input;\nshow({control: control.value});', 2],
  ['a shorthand property retains its exposed key', 'const field = input;\nshow({field}, input.value);', 'const control = input;\nshow({control}, input.value);', 2],
  ['a regexp retains its text', 'const field = input;\nshow(field.value, /field/);', 'const control = input;\nshow(control.value, /control/);', 2],
  ['a template retains its literal portion', 'const field = input;\nshow(field.value, `field`);', 'const control = input;\nshow(control.value, `control`);', 2],
  ['a free reference remains distinct from a local elsewhere', 'function f(field){ return field; }\nshow(field.value);', 'function f(control){ return control; }\nshow(control.value);', 2],
  ['an unchanged use prevents a partial rename', 'let field;\nread(field);\nshow(field.value);', 'let control;\nread(field);\nshow(control.value);', 2],
]) {
  it(name, t => {
    const files = sheet('p{}');
    const { exit: actual, result } = compare(t, {...files,'app.js':before}, {...files,'app.js':after});
    assert.equal(actual, exit);
    if (exit === 0) {
      assert.deepEqual(result.scriptsChangedWithoutStyle[0].renames, [{before:'field',after:'control'}]);
      assert.deepEqual(result.missing, []);
    } else {
      assert.ok(result.changed.some(row => row.path === 'app.js' && row.addedLines.length));
    }
  });
}

for (const [name, path, before, after, exit] of [
  ['an HTML element keeps its attributes in either order','page.html','<p id="a" class="b">same</p>','<p class="b" id="a">same</p>',0],
  ['a script markup string keeps its attributes in either order','app.js',`render('<b id="a" class="b">same</b>');`,`render('<b class="b" id="a">same</b>');`,0],
  ['a changed attribute value changes the page','page.html','<p id="a" class="b">same</p>','<p class="c" id="a">same</p>',1],
  ['an added element changes the page','page.html','<p id="a" class="b">same</p>','<p class="b" id="a">same</p><i></i>',1],
  ['duplicate attributes keep their order','page.html','<b id="a" id="b">','<b id="b" id="a">',1],
  ['text inside a textarea preserves apparent tags','page.html','<textarea><b id="a" class="b"></textarea>','<textarea><b class="b" id="a"></textarea>',1],
  ['text outside the opening tag stays exact','page.html','<p class=b id=a>yes</p>','<p id=a class=b>no</p>',1],
  ['markup comments stay exact','page.html','<!--one--><p class=b id=a>','<!--two--><p id=a class=b>',1],
  ['reordered event attributes keep their handlers','page.html','<b onclick="f()" onblur="g()">','<b onblur="g()" onclick="f()">',0],
]) {
  it(name, t => {
    const files = sheet('p{}');
    const {exit: actual, result} = compare(t,{...files,[path]:before},{...files,[path]:after});
    assert.equal(actual,exit);
    if (exit === 0) assert.deepEqual(result.attributeOrderOnly,[{distribution:'specimen',path}]);
    else assert.deepEqual(result.changed.map(row => row.path),[path]);
  });
}

for (const [name,before,after] of [
  ['a shorthand read still refers to its original binding','let field;\nread({field});\nshow(field.value);','let control;\nread({field});\nshow(control.value);'],
  ['a style token crossing a binding boundary retains its spelling','let id=1;\nshow(id.value);','let index=1;\nshow(index.value);'],
  ['moving a style call across another style call stays visible','let a,b;\na.focus();\nb.close();','let renamed,b;\nb.close();\nrenamed.focus();'],
]) {
  it(name,t => {
    const files = sheet('p{}');
    const {exit,result} = compare(t,{...files,'app.js':before},{...files,'app.js':after});
    assert.equal(exit,2);
    assert.ok(result.changed.some(row => row.path === 'app.js'));
  });
}

it('fallback iframe text keeps the literal order of apparent attributes',t => {
  const files = sheet('p{}');
  assert.equal(compare(t,{...files,'page.html':'<iframe><b id=a class=b></iframe>'},
    {...files,'page.html':'<iframe><b class=b id=a></iframe>'}).exit,1);
});

it('a document containing a frame can reorder attributes on a neighbouring element',t => {
  const files = sheet('p{}');
  const {exit,result} = compare(t,{...files,'page.html':'<iframe></iframe><b id=a class=b>'},
    {...files,'page.html':'<iframe></iframe><b class=b id=a>'});
  assert.equal(exit,0);
  assert.deepEqual(result.attributeOrderOnly,[{distribution:'specimen',path:'page.html'}]);
});

it('a multiline static markup template can reorder its attributes',t => {
  const files = sheet('p{}');
  const before = 'render(`<b\n id="x"\n class="y">text</b>`);';
  const after = 'render(`<b\n class="y"\n id="x">text</b>`);';
  const {exit,result} = compare(t,{...files,'app.js':before},{...files,'app.js':after});
  assert.equal(exit,0);
  assert.deepEqual(result.attributeOrderOnly,[{distribution:'specimen',path:'app.js'}]);
});

it('a markup string in an inline script reports attribute order',t => {
  const files = sheet('p{}');
  const before = "<script>render('<b id=x class=y>');</script>";
  const after = "<script>render('<b class=y id=x>');</script>";
  const {exit,result} = compare(t,{...files,'page.html':before},{...files,'page.html':after});
  assert.equal(exit,0);
  assert.deepEqual(result.attributeOrderOnly,[{distribution:'specimen',path:'page.html'}]);
});

it('a dynamically resolved name in a with statement keeps its style line',t => {
  const files = sheet('p{}');
  const before = 'let field;\nwith (context) show(field.value);';
  const after = 'let control;\nwith (context) show(control.value);';
  assert.equal(compare(t,{...files,'app.js':before},{...files,'app.js':after}).exit,2);
});

it('a function body variable cannot bind a name in its default parameter',t => {
  const files = sheet('p{}');
  const before = 'function read(x = field.value) { var field; return x; }';
  const after = 'function read(x = control.value) { var control; return x; }';
  assert.equal(compare(t,{...files,'app.js':before},{...files,'app.js':after}).exit,2);
});

it('reordering markup in a quoted literal preserves its original escapes',t => {
  const files = sheet('p{}');
  const before = String.raw`render('<b id=\'a\' class=\'b\'>');`;
  const after = String.raw`render('<b class=\'b\' id=\'a\'>');`;
  const {exit,result} = compare(t,{...files,'app.js':before},{...files,'app.js':after});
  assert.equal(exit,0);
  assert.deepEqual(result.attributeOrderOnly,[{distribution:'specimen',path:'app.js'}]);
});

it('foreign CDATA keeps its text while a neighbouring HTML element reorders attributes',t => {
  const files = sheet('p{}');
  const prefix = '<svg><![CDATA[<b id=a class=b>]]></svg>';
  const before = prefix+'<p class=b id=a>', after = prefix+'<p id=a class=b>';
  assert.equal(compare(t,{...files,'page.html':before},{...files,'page.html':after}).exit,0);
  assert.equal(compare(t,{...files,'page.html':before},{...files,'page.html':after.replace('<b id=a class=b>','<b class=b id=a>')}).exit,1);
});

it('a slash on an HTML textarea still leaves its apparent tags as text',t => {
  const files = sheet('p{}');
  assert.equal(compare(t,{...files,'page.html':'<textarea/><b id=a class=b></textarea>'},
    {...files,'page.html':'<textarea/><b class=b id=a></textarea>'}).exit,1);
});

it('an unavailable bundled parser refuses the comparison with its cause', t => {
  const preload = `if (process.execArgv.includes('--expose-internals')) process.getBuiltinModule = () => undefined;`;
  const env = { ...process.env, NODE_OPTIONS: '--import=data:text/javascript,' + encodeURIComponent(preload) };
  const files = sheet('p{}');
  const {exit,error} = compare(t, {...files,'app.js':'let field; show(field.value);'},
    {...files,'app.js':'let control; show(control.value);'}, 'ordinary', env);
  assert.equal(exit,3);
  assert.match(error,/bundled Acorn parser is unavailable/);
});
