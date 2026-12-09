// The address may contain a malformed escape, even when the rest of the page can open.
export function readFragmentId(hash) {
  try {
    return decodeURIComponent(hash.replace(/^#/, '')) || null;
  } catch (error) {
    if (!(error instanceof URIError)) throw error;
    return null;
  }
}
