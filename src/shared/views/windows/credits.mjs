// The checked AWS links and bundled asset notices in each product's About.
import { E } from '../../../../scripts/build/escape.mjs';

const ICONS = 'architecture-icons';
const FONT_WORDS = {
  'atkinson-hyperlegible': 'atkinson', besley: 'besley', fraunces: 'fraunces',
  fredoka: 'fredoka', outfit: 'outfit', 'source-serif-4': 'sourceSerif',
};
const LICENCE_WORDS = {
  'aws-icon-terms': 'credits.architectureIcons',
  'cc-by-4.0': 'attributionLicence',
  'cc-by-sa-4.0': 'credits.ownLicence',
  mit: 'mitLicence',
  'ofl-1.1': 'credits.facesLicence',
};
const paragraph = (text, notice) => `<p${notice ? ` data-notice="${notice}"` : ''}>${text}</p>`;

export function awsDocumentation({ aws, word, outLink }) {
  return paragraph([
    outLink(aws.documentation, word('credits.documentation'), 'credits.documentation'),
    outLink(aws.glossary, word('attribution.glossary'), 'attribution.glossary'),
    outLink(aws.lifecycle_changes, word('attribution.lifecycle'), 'attribution.lifecycle'),
  ].join(' '));
}

export function awsLicences({ aws, word, outLink }) {
  return paragraph(word('credits.textLicence') + ' ' + outLink(aws.documentation_licence, word('credits.ownLicence'), 'credits.ownLicence'), 'text-licence')
    + paragraph(word('credits.awsMarks') + ' ' + outLink(aws.trademark_guidelines, word('credits.trademarkGuidelines'), 'credits.trademarkGuidelines'), 'marks')
    + paragraph(word('credits.codeLicence'), 'code-licence');
}

export function bundledCredits({ product, aws, assets, word, outLink }) {
  const field = (asset, key) => `<span data-field="${E(product)}/index.json#bundled_assets[id=${E(asset.id)}].${key}">${E(asset[key])}</span>`;
  const licence = asset => {
    const key = LICENCE_WORDS[asset.licence];
    if (!key) throw new Error('Unknown asset licence ' + asset.licence);
    return outLink(asset.licence_address, word(key.includes('.') ? key : 'attribution.' + key));
  };
  const icon = assets.find(asset => asset.id === ICONS);
  if (!icon) throw new Error('Missing Architecture Icons credit');
  const contract = outLink(aws.architecture_icons, word('credits.architectureIcons'), 'credits.architectureIcons');
  const iconSource = icon.source_address === aws.architecture_icons ? '' : ' ' + outLink(icon.source_address, word('attribution.iconsPackage'), 'attribution.iconsPackage');
  const iconLicence = icon.licence_address === aws.architecture_icons ? '' : ' ' + licence(icon);
  const terms = outLink(aws.site_terms, word('attribution.siteTerms'), 'attribution.siteTerms');
  const credit = asset => asset.credit ? ' ' + field(asset, 'credit') : '';
  const icons = paragraph(word('credits.iconsUse') + ' ' + contract + iconSource + iconLicence + ' ' + terms + credit(icon), 'icons');
  const fonts = assets.filter(asset => asset.id !== ICONS);
  const first = fonts[0];
  if (!first) return icons;
  const sharesLicence = fonts.every(asset => asset.licence === first.licence && asset.licence_address === first.licence_address);
  const heading = word('attribution.fonts') + (sharesLicence ? ' ' + licence(first) : '');
  const rows = fonts.map(asset => {
    const key = FONT_WORDS[asset.id];
    const source = outLink(asset.source_address, key ? word('attribution.' + key) : field(asset, 'id'));
    return paragraph(source + (sharesLicence ? '' : ' ' + licence(asset)) + credit(asset));
  });
  return paragraph(heading) + rows.join('') + icons;
}
