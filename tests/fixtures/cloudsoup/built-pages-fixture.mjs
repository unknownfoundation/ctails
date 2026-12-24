// Built Soup pages and the adapter records that the page tests share.
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";

export const FIELD = (ref) => `data-field="${formatHtmlText(ref)}"`;

export const registry = readPageRegistry(
	resolveSourceUrl("src/cloudsoup/page-registry.mjs"),
);

export const areaPath = (area) => `cloudsoup/${area}/index.html`;

export const cardPath = (area, card) => `cloudsoup/${area}/${card}/index.html`;

export const HOME = "cloudsoup/index.html";
