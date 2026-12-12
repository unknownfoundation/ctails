// The browser citation producers can be read with the records and words their builds ship.
// Equivalent forms: a physical or symlinked selected source root; a declared main or deferred asset;
// a failing main graph must not hide a separately readable deferred graph.
import { makeTree, removeTrees, runCheck } from "../checks/tree.mjs";
import { join } from "node:path";
import {
	ROOT,
	copyFixtureFiles,
	copySourceFolder,
	resolveSourceUrl,
} from "../../lib/roots.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	readFileSync,
	writeFileSync,
	cpSync,
	mkdirSync,
	symlinkSync,
	existsSync,
	unlinkSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import { gunzipSync } from "node:zlib";
import { verdictAnswerLinks } from "../../../src/cloudballoon/views/quiz/question-view.mjs";
import { crossProductWord } from "../../../scripts/build/words.mjs";
import { resolveSourcePageAddress as sourcePageAddress } from "../../../src/shared/lib/source-addresses.mjs";
import { renderSourceLinks } from "../../../src/shared/views/sources/source-links.mjs";
import { resolveSourceTopic as sourceTopic } from "../../../src/cloudforest/engine/questions/source-topic.mjs";
import { escapeHtml } from "../../../src/shared/lib/escape.mjs";
import { readPart } from "../../../scripts/build/parts.mjs";
import {
	browserBundle,
	browserScriptSourcePaths,
} from "../../../scripts/build/browser-bundle.mjs";
import { productPageBundle } from "../../../scripts/build/page-script.mjs";
import {
	REVIEW_CASES_FILE,
	reviewBuildEnvironment,
} from "../../../scripts/build/review-addresses.mjs";
import { parse, textOf, walk } from "../../../scripts/check/html.mjs";
import { readDist, realContext } from "../../../scripts/check/built.mjs";
import {
	anchorsIn,
	findLinkFaults,
} from "../../../scripts/check/source-links/judge.mjs";

const sites = ["cloudballoon", "cloudforest"];
const hosts = "https://docs.aws.amazon.com/";
const siteEvidence = {
	cloudballoon: ["question-view.mjs"],
	cloudforest: ["source-topic.mjs", "board-view.mjs"],
};

const rendererPath = resolveSourceUrl(
	"src/shared/views/sources/source-links.mjs",
);
const SOURCE_WORDS = [
	"source.cloudSoup",
	"source.awsPage",
	"common.newTab",
	"masthead.cloud",
	"bar.products.cloudsoup",
	"source.aws",
];

function registered(site, name) {
	const path = new URL(
		`../../../dist/${site}/parts/${name}.js`,
		import.meta.url,
	);
	const result = readPart({ name, text: readFileSync(path, "utf8") });
	assert.equal(result.problem, undefined);
	return result.content;
}

function readAnswerSources(site, words) {
	if (site === "cloudforest") {
		const card = registered(site, "deck-storage").find(
			(card) => card.page.sources.length && card.page.soup.length,
		);
		const { page } = card;
		const address = page.sources[0];
		const name = sourceTopic(
			address,
			(key, values) => {
				const template = words(key);
				return values
					? template.replace(/\{(\w+)\}/g, (_, slot) => values[slot])
					: template;
			},
			(key) => typeof words(key) === "string",
		);
		return {
			cards: [{ address: page.soup[0], name: page.service }],
			awsPage: { address, name },
		};
	}
	const packed = registered(site, "storage");
	const { questions, services } = JSON.parse(
		gunzipSync(Buffer.from(packed, "base64")),
	);
	const question = questions.find(
		(row) => row.id === "amazon-s3-general-purpose-bucket-names",
	);
	const correct = question.choices.find((choice) => choice.is_right);
	const line = question.thread.find(
		(entry) => entry.pointer === correct.statement.pointer,
	);
	const { area, service } = line.card;
	const record = services[area + "/" + service];
	return {
		cards: [{ address: record.href, name: record.name, ref: record.field }],
		awsPage: { address: line.pages[0], name: "Amazon S3 User Guide" },
	};
}

