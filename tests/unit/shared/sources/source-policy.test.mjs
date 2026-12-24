import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildSourceLinkName,
	listAnswerSources,
	listAnswerSourceWordKeys,
	listDistinctSourcePages,
} from "../../../../src/shared/sources/source-policy.mjs";

const MISSING_SOURCE_LINK_NAME_PATTERN = /Missing source link name for \/guide/;
const MISSING_SOURCE_WORD_AWS_PAGE_PATTERN =
	/Missing source word source.awsPage/;
const MISSING_SOURCE_WORD_MIGRATION_GUIDE_PATTERN =
	/Missing source word source.migrationGuide/;

it("characterizes the answer source word keys, including template fills", () => {
	assert.deepEqual(listAnswerSourceWordKeys(), [
		"source.cloudSoup",
		"source.awsPage",
		"common.newTab",
		"masthead.cloud",
		"bar.products.cloudsoup",
		"source.aws",
	]);
});

it("keeps the first AWS citation for one page and retains the other sources in order", () => {
	const cards = [{ address: "../card.html" }];
	const awsPage = { address: "https://docs.aws.amazon.com/example#first" };
	const announcement = {
		address: "https://docs.aws.amazon.com/example#second",
	};
	const migrationGuide = { address: "https://docs.aws.amazon.com/guide" };

	assert.deepEqual(
		[
			...listAnswerSources({
				cards,
				namedCards: true,
				awsPage,
				announcement,
				migrationGuide,
			}),
		],
		[
			[cards[0], null],
			[awsPage, "source.awsPage"],
			[migrationGuide, "source.migrationGuide"],
		],
	);
	assert.deepEqual(
		[...listAnswerSources({ cards, namedCards: false, awsPage })],
		[
			[cards[0], "source.cloudSoup"],
			[awsPage, "source.awsPage"],
		],
	);
	assert.deepEqual(
		[...listDistinctSourcePages([awsPage, announcement, migrationGuide])],
		[awsPage, migrationGuide],
	);
});

it("adds the source name and new-tab word after a different translated label", () => {
	const source = { address: "/guide", name: "Storage guide" };
	const words = {
		"source.awsPage": "{provider} page",
		"source.aws": "AWS",
		"common.newTab": "(opens a new tab)",
	};
	const word = (key) => words[key];
	const escapeText = (text) => text.replaceAll('"', "&quot;");

	assert.deepEqual(
		buildSourceLinkName({
			source,
			key: "source.awsPage",
			word,
			escape: escapeText,
		}),
		{
			visible: "AWS page",
			label: "AWS page — Storage guide (opens a new tab)",
			labelFill:
				"{&quot;provider&quot;:{&quot;label&quot;:&quot;source.aws&quot;}}",
		},
	);
	assert.deepEqual(buildSourceLinkName({ source, word, escape: escapeText }), {
		visible: "Storage guide",
		label: "Storage guide (opens a new tab)",
		labelFill: null,
	});
});

it("keeps the plain new-tab label when a citation name equals its visible label", () => {
	const word = (key) =>
		({
			"source.awsPage": "{provider} page",
			"source.aws": "AWS",
			"common.newTab": "(opens a new tab)",
		})[key];

	assert.equal(
		buildSourceLinkName({
			source: { address: "/guide", name: "AWS page" },
			key: "source.awsPage",
			word,
			escape: (text) => text.replaceAll('"', "&quot;"),
		}).label,
		"AWS page (opens a new tab)",
	);
});

for (const [description, name] of [
	["empty", ""],
	["whitespace-only", "  "],
	["absent", undefined],
]) {
	it(`names the address when a plain citation name is ${description}`, () => {
		assert.throws(
			() =>
				buildSourceLinkName({
					source: { address: "/guide", name },
					word: () => "(opens a new tab)",
					escape: (text) => text,
				}),
			new RegExp(MISSING_SOURCE_LINK_NAME_PATTERN),
		);
	});
}

it("names an empty citation or absent word instead of drawing an anonymous link", () => {
	const source = { address: "/guide", name: "Guide" };
	const escapeText = (value) => value;
	const word = (key) =>
		({
			"source.migrationGuide": "Migration guide",
			"common.newTab": "(opens a new tab)",
		})[key];

	assert.equal(
		buildSourceLinkName({ source, word, escape: escapeText }).visible,
		"Guide",
	);
	assert.throws(
		() =>
			buildSourceLinkName({
				source: { ...source, name: "" },
				key: "source.migrationGuide",
				word,
				escape: escapeText,
			}),
		new RegExp(MISSING_SOURCE_LINK_NAME_PATTERN),
	);
	assert.throws(
		() =>
			buildSourceLinkName({
				source,
				key: "source.awsPage",
				word,
				escape: escapeText,
			}),
		new RegExp(MISSING_SOURCE_WORD_AWS_PAGE_PATTERN),
	);
	assert.throws(
		() =>
			buildSourceLinkName({
				source,
				key: "source.migrationGuide",
				word: () => " ",
				escape: escapeText,
			}),
		new RegExp(MISSING_SOURCE_WORD_MIGRATION_GUIDE_PATTERN),
	);
});
