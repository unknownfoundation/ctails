import { readFileSync } from "node:fs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";

const sharedRoot = new URL("../../../src/shared/", import.meta.url);
export const readFixtureLocale = (name) =>
	readSourceRecord(
		readFileSync(
			resolveSourceUrl(new URL("locales/" + name + ".mjs", sharedRoot)),
			"utf8",
		),
	);
export const listElements = (html, name) =>
	[...listMarkupNodes(parseHtml(html))].filter((node) => node.name === name);
export { formatHtmlText, readTextContent, listMarkupNodes };