async function balloonProducerFixture(t) {
	t.after(removeTrees);
	const { renderBrowserSources } = await import(
		"../../../scripts/check/source-links/producers.mjs"
	);
	const site = "cloudballoon";
	const { pages, assets } = readDist(site);
	const original = await renderBrowserSources({ site, pages, assets });
	const manifest = JSON.parse(
		readFileSync(resolveSourceUrl("src/cloudballoon/pages/config.mjs"), "utf8"),
	);
	const root = makeTree();
	return {
		renderBrowserSources,
		site,
		pages,
		assets,
		original,
		manifest,
		root,
	};
}

function sourcePlant(t, site, path, original, planted) {
	t.after(removeTrees);
	const root = makeTree();
	const manifest = JSON.parse(
		readFileSync(resolveSourceUrl("src/" + site + "/pages/config.mjs"), "utf8"),
	);
	copyFixtureFiles(root, browserScriptSourcePaths(ROOT, manifest.scripts));
	const file = join(root, path);
	const source = readFileSync(file, "utf8");
	assert.equal(source.split(original).length, 2, path);
	writeFileSync(file, source.replace(original, planted));
	return root;
}

describe("browser source producers", () => {
	for (const site of sites) {
		it("reads the shipped answer links in " + site, async () => {
			const { renderBrowserSources } = await import(
				"../../../scripts/check/source-links/producers.mjs"
			);
			const outputs = await renderBrowserSources({
				site,
				...readDist(site),
				context: realContext(site),
			});
			assert.deepEqual(
				outputs.map(({ output }) => output.file.split("/").at(-1)),
				siteEvidence[site],
			);
			for (const { anchors, output, page, kind = "producer" } of outputs) {
				assert.ok(
					anchors.some((anchor) =>
						anchor.attributes.href.startsWith("../cloudsoup/"),
					),
					output.path,
				);
				const aws = anchors.filter((anchor) =>
					anchor.attributes.href.startsWith(hosts),
				);
				assert.ok(aws.length, output.path);
				assert.ok(
					aws.every(
						(anchor) =>
							anchor.attributes.target === "_blank" &&
							anchor.attributes.rel === "noopener",
					),
				);
				const expectedFaults =
					site === "cloudballoon" || site === "cloudforest"
						? []
						: ["aws-component"];
				for (const anchor of aws) {
					const input = { site, page, ...output, kind };
					assert.deepEqual(
						findLinkFaults({ ...input, anchor }).map((fault) => fault.rule),
						expectedFaults,
						output.path,
					);
					if (kind === "producer")
						assert.ok(
							findLinkFaults({
								...input,
								anchor: { ...anchor, madeByGroup: false },
							}).some((fault) => fault.rule === "aws-component"),
							output.path,
						);
				}
			}
		});
	}
	it("reads the same answer links when the bundled entry is renamed", async (t) => {
		const {
			renderBrowserSources,
			site,
			pages,
			assets,
			original,
			manifest,
			root,
		} = await balloonProducerFixture(t);
		const prior = manifest.scripts.entry;
		copyFixtureFiles(
			root,
			browserScriptSourcePaths(ROOT, manifest.scripts).filter(
				(path) => path !== prior,
			),
		);
		manifest.scripts.entry = prior.replace(/[^/]+$/, "renamed-entry.mjs");
		writeFileSync(
			join(root, manifest.scripts.entry),
			readFileSync(resolveSourceUrl(prior)),
		);
		const actual = await renderBrowserSources({ site, pages, assets, root });
		assert.deepEqual(actual[0].anchors, original[0].anchors);
	});

	it("reads the answer links from the selected renderer source root", async (t) => {
		const {
			renderBrowserSources,
			site,
			pages,
			assets,
			original,
			manifest,
			root,
		} = await balloonProducerFixture(t);
		copyFixtureFiles(root, browserScriptSourcePaths(ROOT, manifest.scripts));
		const renderer = join(root, "src/shared/views/sources/source-links.mjs");
		const source = readFileSync(renderer, "utf8");
		const changed = source.replace(
			"Unknown source word slot ",
			"Unknown label ",
		);
		assert.notEqual(changed, source);
		writeFileSync(renderer, changed);
		const actual = await renderBrowserSources({ site, pages, assets, root });
		assert.deepEqual(actual[0].anchors, original[0].anchors);
	});

	for (const symlinked of [false, true])
		it(`honors disabled web search in a ${symlinked ? "symlinked" : "physical"} source root`, async (t) => {
			const { renderBrowserSources, site, pages, assets, manifest, root } =
				await balloonProducerFixture(t);
			copyFixtureFiles(root, browserScriptSourcePaths(ROOT, manifest.scripts));
			const flag = join(root, "src/shared/views/sources/web-search-config.mjs");
			const enabled = readFileSync(flag, "utf8");
			assert.match(enabled, /WEB_SEARCH_ENABLED = true/);
			writeFileSync(
				flag,
				enabled.replace(
					"WEB_SEARCH_ENABLED = true",
					"WEB_SEARCH_ENABLED = false",
				),
			);
			const link = join(makeTree(), "selected");
			symlinkSync(root, link, "dir");
			const outputs = await renderBrowserSources({
				site,
				pages,
				assets,
				root: symlinked ? link : root,
			});
			const anchors = outputs.flatMap((output) => output.anchors);
			assert.ok(
				anchors.some((anchor) => anchor.attributes.href.startsWith(hosts)),
			);
			assert.ok(
				!anchors.some((anchor) =>
					Object.hasOwn(anchor.attributes, "data-web-search"),
				),
			);
		});

	it("A7 ships no Search the web anchor in the unanswered Cloud Balloon page markup", () => {
		const site = "cloudballoon";
		const { pages } = readDist(site);
		assert.ok(pages.length);
		for (const page of pages) {
			const webSearches = [...walk(page.tree)].filter(
				(node) =>
					node.name === "a" &&
					(Object.hasOwn(node.attributes, "data-web-search") ||
						textOf(node).trim() === "Search the web"),
			);
			assert.deepEqual(webSearches, [], page.path);
		}
	});

	it("A8 puts one question joining both services last in the final right answer row", () => {
		const packed = registered("cloudballoon", "analytics");
		const { questions, services } = JSON.parse(
			gunzipSync(Buffer.from(packed, "base64")),
		);
		const question = questions.find(
			(row) => row.id === "amazon-opensearch-service/use-2#compose",
		);
		assert.ok(question);
		const order = question.choices.map((choice) => choice.id);
		const right = question.choices.filter((choice) => choice.is_right);
		const draw = verdictAnswerLinks({
			question,
			order,
			verdict: {
				outcome: "right",
				pickedIds: right.map((choice) => choice.id),
			},
			services,
			word: crossProductWord,
			render: renderSourceLinks,
			escape: escapeHtml,
		});
		const rows = order.map((id) => {
			const index = question.choices.findIndex((choice) => choice.id === id);
			return anchorsIn(parse(draw.get(index) ?? ""));
		});
		const webSearches = rows
			.flat()
			.filter((anchor) => Object.hasOwn(anchor.attributes, "data-web-search"));
		const lastRight = order.findLastIndex((id) =>
			right.some((choice) => choice.id === id),
		);
		assert.deepEqual(webSearches, [rows[lastRight].at(-1)]);
		const questionText = new URL(
			webSearches[0].attributes.href,
		).searchParams.get("q");
		assert.match(
			questionText,
			/Answer: Amazon OpenSearch Service and Amazon Redshift/,
		);
	});

	it("A20 refuses a game verdict whose only outside link is Search the web", async (t) => {
		const { renderBrowserSources } = await import(
			"../../../scripts/check/source-links/producers.mjs"
		);
		const site = "cloudforest";
		const { pages, assets } = readDist(site);
		await assert.doesNotReject(() =>
			renderBrowserSources({ site, pages, assets }),
		);
		const root = sourcePlant(
			t,
			site,
			"src/cloudforest/views/table/board-view.mjs",
			"return answerSourceRow(c,",
			"if (webSearch) return renderSourceLinks({webSearch,word,escape:escapeHtml}); return answerSourceRow(c,",
		);
		await assert.rejects(
			() => renderBrowserSources({ site, pages, assets, root }),
			/answer producer emitted no outside evidence/,
		);
	});

	it("draws a link to each card and each AWS page of a shipped cloudforest card in both answer painters", async () => {
		const { renderBrowserSources } = await import(
			"../../../scripts/check/source-links/producers.mjs"
		);
		const { page } = registered("cloudforest", "deck-storage").find(
			(card) => card.page.sources.length && card.page.soup.length,
		);
		const outputs = await renderBrowserSources({
			site: "cloudforest",
			...readDist("cloudforest"),
			context: realContext("cloudforest"),
		});
		assert.equal(outputs.length, 2);
		for (const { anchors, output } of outputs) {
			const search = anchors.filter((anchor) =>
				Object.hasOwn(anchor.attributes, "data-web-search"),
			);
			assert.deepEqual(
				search.map((anchor) => anchor.attributes["data-web-search"]),
				output.file.endsWith("/board-view.mjs") ? ["answer", "answer"] : [],
			);
			const sources = anchors.filter(
				(anchor) => !Object.hasOwn(anchor.attributes, "data-web-search"),
			);
			assert.deepEqual(
				sources.map((anchor) => anchor.attributes.href),
				[...page.soup, ...page.sources.map(sourcePageAddress)],
				output.path,
			);
		}
	});

	for (const site of sites) {
		it(
			"gives a shipped " +
				site +
				" answer the same source row from static and browser words",
			async () => {
				const {
					listAnswerSourceWordKeys: answerSourceWords,
					renderSourceLinks,
				} = await import(rendererPath);
				const { word } = realContext(site);
				const record = readAnswerSources(site, word);
				const keys = answerSourceWords();
				assert.deepEqual(new Set(keys), new Set(SOURCE_WORDS));
				const payload = JSON.stringify(
					Object.fromEntries(
						keys.map((key) => [
							key,
							site === "cloudforest" ? { one: word(key) } : word(key),
						]),
					),
				);
				const { text } = browserBundle(ROOT, {
					output: "source-row-probe.js",
					contents: `
        import { renderSourceLinks } from './src/shared/views/sources/source-links.mjs';
        const payload = JSON.parse(scriptWords);
        globalThis.result = renderSourceLinks({ ...record, word: key => payload[key]?.one ?? payload[key], escape });
      `,
				});
				const browser = {
					record,
					URL,
					scriptWords: payload,
					escape: escapeHtml,
				};
				runInNewContext(text, browser);
				const runtime = browser.result;
				const staticReading = renderSourceLinks({
					...record,
					word,
					escape: escapeHtml,
				});
				assert.equal(runtime, staticReading);
				const anchors = anchorsIn(parse(runtime));
				assert.deepEqual(anchors.map(textOf), ["Cloud Soup", "AWS page"]);
				assert.deepEqual(
					anchors.map((anchor) => anchor.attributes.href),
					[record.cards[0].address, sourcePageAddress(record.awsPage.address)],
				);
				assert.ok(
					anchors.every(
						(anchor) =>
							findLinkFaults({
								site,
								page: site + "/index.html",
								kind: "page",
								anchor,
							}).length === 0,
					),
				);
			},
		);
	}

	for (const [name, original, planted, refusal] of [
		[
			"a wrong choice that stands on another page loses its link",
			"awsPage: repeated && offered.has(awsPage?.address) ? undefined : awsPage",
			"awsPage: repeated ? undefined : awsPage",
			/cannot be reached from the verdict/,
		],
		[
			"the right answer loses its card link",
			"cards: !card || repeated && offered.has(card.address) ? [] : [card]",
			"cards: []",
			/must carry its evidence links/,
		],
		[
			"a wrong choice that repeats the right answer's page links to a page the thread never recorded",
			"awsPage: repeated && offered.has(awsPage?.address) ? undefined : awsPage",
			"awsPage: repeated && offered.has(awsPage?.address) ? { ...awsPage, address: 'https://docs.aws.amazon.com/fabricated.html' } : awsPage",
			/fabricated\.html leads to a page the thread does not record/,
		],
		[
			"a wrong choice that repeats the right answer's card links to a card its fact does not stand on",
			"cards: !card || repeated && offered.has(card.address) ? [] : [card]",
			"cards: !card ? [] : repeated && offered.has(card.address) ? [{ ...card, address: '../cloudsoup/storage/fabricated/' }] : [card]",
			/fabricated\/ leads to a card its fact does not stand on/,
		],
	]) {
		it(
			"refuses Balloon’s static or missed answer evidence where " + name,
			async (t) => {
				const { renderBrowserSources } = await import(
					"../../../scripts/check/source-links/producers.mjs"
				);
				const site = "cloudballoon";
				const { pages, assets } = readDist(site);
				const root = sourcePlant(
					t,
					site,
					"src/cloudballoon/managers/session/evidence.mjs",
					original,
					planted,
				);
				await assert.rejects(
					() => renderBrowserSources({ site, pages, assets, root }),
					refusal,
				);
			},
		);
	}

	const liveVerdictRow =
		"return [[index, { cards: card ? [card] : [], awsPage,";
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
		it("BN.04 refuses a live verdict with " + name, async (t) => {
			const { renderBrowserSources } = await import(
				"../../../scripts/check/source-links/producers.mjs"
			);
			const site = "cloudballoon";
			const { pages, assets } = readDist(site);
			const planted = liveVerdictRow.replace(
				"awsPage,",
				"awsPage: " + page + ",",
			);
			const root = sourcePlant(
				t,
				site,
				"src/cloudballoon/managers/session/evidence.mjs",
				liveVerdictRow,
				planted,
			);
			await assert.rejects(
				() => renderBrowserSources({ site, pages, assets, root }),
				/live verdict sources/,
			);
		});
	}

	it("detects an emitted Balloon source link that bypasses the family renderer", async (t) => {
		const { renderBrowserSources } = await import(
			"../../../scripts/check/source-links/producers.mjs"
		);
		const site = "cloudballoon";
		const { pages, assets } = readDist(site);
		const root = sourcePlant(
			t,
			site,
			"src/cloudballoon/views/quiz/question-view.mjs",
			"return render({ ...prepareAnswerLinks(input),",
			`const { awsPage } = prepareAnswerLinks(input);
      return (awsPage ? '<a href="' + awsPage.address.split('#')[0] + '">Source</a>' : '') + render({ ...prepareAnswerLinks(input),`,
		);
		const [result] = await renderBrowserSources({ site, pages, assets, root });
		assert.ok(
			result.anchors.some((anchor) =>
				findLinkFaults({ site, ...result, kind: "producer", anchor }).some(
					(fault) => fault.rule === "aws-component",
				),
			),
		);
	});
});

