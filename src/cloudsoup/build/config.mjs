// Outputs and resource settings for the site build.
import {
	SEARCH_SECTIONS,
	SEARCH_SECTIONS_WITHOUT_LINK,
} from "../consts/record-kinds.mjs";

export const WEB_SEARCH_ROUTES = Object.freeze({
	sections: SEARCH_SECTIONS,
	omittedSections: SEARCH_SECTIONS_WITHOUT_LINK,
});

export const PAGE_CONFIG = Object.freeze({
	styles: Object.freeze({
		out: "cloudsoup/cloudsoup.css",
		layer: "cloud",
	}),
	scripts: Object.freeze({
		out: "cloudsoup/app.js",
	}),
	dist: Object.freeze({
		files: Object.freeze(["shared/features/loader.js"]),
	}),
	parts: Object.freeze({
		out: "cloudsoup/parts",
		files: Object.freeze([
			Object.freeze({
				name: "search-index",
			}),
		]),
	}),
});
