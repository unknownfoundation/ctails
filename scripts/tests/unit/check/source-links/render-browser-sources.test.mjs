import assert from "node:assert/strict";
import { it } from "node:test";
import { buildQuestionView } from "../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import forestSourceWords from "../../../../../src/cloudforest/locales/source.mjs";
import { renderSourceRow } from "../../../../../src/cloudforest/shared/source-topic.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../../src/shared/build/html.mjs";
import { formatHtmlText } from "../../../../../src/shared/markup/escape.mjs";
import { resolveSourcePageAddress } from "../../../../../src/shared/sources/source-addresses.mjs";
import { renderSourceLinks } from "../../../../../src/shared/sources/source-links.mjs";
import {
	buildAnswerSourceLinks,
	listAnswerSourceWordKeys,
} from "../../../../../src/shared/sources/source-policy.mjs";
import { BUILT_EVIDENCE } from "../../../../check/built-evidence/settings.mjs";
import {
	findLinkFaults,
	readAnchors,
} from "../../../../check/source-links/check-source-link-rules.mjs";
import { renderBrowserSources } from "../../../../check/source-links/render-browser-sources.mjs";
import { buildBrowserEvidence } from "../../../../shared/testing/fixtures/browser-source-delivery.mjs";
import records from "../../../../shared/testing/fixtures/browser-source-records.mjs";
import { INERT_INLINE_NOTE } from "../../../../shared/testing/fixtures/inline-script-values.mjs";
import { sourceLinkPolicy } from "../../../../shared/testing/fixtures/source-link-values.mjs";
import {
	buildSourceModuleReader,
	replaceSourceModuleText,
} from "../../../../shared/testing/fixtures/source-module-values.mjs";
import { readSourcePainterWord } from "../../../../shared/testing/fixtures/source-painter-values.mjs";

const LIVE_VERDICT_SOURCES_PATTERN = /live verdict sources/;

const ANSWER_PRODUCER_EMITTED_NO_OUTSIDE_EVIDENCE_PATTERN =
	/answer producer emitted no outside evidence/;

const VERDICT_WEB_SEARCH_POSITION_PATTERN =
	/Search the web must appear exactly once, as the last link of the verdict’s final answer row/;

const SOURCE_LINK_HAS_NO_EXPECTED_EXPLANATION_PATTERN =
	/source link has no expected explanation/;

const MISSING_BUILT_CLOUDBALLOON_INDEX_HTML_PATTERN =
	/missing built cloudballoon\/index\.html/;

const MISSING_PRODUCER_WORD_PATTERN = /Missing producer word [\w.]+/;

const VERDICT_SOURCE_MISMATCH_PATTERN =
	/board verdict sources must match the card evidence row/;

const balloon = "cloudballoon";

const forest = "cloudforest";

const products = [balloon, forest];

const hosts = "https://docs.aws.amazon.com/";

const forestBoardPainter = "board-presentation.mjs";

const painterPaths = {
	[balloon]: ["question-presentation.mjs"],
	[forest]: ["source-topic.mjs", forestBoardPainter],
};

const render = (site, { root, readModule, pages } = {}) => {
	const evidence = buildBrowserEvidence(site);
	return renderBrowserSources(
		{
			...evidence,
			root,
			pages: pages ?? evidence.pages,
		},
		sourceLinkPolicy,
		{
			layout: BUILT_EVIDENCE.layout,
			partDelivery: BUILT_EVIDENCE.partDelivery,
			readModule,
		},
	);
};

const findFaults = (input, anchor) =>
	findLinkFaults({ ...input, anchor }, sourceLinkPolicy);

const setSearch = () => {
	const path = "src/shared/sources/web-search-config.mjs";
	return {
		[path]: replaceSourceModuleText(
			path,
			"WEB_SEARCH_ENABLED = true",
			"WEB_SEARCH_ENABLED = false",
		),
	};
};

