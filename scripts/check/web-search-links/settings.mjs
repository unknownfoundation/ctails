// The rendered locations follow the evidence geometry of each product.
export const WEB_SEARCH_CONFIG_PATH =
	"src/shared/sources/web-search-config.mjs";

export const WEB_SEARCH_PLACEMENT = Object.freeze({
	cloudsoup: Object.freeze({ section: true }),
	cloudballoon: Object.freeze({ answer: true, verdictClass: "has-verdict" }),
	cloudforest: Object.freeze({ answer: true }),
	cloudsunset: Object.freeze({ register: true }),
});
