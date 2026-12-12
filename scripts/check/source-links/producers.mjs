// Run source painters with the shipped records and word payloads, without starting a browser.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import { gunzipSync } from "node:zlib";
import { resolveSourcePageAddress } from "../../../src/shared/lib/source-addresses.mjs";
import { escapeHtml } from "../../../src/shared/lib/escape.mjs";
import { readPart } from "../../build/parts.mjs";
import { ROOT } from "../../build/places.mjs";
import { lineage, parse, textOf, walk } from "../html.mjs";
import { anchorsIn } from "./judge.mjs";

const BALLOON_PAINTER = "src/cloudballoon/features/quiz/question-view.mjs";
const BALLOON_REPORT = "src/cloudballoon/features/quiz/report-view.mjs";
const FOREST_ANSWER = "src/cloudforest/shared/source-topic.mjs";
const FOREST_BOARD = "src/cloudforest/features/table/views/board-view.mjs";
const SAMPLE_AWS_PAGE = "https://docs.aws.amazon.com/storage/";
const TIMEOUT = 1000;
const OUTSIDE_ADDRESS = /^https?:\/\//i;
const REVEALED_TABLE = {
	question: { revealed: true, judged: false, picks: [], choices: [] },
	phase: "answered",
	answerLeftMs: 0,
};
const sourceModule = (root, path) =>
	import(pathToFileURL(join(root, path)).href);
function sourceOutput(path) {
	return { path, file: path };
}

function readOutput(outputs, name) {
	const output = outputs.find((file) => file.file.endsWith("/" + name));
	if (!output) throw new Error("missing built " + name);
	return output;
}

function partContent(assets, name) {
	const file = readOutput(assets, "parts/" + name + ".js");
	const { content, problem } = readPart({ name, text: file.text });
	if (problem) throw new Error(file.path + ": " + problem);
	return content;
}

function wordPayload(page, id) {
	const node = [...walk(page.tree)].find((node) => node.attributes?.id === id);
	return JSON.parse(
		node?.children.map((child) => child.text ?? "").join("") ?? "",
	);
}

// The word seam uses the same shipped strings and slots that the browser receives.
function wordReader(words) {
	return (key, slots = {}, count = slots.n) => {
		const entry = words[key];
		if (entry === undefined) throw new Error("Missing producer word " + key);
		const text =
			typeof entry === "string"
				? entry
				: count !== undefined && Number(count) !== 1
					? (entry.many ?? entry.one)
					: entry.one;
		return text.replace(/\{(\w+)\}/g, (match, name) => slots[name] ?? match);
	};
}

function watchRows(calls) {
	return (draw) => (options) => {
		const html = draw(options);
		calls.push(...anchorsIn(parse(html)));
		return html;
	};
}

function linkIdentity(anchor) {
	return JSON.stringify([
		anchor.attributes.href,
		anchor.attributes["aria-label"],
	]);
}

function producerAnchors(anchors, calls, line) {
	const emitted = new Map();
	for (const called of calls) {
		const key = linkIdentity(called);
		emitted.set(key, (emitted.get(key) ?? 0) + 1);
	}
	return anchors.map((anchor) => {
		const key = linkIdentity(anchor);
		const count = emitted.get(key) ?? 0;
		if (count) emitted.set(key, count - 1);
		return { ...anchor, line, madeByGroup: count > 0 };
	});
}

function markupOutput({ output, page, html, line, calls }) {
	return {
		output,
		page,
		anchors: producerAnchors(anchorsIn(parse(html)), calls, line),
	};
}

function requireEvidence(anchors) {
	if (
		!anchors.some(
			(anchor) =>
				OUTSIDE_ADDRESS.test(anchor.attributes.href) &&
				!Object.hasOwn(anchor.attributes, "data-web-search"),
		)
	)
		throw new Error("answer producer emitted no outside evidence");
}

function checkWebSearchVerdict(links, id, place, enabled) {
	const marked = links.filter((link) =>
		Object.hasOwn(link.attributes, "data-web-search"),
	);
	const expected = enabled && place;
	if (
		marked.length !== Number(Boolean(expected)) ||
		(expected &&
			(marked[0] !== links.at(-1) ||
				marked[0].attributes["data-web-search"] !== "answer"))
	) {
		throw new Error(
			id +
				": Search the web must appear exactly once, as the last link of the verdict’s final answer row",
		);
	}
}

