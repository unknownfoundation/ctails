// Source and site proof stay readable in one sitting.
export const MAXIMUM_FILE_LINES = 500;

export const FILE_LENGTH_EXCEPTIONS = Object.freeze({
	"tests/browser/cloudsunset/support/register-address-measurements.mjs":
		"one function sent whole into the page, cannot import",
	"tests/browser/shared/support/addresses/registered.mjs":
		"one function sent whole into the page, cannot import",
	"tests/browser/shared/support/family-rules/content.mjs":
		"one function sent whole into the page, cannot import",
	"tests/browser/shared/support/family-rules/read-appearance.mjs":
		"one function sent whole into the page, cannot import",
});
