// Settings shared by every product that offers a web search.
import { WEB_SEARCH_WORD_PREFIX } from "../consts/web-search-routes.mjs";

/** @type {boolean} */
export const WEB_SEARCH_ENABLED = true;

export const WEB_SEARCH_URL_PREFIX = "https://www.google.com/search?q=";

export const WEB_SEARCH_LABEL = `${WEB_SEARCH_WORD_PREFIX}.label`;

// Leave room for browsers and intermediaries that limit the encoded address.
export const WEB_SEARCH_MAX_LENGTH = 1400;
