// These cases follow the public card fragments and named area links.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { AREAS, ASSETS, SITE, byId } from '../../../src/apps/cloudsoup/build/content.mjs';
import { NAME_ORDER } from '../../../src/apps/cloudsoup/consts/content.mjs';
import { NOT_SHOWN } from './unshown.mjs';
import { searchResults } from '../../../src/apps/cloudsoup/features/search-results.mjs';
import { DIST, built, texts, excuse, cardArticle, cardFields } from './page-records.mjs';
import { readPart } from '../../../scripts/build/parts.mjs';
import { E } from '../../../scripts/build/escape.mjs';
import { parse, textOf, walk } from '../../../scripts/check/html.mjs';
import { makeDomId } from '../../../src/family/lib/addresses.mjs';
import { briefArea } from '../../../src/apps/cloudsoup/components/other-areas/other-areas.mjs';

const FIELD = (ref) => `data-field="${E(ref)}"`;
const registry = JSON.parse(readFileSync(new URL('../../../src/apps/cloudsoup/pages.json', import.meta.url)));

const areaPath = (area) => `cloudsoup/${area}/index.html`;
const cardPath = (area, card) => `cloudsoup/${area}/${card}/index.html`;
const TERMS = 'cloudsoup/terms/index.html';
const HOME = 'cloudsoup/index.html';
const BUSINESS = AREAS.find(area => area.id === 'business-applications');

function missingOf(area, readPage = built) {
  const missing = [];
  const overview = readPage(areaPath(area.id));
  const areaTexts = texts({ area: { form: area.form, name: area.name },
    groups: area.form === 'brief' ? [] : area.groups.map(({ name, question }) => ({ name, question })) }, '$');
  for (const value of areaTexts) if (!overview.includes(FIELD(value.ref))) missing.push(value);
  for (const card of area.services) {
    const fields = cardFields(readPage(cardPath(area.id, card.id)), card);
    if (area.form === 'brief') {
      const group = area.groups.find(group => group.id === card.group);
      for (const value of texts([group.name], '$.group')) if (!fields.has(value.ref)) missing.push(value);
    }
    for (const value of texts(card, '$.card')) if (!fields.has(value.ref)) missing.push({ ...value, form: area.form, card });
  }
  return missing;
}