for (const site of [
	"cloudsoup",
	"cloudballoon",
	"cloudforest",
	"cloudsunset",
]) {
	it(
		"the public source-link check refuses a broken painter in " +
			site +
			" from the selected root",
		(t) => {
			t.after(removeTrees);
			const root = makeTree({ "scripts/check/source-links/allowed.json": [] });
			copySourceFolder("src/" + site, join(root, "src", site));
			copySourceFolder("src/shared", join(root, "src/shared"));
			copySourceFolder("scripts/build", join(root, "scripts/build"));
			copySourceFolder("scripts/repository", join(root, "scripts/repository"));
			copySourceFolder("data/" + site, join(root, "data", site));
			mkdirSync(join(root, "dist"), { recursive: true });
			cpSync(join(ROOT, "dist", site), join(root, "dist", site), {
				recursive: true,
			});
			cpSync(join(ROOT, "dist/shared"), join(root, "dist/shared"), {
				recursive: true,
			});
			symlinkSync(
				join(ROOT, "node_modules"),
				join(root, "node_modules"),
				"dir",
			);
			const lawful = runCheck("source-links/source-links", root, [site]);
			assert.equal(lawful.code, 0, lawful.lines.join("\n") || lawful.stderr);
			const [painter, original, replacement] =
				site === "cloudballoon"
					? [
							"src/cloudballoon/views/quiz/question-view.mjs",
							"return render({ ...prepareAnswerLinks(input), webSearch, compact: Boolean(webSearch), word, escape: escapeHtml });",
							`const html = render({ ...prepareAnswerLinks(input), webSearch, compact: Boolean(webSearch), word, escape: escapeHtml }); return input.question.id === "amazon-s3-general-purpose-bucket-names" ? html.replace('target="_blank"', 'target="_self"') : html;`,
						]
					: site === "cloudforest"
						? [
								"src/cloudforest/views/table/board-view.mjs",
								"return answerSourceRow(c,{word,knowsWord,escape: escapeHtml,render:renderSourceLinks,webSearch,large:true});",
								`return answerSourceRow(c,{word,knowsWord,escape: escapeHtml,render:renderSourceLinks,webSearch,large:true}).replace('target="_blank"', 'target="_self"');`,
							]
						: [
								"src/shared/views/sources/source-links.mjs",
								'target="_blank"',
								'target="_self"',
							];
			const renderer = join(root, painter);
			const source = readFileSync(renderer, "utf8");
			const planted = source.replace(original, replacement);
			assert.notEqual(planted, source);
			writeFileSync(renderer, planted);
			const refused = runCheck("source-links/source-links", root, [site]);
			assert.equal(refused.code, 1, refused.lines.join("\n") || refused.stderr);
			assert.ok(
				refused.lines.some(
					(line) =>
						line.includes("src/" + site + "/") &&
						line.includes("leaves its product without a new tab"),
				),
				refused.lines.join("\n"),
			);
		},
	);
}