const useReplacement = (path, original, replacement) =>
	buildSourceModuleReader({
		replacements: {
			[path]: replaceSourceModuleText(path, original, replacement),
		},
	});

it("refuses a game verdict whose only outside link is Search the web", async () => {
	await assert.doesNotReject(() => render(forest));
	const readModule = useReplacement(
		"src/cloudforest/features/table/views/board-view.mjs",
		"return renderSourceRow(cardRecord,",
		"if (webSearch) return renderSourceLinks({sources:[],webSearch,word:formatWord,escape:formatHtmlText}); return renderSourceRow(cardRecord,",
	);
	await assert.rejects(
		() => render(forest, { readModule }),
		ANSWER_PRODUCER_EMITTED_NO_OUTSIDE_EVIDENCE_PATTERN,
	);
});

it("refuses Search the web before the source links in a verdict row", async () => {
	const readModule = useReplacement(
		"src/shared/sources/source-links.mjs",
		"if (webSearch) links.push(webSearch);",
		"if (webSearch) links.unshift(webSearch);",
	);
	await assert.rejects(
		() => render(balloon, { readModule }),
		VERDICT_WEB_SEARCH_POSITION_PATTERN,
	);
});

it("refuses a source link detached from its expected explanation", async () => {
	const readModule = useReplacement(
		"src/cloudballoon/features/quiz/views/question-markup.mjs",
		" data-explanation=",
		" data-unrelated=",
	);
	await assert.rejects(
		() => render(balloon, { readModule }),
		SOURCE_LINK_HAS_NO_EXPECTED_EXPLANATION_PATTERN,
	);
});

it("names the missing built page before reading its words", async () => {
	await assert.rejects(
		() => render(balloon, { pages: [] }),
		MISSING_BUILT_CLOUDBALLOON_INDEX_HTML_PATTERN,
	);
});

it("names an absent word in the built producer payload", async () => {
	const evidence = buildBrowserEvidence(balloon);
	const [page] = evidence.pages;
	const text = '<script id="script-words" type="application/json">{}</script>';
	await assert.rejects(
		() =>
			render(balloon, { pages: [{ ...page, text, tree: parseHtml(text) }] }),
		MISSING_PRODUCER_WORD_PATTERN,
	);
});

it("refuses a board evidence row with a different accessible label from the card", async () => {
	const readModule = useReplacement(
		"src/cloudforest/features/table/views/board-view.mjs",
		"render: renderSourceLinks,",
		"render: (links) => renderSourceLinks(links).replace('aria-label=\"', 'aria-label=\"Other '),",
	);
	await assert.rejects(
		() => render(forest, { readModule }),
		VERDICT_SOURCE_MISMATCH_PATTERN,
	);
});

it("draws a link to each card and each AWS page of a shipped cloudforest card in both answer painters", async () => {
	const { page } = records.forest.deck[0];
	const outputs = await render(forest);
	assert.equal(outputs.length, 2);
	for (const { anchors, output } of outputs) {
		const search = anchors.filter(({ attributes }) =>
			Object.hasOwn(attributes, "data-web-search"),
		);
		assert.deepEqual(
			search.map(({ attributes }) => attributes["data-web-search"]),
			output.file.endsWith(`/${forestBoardPainter}`)
				? ["answer", "answer"]
				: [],
		);
		assert.deepEqual(
			anchors
				.filter((anchor) => !search.includes(anchor))
				.map(({ attributes }) => attributes.href),
			[...page.soup, ...page.sources.map(resolveSourcePageAddress)],
			output.path,
		);
	}
});

