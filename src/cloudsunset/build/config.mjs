import { PRODUCT_ID } from "../consts/register-vocabulary.mjs";
// Outputs and resource settings for the site build.
export const PAGE_CONFIG = Object.freeze({
	styles: Object.freeze({
		out: `${PRODUCT_ID}/${PRODUCT_ID}.css`,
		layer: "cloud",
	}),
	scripts: Object.freeze({
		out: `${PRODUCT_ID}/sunset.js`,
	}),
});
