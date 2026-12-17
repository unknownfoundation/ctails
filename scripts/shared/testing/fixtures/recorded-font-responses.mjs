import assert from "node:assert/strict";

const CHROME_REQUEST = /Chrome\/120/;

export const buildRecordedFontRequest =
	(mode = "complete") =>
	(address, options) => {
		const url = new URL(address);
		if (url.hostname === "fonts.googleapis.com") {
			assert.match(options.headers["User-Agent"], CHROME_REQUEST);
			assert.ok(options.signal instanceof AbortSignal);
			const family = url.searchParams.get("family").split(":")[0];
			const other =
				"/* greek */ @font-face { font-style: italic; src: url(https://fonts.test/greek.woff2); }";
			let latin =
				"/* latin */ @font-face { font-style: normal;\n  src: url(https://fonts.test/" +
				family +
				".woff2);\n}";
			if (family === "Besley" && mode === "malformed")
				latin +=
					"/* latin */ @font-face { font-style: italic; src: local(Besley); }";
			if (family === "Besley" && mode === "unclosed")
				latin += "/* latin */ @font-face { font-style: italic;";
			return new Response(other + latin);
		}
		const path = decodeURIComponent(url.pathname);
		assert.equal(url.hostname, "fonts.test", address);
		assert.notEqual(path, "/greek.woff2", address);
		if (mode === "unavailable" && path === "/Besley.woff2")
			throw new Error("recorded response failed");
		return new Response(mode + ":" + path);
	};