describe('the built pages against their adapter', () => {
  it('SM.04 keeps every comparison value and row description free of links', () => {
    let tableCount = 0;
    const links = [];
    for (const area of AREAS) {
      for (const card of area.services) {
        const nodes = walk(parse(built(cardPath(area.id, card.id))));
        for (const table of nodes) {
          if (table.name !== 'table' || !table.attributes.class?.split(' ').includes('cmp')) continue;
          tableCount++;
          for (const link of walk(table)) {
            if (link.name === 'a' && link.attributes.href) links.push([card.id, textOf(link)]);
          }
        }
      }
    }
    assert.ok(tableCount > 0, 'comparison tables were built');
    assert.deepEqual(links, []);
  });

  it('builds a page for the site\'s address, each area, each service card, and the terms', () => {
    const paths = [HOME, TERMS, ...AREAS.flatMap((area) => [areaPath(area.id), ...area.services.map(card => cardPath(area.id, card.id))])];
    assert.deepEqual([...paths].sort(), Object.keys(registry.pages).sort());
    assert.deepEqual(paths.filter((path) => !existsSync(`${DIST}${path}`)), []);
  });

  it('shows on an area\'s pages every text the adapter hands them, or names it in NOT_SHOWN with its reason', () => {
    for (const area of AREAS) {
      const missing = missingOf(area).filter(value => !excuse(value));
      assert.deepEqual(missing.map(value => value.path + ' ' + value.ref), [], area.id);
    }
  });

  it('finds a definition removed from its own page when another page still has it', () => {
    const area = AREAS.find(area => area.id === 'storage');
    const card = area.services[0], other = area.services[1];
    const ref = card.definitions[0].claim.ref;
    function planted(path) {
      const html = built(path);
      if (path === cardPath(area.id, card.id)) return html.replaceAll(FIELD(ref), '');
      return path === cardPath(area.id, other.id) ? html + FIELD(ref) : html;
    }
    assert.ok(missingOf(area, planted).some(value => value.ref === ref && !excuse(value)));
  });

  it('reports the card’s missing short name when only the side column carries it', () => {
    const area = AREAS.find(area => area.id === 'storage');
    const card = byId.get('amazon-ebs');
    const ref = card.shortName.ref;
    const planted = path => {
      const html = built(path);
      if (path !== cardPath(area.id, card.id)) return html;
      const side = '<div class="side" id="side">';
      assert.ok(html.includes(side));
      return html.replaceAll(FIELD(ref), '').replace(side, side + '<span ' + FIELD(ref) + '>Amazon EBS</span>');
    };
    assert.ok(missingOf(area, planted).some(value => value.ref === ref && !excuse(value)));
  });

  it('excuses a short name only on the brief form and only when the plate spells it in full', () => {
    const name = { text: 'Same name' };
    const check = (form, shortName) => excuse({ path: '$.card.shortName', form, owner: { name, shortName } });
    assert.ok(check('brief', name));
    assert.equal(check('full', name), undefined);
    assert.equal(check('brief', { text: 'Short' }), undefined);
  });


  it('shows every term of every area on the page of terms, or names it in NOT_SHOWN', () => {
    const html = built(TERMS);
    const handed = AREAS.flatMap((area) => [...texts(area.terms, `$.${area.id}.terms`)]);
    assert.equal(AREAS.flatMap((area) => area.terms).length, 54);
    assert.equal(BUSINESS.terms.length, 2);
    assert.deepEqual(handed.filter((t) => !html.includes(FIELD(t.ref)) && !excuse(t)).map((t) => t.ref), []);
  });

  it('shows the site\'s name and line on every kind of page', () => {
    for (const path of [HOME, TERMS, areaPath('developer-tools'), cardPath('storage', 'amazon-s3')]) {
      const html = built(path);
      assert.ok(html.includes(FIELD(SITE.name.ref)) && html.includes(FIELD(SITE.tagline.ref)), path);
    }
  });

  it('gives every entry of NOT_SHOWN a reason, and uses each', () => {
    const unshown = AREAS.flatMap(area => missingOf(area));
    const shortName = { text: 'Same name' };
    const briefShortName = { path: '$.card.shortName', owner: { name: shortName, shortName }, form: 'brief' };
    const briefOnly = excuse(briefShortName);
    for (const entry of NOT_SHOWN) {
      assert.ok(entry.reason.length > 0, String(entry.path));
      assert.ok(entry === briefOnly || unshown.some((t) => excuse(t) === entry), `${entry.path} excuses no text`);
    }
  });
});