// The fault of one rendered link of a verdict, or null: the check reads the href the painter wrote, never the address the
// painter's own source function computed, so a link that is not the explanation's own card or a page of its fact is refused
// whichever branch drew it.
function findRenderedLinkFault({ link, factPages, cardAddress }) {
	const { href } = link.attributes;
	if (OUTSIDE_ADDRESS.test(href))
		return factPages.some((page) => resolveSourcePageAddress(page) === href)
			? null
			: href + " leads to a page the thread does not record";
	return href === cardAddress
		? null
		: href + " leads to a card its fact does not stand on";
}

// A link leads to evidence only when it carries the marks of its name and, for a page, of the fact it stands on; any other
// link is left to the link judge.
function isMarkedEvidence(link) {
	return (
		Boolean(link.attributes["data-field-aria"]) &&
		(!OUTSIDE_ADDRESS.test(link.attributes.href) ||
			Boolean(link.attributes["data-stands-on"]?.includes(".thread[")))
	);
}

function balloonEvidence({
	question,
	services,
	word,
	render,
	questionView,
	reportView,
	resolveLinkSources,
	prepareMissedPicks,
}) {
	const options = { services, say: word, escape: escapeHtml, render };
	const statements = question.choices.flatMap((choice, index) =>
		choice.statement?.pointer ? [{ index, explanation: "statement" }] : [],
	);
	const correct = statements.filter(
		({ index }) => question.choices[index].is_right,
	);
	const reading = questionView({
		...options,
		question,
		order: question.choices.map(({ id }) => id),
		staticReading: true,
		renderFace: ({ text }) => text,
	}).choices;
	const views = [observe(reading, statements)];
	for (const choice of question.choices.filter((choice) => !choice.is_right)) {
		const miss = { id: question.id, pickedIds: [choice.id] };
		const { index, statement, showsDifference } = prepareMissedPicks(
			question,
			miss,
		)(choice.id);
		const expected = [...correct];
		if (statement && choice.statement.pointer)
			expected.push({ index, explanation: "statement" });
		if (showsDifference && choice.difference.pointer)
			expected.push({ index, explanation: "difference" });
		const report = reportView({
			...options,
			questions: [question],
			result: { missed: [miss], timed: [] },
		}).missed;
		views.push(observe(report, expected));
	}
	return views.flat();

	function observe(html, expected) {
		const linksFor = new Map(
			expected.map(({ index, explanation }) => [
				`choices[${index}].${explanation}`,
				[],
			]),
		);
		for (const link of anchorsIn(parse(html))) {
			const container = [...lineage(link)].find((node) =>
				Object.hasOwn(node.attributes, "data-explanation"),
			);
			const links = linksFor.get(container?.attributes["data-explanation"]);
			if (!links)
				throw new Error(
					question.id + ": source link has no expected explanation",
				);
			links.push(link);
		}
		return expected.map(({ index, explanation }) => ({
			question,
			index,
			explanation,
			sources: resolveLinkSources({ question, index, explanation, services }),
			links: linksFor.get(`choices[${index}].${explanation}`),
		}));
	}
}

function balloonPaint({
	questions,
	services,
	word,
	render,
	questionView,
	reportView,
	prepareMissedPicks,
	verdictAnswerLinks,
	resolveLinkSources,
	prepareVerdictReason,
}) {
	const verdicts = questions.flatMap((question) => {
		const order = question.choices.map((choice) => choice.id).reverse();
		const right = question.choices.filter((choice) => choice.is_right);
		const wrong = question.choices
			.filter((choice) => !choice.is_right)
			.slice(0, right.length)
			.map((choice) => choice.id);
		return [
			{ outcome: "right", pickedIds: right.map((choice) => choice.id) },
			{ outcome: "wrong", pickedIds: wrong },
			{ outcome: "late", pickedIds: [] },
		].map((verdict) => {
			const draw = verdictAnswerLinks({
				question,
				order,
				verdict,
				services,
				word,
				render,
				escape: escapeHtml,
			});
			const rows = order.map((id) => {
				const index = question.choices.findIndex((choice) => choice.id === id);
				const choice = question.choices[index];
				const expected = [];
				const { explanation } = prepareVerdictReason(question, index);
				if (choice[explanation]?.pointer) {
					const { card, awsPage } = resolveLinkSources({
						question,
						index,
						explanation,
						services,
					});
					for (const source of [card, awsPage])
						if (source) expected.push(resolveSourcePageAddress(source.address));
				}
				return { html: draw.get(index) ?? "", expected };
			});
			return {
				id: question.id,
				last: order.findLastIndex((id) =>
					right.some((choice) => choice.id === id && choice.statement?.pointer),
				),
				rows,
			};
		});
	});
	const evidence = questions.flatMap((question) =>
		balloonEvidence({
			question,
			services,
			word,
			render,
			questionView,
			reportView,
			prepareMissedPicks,
			resolveLinkSources,
		}),
	);
	return { verdicts, evidence };
}

