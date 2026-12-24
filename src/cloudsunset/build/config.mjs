// Outputs and resource settings for the site build.
import {
	PRODUCT_ID,
	ENTRY_MOMENTS,
	KIND_ENTRY,
	KIND_VERSION,
	KIND_RENAME,
	SECTION_RENAMED,
	SECTION_NO_NEW_CUSTOMERS,
} from "../consts/register-vocabulary.mjs";

export const WEB_SEARCH_ROUTES = Object.freeze({
	entryKinds: [KIND_ENTRY, KIND_VERSION],
	entryMoments: ENTRY_MOMENTS,
	renameKind: KIND_RENAME,
	renameMoment: SECTION_RENAMED,
	undatedMoment: SECTION_NO_NEW_CUSTOMERS,
});

export const PAGE_CONFIG = Object.freeze({
	styles: Object.freeze({
		out: `${PRODUCT_ID}/${PRODUCT_ID}.css`,
		layer: "cloud",
	}),
	scripts: Object.freeze({
		out: `${PRODUCT_ID}/sunset.js`,
	}),
});
