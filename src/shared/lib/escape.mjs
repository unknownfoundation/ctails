// Product bundles can still request the original value-escaping name.
export const E = escapeHtmlValue;

// Writing a text into HTML: the ampersand, the angle brackets and the double quote escaped, so one text stands the same
// between tags and in an attribute's value (every attribute is written in double quotes).
export function escapeHtml(text) {
	if (text == null) throw new TypeError("Missing text in HTML markup");
	return String(text)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

// Existing site builds convert every input to a string, including absent search data.
export function escapeHtmlValue(value) {
	return escapeHtml(String(value));
}
