import assert from "node:assert/strict";
import { it } from "node:test";
import { readFamilyWord } from "../../../../src/shared/build/words.mjs";
import { formatHtmlText } from "../../../../src/shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../src/shared/sources/source-links.mjs";
import {
	buildAnswerSourceLinks,
	buildSourceLinkName,
	listAnswerSourceWordKeys,
} from "../../../../src/shared/sources/source-policy.mjs";
import {
	listElements,
	readTextContent,
} from "../../../support/shared/read-family-markup.mjs";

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
			...buildAnswerSourceLinks({
				cards,
				namedCards: true,
				awsPage,
				announcement,
				migrationGuide,
			}),
		],
		[
			{ source: cards[0], key: null, address: cards[0].address },
			{
				source: awsPage,
				key: "source.awsPage",
				address: "https://docs.aws.amazon.com/example",
			},
			{
				source: migrationGuide,
				key: "source.migrationGuide",
				address: migrationGuide.address,
			},
		],
	);
	assert.deepEqual(
		[...buildAnswerSourceLinks({ cards, namedCards: false, awsPage })],
		[
			{ source: cards[0], key: "source.cloudSoup", address: cards[0].address },
			{
				source: awsPage,
				key: "source.awsPage",
				address: "https://docs.aws.amazon.com/example",
			},
		],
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
]) {
	it(`omits the name of a plain citation whose name is ${description}`, () => {
		assert.equal(
			buildSourceLinkName({
				source: { address: "/guide", name },
				word: () => "(opens a new tab)",
				escape: (text) => text,
			}),
			null,
		);
	});
}

it("keeps a fixed-label citation when its optional source name is empty", () => {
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
	assert.deepEqual(
		buildSourceLinkName({
			source: { ...source, name: "" },
			key: "source.migrationGuide",
			word,
			escape: escapeText,
		}),
		{
			visible: "Migration guide",
			label: "Migration guide (opens a new tab)",
			labelFill: null,
		},
	);
});

it("keeps a fixed source label when its optional name context is explicitly absent", () => {
	assert.deepEqual(
		buildSourceLinkName({
			source: { address: "/guide", name: null },
			key: "source.awsPage",
			word: readFamilyWord,
			escape: formatHtmlText,
		}),
		{
			visible: "AWS page",
			label: "AWS page (opens a new tab)",
			labelFill:
				"{&quot;provider&quot;:{&quot;label&quot;:&quot;source.aws&quot;}}",
		},
	);
});

it("the answer's cards are named individually only for a pair of services", () => {
	const cards = [
		{ address: "../cloudsoup/storage/amazon-s3/index.html", name: "Amazon S3" },
		{
			address: "../cloudsoup/storage/amazon-ebs/index.html",
			name: "Amazon EBS",
		},
	];
	const awsPage = {
		address: "https://docs.aws.amazon.com/example",
		name: "Storage guide",
	};
	for (const [chosen, expected] of [
		[cards.slice(0, 1), ["Cloud Soup", "AWS page"]],
		[cards, ["Amazon S3", "Amazon EBS", "AWS page"]],
	]) {
		const markup = renderSourceLinks({
			sources: buildAnswerSourceLinks({ cards: chosen, awsPage }),
			word: readFamilyWord,
			escape: formatHtmlText,
		});
		const links = listElements(markup, "a");
		assert.deepEqual(
			links.map((link) => readTextContent(link)),
			expected,
		);
		assert.deepEqual(
			links.map((link) => link.attributes.href),
			[...chosen.map(({ address }) => address), awsPage.address],
		);
		assert.deepEqual(
			links.map((link) => link.attributes.target),
			Array(expected.length).fill("_blank"),
		);
	}
});