describe('the integrated pages', () => {
  it('ships the search as a registered part and offers it from every page', () => {
    const { content } = readPart({ name: 'search-index', text: readFileSync(DIST + 'cloudsoup/parts/search-index.js', 'utf8') });
    assert.deepEqual(content.areas.map(area => area.id), AREAS.map(area => area.id));
    for (const [i, area] of AREAS.entries()) {
      const cards = [...area.services].sort((a, b) => NAME_ORDER.compare(a.name.text, b.name.text));
      assert.equal(content.areas[i].cards.length, cards.length);
      for (const [j, card] of cards.entries()) {
        const hit = content.areas[i].cards[j];
        assert.ok(hit.names.includes(card.shortName.text.toLowerCase()));
        assert.equal(hit.definition, (card.definitions[0]?.claim.text ?? '').toLowerCase());
        assert.equal(hit.status, card.notes[0]?.status.value ?? null);
        assert.ok(hit.html.includes(area.id + '/' + card.id + '/index.html'));
      }
    }
    const data = searchResults(content, 'storage', 'data');
    const mentionsData = card => [card.name.text, card.shortName.text, ...card.formerNames.map(name => name.text), card.definitions[0]?.claim.text ?? '']
      .some(text => text.toLowerCase().includes('data'));
    assert.equal(data.total, AREAS.flatMap(area => area.services).filter(mentionsData).length);
    assert.equal(data.groups.length, AREAS.filter(area => area.services.some(mentionsData)).length);
    assert.ok(data.total > 1 && data.groups.length > 1);
    assert.equal(data.groups[0].area.id, 'storage');
    assert.deepEqual(data.groups.slice(1).map(group => group.area.id), content.areas.filter(area => area.id !== 'storage' && data.groups.some(group => group.area.id === area.id)).map(area => area.id));
    assert.equal(searchResults(content, '', 'flink').total, 1);
    assert.deepEqual(searchResults(content, 'developer-tools', 'cloud9').uncovered.map(entry => entry.name), ['aws cloud9']);
    const sunset = new URL('../../../src/apps/cloudsunset/data/register/entries.json', import.meta.url);
    const noCards = JSON.parse(readFileSync(sunset)).map(entry => entry.record)
      .filter(record => record.scope === 'service' && record.card === null);
    assert.deepEqual(content.uncovered.map(entry => entry.name).sort(), noCards.map(entry => entry.name.toLowerCase()).sort());
    for (const entry of noCards) {
      const html = content.uncovered.find(row => row.name === entry.name.toLowerCase()).html;
      for (const value of [entry.name, entry.summary, entry.replacement].filter(Boolean)) assert.ok(html.includes(E(value)), entry.id);
      const wordOfPage = { documentation: 'source.awsPage', 'lifecycle-list': 'source.lifecycleList' }[entry.page_role];
      const [address, word] = entry.page ? [entry.page, wordOfPage] : entry.listed_on ? [entry.listed_on, 'source.lifecycleList'] : [entry.announcement, 'source.awsAnnouncement'];
      const source = [...walk(parse(html))].find(node => node.name === 'a' && node.children.some(child => child.attributes?.['data-label'] === word));
      assert.equal(source?.attributes.href, address?.split('#', 1)[0], entry.id);
      assert.ok(html.includes('index.html#' + entry.id), entry.id);
    }
    for (const path of Object.keys(registry.pages)) assert.ok(built(path).includes('data-part="search-index"'), path);
  });
  it('ships the family-built heading id for each search result group', () => {
    const { content } = readPart({ name: 'search-index', text: readFileSync(DIST + 'cloudsoup/parts/search-index.js', 'utf8') });
    for (const area of content.areas) assert.equal(area.headingId, makeDomId('results-' + area.id));
    const element = () => ({
      dataset: {}, addEventListener() {}, setAttribute(name, value) { this[name] = value; },
      append(...children) { this.children = children; },
    });
    const find = element();
    find.form = element();
    const page = { d: { createElement: element }, $: element, found: element(), find,
      drop: element(), clearB: element(), searchOpenB: element(), closeB: element() };
    const script = readFileSync(new URL('../../../src/apps/cloudsoup/features/search.js', import.meta.url), 'utf8');
    runInNewContext(script, page);
    const id = 'area/a:b';
    const headingId = makeDomId('results-' + id);
    const group = page.resultGroup({ id, headingId, name: { text: 'Area', ref: 'index#name' } }, []);
    assert.equal(group.children[0].children[1].id, headingId);
    assert.equal(group['aria-labelledby'], headingId);
  });
  it('uses one English name collator for the card order and search index', () => {
    assert.ok(NAME_ORDER instanceof Intl.Collator);
    const search = readFileSync(new URL('../../../src/apps/cloudsoup/components/search/search.mjs', import.meta.url), 'utf8');
    assert.doesNotMatch(search, /new Intl\.Collator/);
  });
  it('credits the source of the fonts beside their licence', () => {
    const about = [...walk(parse(built(HOME)))].find(node => node.attributes?.id === 'about');
    const elements = [...walk(about)];
    const links = elements.filter(node => node.name === 'a');
    for (const font of ASSETS.filter(asset => asset.id !== 'architecture-icons')) {
      assert.ok(links.some(link => link.attributes.href === font.sourceAddress), font.id);
      assert.ok(links.some(link => link.attributes.href === font.licenceAddress), font.id);
      if (font.credit) {
        assert.ok(elements.some(node => node.attributes?.['data-field'] === font.credit.ref && textOf(node) === font.credit.text), font.id);
      }
    }
  });
  it('builds Business applications with four groups and five full cards', () => {
    assert.equal(BUSINESS.form, 'full');
    assert.equal(BUSINESS.services.length, 5);
    const html = built(areaPath(BUSINESS.id));
    assert.equal([...html.matchAll(/class="ov-grp"/g)].length, 4);
    for (const card of BUSINESS.services) assert.match(built(cardPath(BUSINESS.id, card.id)), /class="soup-svc"/);
  });
  it('uses the site name from the index in the title on all pages', () => {
    for (const path of Object.keys(registry.pages)) assert.ok(built(path).includes(' · ' + E(SITE.name.text) + '</title>'), path);
  });
  it('marks each yes or no with the exact text field of its comparison cell', () => {
    let flags = 0;
    for (const area of AREAS) for (const card of area.services) {
      const tables = card.panels.parts.flatMap(section => section.table ? [section.table] : []);
      if (!tables.length) continue;
      const article = cardArticle(built(cardPath(area.id, card.id)), card);
      const rendered = [...walk(article)].filter(node => node.name === 'td' && node.attributes.class === 'yes-no')
        .flatMap(td => [...walk(td)].filter(node => node.attributes?.['data-field']));
      for (const table of tables) for (const row of table.rows) for (const cell of row.cells) {
        if (!cell || cell.flag === null) continue;
        flags++;
        assert.ok(rendered.some(node => node.attributes['data-field'] === cell.text.ref && textOf(node) === cell.text.text), cell.text.ref);
      }
    }
    assert.ok(flags > 0);
  });
  it('names the default type in each section and keeps its row', () => {
    for (const area of AREAS) for (const record of area.services) {
      const defaults = record.panels.parts.filter(group => group.defaultType);
      if (!defaults.length) continue;
      const article = cardArticle(built(cardPath(area.id, record.id)), record);
      for (const group of defaults) {
        const row = [...walk(article)].find(node => node.attributes?.id === makeDomId(group.defaultType));
        assert.ok(row, group.defaultType);
        const type = group.items.find(item => item.id === group.defaultType);
        assert.ok(textOf(row).includes(type.name.text), group.id);
        const section = [...walk(article)].find(node => node.attributes?.id === makeDomId(record.id, group.id));
        const [label, ...others] = [...walk(section)].filter(node => node.attributes?.['data-label'] === 'panel.default');
        assert.ok(label && !others.length, group.id);
        assert.equal(textOf(label.parent).trim(), 'Default ' + type.name.text, group.id);
      }
    }
  });
});

