// The built home pages join each product’s facts and credits to the family navigation, footer and About window.
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { readFamilyWord } from "../../../src/shared/build/words.mjs";
import {
	parseHtml,
	listMarkupNodes,
	readTextContent,
} from "../../../src/shared/build/html.mjs";

const OUR_CODE_UNDER_MIT_PATTERN =
	/Our code is under the MIT License[.] Our text is under CC BY-SA 4[.]0[.]/;
const CC_SA_PATTERN = /CC BY-SA 4[.]0/;
const NEEDS_COPY_HOST_NAME_PATTERN =
	/\[needs copy|the host’s name|a way to write to it/;
const UNEXPECTED_ABOUT_LINK_PATTERN = /unexpected About link/;
const CLOUD_PATTERN = /^cloud/;
const VERSION_PATTERN = /\b(?:Version |v)\d+\.\d+\.\d+/;

const { version } = JSON.parse(
	readFileSync(new URL("../../../package.json", import.meta.url)),
);
const address = readFamilyWord("about.foot.makerAddress");
const records = {
	cloudballoon: "about.json",
	cloudforest: "about/credits.json",
	cloudsoup: "index.json",
	cloudsunset: "about/site.json",
};
const forestCreatureCredits = [
	"https://game-icons.net/",
	"https://creativecommons.org/licenses/by/3.0/",
];

const assertAboutLinks = (about, external) => {
	const destinations = new Set([address, ...external]);
	for (const anchor of [...listMarkupNodes(about)].filter(
		(node) => node.name === "a",
	)) {
		const href = anchor.attributes.href;
		assert.ok(destinations.has(href), `unexpected About link: ${href}`);
	}
};
describe("The Foundation on the built home pages", () => {
	for (const product of Object.keys(records)) {
		it(product, () => {
			const file = new URL(
				`../../../dist/${product}/index.html`,
				import.meta.url,
			);
			const html = readFileSync(file, "utf8");
			const elements = [...listMarkupNodes(parseHtml(html))].filter(
				(node) => node.type === "element",
			);
			for (const section of ["fam", "foot", "about"]) {
				const region = elements.find(
					(node) =>
						node.attributes.class?.split(" ").includes(section) ||
						(section === "about" &&
							["about", "dialog-about"].includes(node.attributes.id)),
				);
				assert.ok(region, section);
				const anchors = [...listMarkupNodes(region)].filter(
					(node) => node.name === "a",
				);
				assert.ok(
					anchors.some(
						(node) =>
							node.attributes.href === address &&
							readTextContent(node).includes(readFamilyWord("common.maker")),
					),
					section,
				);
			}
			const about = elements.find(
				(node) =>
					["about", "dialog-about"].includes(node.attributes.id) ||
					node.attributes.class?.split(" ").includes("about"),
			);
			const body = [...listMarkupNodes(about)].find(
				(node) => node.attributes?.class === "about-sheet-body",
			);
			// the version stands in the foot, as v and its number, and About names none
			assert.doesNotMatch(readTextContent(body), VERSION_PATTERN);
			const foot = elements.find(
				(node) =>
					node.name === "footer" &&
					node.attributes.class?.split(" ").includes("foot"),
			);
			const versionItem = [...listMarkupNodes(foot)].find(
				(node) => node.attributes?.class === "foot-version",
			);
			assert.equal(readTextContent(versionItem), `v${version}`);
			assert.equal(versionItem.attributes["data-label"], "about.foot.version");
			const id = product.replace(CLOUD_PATTERN, "");
			const item = elements.find((node) =>
				node.attributes.class?.split(" ").includes(`fam-${id}`),
			);
			const barLogo = [...listMarkupNodes(item)].find(
				(node) => node.name === "img",
			);
			const logoPath = `../shared/logos/cloud-${id}.svg`;
			assert.equal(barLogo.attributes.src, logoPath);
			const mastheads = elements.filter((node) =>
				node.attributes.class?.split(" ").includes("masthead-logo"),
			);
			const sourceLogo = readFileSync(
				resolveSourceUrl(`src/shared/assets/logos/cloud-${id}.svg`),
				"utf8",
			);
			if (product === "cloudsoup") {
				assert.ok(mastheads.some((node) => node.attributes.src === logoPath));
			} else {
				const masthead = mastheads.find((node) => node.name === "svg");
				const paths = (node) =>
					[...listMarkupNodes(node)]
						.filter((part) => part.name === "path")
						.map((part) => part.attributes.d);
				assert.deepEqual(paths(masthead), paths(parseHtml(sourceLogo)));
			}
			const aboutWords = readTextContent(about);
			assert.match(aboutWords, OUR_CODE_UNDER_MIT_PATTERN);
			assert.match(aboutWords, CC_SA_PATTERN);
			const { aws, assets } = JSON.parse(
				readFileSync(resolveSourceUrl(`data/${product}/${records[product]}`)),
			);
			assertAboutLinks(about, [
				...Object.values(aws),
				...assets.flatMap((asset) => [
					asset.source_address ?? asset.sourceAddress,
					asset.licence_address ?? asset.licenceAddress,
				]),
				...(product === "cloudforest" ? forestCreatureCredits : []),
			]);
			assert.doesNotMatch(html, NEEDS_COPY_HOST_NAME_PATTERN);
			if (product === "cloudballoon" || product === "cloudforest") {
				const aboutPanel = elements.find(
					(node) =>
						node.attributes.id === "dialog-about" ||
						node.attributes.id === "about",
				);
				const links = [...listMarkupNodes(aboutPanel)]
					.filter((node) => node.name === "a")
					.map((node) => node.attributes.href);
				assert.ok(links.includes(aws.architecture_icons));
				assert.ok(links.includes(aws.site_terms));
				for (const asset of assets) {
					assert.ok(links.includes(asset.source_address), asset.id);
					assert.ok(links.includes(asset.licence_address), asset.id);
					if (asset.credit)
						assert.ok(
							readTextContent(aboutPanel).includes(asset.credit),
							asset.id,
						);
				}
				assert.ok(
					readTextContent(aboutPanel).includes(
						readFamilyWord("credits.ownLicence"),
					),
				);
			}
		});
	}
});

it("rejects a link to another product in an About panel", () => {
	const about = parseHtml(
		'<section id="about"><a href="../cloudsoup/index.html">Cloud Soup</a></section>',
	);
	assert.throws(
		() => assertAboutLinks(about, []),
		new RegExp(UNEXPECTED_ABOUT_LINK_PATTERN),
	);
});
