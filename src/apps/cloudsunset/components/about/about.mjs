// The family About reads Sunset’s checked description, references and credits.
import { renderAboutBody } from '../../../../shared/views/windows/about.mjs';
import { bundledCredits } from '../../../../shared/views/windows/credits.mjs';
import { maker } from '../../../../shared/views/windows/maker-link.mjs';
import { renderReadingSheet } from '../../../../shared/views/windows/sheet.mjs';
import { CONFIG } from '../../../../cloudsunset/build/config.mjs';
import { CHECKED, CHECKED_FIELD, SITE } from '../../build/content.mjs';
import { time } from '../../build/dates.mjs';
import { E } from '../../build/escape.mjs';
import { namedSource, outLink } from '../../../../cloudsunset/views/register/entry-sources.mjs';
import { used, ABOUT, lab, raw, word } from '../../../../cloudsunset/build/locales.mjs';

const PRODUCT = CONFIG.product;
const awsLink = (address, label) => namedSource({ address, label, name: raw(label) });
const notice = (kind, inner) => `<p data-notice="${kind}">${inner}</p>`;
const sourceNotice = (kind, text, links) => `<div data-notice="${kind}"><p>${text}</p><div class="source-links">${links}</div></div>`;
const linkedCredit = (key, link) => word('credits.withLink', undefined, { credit: lab(key), link });

function whatItIs() {
  const field = key => `<span data-field="${E(SITE.ref)}.${key}">${E(SITE[key])}</span>`;
  const separator = lab('page.separator', { attrs: ' class="sep"' });
  return `<p>${word('page.pair', undefined, { first: field('name'), separator, last: field('tagline') })}</p>`;
}

function whereFrom() {
  const checked = lab('credits.checked', { tag: 'p', fill: { date: time(CHECKED, CHECKED_FIELD) },
    sources: { date: { day: { field: CHECKED_FIELD } } } });
  const links = [
    awsLink(SITE.aws.lifecycle_changes, 'attribution.lifecycle'),
    awsLink(SITE.aws.documentation, 'credits.documentation'),
    awsLink(SITE.aws.glossary, 'attribution.glossary'),
  ];
  return checked + `<div class="source-links">${links.join(' ')}</div>`;
}

function credits() {
  const { aws } = SITE;
  const awsCredits = new Map([[aws.architecture_icons, 'credits.architectureIcons'], [aws.site_terms, 'attribution.siteTerms']]);
  const assetSources = [];
  const assetLink = (address, markedTitle) => {
    const label = awsCredits.get(address);
    if (!label) return outLink(address, markedTitle);
    assetSources.push(awsLink(address, label));
    return '';
  };
  const assets = bundledCredits({ product: PRODUCT, ...SITE, word: lab, outLink: assetLink })
    .replace(/<p data-notice="icons">([^]*?)<\/p>/, (_, text) => sourceNotice('icons', text, assetSources.join(' ')));
  return notice('text-licence', linkedCredit('credits.documentationLicence', outLink(aws.documentation_licence, lab('credits.ownLicence'))))
    + sourceNotice('marks', lab('credits.awsMarks'), awsLink(aws.trademark_guidelines, 'credits.trademarkGuidelines'))
    + notice('code-licence', lab('credits.codeLicence'))
    + assets
    + lab('credits.marks', { tag: 'p' });
}

export function renderAbout() {
  const body = renderAboutBody({ used,
    about: ABOUT, product: PRODUCT, label: lab, description: whatItIs(), facts: whereFrom(),
    credits: credits(), maker: maker(ABOUT.foot.makerAddress, lab, outLink),
  });
  return renderReadingSheet({ id: 'about', heading: lab('about.project'), close: lab('common.close'),
    body, initiallyOpen: true });
}
