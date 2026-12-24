// Use shipped records and words to observe source links without a browser.
import { FAMILY_GLOBAL_NAME } from "../../../src/shared/consts/family-global.mjs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import { gunzipSync } from "node:zlib";
import { resolveSourcePageAddress } from "../../../src/shared/sources/source-addresses.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { readPart } from "../../shared/delivery/write-parts.mjs";
import { readLogicalScriptAddress } from "../../shared/delivery/script-addresses.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import {
	readAncestors,
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { readAnchors } from "./check-source-link-rules.mjs";

const OUTSIDE_ADDRESS = /^https?:\/\//i;

const REVEALED_TABLE = {
	question: { revealed: true, judged: false, picks: [], choices: [] },
	phase: "answered",
	answerLeftMs: 0,
};

const loadSourceModule = (root, path) =>
	import(pathToFileURL(join(root, path)).href);

const buildSourceOutputIdentity = (path) => {
	return { path, file: path };
};

const readOutput = (outputs, name) => {
	const output = outputs.find((file) =>
		readLogicalScriptAddress(file.file).endsWith(`/${name}`),
	);

	if (!output) throw new Error(`missing built ${name}`);

	return output;
};

const readPartContent = (assets, name, { settings, partDelivery }) => {
	const file = readOutput(assets, `${settings.partsFolder}/${name}.js`);
	const { content, problem } = readPart(
		{ name, text: file.text },
		partDelivery,
	);

	if (problem) throw new Error(`${file.path}: ${problem}`);

	return content;
};

const readWordPayload = (page, id) => {
	const node = [...listMarkupNodes(page.tree)].find(
		(candidateNode) => candidateNode.attributes?.id === id,
	);

	return JSON.parse(
		node?.children.map((child) => child.text ?? "").join("") ?? "",
	);
};

const buildWordReader = (words) => {
	return (key, slots = {}, count = slots.n) => {
		const entry = words[key];

		if (entry === undefined) throw new Error(`Missing producer word ${key}`);

		let text;
		if (typeof entry === "string") {
			text = entry;
		} else {
			if (count !== undefined && Number(count) !== 1) {
				text = entry.many ?? entry.one;
			} else {
				text = entry.one;
			}
		}

		return text.replace(/\{(\w+)\}/g, (match, name) => slots[name] ?? match);
	};
};

const buildSourceRenderer = async (root, settings, readModule) => {
	const { renderSourceLinks } = await readModule(
		root,
		settings.familySourceLinks,
	);
	const { WEB_SEARCH_ENABLED } = await readModule(root, settings.sharedSearch);

	return { renderSourceLinks, searchEnabled: WEB_SEARCH_ENABLED };
};

const readObservedLinkRows = (calls) => {
	return (draw) => (options) => {
		const html = draw(options);

		calls.push(...readAnchors(parseHtml(html)));

		return html;
	};
};

const resolveLinkIdentity = (anchor) => {
	return JSON.stringify([
		anchor.attributes.href,
		anchor.attributes["aria-label"],
	]);
};

const readProducerAnchors = (anchors, calls, line) => {
	const emittedLinks = new Map();

	for (const called of calls) {
		const key = resolveLinkIdentity(called);
		emittedLinks.set(key, (emittedLinks.get(key) ?? 0) + 1);
	}

	return anchors.map((anchor) => {
		const key = resolveLinkIdentity(anchor);
		const count = emittedLinks.get(key) ?? 0;

		if (count) emittedLinks.set(key, count - 1);

		return { ...anchor, line, madeByGroup: count > 0 };
	});
};

const readMarkupOutput = ({ output, page, html, line, calls }) => {
	return {
		output,
		page,
		anchors: readProducerAnchors(readAnchors(parseHtml(html)), calls, line),
	};
};

const requireEvidence = (anchors) => {
	if (
		!anchors.some(
			(anchor) =>
				OUTSIDE_ADDRESS.test(anchor.attributes.href) &&
				!Object.hasOwn(anchor.attributes, "data-web-search"),
		)
	)
		throw new Error("answer producer emitted no outside evidence");
};

const checkWebSearchVerdict = (links, id, { place, enabled }) => {
	const markedLinks = links.filter((link) =>
		Object.hasOwn(link.attributes, "data-web-search"),
	);
	const expected = enabled && place;

	if (
		markedLinks.length !== Number(Boolean(expected)) ||
		(expected &&
			(markedLinks[0] !== links.at(-1) ||
				markedLinks[0].attributes["data-web-search"] !== "answer"))
	) {
		throw new Error(
			id +
				": Search the web must appear exactly once, as the last link of the verdict’s final answer row",
		);
	}
};

