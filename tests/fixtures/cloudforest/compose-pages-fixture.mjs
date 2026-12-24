// Page inputs and built pages that the Forest page composition tests share.
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { readFileSync } from "node:fs";
import {
	buildPages,
	buildParts,
} from "../../../src/cloudforest/build/templates/compose-pages.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { buildSetupFixture } from "./setup-address-fixture.mjs";

startPageInputs();

export const read = (path) => readFileSync(resolveSourceUrl(path), "utf8");

export const base = "src/cloudforest/";

export const html = buildPages({ pageAssets: PAGE_ASSETS });

export const chunks = buildParts(PAGE_ASSETS);

export const gameData = JSON.parse(
	html["index.html"].split('id="game-data">')[1].split("</script>")[0],
);

export const noop = () => undefined;

export const registry = readPageRegistry(`${base}page-registry.mjs`, read);

const index = registry.pages["cloudforest/index.html"];

export const params = Object.fromEntries(
	Object.keys(index.params).map((key) => [key, key]),
);

export const setup = buildSetupFixture({ params, noop, gameData, chunks });
