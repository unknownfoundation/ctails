// Prefix inlined logo identifiers so the drawing cannot collide with identifiers in the page.
import { buildSourceFileReader } from "./source-files.mjs";
import { join } from "node:path";

const PREFIX = "masthead-";

const readLogoBody = (name, logosFolder) => {
	const text = buildSourceFileReader()
		.read(join(logosFolder, `${name}.svg`), "utf8")
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<title[\s\S]*?<\/title>/g, "")
		.replace(/<style[\s\S]*?<\/style>/g, "");

	return text
		.slice(
			text.indexOf(">", text.indexOf("<svg")) + 1,
			text.lastIndexOf("</svg>"),
		)
		.replace(/\sid="([\w-]+)"/g, ` id="${PREFIX}$1"`)
		.replace(/href="#([\w-]+)"/g, `href="#${PREFIX}$1"`)
		.replace(/url\(#([\w-]+)\)/g, `url(#${PREFIX}$1)`)
		.trim()
		.replace(/>\s+</g, "><");
};

const buildLogoParts = (name, mark, logosFolder) => {
	const body = readLogoBody(name, logosFolder);
	const at = body.indexOf(mark);

	return at < 0 ? null : [body.slice(0, at), body.slice(at)];
};

export { readLogoBody, buildLogoParts };
