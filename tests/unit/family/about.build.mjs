// Every product's bar, foot and About name the maker at the family's address.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { familyWord } from '../../../scripts/build/words.mjs';
import { parse, walk, textOf } from '../../../scripts/check/html.mjs';

const address = familyWord('about.foot.makerAddress');
const records = {
  cloudballoon: 'about.json',
  cloudforest: 'about/credits.json',
  cloudsoup: 'index.json',
  cloudsunset: 'about/site.json',
};
const forestCreatureCredits = ['https://game-icons.net/', 'https://creativecommons.org/licenses/by/3.0/'];

function assertAboutLinks(about, external) {
  const destinations = new Set([address, ...external]);
  for (const anchor of [...walk(about)].filter(node => node.name === 'a')) {
    const href = anchor.attributes.href;
    assert.ok(destinations.has(href), `unexpected About link: ${href}`);
  }
}
describe('The Foundation on the built home pages', () => {
  for (const product of Object.keys(records)) {
    it(product, () => {
      const file = new URL(`../../../src/apps/${product}/dist/${product}/index.html`, import.meta.url);
      const html = readFileSync(file, 'utf8');
      const elements = [...walk(parse(html))].filter(node => node.type === 'element');
      for (const section of ['fam', 'ft', 'about']) {
        const region = elements.find(node => node.attributes.class?.split(' ').includes(section) ||
          (section === 'about' && ['about', 'd-about'].includes(node.attributes.id)));
        assert.ok(region, section);
        const anchors = [...walk(region)].filter(node => node.name === 'a');
        assert.ok(anchors.some(node => node.attributes.href === address &&
          textOf(node).includes(familyWord('common.maker'))), section);
      }
      const about = elements.find(node => ['about', 'd-about'].includes(node.attributes.id) ||
        node.attributes.class?.split(' ').includes('about'));
      const aboutWords = textOf(about);
      assert.match(aboutWords, /Our code is under the MIT License[.] Our text is under CC BY-SA 4[.]0[.]/);
      assert.match(aboutWords, /CC BY-SA 4[.]0/);
      const { aws, assets } = JSON.parse(readFileSync(new URL(`../../../src/apps/${product}/data/${records[product]}`, import.meta.url)));
      assertAboutLinks(about, [
        ...Object.values(aws),
        ...assets.flatMap(asset => [asset.source_address ?? asset.sourceAddress, asset.licence_address ?? asset.licenceAddress]),
        ...(product === 'cloudforest' ? forestCreatureCredits : []),
      ]);
      assert.doesNotMatch(html, /\[needs copy|the host’s name|a way to write to it/);
      if (product === 'cloudballoon' || product === 'cloudforest') {
        const about = elements.find(node => node.attributes.id === 'd-about' || node.attributes.id === 'about');
        const links = [...walk(about)].filter(node => node.name === 'a').map(node => node.attributes.href);
        assert.ok(links.includes(aws.architecture_icons));
        assert.ok(links.includes(aws.site_terms));
        for (const asset of assets) {
          assert.ok(links.includes(asset.source_address), asset.id);
          assert.ok(links.includes(asset.licence_address), asset.id);
          if (asset.credit) assert.ok(textOf(about).includes(asset.credit), asset.id);
        }
        assert.ok(textOf(about).includes(familyWord('credits.ownLicence')));
      }
    });
  }
});

it('rejects a link to another product in an About panel', () => {
  const about = parse('<section id="about"><a href="../cloudsoup/index.html">Cloud Soup</a></section>');
  assert.throws(() => assertAboutLinks(about, []), /unexpected About link/);
});