function deliveryFixture(t, site) {
	t.after(removeTrees);
	const root = makeTree({ "scripts/check/source-links/allowed.json": [] });
	for (const path of [
		"src/" + site,
		"src/shared",
		"scripts/build",
		"scripts/repository",
		"data/" + site,
	]) {
		copySourceFolder(path, join(root, path));
	}
	mkdirSync(join(root, "dist"), { recursive: true });
	for (const folder of [site, "shared"])
		cpSync(join(ROOT, "dist", folder), join(root, "dist", folder), {
			recursive: true,
		});
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	const manifest = JSON.parse(
		readFileSync(join(root, "src", site, "pages/config.mjs"), "utf8"),
	);
	return { root, manifest };
}

for (const site of ["cloudballoon", "cloudforest"]) {
	it(
		"the check uses disabled search settings in the selected " +
			site +
			" root, physical and symlinked",
		(t) => {
			const { root } = deliveryFixture(t, site);
			const flag = join(root, "src/shared/views/sources/web-search-config.mjs");
			const source = readFileSync(flag, "utf8");
			writeFileSync(
				flag,
				source.replace(
					"WEB_SEARCH_ENABLED = true",
					"WEB_SEARCH_ENABLED = false",
				),
			);
			const reviewAddresses = existsSync(
				join(ROOT, "dist/cloudforest", REVIEW_CASES_FILE),
			);
			const env = reviewBuildEnvironment(process.env, { reviewAddresses });
			const built = spawnSync(
				process.execPath,
				[join(root, "scripts/build/js.mjs"), site],
				{ cwd: root, encoding: "utf8", env },
			);
			assert.equal(built.status, 0, built.stdout + built.stderr);
			if (site === "cloudforest") {
				const { scripts } = JSON.parse(
					readFileSync(join(root, "src", site, "pages/config.mjs"), "utf8"),
				);
				const { entry, out } = scripts.deferred;
				const { text } = browserBundle(root, {
					contents:
						'import { startBoardViews } from "./' +
						entry +
						'"; startBoardViews();',
					output: out,
				});
				writeFileSync(join(root, "dist", out), text);
			}
			const selected = join(makeTree(), "selected");
			symlinkSync(root, selected, "dir");
			for (const path of [root, selected]) {
				const result = runCheck("source-links/source-links", path, [site]);
				assert.equal(result.code, 0, result.lines.join("\n") + result.stderr);
			}
		},
	);
}

