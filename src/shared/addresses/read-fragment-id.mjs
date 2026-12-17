// The address may contain a malformed escape, even when the rest of the page can open.
const FRAGMENT_MARK = /^#/;
export const readFragmentId = (hash) => {
	try {
		return decodeURIComponent(hash.replace(FRAGMENT_MARK, "")) || null;
	} catch (error) {
		if (!(error instanceof URIError)) throw error;

		return null;
	}
};
