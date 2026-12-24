// A page whose script bundle never arrives falls back to the styles of a page without a script. The content policy refuses an inline event handler, so the fallback is a listener that the page's first inline script registers: a failed load fires `error` on the script element, which does not bubble but does pass the document's capture phase.

/** The attribute that marks the one script whose failure runs the fallback. */
export const BUNDLE_MARK = "data-bundle";

/**
 * @param {string} fallback the statements that restore the page's styles without a script
 * @returns {string} inline script text that runs `fallback` when the marked bundle fails to load
 */
export const buildBundleFailureListener = (fallback) =>
	`document.addEventListener('error',function(event){if(event.target.hasAttribute&&event.target.hasAttribute('${BUNDLE_MARK}')){${fallback}}},true);`;