async function balloonSources({ assets, pages, page, root }) {
	const output = sourceOutput(BALLOON_PAINTER);
	const painters = await sourceModule(root, BALLOON_PAINTER);
	const report = await sourceModule(root, BALLOON_REPORT);
	const evidence = await sourceModule(
		root,
		"src/cloudballoon/engine/evidence.mjs",
	);
	const { renderSourceLinks } = await sourceModule(
		root,
		"src/shared/views/sources/source-links.mjs",
	);
	const { WEB_SEARCH_ENABLED } = await sourceModule(
		root,
		"src/shared/views/sources/web-search-config.mjs",
	);
	const word = wordReader(wordPayload(readOutput(pages, page), "script-words"));
	const anchors = [];
	let parts;
	runInNewContext(
		readOutput(assets, "parts/parts.js").text,
		{
			window: {
				CTales: {
					parts: {
						declare: (declared) => {
							parts = declared;
						},
					},
				},
			},
		},
		{ timeout: TIMEOUT },
	);
	for (const { name } of parts) {
		const { questions, services } = JSON.parse(
			gunzipSync(Buffer.from(partContent(assets, name), "base64")),
		);
		const calls = [];
		const results = balloonPaint({
			...painters,
			...report,
			...evidence,
			questions,
			services,
			word,
			render: watchRows(calls)(renderSourceLinks),
		});
		const painted = [];
		const reached = new Map();
		for (const {
			question,
			index,
			explanation,
			sources,
			links,
		} of results.evidence) {
			const choice = question.choices[index];
			const pointer = choice[explanation].pointer;
			const fact = question.thread.find((line) => line.pointer === pointer);
			const factPages = fact.pages.length
				? fact.pages
				: question.thread.flatMap((line) => line.pages);
			const cardAddress =
				services[
					fact.card.service == null
						? "terms/" + fact.card.area + "/" + fact.card.term
						: fact.card.area + "/" + fact.card.service
				]?.href;
			for (const link of links) {
				const fault = findRenderedLinkFault({ link, factPages, cardAddress });
				if (fault)
					throw new Error(
						question.id + ": " + fault + " (fact " + pointer + ")",
					);
			}
			// A choice that repeats the right answer's links may carry fewer, and each is reached from the verdict as a whole.
			const wanted = [
				cardAddress,
				resolveSourcePageAddress(sources.awsPage.address),
			].filter(Boolean);
			const leading = links
				.filter(isMarkedEvidence)
				.map((link) => link.attributes.href);
			if (
				choice.is_right &&
				explanation === "statement" &&
				new Set(leading).size !== wanted.length
			) {
				throw new Error(
					question.id +
						": the right answer " +
						choice.id +
						" must carry its evidence links",
				);
			}
			reached.set(question.id, {
				wanted: [
					...(reached.get(question.id)?.wanted ?? []),
					...wanted.map((address) => [pointer, address]),
				],
				links: new Set([
					...(reached.get(question.id)?.links ?? []),
					...leading,
				]),
			});
			painted.push(...links);
		}
		// Every explanation's card and page is reachable from the verdict of its question, from this choice or another.
		for (const [id, { wanted, links }] of reached) {
			const lost = wanted.filter(([, address]) => !links.has(address));
			if (lost.length)
				throw new Error(
					id +
						": " +
						lost[0][1] +
						" cannot be reached from the verdict (fact " +
						lost[0][0] +
						")",
				);
		}
		for (const { id, last, rows } of results.verdicts) {
			for (const [index, { html, expected }] of rows.entries()) {
				const links = anchorsIn(parse(html));
				checkWebSearchVerdict(links, id, index === last, WEB_SEARCH_ENABLED);
				const evidence = links.filter(
					(link) => !Object.hasOwn(link.attributes, "data-web-search"),
				);
				if (
					evidence.length !== expected.length ||
					evidence.some(
						(link, at) =>
							!isMarkedEvidence(link) || link.attributes.href !== expected[at],
					)
				) {
					throw new Error(
						id +
							": live verdict sources must reach the cited card and AWS page in each choice row",
					);
				}
				painted.push(...links);
			}
		}
		anchors.push(...producerAnchors(painted, calls, 1));
	}
	requireEvidence(anchors);
	return { output, page, anchors };
}