for (const site of products) {
	it(`reads the shipped answer links in ${site}`, async () => {
		const outputs = await render(site);
		assert.deepEqual(
			outputs.map(({ output }) => output.file.split("/").at(-1)),
			painterPaths[site],
		);
		for (const { anchors, output, page, kind = "producer" } of outputs) {
			assert.ok(
				anchors.some(({ attributes }) =>
					attributes.href.startsWith("../cloudsoup/"),
				),
				output.path,
			);
			const aws = anchors.filter(({ attributes }) =>
				attributes.href.startsWith(hosts),
			);
			assert.ok(aws.length, output.path);
			assert.ok(
				aws.every(
					({ attributes }) =>
						attributes.target === "_blank" &&
						attributes.rel === "noopener noreferrer",
				),
			);
			for (const anchor of aws) {
				const input = { site, page, ...output, kind };
				assert.deepEqual(findFaults(input, anchor), [], output.path);
				if (kind === "producer")
					assert.ok(
						findFaults(input, { ...anchor, madeByGroup: false }).some(
							({ rule }) => rule === "aws-component",
						),
						output.path,
					);
			}
		}
	});
}

it("reads the same answer links when the bundled entry is renamed", async () => {
	const { pages } = buildBrowserEvidence(balloon);
	const withEntry = (name) =>
		pages.map((page) => {
			const text = `${page.text}<script type="module" src="${name}"></script>`;
			return { ...page, text, tree: parseHtml(text) };
		});
	const [original] = await render(balloon, { pages: withEntry("entry.js") });
	const [renamed] = await render(balloon, {
		pages: withEntry("renamed-entry.js"),
	});
	assert.deepEqual(renamed.anchors, original.anchors);
});

it("reads the answer links from the selected renderer source root", async () => {
	const [original] = await render(balloon);
	const root = "/selected-renderer";
	const observedRoots = [];
	const policy = "src/shared/sources/source-policy.mjs";
	const [selected] = await render(balloon, {
		root,
		readModule: buildSourceModuleReader({
			replacements: {
				[policy]: replaceSourceModuleText(
					policy,
					'const CARD_LABEL = "source.cloudSoup";',
					"const CARD_LABEL = 'source.cloudSoup';",
				),
			},
			recordRoot: (path) => observedRoots.push(path),
		}),
	});
	assert.deepEqual(new Set(observedRoots), new Set([root]));
	assert.deepEqual(selected.anchors, original.anchors);
});

for (const symlinked of [false, true]) {
	it(`honors disabled web search in a ${symlinked ? "symlinked" : "physical"} source root`, async () => {
		const root = symlinked ? "/linked-renderer" : "/physical-renderer";
		const readModule = buildSourceModuleReader({
			replacements: setSearch(),
			recordRoot: (path) => assert.equal(path, root),
		});
		const anchors = (await render(balloon, { root, readModule })).flatMap(
			(output) => output.anchors,
		);
		assert.ok(
			anchors.some(({ attributes }) => attributes.href.startsWith(hosts)),
		);
		assert.ok(
			!anchors.some(({ attributes }) =>
				Object.hasOwn(attributes, "data-web-search"),
			),
		);
	});
}

it("ships no Search the web anchor in the unanswered Cloud Balloon page markup", () => {
	const {
		questions: [question],
		services,
	} = records.balloon.storage;
	const view = buildQuestionView({
		question,
		services,
		order: question.choices.map(({ id }) => id),
		say: readSourcePainterWord,
		render: renderSourceLinks,
		escape: formatHtmlText,
		renderFace: ({ text }) => text,
	});
	const markup = [view.stem, view.pickCount, view.choices].join("\n");
	assert.ok(markup.includes(question.choices[0].text));
	assert.deepEqual(
		readAnchors(parseHtml(markup)).filter(
			(anchor) =>
				Object.hasOwn(anchor.attributes, "data-web-search") ||
				readTextContent(anchor).trim() === "Search the web",
		),
		[],
	);
});

