// Escape the opening angle bracket so data cannot close its JSON script element.
/** @param {unknown} value */
export const formatScriptJson = (value) =>
	JSON.stringify(value).replaceAll("<", "\\u003c");