describe('the ways to a page', () => {
  it('links each brief row\'s name to its card\'s page', () => {
    const html = briefArea(BUSINESS, areaPath(BUSINESS.id));
    assert.equal([...walk(parse(html))].filter(node => node.attributes?.class?.split(' ').includes('is-open')).length, 1);
    for (const card of BUSINESS.services) assert.match(html, new RegExp(`<div class="row-name"><a class="row-link" id="[^"]+" href="${card.id}/index.html">`), card.id);
  });

  it('gives a card\'s page one h1, the card\'s name; every other page one h1, the masthead', () => {
    const h1 = (html) => [...html.matchAll(/<h1\b[^>]*>/g)].map((m) => m[0]);
    const card = built(cardPath('storage', 'amazon-s3'));
    assert.deepEqual(h1(card), ['<h1 id="amazon-s3--name" tabindex="-1" aria-describedby="amazon-s3--short-name">']);
    assert.ok(card.includes('id="amazon-s3--short-name" class="vh">Amazon S3</span>'));
    for (const path of [HOME, TERMS, areaPath('storage'), areaPath('developer-tools')]) assert.equal(h1(built(path)).length, 1, path);
  });
});

describe('the terms link', () => {
  const cardPages = () => AREAS.flatMap(area => area.services.map(card => cardPath(area.id, card.id)));
  const reachesTerms = (path, link) => new URL(link.attributes.href, `https://site.test/${path}`).pathname === `/${TERMS}`;
  const footerOf = html => [...walk(parse(html))].find(node => node.name === 'footer' && node.attributes.class?.split(' ').includes('ft'));

  it('stands in the footer of every page, once, as the family\'s word, and opens the terms in the same tab', () => {
    const all = [HOME, TERMS, ...AREAS.map(area => areaPath(area.id)), ...cardPages()];
    assert.equal(all.length, Object.keys(registry.pages).length);
    for (const path of all) {
      const own = [...walk(footerOf(built(path)))].filter(node => node.name === 'a' && node.attributes.class === 'ft-link');
      assert.equal(own.length, 1, path);
      assert.ok(reachesTerms(path, own[0]), path);
      assert.equal(own[0].attributes.target, undefined, path);
      assert.equal(textOf(own[0]).trim(), 'Terms', path);
      assert.equal(own[0].children[0].attributes['data-label'], 'credits.terms', path);
    }
  });

  it('is nowhere in the body of a card', () => {
    for (const path of cardPages()) {
      const html = built(path);
      const [article] = [...walk(parse(html))].filter(node => node.name === 'article');
      assert.ok(article, path);
      assert.deepEqual([...walk(article)].filter(node => node.name === 'a' && reachesTerms(path, node)).map(link => link.attributes.href), [], path);
      assert.equal(html.includes('card-terms'), false, path);
    }
  });

  it('is set between the maker and About this page', () => {
    const items = [...walk(footerOf(built(cardPath('storage', 'amazon-s3'))))].filter(node => node.name === 'li').map(node => node.attributes.class);
    assert.deepEqual(items.slice(-3), ['ft-maker-li', 'ft-link-li', 'ft-about-li']);
  });
});