const readAnswerSourceValues = (site) => {
	if (site === forest) {
		const { page } = records.forest.deck[0];
		const address = page.sources[0];
		const labels = new Map([
			[
				"source.pages.ebsUserguideEbsVolumeTypes",
				forestSourceWords.pages.ebsUserguideEbsVolumeTypes,
			],
		]);
		const values = renderSourceRow(
			{ page },
			{
				formatWord: (key) => labels.get(key),
				hasWord: (key) => labels.has(key),
				escape: String,
				render: ({ sources }) => sources,
			},
		);
		const awsPage = values.find(({ key }) => key === "source.awsPage").source;
		assert.equal(awsPage.name, "EBS volume types");
		assert.equal(awsPage.address, address);
		return {
			cards: values
				.filter(({ key }) => key !== "source.awsPage")
				.map(({ source }) => source),
			awsPage,
		};
	}
	const { questions, services } = records.balloon.storage;
	const question = questions.find(
		({ id }) => id === "amazon-s3-general-purpose-bucket-names",
	);
	const correct = question.choices.find(({ is_right }) => is_right);
	const line = question.thread.find(
		({ pointer }) => pointer === correct.statement.pointer,
	);
	const { href, name, field } =
		services[`${line.card.area}/${line.card.service}`];
	return {
		cards: [{ address: href, name, ref: field }],
		awsPage: { address: line.pages[0], name: "Amazon S3 User Guide" },
	};
};

for (const site of products) {
	it(
		"gives a shipped " +
			site +
			" answer the same source row from static and browser words",
		() => {
			const record = readAnswerSourceValues(site);
			const keys = listAnswerSourceWordKeys();
			assert.deepEqual(
				new Set(keys),
				new Set([
					"source.cloudSoup",
					"source.awsPage",
					"common.newTab",
					"masthead.cloud",
					"bar.products.cloudsoup",
					"source.aws",
				]),
			);
			const payload = JSON.parse(
				JSON.stringify(
					Object.fromEntries(
						keys.map((key) => [
							key,
							site === forest
								? { one: readSourcePainterWord(key) }
								: readSourcePainterWord(key),
						]),
					),
				),
			);
			const runtime = renderSourceLinks({
				sources: buildAnswerSourceLinks(record),
				word: (key) => payload[key]?.one ?? payload[key],
				escape: formatHtmlText,
			});
			const staticReading = renderSourceLinks({
				sources: buildAnswerSourceLinks(record),
				word: readSourcePainterWord,
				escape: formatHtmlText,
			});
			assert.equal(runtime, staticReading);
			const anchors = readAnchors(parseHtml(runtime));
			assert.deepEqual(anchors.map(readTextContent), [
				"Cloud Soup",
				"AWS page",
			]);
			assert.deepEqual(
				anchors.map(({ attributes }) => attributes.href),
				[
					record.cards[0].address,
					resolveSourcePageAddress(record.awsPage.address),
				],
			);
			assert.ok(
				anchors.every(
					(anchor) =>
						findFaults(
							{
								site,
								page: `${site}/index.html`,
								kind: "page",
							},
							anchor,
						).length === 0,
				),
			);
		},
	);
}

const evidenceModule = "src/cloudballoon/features/quiz/engine/evidence.mjs";

const originalPage =
	"awsPage: repeated && offered.has(awsPage?.address) ? undefined : awsPage";

const originalCard =
	"cards: !card || (repeated && offered.has(card.address)) ? [] : [card]";

for (const [name, original, replacement, refusal] of [
	[
		"a wrong choice that stands on another page loses its link",
		originalPage,
		"awsPage: repeated ? undefined : awsPage",
		/cannot be reached from the verdict/,
	],
	[
		"the right answer loses its card link",
		originalCard,
		"cards: []",
		/must carry its evidence links/,
	],
	[
		"a wrong choice that repeats the right answer's page links to a page the thread never recorded",
		originalPage,
		"awsPage: repeated && offered.has(awsPage?.address) ? { ...awsPage, address: 'https://docs.aws.amazon.com/fabricated.html' } : awsPage",
		/fabricated\.html leads to a page the thread does not record/,
	],
	[
		"a wrong choice that repeats the right answer's card links to a card its fact does not stand on",
		originalCard,
		"cards: !card ? [] : repeated && offered.has(card.address) ? [{ ...card, address: '../cloudsoup/storage/fabricated/' }] : [card]",
		/fabricated\/ leads to a card its fact does not stand on/,
	],
]) {
	it(`refuses Balloon’s static or missed answer evidence where ${name}`, async () => {
		const readModule = useReplacement(evidenceModule, original, replacement);
		await assert.rejects(() => render(balloon, { readModule }), refusal);
	});
}