for (const [site, deferred] of [
	["cloudballoon", false],
	["cloudforest", true],
])
	it(`refuses a changed assembled ${site} ${deferred ? "deferred" : "main"} bundle`, (t) => {
		const { root, manifest } = deliveryFixture(t, site);
		const assembly = join(root, "assembly");
		cpSync(join(ROOT, "dist"), assembly, { recursive: true });
		const args = [site, "--assembled=" + assembly];
		const good = runCheck("links", root, args);
		assert.equal(good.code, 0, good.lines.join("\n") + good.stderr);
		const { out } = deferred ? manifest.scripts.deferred : manifest.scripts;
		const bundle = join(assembly, out);
		const source = readFileSync(bundle, "utf8");
		const changed = source.replace('target="_blank"', 'target="_self"');
		assert.notEqual(changed, source);
		writeFileSync(bundle, changed);
		const refused = runCheck("links", root, args);
		assert.equal(refused.code, 1, refused.lines.join("\n") + refused.stderr);
		assert.ok(
			refused.lines.some(
				(line) =>
					line.includes("assembly/" + out) &&
					line.includes("differs from its source build"),
			),
		);
	});

it("reports a missing main import and continues to inspect the deferred graph", (t) => {
	const site = "cloudforest";
	const { root, manifest } = deliveryFixture(t, site);
	const scripts = manifest.scripts;
	const main = join(root, scripts.entry);
	const deferred = join(root, scripts.deferred.entry);
	const good = runCheck("source-links/source-links", root, [site]);
	assert.equal(good.code, 0, good.lines.join("\n") + good.stderr);
	writeFileSync(main, 'import "./missing.mjs";\n' + readFileSync(main, "utf8"));
	writeFileSync(
		deferred,
		readFileSync(deferred, "utf8") +
			"\nexport function stray() { return '<a href=\"https://example.org\">Guide</a>'; }",
	);
	const refused = runCheck("source-links/source-links", root, [site]);
	assert.equal(refused.code, 1, refused.lines.join("\n") + refused.stderr);
	assert.ok(
		refused.lines.some((line) => line.includes("missing.mjs")),
		refused.lines.join("\n"),
	);
	assert.ok(
		refused.lines.some(
			(line) =>
				line.includes(scripts.deferred.entry) &&
				line.includes("leaves its product without a new tab"),
		),
	);
});