function forestWords({ assets, pages, page }) {
	const document = readOutput(pages, page);
	const words = wordPayload(document, "words");
	for (const node of walk(document.tree)) {
		const key = node.attributes?.["data-label"];
		if (!key) continue;
		const form = node.attributes["data-form"] || "one";
		words[key] ??= {};
		words[key][form] ??= textOf(node).trim();
	}
	return { ...words, ...partContent(assets, "table").words };
}

async function forestSources(input) {
	const { assets, page, root } = input;
	const words = forestWords(input);
	const word = wordReader(words);
	const knowsWord = (key) => words[key]?.one !== undefined;
	const card = partContent(assets, "deck-storage").find(
		(card) => card.page.sources.length && card.page.soup.length,
	);
	if (!card) throw new Error("Forest storage deck has no answer evidence");
	const { answerSourceRow } = await sourceModule(root, FOREST_ANSWER);
	const { boardView } = await sourceModule(root, FOREST_BOARD);
	const { renderSourceLinks } = await sourceModule(
		root,
		"src/shared/views/sources/source-links.mjs",
	);
	const { WEB_SEARCH_ENABLED } = await sourceModule(
		root,
		"src/shared/views/sources/web-search-config.mjs",
	);
	const calls = [];
	const render = watchRows(calls)(renderSourceLinks);
	const html = answerSourceRow(card, {
		word,
		knowsWord,
		escape: escapeHtml,
		render,
	});
	const painted = markupOutput({
		output: sourceOutput(FOREST_ANSWER),
		page,
		html,
		line: 1,
		calls,
	});
	requireEvidence(painted.anchors);
	const table = {
		...REVEALED_TABLE,
		question: { ...REVEALED_TABLE.question, id: card.id },
	};
	const webSearches = [];
	let evidence;
	for (const [revealed, judged, picks, place] of [
		[false, false, [], null],
		[true, false, [], null],
		[true, true, card.right, "right"],
		[true, true, [card.wrong[0]], "wrong"],
	]) {
		Object.assign(table.question, {
			mode: judged ? "pick" : "aloud",
			revealed,
			judged,
			picks,
			choices: [...card.right, ...card.wrong],
		});
		table.results = judged ? [{ outcome: place }] : [];
		const html = boardView({
			table,
			actions: [],
			cards: new Map([[card.id, card]]),
			names: {},
			word,
			knowsWord,
			escape: escapeHtml,
			render: ({ question }) => question().body,
		});
		const anchors = anchorsIn(parse(html));
		// The board imports the family renderer itself; output identity is evidence of matching links, not of an observed call.
		const markup = {
			output: sourceOutput(FOREST_BOARD),
			page,
			anchors,
			kind: "page",
		};
		checkWebSearchVerdict(markup.anchors, card.id, place, WEB_SEARCH_ENABLED);
		if (revealed) {
			requireEvidence(markup.anchors);
			const citations = anchors
				.filter(
					(anchor) => !Object.hasOwn(anchor.attributes, "data-web-search"),
				)
				.map(linkIdentity);
			const expected = painted.anchors.map(linkIdentity);
			if (JSON.stringify(citations) !== JSON.stringify(expected)) {
				throw new Error(
					card.id + ": board verdict sources must match the card evidence row",
				);
			}
			evidence ??= markup;
		}
		webSearches.push(
			...markup.anchors.filter((anchor) =>
				Object.hasOwn(anchor.attributes, "data-web-search"),
			),
		);
	}
	return [
		painted,
		{ ...evidence, anchors: [...evidence.anchors, ...webSearches] },
	];
}

async function staticSources({ site, root, page }) {
	if (site === "cloudsoup") {
		const path = "src/cloudsoup/features/reference/views/source-list.mjs";
		const { renderSourceList } = await sourceModule(root, path);
		const anchors = anchorsIn(
			parse(renderSourceList([SAMPLE_AWS_PAGE], "example")),
		);
		requireEvidence(anchors);
		return [{ output: sourceOutput(path), page, anchors, kind: "page" }];
	}
	const path = "src/cloudsunset/features/register/views/entry-sources.mjs";
	const { renderNamedSource } = await sourceModule(root, path);
	const anchors = anchorsIn(
		parse(
			renderNamedSource({ address: SAMPLE_AWS_PAGE, name: "Storage guide" }),
		),
	);
	requireEvidence(anchors);
	return [{ output: sourceOutput(path), page, anchors, kind: "page" }];
}

export async function renderBrowserSources({ root = ROOT, ...input }) {
	const page = input.site + "/index.html";
	if (input.site === "cloudballoon")
		return [await balloonSources({ ...input, page, root })];
	if (input.site === "cloudforest")
		return forestSources({ ...input, page, root });
	return staticSources({ ...input, page, root });
}
