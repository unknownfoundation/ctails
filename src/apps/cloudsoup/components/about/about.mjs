// Cloudsoup uses the generated About record for its product-specific description and credits.
import { isAwsHost } from '../../../../family/components/source-links/source-links.mjs';
import { E, field, fieldDay } from '../../build/html.mjs';
import { used, L, paired, ABOUT } from '../../build/locales.mjs';
import { ASSETS, AWS, SITE } from '../../build/content.mjs';
import { namedOutLink, outLink } from '../../build/links.mjs';
import { namedSource } from '../../build/sources.mjs';
import { renderAboutBody } from '../../../../family/components/about/about.mjs';
import { maker } from '../../../../family/components/about/maker.mjs';
import { renderReadingSheet } from '../../../../family/components/sheet/sheet.mjs';

const PRODUCT = 'cloudsoup';
const ICON_ASSET = 'architecture-icons';
const FONT_WORDS = Object.freeze({
  'atkinson-hyperlegible': 'credits.atkinson',
  besley: 'credits.besley',
  fraunces: 'credits.fraunces',
  fredoka: 'credits.fredoka',
  outfit: 'credits.outfit',
  'source-serif-4': 'credits.sourceSerif',
});
const LICENCE_SET = 'cloudsoup/index#bundled_assets[].licence';
const LICENCE_WORDS = Object.freeze({
  'aws-icon-terms': 'credits.architectureIcons',
  'cc-by-4.0': 'credits.attributionLicence',
  'cc-by-sa-4.0': 'credits.ownLicence',
  mit: 'credits.mitLicence',
  'ofl-1.1': 'credits.facesLicence',
});

// a link to one of AWS's pages the index names, its words a key
const awsLink = (address, key) => namedSource(AWS[address], key);

// a notice the data's contract asks of every page: its kind marked, its words and its link
const notice = (kind, inner) => `<p data-notice="${kind}">${inner}</p>`;

const whatItIs = () => `<p>${paired(field(SITE.name), field(SITE.tagline))}</p>`;

// The reference uses AWS documentation for its facts.
const whereFrom = () => `<p>${awsLink('documentation', 'credits.documentation')}</p>`;

const licenceLink = (asset) => namedOutLink(asset.licenceAddress, LICENCE_WORDS[asset.licence],
  { labelAttrs: ` data-closed-set="${LICENCE_SET}" data-closed-value="${E(asset.licence)}"` });

const assetDate = asset => L('credits.assetChecked', {
  fill: { date: fieldDay(asset.checkedOn) }, sources: { date: { day: { field: asset.checkedOn.ref } } },
});

function fontCredits() {
  const fonts = ASSETS.filter(asset => asset.id !== ICON_ASSET);
  if (!fonts.length) return '';
  const first = fonts[0];
  const sharesLicence = fonts.every(asset => asset.licence === first.licence && asset.licenceAddress === first.licenceAddress);
  const heading = sharesLicence
    ? L('credits.faces', { tag: 'p', fill: { licence: licenceLink(first) }, sources: { licence: { label: LICENCE_WORDS[first.licence] } } })
    : L('attribution.fonts', { tag: 'p' });
  const rows = fonts.map(asset => {
    const source = Object.hasOwn(FONT_WORDS, asset.id)
      ? namedOutLink(asset.sourceAddress, FONT_WORDS[asset.id])
      : outLink(asset.sourceAddress, field({ text: asset.id, ref: `${PRODUCT}/index.json#bundled_assets[id=${asset.id}].id` }));
    const links = sharesLicence ? source : paired(source, licenceLink(asset));
    const credit = asset.credit ? paired(links, field(asset.credit)) : links;
    return `<p>${asset.checkedOn ? paired(credit, assetDate(asset)) : credit}</p>`;
  });
  return heading + rows.join('');
}

function iconCredit() {
  const asset = ASSETS.find(asset => asset.id === ICON_ASSET);
  const contractual = new Set(Object.values(AWS));
  const links = [awsLink('architecture_icons', 'credits.architectureIcons'),
    awsLink('site_terms', 'attribution.siteTerms')];
  if (asset && !contractual.has(asset.sourceAddress)) {
    const draw = isAwsHost(new URL(asset.sourceAddress).hostname) ? namedSource : namedOutLink;
    links.push(draw(asset.sourceAddress, 'credits.iconsPackage'));
  }
  if (asset && !contractual.has(asset.licenceAddress) && asset.licenceAddress !== asset.sourceAddress) {
    links.push(licenceLink(asset));
  }
  const iconLinks = `<span class="source-links card-link">${links.join(' ')}</span>`;
  const credit = asset?.credit ? paired(iconLinks, field(asset.credit)) : iconLinks;
  return notice('icons', `${L('credits.iconsUse')} ${credit}${asset?.checkedOn ? ' ' + assetDate(asset) : ''}`);
}

// this page's credits: the licences of its text and code, AWS's marks, the faces with their copyright lines, AWS's
// icons with their source and terms, and its own drawings
function credits() {
  const references = paired(awsLink('glossary', 'credits.awsGlossary'), awsLink('lifecycle_changes', 'attribution.lifecycle'));
  return notice('text-licence', `${L('attribution.documentationLicence')} ${namedOutLink(AWS.documentation_licence, 'credits.licence')}`)
    + notice('marks', `${L('credits.awsMarks')} <span class="source-links card-link">${awsLink('trademark_guidelines', 'credits.trademarkGuidelines')}</span>`)
    + notice('code-licence', L('credits.codeLicence'))
    + fontCredits()
    + iconCredit()
    + `<p>${references}</p>`
    + L('credits.marks', { tag: 'p' });
}

// Older reading links land on the same headings inside the shared reading sheet.
const legacyHeading = (id, label) => `<span id="${E(id)}">${L(label)}</span>`;
function aboutLabel(label) {
  const part = /^about\.parts\.([a-z]+)\.title$/.exec(label);
  return part ? legacyHeading('ab-' + part[1], label) : L(label);
}

function aboutSheet() {
  const body = renderAboutBody({
    used,
  about: ABOUT, product: PRODUCT, label: aboutLabel, description: whatItIs(), facts: whereFrom(),
  credits: credits(), maker: maker(ABOUT.foot.makerAddress, L, outLink),
});

  return renderReadingSheet({ id: 'about', heading: legacyHeading('about-h', 'about.project'),
    close: L('common.close'), body, initiallyOpen: true });
}

export { aboutSheet };
