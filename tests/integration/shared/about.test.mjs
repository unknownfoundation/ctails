// The built home pages join each product’s facts and credits to the family navigation, footer and About window.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
	resolveSourceUrl,
	readFixtureProductRecord,
} from "../../../scripts/shared/testing/roots.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../src/shared/build/html.mjs";

const OUR_CODE_UNDER_MIT_PATTERN =
	/Our code is under the MIT License[.] Our text is under CC BY-SA 4[.]0[.]/;

const CC_SA_PATTERN = /CC BY-SA 4[.]0/;

const NEEDS_COPY_HOST_NAME_PATTERN =
	/\[needs copy|the host’s name|a way to write to it/;

const CLOUD_PATTERN = /^cloud/;

const VERSION_PATTERN = /\b(?:Version |v)\d+\.\d+\.\d+/;

const { version } = JSON.parse(
	readFileSync(new URL("../../../package.json", import.meta.url)),
);

const address = "https://github.com/unknownfoundation";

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
							readTextContent(node).includes("Unknown Foundation"),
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
			const { aws, assets } = readFixtureProductRecord(
				product,
				records[product],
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
				assert.ok(readTextContent(aboutPanel).includes("CC BY-SA 4.0"));
			}
		});
	}
});

const commonPrivacy =
	"No cookies, no analytics, no accounts. Nothing you do here is sent anywhere.";

const commonFacts =
	"Every fact comes from AWS’s documentation, and each card or entry links the page it stands on. The date on a card or a list is the day it was last checked against that page. AWS changes its services often, so where this site and AWS differ, AWS is right.";

for (const [product, extraPrivacy, facts] of [
	["cloudsoup", [], [commonFacts, "AWS’s documentation"]],
	[
		"cloudballoon",
		[
			"Questions you answer right stay in this browser. Questions you have yet to answer right come first.",
		],
		[commonFacts, "AWS’s documentation AWS glossary AWS lifecycle list"],
	],
	[
		"cloudforest",
		[
			"Typed names and the cards you answered right stay in this browser, as does a game in progress for two weeks after its last move. New game starts from the default table settings.",
		],
		[commonFacts, "AWS’s documentation AWS glossary AWS lifecycle list"],
	],
	[
		"cloudsunset",
		[],
		[
			"This list rests on AWS’s own public pages, and an entry links its page where it is known. The date on the list is the day it was last checked. AWS changes its services often, so where this site and AWS differ, AWS is right.",
			"If you run workloads on AWS, the AWS Health dashboard of your own account lists the changes that apply to you; where its dates differ from this page, trust AWS Health.",
			"Last checked against AWS’s pages on 24 Nov 2026.",
		],
	],
]) {
	it(`${product} reads its family footer and About in their published words, with the family bar first`, () => {
		const html = readFileSync(
			new URL(`../../../dist/${product}/index.html`, import.meta.url),
			"utf8",
		);
		const nodes = [...listMarkupNodes(parseHtml(html))];
		const foot = nodes.find(
			(node) =>
				node.name === "footer" &&
				node.attributes.class?.split(" ").includes("foot"),
		);
		const footNodes = [...listMarkupNodes(foot)];
		const footLines = footNodes.filter((node) =>
			node.attributes?.["data-label"]?.startsWith("about.foot.lines."),
		);
		assert.deepEqual(
			footLines.map((node) => readTextContent(node).trim()),
			[
				"Unofficial, not affiliated with Amazon Web Services",
				"No cookies, no analytics",
				"Made by the Unknown Foundation",
			],
		);
		const aboutControl = footNodes.find((node) =>
			node.attributes?.class?.split(" ").includes("foot-about"),
		);
		assert.equal(readTextContent(aboutControl).trim(), "About this page");
		const row = footNodes.find((node) => node.attributes?.class === "foot-in");
		const [disclaimer, privacy, maker, ...actions] = row.children.filter(
			(node) => node.name === "li",
		);
		assert.equal(
			readTextContent(disclaimer).trim(),
			"Unofficial, not affiliated with Amazon Web Services",
		);
		assert.equal(readTextContent(privacy).trim(), "No cookies, no analytics");
		assert.equal(maker.attributes.class, "foot-maker-list-item");
		assert.equal(actions.at(-2).attributes.class, "foot-about-list-item");
		assert.equal(actions.at(-1).attributes.class, "foot-version");
		assert.equal(readTextContent(actions.at(-1)), `v${version}`);
		if (product === "cloudsoup") {
			assert.equal(
				footNodes.some(
					(node) =>
						node.name === "a" && readTextContent(node).trim() === "Terms",
				),
				false,
			);
		}
		const paragraphs = (part) => {
			const section = nodes.find(
				(node) => node.attributes?.["data-part"] === part,
			);
			return [...listMarkupNodes(section)]
				.filter((node) => node.name === "p")
				.map((node) => readTextContent(node).trim());
		};
		assert.deepEqual(paragraphs("privacy"), [commonPrivacy, ...extraPrivacy]);
		assert.deepEqual(paragraphs("facts"), facts);
		const firstLink = nodes.find((node) => node.name === "a");
		assert.equal(firstLink.attributes.class, "fam-item fam-soup");
	});
}
