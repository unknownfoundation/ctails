// The two System sheets credit the Foundation and shared assets in the same place.
import { renderWord } from '../../../build/locales.mjs';
import { aboutLinks } from '../../../build/config.mjs';
import { escapeHtmlValue } from '../../../../../../scripts/build/escape.mjs';
import { renderMakerLink } from '../../../../../shared/views/windows/maker-link.mjs';

export function renderAboutFoot({ serviceIcons: hasServiceIcons = false } = {}) {
  const renderNewTabLink = (address, name) => `<a href="${escapeHtmlValue(address)}" target="_blank" rel="noopener">${name}<span class="vh"> ${renderWord('common.newTab')}</span></a>`;
  const icons = hasServiceIcons ? `<p>${renderWord('about.serviceArtwork', {
    icons: renderNewTabLink(aboutLinks.architectureIcons, renderWord('credits.architectureIcons')),
    terms: renderNewTabLink(aboutLinks.awsSiteTerms, renderWord('attribution.siteTerms')),
  })}</p>\n  ` : '';
  return `<footer class="sh-wrap sh-foot" id="about">
  <h2>${renderWord('about.foot.button')}</h2>
  <p>${renderWord('credits.codeLicence')}</p>
  <p>${renderWord('about.parts.unofficial.text')}</p>
  <p>${renderWord('credits.textLicence')} ${renderNewTabLink(aboutLinks.documentationLicence, renderWord('credits.ownLicence'))}.</p>
  <p>${renderWord('about.fonts')} ${renderNewTabLink(aboutLinks.fontsLicence, renderWord('credits.facesLicence'))}.</p>
  ${icons}${renderMakerLink(renderWord('about.foot.makerAddress'), renderWord, renderNewTabLink)}
</footer>`;
}