for (const linked of [false, true])
	it(
		"an assembly refuses a bundle from the other build mode on a " +
			(linked ? "symlinked" : "physical") +
			" source root",
		(t) => {
			const site = "cloudballoon";
			const { root, manifest } = deliveryFixture(t, site);
			const assembly = join(root, "assembly");
			cpSync(join(ROOT, "dist"), assembly, { recursive: true });
			const selected = join(makeTree(), "selected");
			symlinkSync(root, selected, "dir");
			const args = [site, "--assembled=" + assembly];
			const out = join(assembly, manifest.scripts.out);
			const reviewAddresses = existsSync(
				join(assembly, "cloudforest", REVIEW_CASES_FILE),
			);
			const correct = readFileSync(out, "utf8");
			const other = productPageBundle(
				root,
				site,
				manifest.scripts,
				reviewBuildEnvironment(process.env, {
					reviewAddresses: !reviewAddresses,
				}),
			).text;
			assert.notEqual(other, correct);
			const path = linked ? selected : root;
			const lawful = runCheck("links", path, args);
			assert.equal(lawful.code, 0, lawful.lines.join("\n") + lawful.stderr);
			writeFileSync(out, other);
			const mixed = runCheck("links", path, args);
			assert.equal(mixed.code, 1, mixed.lines.join("\n") + mixed.stderr);
			assert.ok(
				mixed.lines.some(
					(line) =>
						line.includes(manifest.scripts.out) &&
						line.includes("differs from its source build"),
				),
			);
		},
	);

it("an assembled deferred bundle requires its build inventory", (t) => {
	const site = "cloudforest";
	const { root } = deliveryFixture(t, site);
	const assembly = join(root, "assembly");
	cpSync(join(ROOT, "dist"), assembly, { recursive: true });
	const args = [site, "--assembled=" + assembly];
	assert.equal(runCheck("links", root, args).code, 0);
	unlinkSync(join(assembly, ".ctales-build.json"));
	const missing = runCheck("links", root, args);
	assert.equal(missing.code, 1, missing.lines.join("\n") + missing.stderr);
	assert.match(missing.lines.join("\n"), /missing build inventory/);
});