// Judge the painter’s emitted address so the observed link can disagree with the source function.
const findRenderedLinkFault = ({ link, factPages, cardAddress }) => {
	const { href } = link.attributes;

	if (OUTSIDE_ADDRESS.test(href))
		return factPages.some((page) => resolveSourcePageAddress(page) === href)
			? null
			: `${href} leads to a page the thread does not record`;

	return href === cardAddress
		? null
		: `${href} leads to a card its fact does not stand on`;
};

// Evidence marks distinguish claims from other links in a rendered answer.
const isMarkedEvidence = (link) => {
	return (
		Boolean(link.attributes["data-field-aria"]) &&
		(!OUTSIDE_ADDRESS.test(link.attributes.href) ||
			Boolean(link.attributes["data-stands-on"]?.includes(".thread[")))
	);
};

const readBalloonEvidence = ({
	question,
	services,
	word,
	render,
	buildQuestionView,
	buildMissedAnswersView,
	resolveLinkSources,
	buildMissedPicks,
}) => {
	const options = {
		services,
		formatWord: word,
		escape: formatHtmlText,
		render,
	};
	const statements = question.choices.flatMap((choice, index) =>
		choice.statement?.pointer ? [{ index, explanation: "statement" }] : [],
	);
	const correctStatements = statements.filter(
		({ index }) => question.choices[index].is_right,
	);
	const reading = buildQuestionView({
		...options,
		question,
		order: question.choices.map(({ id }) => id),
		staticReading: true,
		renderFace: ({ text }) => text,
	}).choices;
	const checkObservedLinks = (html, expected) => {
		const linksByIdentity = new Map(
			expected.map(({ index, explanation }) => [
				`choices[${index}].${explanation}`,
				[],
			]),
		);

		for (const link of readAnchors(parseHtml(html))) {
			const container = [...readAncestors(link)].find((node) =>
				Object.hasOwn(node.attributes, "data-explanation"),
			);
			const links = linksByIdentity.get(
				container?.attributes["data-explanation"],
			);
			if (!links)
				throw new Error(
					`${question.id}: source link has no expected explanation`,
				);
			links.push(link);
		}

		return expected.map(({ index, explanation }) => ({
			question,
			index,
			explanation,
			sources: resolveLinkSources({ question, index, explanation, services }),
			links: linksByIdentity.get(`choices[${index}].${explanation}`),
		}));
	};

	const views = [checkObservedLinks(reading, statements)];

	for (const choice of question.choices.filter(
		(candidateChoice) => !candidateChoice.is_right,
	)) {
		const miss = { id: question.id, pickedIds: [choice.id] };
		const { index, statement, showsDifference } = buildMissedPicks(
			question,
			miss,
		)(choice.id);
		const expectedStatements = [...correctStatements];
		if (statement && choice.statement.pointer)
			expectedStatements.push({ index, explanation: "statement" });
		if (showsDifference && choice.difference.pointer)
			expectedStatements.push({ index, explanation: "difference" });
		const report = buildMissedAnswersView({
			...options,
			questions: [question],
			result: { missed: [miss], timed: [] },
		}).missed;
		views.push(checkObservedLinks(report, expectedStatements));
	}

	return views.flat();
};

const readBalloonPaint = ({
	questions,
	services,
	word,
	render,
	buildQuestionView,
	buildMissedAnswersView,
	buildMissedPicks,
	buildRenderedVerdictLinks,
	resolveLinkSources,
	buildVerdictReason,
}) => {
	const verdicts = questions.flatMap((question) => {
		const order = question.choices.map((choice) => choice.id).reverse();
		const rightChoices = question.choices.filter((choice) => choice.is_right);
		const wrongChoices = question.choices
			.filter((choice) => !choice.is_right)
			.slice(0, rightChoices.length)
			.map((choice) => choice.id);

		return [
			{ outcome: "right", pickedIds: rightChoices.map((choice) => choice.id) },
			{ outcome: "wrong", pickedIds: wrongChoices },
			{ outcome: "late", pickedIds: [] },
		].map((verdict) => {
			const draw = buildRenderedVerdictLinks({
				question,
				order,
				verdict,
				services,
				word,
				render,
				escape: formatHtmlText,
			});
			const rows = order.map((id) => {
				const index = question.choices.findIndex(
					(offeredChoice) => offeredChoice.id === id,
				);
				const choice = question.choices[index];
				const expectedLinks = [];
				const { explanation } = buildVerdictReason(question, index);

				if (choice[explanation]?.pointer) {
					const { card, awsPage } = resolveLinkSources({
						question,
						index,
						explanation,
						services,
					});
					for (const source of [card, awsPage])
						if (source)
							expectedLinks.push(resolveSourcePageAddress(source.address));
				}

				return { html: draw.get(index) ?? "", expected: expectedLinks };
			});

			return {
				id: question.id,
				last: order.findLastIndex((id) =>
					rightChoices.some(
						(choice) => choice.id === id && choice.statement?.pointer,
					),
				),
				rows,
			};
		});
	});
	const evidenceRows = questions.flatMap((question) =>
		readBalloonEvidence({
			question,
			services,
			word,
			render,
			buildQuestionView,
			buildMissedAnswersView,
			buildMissedPicks,
			resolveLinkSources,
		}),
	);

	return { verdicts, evidence: evidenceRows };
};