describe('a card\'s page', () => {
  it('shows the situation of a part\'s row (AWS Backup\'s use-4)', () => {
    assert.ok(built(cardPath('storage', 'aws-backup')).includes(FIELD('cloudsoup/areas/storage.json#services[id=aws-backup].statements[id=use-4].situation')));
  });

  it('uses a double hyphen for each slash in a card’s part fragment', () => {
    const lost = [];
    for (const area of AREAS) {
      for (const card of area.services) {
        const html = built(cardPath(area.id, card.id));
        const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
        const parts = card.panels.parts.flatMap((section) => section.items.flatMap((item) => [item, ...item.options]));
        for (const part of parts) if (part.legacyId && !ids.has(part.legacyId)) lost.push(part.legacyId);
      }
    }
    assert.deepEqual(lost, []);
  });

  it('names EFS Standard in cost-vs-1 without linking to a part of the same card', () => {
    const html = built(cardPath('storage', 'amazon-efs'));
    const at = html.indexOf(FIELD('cloudsoup/areas/storage.json#services[id=amazon-efs].statements[id=cost-vs-1].claim'));
    assert.ok(at > 0);
    const line=html.slice(at,html.indexOf('</p>',at));
    assert.match(line,/EFS Standard/);
    assert.doesNotMatch(line,/href="#amazon-efs_2f_efs-standard"/);
  });

  it('links a row\'s target that is a service of another area to its card\'s page (AWS Storage Gateway\'s requires-1 to Amazon VPC)', () => {
    const html = built(cardPath('storage', 'aws-storage-gateway'));
    const at = html.indexOf(FIELD('cloudsoup/areas/storage.json#services[id=aws-storage-gateway].statements[id=requires-1].claim'));
    assert.ok(at > 0);
    assert.ok(html.slice(at, html.indexOf('</p>', at)).includes('href="../../networking/amazon-vpc/index.html"'));
  });

  it('puts capabilities in no group under Settings where the card has no group of them, under Other settings beside one', () => {
    assert.match(built(cardPath('databases', 'amazon-dynamodb')), /id="amazon-dynamodb--settings"[^>]*><div class="sec-head"><h3[^>]*><span data-label="panel.settings">Settings<\/span>/);
    assert.match(built(cardPath('storage', 'aws-backup')), /id="aws-backup--other-settings"[^>]*><div class="sec-head"><h3[^>]*><span data-label="panel.otherSettings">Other settings<\/span>/);
  });



  it('uses the local area name on the card’s area link', () => {
    const row = built(cardPath('storage', 'amazon-s3')).match(/<li class="aa is-current" data-area="storage".*?<\/a>/s)[0];
    assert.ok(row.includes(FIELD('cloudsoup/areas/storage.json#name')), row);
    assert.ok(row.includes('href="../index.html"'), row);
  });
});

describe('Previous and Next', () => {
  const steps = (path) => {
    const html = built(path);
    const link = (id) => html.match(new RegExp(`<a class="btn btn-quiet step" id="${id}" href="([^"]+)"`))?.[1] ?? null;
    return [link('prev'), link('next')];
  };

  it('keeps reading-order links on service pages', () => {
    const storage = AREAS.find((area) => area.id === 'storage');
    assert.deepEqual(steps(areaPath('storage')), [null, null]);
    assert.ok(steps(cardPath(storage.id, storage.services[0].id)).every(Boolean));
  });

  it('steps an area’s last card on to the first service of the next area', () => {
    const storage = AREAS.find((area) => area.id === 'storage');
    const databases = AREAS.find((area) => area.id === 'databases');
    assert.equal(steps(cardPath('storage', storage.services.at(-1).id))[1], `../../databases/${databases.services[0].id}/index.html`);
  });

  it('gives the first view no Previous and the terms no Next', () => {
    assert.equal(steps(areaPath(AREAS[0].id))[0], null);
    assert.equal(steps(TERMS)[1], null);
  });

  it('names a card in another area by its short name and its area', () => {
    const area = AREAS.find(area => area.id === 'storage');
    const html = built(cardPath(area.id, area.services[0].id));
    const prev = html.slice(html.indexOf('id="prev"'), html.indexOf('</a>', html.indexOf('id="prev"')));
    const last = byId.get(AREAS.find((area) => area.id === 'containers').services.at(-1).id);
    assert.ok(prev.includes(FIELD(last.shortName.ref)) && prev.includes(FIELD('cloudsoup/areas/containers.json#name')), prev);
  });
});
