// Writing a text into HTML: the ampersand, the angle brackets and the double quote escaped, so one text stands the same
// between tags and in an attribute's value (every attribute is written in double quotes).
export const formatHtmlText = (text) => {
	if (text === null || typeof text === "undefined")
		throw new TypeError("Missing text in HTML markup");

	return String(text)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
};
