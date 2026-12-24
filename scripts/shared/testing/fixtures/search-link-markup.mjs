import { WEB_SEARCH_URL_PREFIX } from "../../../../src/shared/sources/web-search-config.mjs";

export const SEARCH_LABEL = "Search the web";

export const NEW_TAB_ANNOUNCEMENT = "(opens a new tab)";

export const href = `${WEB_SEARCH_URL_PREFIX}Question`;

export const link = `<a data-web-search="entry" href="${href.replace("&", "&amp;")}" target="_blank" rel="noopener noreferrer" aria-label="${SEARCH_LABEL} about a service ${NEW_TAB_ANNOUNCEMENT}">${SEARCH_LABEL}</a>`;

export const forestVerdict = '<p class="question-verdict">Missed</p>';

export const answerLink = link.replace(
	'data-web-search="entry"',
	'data-web-search="answer"',
);

export const buildSunsetMarkup = (html) =>
	`<div class="row"><div class="card"><ul class="source-links">${html}</ul></div></div>`;

export const buildForestQuestion = (body) =>
	`<div class="question-content">${body}</div>`;