const checkBalloonEvidence = (evidence, services) => {
	const paintedLinks = [];
	const reachedLinks = new Map();

	for (const { question, index, explanation, sources, links } of evidence) {
		const choice = question.choices[index];
		const pointer = choice[explanation].pointer;
		const fact = question.thread.find((line) => line.pointer === pointer);
		const factPages = fact.pages.length
			? fact.pages
			: question.thread.flatMap((line) => line.pages);
		const cardAddress =
			services[
				fact.card.service === null || fact.card.service === undefined
					? `terms/${fact.card.area}/${fact.card.term}`
					: `${fact.card.area}/${fact.card.service}`
			]?.href;
		for (const link of links) {
			const fault = findRenderedLinkFault({ link, factPages, cardAddress });
			if (fault) throw new Error(`${question.id}: ${fault} (fact ${pointer})`);
		}
		// A verdict can share evidence links between its choices without repeating the right answer’s links.
		const wantedLinks = [
			cardAddress,
			resolveSourcePageAddress(sources.awsPage.address),
		].filter(Boolean);
		const leadingLinks = links
			.filter(isMarkedEvidence)
			.map((link) => link.attributes.href);
		if (
			choice.is_right &&
			explanation === "statement" &&
			new Set(leadingLinks).size !== wantedLinks.length
		) {
			throw new Error(
				question.id +
					": the right answer " +
					choice.id +
					" must carry its evidence links",
			);
		}
		reachedLinks.set(question.id, {
			wanted: [
				...(reachedLinks.get(question.id)?.wanted ?? []),
				...wantedLinks.map((address) => [pointer, address]),
			],
			links: new Set([
				...(reachedLinks.get(question.id)?.links ?? []),
				...leadingLinks,
			]),
		});
		paintedLinks.push(...links);
	}
	for (const [id, { wanted, links }] of reachedLinks) {
		const lostLinks = wanted.filter(([, address]) => !links.has(address));
		if (lostLinks.length)
			throw new Error(
				id +
					": " +
					lostLinks[0][1] +
					" cannot be reached from the verdict (fact " +
					lostLinks[0][0] +
					")",
			);
	}

	return paintedLinks;
};

