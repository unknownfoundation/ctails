// Source and site proof stay readable in one sitting.
export const MAXIMUM_FILE_LINES = 500;

export const FILE_LENGTH_EXCEPTIONS = Object.freeze({
	"tests/browser/cloudsunset/support/register-address-measurements.mjs": {
		lines: 521,
		reason: "one function sent whole into the page, cannot import",
	},
	"tests/browser/shared/support/addresses/registered.mjs": {
		lines: 860,
		reason: "one function sent whole into the page, cannot import",
	},
	"tests/browser/shared/support/family-rules/content.mjs": {
		lines: 527,
		reason: "one function sent whole into the page, cannot import",
	},
});