for (const [name, page] of [
	[
		"a missing correct answer citation",
		"question.choices[index].is_right ? undefined : awsPage",
	],
	[
		"a missing wrong answer citation",
		"question.choices[index].is_right ? awsPage : undefined",
	],
]) {
	it(`refuses a live verdict with ${name}`, async () => {
		const row = "awsPage,\n\t\t\t\t\tnamedCards,";
		const readModule = useReplacement(
			evidenceModule,
			row,
			row.replace("awsPage,", `awsPage: ${page},`),
		);
		await assert.rejects(
			() => render(balloon, { readModule }),
			LIVE_VERDICT_SOURCES_PATTERN,
		);
	});
}

for (const [view, links] of [
	["question-markup", "staticLinks.get(index)"],
	["report-markup", "links"],
]) {
	it(`detects an emitted Balloon link that bypasses the family renderer in ${view}`, async () => {
		const path = `src/cloudballoon/features/quiz/views/${view}.mjs`;
		const input = `render({\n\t\t\t\t\tsources: ${links},`;
		const replacement = `(${links}?.find(({key}) => key === 'source.awsPage')?.address ? '<a href="' + ${links}.find(({key}) => key === 'source.awsPage').address + '">Planted source</a>' : '') + ${input}`;
		const readModule = useReplacement(path, input, replacement);
		const [result] = await render(balloon, { readModule });
		assert.ok(
			result.anchors.some(
				(anchor) =>
					readTextContent(anchor) === "Planted source" &&
					findFaults(
						{ site: balloon, ...result, kind: "producer" },
						anchor,
					).some(({ rule }) => rule === "aws-component"),
			),
		);
	});
}

for (const site of products) {
	it(
		"reads the shipped word payload for " +
			site +
			" beside an inert inline note",
		async () => {
			const { pages } = buildBrowserEvidence(site);
			const readAddresses = async (documents) =>
				(await render(site, { pages: documents })).flatMap(({ anchors }) =>
					anchors.map(({ attributes }) => attributes.href),
				);
			const expected = await readAddresses(pages);
			assert.ok(expected.length > 0);
			const withNote = pages.map((page) => {
				const text = INERT_INLINE_NOTE + page.text;
				return { ...page, text, tree: parseHtml(text) };
			});
			assert.deepEqual(await readAddresses(withNote), expected);

			const id = site === balloon ? "script-words" : "words";
			for (const type of [
				"  MoDuLe  ",
				"text/plain",
				"application/json",
				"application/ld+json",
				"text/x-json-notes",
				"text/example",
			]) {
				for (const sourceAttribute of ["", ' src="linked.js"']) {
					let found = false;
					const documents = pages.map((page) => {
						const node = [...listMarkupNodes(page.tree)].find(
							({ name, attributes }) =>
								name === "script" && attributes.id === id,
						);
						if (!node) return page;
						found = true;
						const { start, end } = node.attributeLocations.type;
						const text =
							page.text.slice(0, start) +
							type +
							'"' +
							sourceAttribute +
							page.text.slice(end + 1);
						return { ...page, text, tree: parseHtml(text) };
					});
					assert.ok(found, id);
					assert.deepEqual(
						await readAddresses(documents),
						expected,
						type + sourceAttribute,
					);
				}
			}
		},
	);
}