const checkBalloonVerdicts = (verdicts, searchEnabled, painted) => {
	for (const { id, last, rows } of verdicts) {
		for (const [index, { html, expected }] of rows.entries()) {
			const links = readAnchors(parseHtml(html));
			checkWebSearchVerdict(links, id, {
				place: index === last,
				enabled: searchEnabled,
			});
			const evidenceLinks = links.filter(
				(link) => !Object.hasOwn(link.attributes, "data-web-search"),
			);
			if (
				evidenceLinks.length !== expected.length ||
				evidenceLinks.some(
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
};

const loadBalloonSources = async ({
	assets,
	pages,
	page,
	root,
	settings,
	partDelivery,
	readModule,
}) => {
	const output = buildSourceOutputIdentity(settings.balloonPainter);
	const painters = await readModule(root, settings.balloonPainter);
	const report = await readModule(root, settings.balloonReport);
	const evidence = await readModule(root, settings.balloonEvidence);
	const { renderSourceLinks, searchEnabled } = await buildSourceRenderer(
		root,
		settings,
		readModule,
	);
	const word = buildWordReader(
		readWordPayload(readOutput(pages, page), "script-words"),
	);
	const anchors = [];
	let parts;
	const writePartList = (declared) => {
		parts = declared;
	};

	runInNewContext(
		readOutput(assets, `${settings.partsFolder}/${partDelivery.scriptIndex}`)
			.text,
		{
			window: {
				[FAMILY_GLOBAL_NAME]: {
					parts: {
						declare: writePartList,
					},
				},
			},
		},
		{ timeout: partDelivery.evaluateTimeout },
	);
	for (const { name } of parts) {
		const { questions, services } = JSON.parse(
			gunzipSync(
				Buffer.from(
					readPartContent(assets, name, { settings, partDelivery }),
					"base64",
				),
			),
		);
		const calls = [];
		const results = readBalloonPaint({
			...painters,
			...report,
			...evidence,
			questions,
			services,
			word,
			render: readObservedLinkRows(calls)(renderSourceLinks),
		});
		const painted = checkBalloonEvidence(results.evidence, services);
		checkBalloonVerdicts(results.verdicts, searchEnabled, painted);
		anchors.push(...readProducerAnchors(painted, calls, 1));
	}
	requireEvidence(anchors);

	return { output, page, anchors };
};

const readForestWords = ({ assets, pages, page, settings, partDelivery }) => {
	const document = readOutput(pages, page);
	const words = readWordPayload(document, "words");

	for (const node of listMarkupNodes(document.tree)) {
		const key = node.attributes?.["data-label"];
		if (!key) continue;
		const form = node.attributes["data-form"] || "one";
		words[key] ??= {};
		words[key][form] ??= readTextContent(node).trim();
	}

	return {
		...words,
		...readPartContent(assets, "table", { settings, partDelivery }).words,
	};
};

const loadForestSources = async (input) => {
	const { assets, page, root, settings, partDelivery, readModule } = input;
	const words = readForestWords(input);
	const word = buildWordReader(words);
	const hasWord = (key) => words[key]?.one !== undefined;
	const card = readPartContent(assets, "deck-storage", {
		settings,
		partDelivery,
	}).find(
		(candidateCard) =>
			candidateCard.page.sources.length && candidateCard.page.soup.length,
	);

	if (!card) throw new Error("Forest storage deck has no answer evidence");

	const { renderSourceRow } = await readModule(root, settings.tableAnswer);
	const { buildTableBoardView } = await readModule(root, settings.tableBoard);
	const { renderSourceLinks, searchEnabled } = await buildSourceRenderer(
		root,
		settings,
		readModule,
	);
	const calls = [];
	const render = readObservedLinkRows(calls)(renderSourceLinks);
	const html = renderSourceRow(card, {
		formatWord: word,
		hasWord,
		escape: formatHtmlText,
		render,
	});
	const painted = readMarkupOutput({
		output: buildSourceOutputIdentity(settings.tableAnswer),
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
		const boardMarkup = buildTableBoardView({
			table,
			actions: [],
			cards: new Map([[card.id, card]]),
			names: {},
			formatWord: word,
			hasWord,
			escape: formatHtmlText,
			render: ({ question }) => question().body,
		});
		const anchors = readAnchors(parseHtml(boardMarkup));
		// Matching output shows the board renders the same links as the family renderer.
		const markup = {
			output: buildSourceOutputIdentity(settings.tableBoard),
			page,
			anchors,
			kind: "page",
		};
		checkWebSearchVerdict(markup.anchors, card.id, {
			place,
			enabled: searchEnabled,
		});
		if (revealed) {
			requireEvidence(markup.anchors);
			const citations = anchors
				.filter(
					(anchor) => !Object.hasOwn(anchor.attributes, "data-web-search"),
				)
				.map(resolveLinkIdentity);
			const expectedLinks = painted.anchors.map(resolveLinkIdentity);
			if (JSON.stringify(citations) !== JSON.stringify(expectedLinks)) {
				throw new Error(
					`${card.id}: board verdict sources must match the card evidence row`,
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
};

const loadStaticSources = async ({
	kind,
	root,
	page,
	settings,
	readModule,
}) => {
	if (kind === "reference") {
		const path = settings.referencePresentation;
		const module = await readModule(root, path);
		module.readPageInputs();
		const { reference } = module;
		const anchors = readAnchors(
			parseHtml(reference.renderSourceList([settings.storageGuide], "example")),
		);
		requireEvidence(anchors);

		return [
			{ output: buildSourceOutputIdentity(path), page, anchors, kind: "page" },
		];
	}

	const path = settings.registerSources;
	const { renderNamedSource } = await readModule(root, path);
	const anchors = readAnchors(
		parseHtml(
			renderNamedSource({
				address: resolveSourcePageAddress(settings.storageGuide),
				name: "Storage guide",
			}),
		),
	);

	requireEvidence(anchors);

	return [
		{ output: buildSourceOutputIdentity(path), page, anchors, kind: "page" },
	];
};

export const renderBrowserSources = async (
	{ root = ROOT, ...input },
	settings,
	{ partDelivery, layout, readModule = loadSourceModule },
) => {
	const page = `${input.site}/${layout.landingPage}`;
	const kind = settings.products[input.site]?.kind ?? "register";

	if (kind === "quiz")
		return [
			await loadBalloonSources({
				...input,
				page,
				root,
				kind,
				settings,
				partDelivery,
				readModule,
			}),
		];
	if (kind === "game")
		return loadForestSources({
			...input,
			page,
			root,
			kind,
			settings,
			partDelivery,
			readModule,
		});

	return loadStaticSources({
		...input,
		page,
		root,
		kind,
		settings,
		partDelivery,
		readModule,
	});
};
