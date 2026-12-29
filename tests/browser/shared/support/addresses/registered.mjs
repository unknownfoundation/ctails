// Judge each registered address by the screen, controls or content it asks the built page to open.
export const reachedState = (request, ...visit) => {
	// Browser callers serialize this function and pass a product, address and viewport.
	const fromBrowser = typeof request === "string";
	const product = fromBrowser ? request : request.product;
	const address = fromBrowser ? visit[0] : request.address;
	const phone = fromBrowser ? visit[1] : request.phone;
	const forestLabels = fromBrowser ? visit[2] : request.forestLabels;
	const MONTH_LENGTH = "YYYY-MM".length;
	const DAY_MS = 86_400_000;
	const url = new URL(address, "https://pages.invalid/");
	const query = url.searchParams;
	const state = query.get("state");
	const example = query.get("example");
	const find = (selector) => document.querySelector(selector);
	const readJson = (id) => {
		const script = find(`#${id}`);
		if (!script) throw new Error(`${address}: missing #${id}`);
		try {
			return JSON.parse(script.textContent);
		} catch (cause) {
			throw new Error(`${address}: invalid JSON in #${id}`, { cause });
		}
	};
	const visible = (selector) => {
		const element = find(selector);
		return Boolean(
			element && !element.closest("[hidden]") && element.checkVisibility(),
		);
	};
	const fragment = decodeURIComponent(url.hash.slice(1));
	if (query.get("sound") === "off" && !find(".fam-sound[aria-pressed=false]"))
		return false;
	const format = (template, fields) =>
		template.replace(/\{(\w+)\}/g, (_, field) => fields[field]);
	const matchesForestEndScores = ({
		expectedScores,
		rows,
		game,
		sharedCollectEnd,
	}) => {
		const words = forestLabels.score;
		const variants = readJson("game-data").shared.owlVariants;
		const units = { collect: "collect", ladder: "rung", flash: "points" };
		const reasons = {
			collect: "list-met",
			ladder: "top",
			flash: "board-empty",
		};
		const hasTotal = ({ element, total, key, fields = {} }) => {
			const label = words[key];
			const template =
				typeof label === "string"
					? label
					: label[total === "1" ? "one" : "many"];
			const expected = format(template, { count: total, ...fields });
			return (
				element?.checkVisibility() && element.textContent.trim() === expected
			);
		};
		const totals = rows.map(({ dataset: { seat, place, score, right } }) =>
			[seat, place, score, right].join(":"),
		);
		const reason = sharedCollectEnd ? "decks-spent" : reasons[game];
		if (
			!variants[`ended.${reason}`].includes(
				find("#end .end-owl")?.textContent.trim(),
			) ||
			totals.join() !== expectedScores.join() ||
			!rows.every(
				(row) =>
					hasTotal({
						element: row.querySelector(".end-seat-score"),
						total: row.dataset.score,
						key: units[game],
					}) &&
					hasTotal({
						element: row.querySelector(".end-seat-right"),
						total: row.dataset.right,
						key: "answerTotal",
						fields: { result: words.right },
					}),
			)
		)
			return false;
		return true;
	};
	const expectedForestEndScores = (game, seats) => {
		const shortEnd = !(query.has("finish") || query.has("places"));
		const sharedCollectEnd =
			game === "collect" &&
			seats === "4" &&
			query.get("finish") === "decks-empty" &&
			query.get("places") === "two-share-first";
		const defaultEnd = shortEnd && !seats;
		const soloEnd = shortEnd && seats === "1";
		const scoreRows = {
			collect: ["1:1:4:4", "2:2:3:3", "3:3:2:2", "4:4:1:1"],
			ladder: ["1:1:10:10", "2:2:9:9", "3:3:8:8", "4:4:7:7"],
			flash: ["1:1:2300:10", "2:2:1900:10", "3:2:1900:10", "4:2:1900:10"],
		};
		const soloScores = { ladder: ["1:1:10:10"], flash: ["1:1:4500:20"] };
		const expectedScores = (() => {
			if (sharedCollectEnd) {
				return ["1:1:3:3", "3:1:3:3", "2:3:2:2", "4:4:1:1"];
			}
			if (soloEnd) {
				return soloScores[game];
			}
			if (defaultEnd) {
				return scoreRows[game];
			}
			return null;
		})();
		return { expectedScores, sharedCollectEnd };
	};
	const reachedForestEnd = (game, seats) => {
		const end = find("#end");
		const rows = [...document.querySelectorAll("#end .end-seat")];
		const finalGame = end?.dataset.game ?? find("#table")?.dataset.game;
		const expectedSeats = seats ?? (game === "last-card" ? "4" : null);
		if (seats === "1" && !["ladder", "flash"].includes(game)) return false;
		if (
			finalGame !== game ||
			(expectedSeats && rows.length !== Number(expectedSeats))
		)
			return false;
		if (
			game === "last-card" &&
			seats === "3" &&
			rows.map((row) => row.dataset.place).join() !== "1,2,2"
		)
			return false;
		const { expectedScores, sharedCollectEnd } = expectedForestEndScores(
			game,
			seats,
		);
		if (
			expectedScores &&
			!matchesForestEndScores({ expectedScores, rows, game, sharedCollectEnd })
		)
			return false;
		return (
			visible("#end-again") &&
			visible("#end-other") &&
			rows.length > 0 &&
			rows.every(
				(row) =>
					row.dataset.place &&
					row.querySelector(".end-seat-name")?.textContent.trim() &&
					/^\d+$/.test(row.dataset.score) &&
					/^\d+$/.test(row.dataset.right),
			)
		);
	};
	const reachedForestSetup = ({ game, seats }) => {
		const setupPage = { players: "1", game: "2" }[query.get("step")];
		if (setupPage && game !== "all") {
			const setup = find("#set");
			return (
				visible(`#set[data-page="${setupPage}"]`) &&
				setup.dataset.game === game &&
				(!seats || setup.dataset.seats === seats)
			);
		}
		return (
			visible(".game-open[data-game=last-card]") &&
			(query.get("notice") !== "storage-unavailable" ||
				visible('.page-notice:popover-open [data-label="notice.store"]')) &&
			(query.get("notice") !== "other-tab" ||
				visible('.page-notice:popover-open [data-label="notice.tabs"]'))
		);
	};
	const reachedForestShuffle = ({ game, deck, matchesDeckCount }) => {
		const instant = Number(query.get("shuffle-time") ?? 0);
		const waiting = [
			...document.querySelectorAll(".shuffle-stage .shuffle-card"),
		].some((card) =>
			card
				.getAnimations()
				.some(
					(animation) =>
						animation.playState === "paused" &&
						Math.abs(
							animation.currentTime -
								Math.min(instant, animation.effect.getComputedTiming().endTime),
						) <= 1,
				),
		);
		if (waiting) return true;
		if (
			query.has("shuffle-time") ||
			!deck ||
			visible(".shuffle-stage .shuffle-card")
		)
			return false;
		const limit = readJson("game-data").offers[game].deckCount;
		return Array.from({ length: limit - 1 }, (_, index) => index + 1).some(
			matchesDeckCount,
		);
	};
	const reachedForestDeckState = ({
		game,
		table,
		draw,
		play,
		deck,
		matchesDeckCount,
		owlSays,
	}) => {
		switch (state) {
			case "must-draw": {
				if (!draw || visible("#question-window[open]")) return false;
				if (game === "ladder")
					return !find(".seat.is-turn .hand li:not(.gone,.drawn)");
				return (
					table.gameState === "owing" &&
					(game === "collect"
						? owlSays("take.refill")
						: owlSays("take.penalty"))
				);
			}
			case "king-debt":
				return draw && table.gameState === "owing" && owlSays("take.king");
			case "no-deck":
				return !(deck || draw) && play && table.gameState === "choose";
			case "last-deck":
				return (
					deck && visible(".decks-left[data-last-deck]") && matchesDeckCount(1)
				);
			case "last-round":
				return (
					(play || draw) &&
					owlSays("round.finishing") &&
					!visible("#question-window[open]")
				);
			case "deck-shuffled":
				return reachedForestShuffle({ game, deck, matchesDeckCount });
			default:
				break;
		}
	};
	const firstTurns = {
		"last-card": "choose",
		ladder: "choose",
		collect: "ready",
		flash: "pick",
	};
	const forestPhases = {
		"question-resumed": "played",
		"answer-shown": "shown",
		"time-up": "late",
		"second-board": "pick",
		"jack-answered": "right",
		"queen-answered": "right",
		"king-answered": "right",
		"ace-answered": "right",
		"king-missed": "wrong",
		"joker-ready": "choose",
		"suit-choice": "suit",
		"card-removal": "remove",
		"rung-up": "up",
		"rung-same": "stay",
		"rung-down": "down",
	};
	const forestPhase = (game) => {
		if (state === "your-turn") return firstTurns[game];
		if (state === "question" && game === "last-card") return "played";
		if (state === "right" && game === "flash") return "marked";
		return forestPhases[state] ?? state;
	};
	const reachedForestQuestionOrTable = ({ table, game, seats }) => {
		if (table.gameState !== forestPhase(game)) return false;
		if (
			game === "flash" &&
			seats === "4" &&
			["your-turn", "second-board"].includes(state)
		) {
			const figure = find(".card-figure");
			return (
				visible(".flash-board") &&
				visible(".card-figure") &&
				figure.dataset.board === (state === "your-turn" ? "1" : "2") &&
				figure.dataset.boardCount === "2"
			);
		}
		if (
			["choose", "suit", "remove", "ready", "pick", "turn"].includes(
				table.gameState,
			)
		)
			return true;
		const questionWindow = "#question-window";
		if (game === "flash" && state === "time-up") {
			const effect = `${questionWindow} .effect`;
			if (
				!visible(effect) ||
				find(effect).textContent.match(/\d+/)?.[0] !== "0"
			)
				return false;
		}
		return (
			visible(`${questionWindow} #question-heading`) &&
			Boolean(find(`${questionWindow} #question-heading`).textContent.trim()) &&
			visible(
				questionWindow +
					" :is(.question-actions button, .choices button, .letters li)",
			)
		);
	};
	const reachedForestPlay = (game, seats) => {
		const table = find("#table")?.dataset;
		if (table?.game !== game || !table.gameState) return false;
		if (seats && table.seats !== seats) return false;
		if (
			query.has("turn") &&
			find("#table .seat.is-turn")?.dataset.seat !== query.get("turn")
		)
			return false;
		if (query.has("pause"))
			return (
				table.cover ===
				{
					pressed: "paused",
					"tab-hidden": "away",
					"tab-returned": "back",
					"device-slept": "slept",
				}[query.get("pause")]
			);
		const draw = visible("#draw-card:enabled");
		const play = visible(
			".seat.is-turn .hand .pick:enabled:has([data-playable])",
		);
		const deck = visible(".deck .stack");
		const prompt = find(".owl-prompt")?.textContent ?? "";
		const deckCount = find(".decks-count")?.textContent;
		const matchesDeckCount = (count) => {
			const total = readJson("game-data").offers[game].deckCount;
			return deckCount === format(forestLabels.clock.decksOf, { count, total });
		};
		const owlSays = (...keys) => {
			const variants = readJson("game-data").shared.owlVariants;
			const name = find(".seat.is-turn .who b")?.textContent;
			return keys.some((key) =>
				variants[key].some(
					(template) =>
						template.replace("{name}", () => name).trim() === prompt.trim(),
				),
			);
		};
		if (
			[
				"must-draw",
				"king-debt",
				"no-deck",
				"last-deck",
				"last-round",
				"deck-shuffled",
			].includes(state)
		)
			return reachedForestDeckState({
				game,
				table,
				draw,
				play,
				deck,
				matchesDeckCount,
				owlSays,
			});
		return reachedForestQuestionOrTable({ table, game, seats });
	};
	const reachedRules = () => {
		const rulesGame = find("main")?.dataset.game;
		return Boolean(
			rulesGame &&
				url.pathname.endsWith(`/rules-${rulesGame}.html`) &&
				visible("main .rules-page") &&
				visible("main h1") &&
				find("main h1").textContent.trim(),
		);
	};
	const reachedForest = () => {
		if (!url.pathname.endsWith("/index.html")) return reachedRules();
		if (
			!document.documentElement.classList.contains("script-ready") ||
			document.documentElement.hasAttribute("data-opening-table") ||
			find("#table[data-opening-deal]") ||
			visible(".page-notice[data-kind=error]:popover-open")
		)
			return false;
		const game = query.get("game") ?? "last-card";
		const screen =
			{ end: "end", table: "play" }[query.get("screen")] ?? "setup";
		if (
			query.get("notice") === "progress-lost" &&
			!visible('.page-notice:popover-open [data-label="notice.lost"]')
		)
			return false;
		if (find("main")?.dataset.screen !== screen) return false;
		if (query.has("dialog") && !visible(`#${CSS.escape(query.get("dialog"))}`))
			return false;
		const seats = query.get("seats");
		if (screen === "end") return reachedForestEnd(game, seats);
		if (screen === "setup") return reachedForestSetup({ game, seats });
		return reachedForestPlay(game, seats);
	};
	const reachedBalloonSetup = () => {
		if (!visible("#dialog-set")) return false;
		const load = query.get("loading");
		if (load === "failed")
			return Boolean(
				find('.page-notice:popover-open [data-label="notice.questions"]'),
			);
		if (load === "waiting")
			return Boolean(
				find(
					'#dialog-set [role=status]:is([data-label="setup.loading"], [data-label="setup.loadingAll"])',
				),
			);
		if (
			query.has("quiz-length") &&
			find("#dialog-set input[name=len]:checked")?.value !==
				query.get("quiz-length")
		)
			return false;
		if (
			query.has("question-time") &&
			find("#dialog-set input[name=time]:checked")?.value !==
				query.get("question-time")
		)
			return false;
		return (
			!query.has("area") ||
			find("#dialog-set").dataset.area === query.get("area")
		);
	};
	const reachedBalloonEnding = ({ world, catalogue, countOf }) => {
		const summit = query.get("earlier-answers") === "all-right";
		if (world.dataset.state !== (summit ? "summit" : "end") || !visible("#end"))
			return false;
		const length = Number(world.style.getPropertyValue("--steps"));
		const misses = !summit
			? catalogue.review.misses.filter((index) => index < length).length
			: 0;
		return (
			length === catalogue.review.length &&
			countOf(
				find(!summit ? "#end-heading .e-up" : "#summit-heading .e-up"),
			)[0] ===
				length - misses &&
			countOf(find("#end .e-miss"))[0] === misses
		);
	};
	const reachedBalloonOpenQuestion = (card) => {
		if (
			card.classList.contains("has-verdict") ||
			!card.querySelector(".timer:not([hidden])")
		)
			return false;
		if (
			[
				"two-answers",
				"two-sentence-answers",
				"longest-two-answers",
				"longest-two-answer-question",
			].includes(example)
		) {
			const confirm = card.querySelector(".confirm-two:not([hidden])");
			if (confirm) {
				const picks = query.get("answers-picked") === "1" ? 1 : 2;
				return (
					card.querySelectorAll(".choice[data-state=picked]").length ===
						picks &&
					confirm.getAttribute("aria-disabled") === String(picks === 1)
				);
			}
			if (example !== "longest-two-answer-question") return false;
		}
		return true;
	};
	const reachedBalloonVerdict = (card, verdict) => {
		const outcome = state === "time-up" ? "late" : verdict;
		if (
			!(
				card.classList.contains("has-verdict") &&
				card.classList.contains(`is-${outcome}`) &&
				card.querySelector(".answer")?.open
			)
		)
			return false;
		const verdictSources = {
			"aws-verified-access-application-requests": [
				"+networking/aws-verified-access",
				"verified-access/latest/ug/what-is-verified-access.html",
			],
			"aws-batch/purpose-3#component-to-job": [
				"+compute/aws-batch",
				"batch/latest/userguide/batch_components.html",
				"+compute/aws-batch",
				"batch/latest/userguide/batch_components.html",
			],
			"amazon-opensearch-service/use-2#compose": [
				"+analytics/amazon-opensearch-service",
				"opensearch-service/latest/developerguide/vector-search.html",
				"+analytics/amazon-redshift",
				"redshift/latest/gsg/getting-started.html",
			],
			"amazon-efs-shared-nfs-service": [
				"+storage/amazon-efs",
				"efs/latest/ug/whatisefs.html",
			],
			"amazon-fsx/lustre:designed-for#type-figure": [
				"+storage/amazon-fsx",
				"fsx/latest/LustreGuide/what-is.html",
			],
		};
		const paths = verdictSources[card.dataset.question];
		const links = [
			...card.querySelectorAll(".source-link:not([data-web-search])"),
		];
		if (paths) {
			const correct = [
				...card.querySelectorAll(
					":is(.choice[data-state=right], .choice[data-state=answer]) + .choice-explanation .source-link:not([data-web-search])",
				),
			];
			const destinations = paths.map((path) =>
				path.startsWith("+")
					? `../cloudsoup/${path.slice(1)}/index.html`
					: `https://docs.aws.amazon.com/${path}`,
			);
			if (
				correct.length !== destinations.length ||
				correct.some(
					(link, index) => link.getAttribute("href") !== destinations[index],
				)
			)
				return false;
		}
		return (
			links.length > 0 &&
			links.every(
				(link) =>
					link.hasAttribute("data-stands-on") &&
					link.hasAttribute("data-field-aria"),
			) &&
			card.querySelectorAll(".choices > li > .choice-explanation > .choice-say")
				.length === card.querySelectorAll(".choice").length
		);
	};
	const matchesBalloonCounter = (world, card) => {
		const DEFAULT_POSITION = 3;
		const REVIEW_POSITIONS = { "long-wrong-answer": 4, "two-answers": 6 };
		const MINIMUM_REVIEW_LENGTH = 2;
		const length = Number(world.style.getPropertyValue("--steps"));
		const askedPosition =
			Number(query.get("question-number")) ||
			REVIEW_POSITIONS[example] ||
			DEFAULT_POSITION;
		if (
			!Number.isInteger(length) ||
			length < MINIMUM_REVIEW_LENGTH ||
			(query.has("quiz-length") && length !== Number(query.get("quiz-length")))
		)
			return false;
		const position = Math.min(askedPosition, length);
		const template = readJson("script-words")["question.counter"];
		if (
			typeof template !== "string" ||
			!template.includes("{n}") ||
			!template.includes("{m}")
		) {
			throw new Error(
				`${address}: missing position or length in question.counter`,
			);
		}
		if (
			card.querySelector(".counter")?.textContent.trim() !==
			template
				.replaceAll("{n}", String(position))
				.replaceAll("{m}", String(length))
		)
			return false;
		return true;
	};
	const matchesBalloonQuestion = ({ world, card, catalogue, verdict }) => {
		const MINIMUM_CHOICES = 3;
		const namedQuestions = {
			"sentence-answers": "aws-verified-access-application-requests",
			"two-sentence-answers": "amazon-ecr/constraint-1#setting",
			"type-answers":
				"amazon-efs/elastic:maximum-read-throughput-regional-general-purpose#type-figure",
			evidence: "amazon-efs-shared-nfs-service",
			"paired-evidence": "aws-batch/purpose-3#component-to-job",
			"paired-services": "amazon-opensearch-service/use-2#compose",
			sources: "aws-verified-access-application-requests",
			"longest-answer":
				"aws-serverless-application-model/definition-2#explain-part",
			"longest-two-answers": "amazon-ecr/constraint-1#setting",
			"longest-question": "amazon-swf/definition-1#name-to-job",
			"longest-two-answer-question": "amazon-data-firehose/use-1#compose",
			"two-answers": "aws-amplify/use-2#component-to-job",
		};
		const expected = catalogue.reviewCases?.[example ?? query.get("screen")];
		const namedQuestion = namedQuestions[example];
		if (
			namedQuestion &&
			(expected?.id !== namedQuestion ||
				card?.dataset.question !== namedQuestion)
		)
			return false;
		if (
			world.dataset.state !== verdict ||
			!card ||
			!card.querySelector(".stem")?.textContent.trim() ||
			card.querySelectorAll(".choice").length < MINIMUM_CHOICES ||
			(expected && card.dataset.question !== expected.id)
		)
			return false;
		return true;
	};
	const matchesBalloonDialogs = () => {
		if (query.get("pause") === "tab-hidden" && !visible("#dialog-away"))
			return false;
		if (
			query.has("dialog") &&
			!visible(`#dialog-${CSS.escape(query.get("dialog"))}`)
		)
			return false;
		if (
			query.get("notice") === "progress-lost" &&
			!visible(".page-notice:popover-open")
		)
			return false;
		return true;
	};
	const balloonScreen = () => {
		if (state === "wrong" || state === "time-up") return "wrong";
		if (state === "right") return "right";
		return "question";
	};
	const reachedBalloonNoScript = () => {
		const home = find("#home");
		return Boolean(
			document.documentElement.classList.contains("script-not-ready") &&
				home &&
				!home.closest("[hidden]") &&
				home.checkVisibility({ visibilityProperty: true }),
		);
	};
	const reachedBalloonHome = (world) => {
		return world.dataset.state === "home" && visible("#home button[data-area]");
	};
	const reachedBalloon = () => {
		const world = find(".world");
		if (query.get("script") === "off") return reachedBalloonNoScript();
		if (!world?.classList.contains("settled")) return false;
		if (query.get("screen") === "setup") return reachedBalloonSetup();
		if (!matchesBalloonDialogs()) return false;
		if (!query.has("screen") || query.get("screen") === "home")
			return reachedBalloonHome(world);
		const catalogue = readJson("catalogue");
		const countOf = (element) =>
			element?.textContent.match(/\d+/g)?.map(Number) ?? [];
		if (query.get("screen") === "report")
			return reachedBalloonEnding({ world, catalogue, countOf });
		const verdict = balloonScreen();
		const card = find(".question.is-current[data-question]");
		if (!matchesBalloonQuestion({ world, card, catalogue, verdict }))
			return false;
		if (!matchesBalloonCounter(world, card)) return false;
		if (verdict === "question") return reachedBalloonOpenQuestion(card);
		return reachedBalloonVerdict(card, verdict);
	};
	const reachedSoupHeading = () => {
		const heading = find("main :is(h1, h2):not(#search-status, #results *)");
		if (!heading?.textContent.trim()) return false;
		const CARD_PATH_DEPTH = 4;
		const CARD_TITLE_SLOTS = 3;
		const PAGE_FOLDER = -2;
		const path = url.pathname.split("/").filter(Boolean);
		const slug = path.at(PAGE_FOLDER);
		const normalize = (text) => text.trim().replace(/\s+/g, " ");
		// The interface-word run rearranges the title slots and replaces their separator.
		const titleParts = document.title.split(/\s+(?:·|⟦x⟧)\s+/).map(normalize);
		const isTitlePart = (part) =>
			titleParts.includes(normalize(part.textContent));
		if (path.length === CARD_PATH_DEPTH) {
			if (find("#bar")?.hidden !== false) return false;
			const lettering = [...heading.querySelectorAll(":scope > [data-field]")];
			const serviceName = titleParts.at(
				document.title.includes(" ⟦x⟧ ") ? -1 : 0,
			);
			return (
				heading.id === `${slug}--name` &&
				titleParts.length >= CARD_TITLE_SLOTS &&
				(lettering.length ? lettering : [heading]).every(
					(part) => normalize(part.textContent) === serviceName,
				)
			);
		}
		return (
			!find("#bar") &&
			(path.length === 2 || heading.id === `${slug}--name`) &&
			isTitlePart(heading)
		);
	};

	const reachedSoupSearch = () => {
		const search = query.get("search");
		if (find("#find")?.value !== search) return false;
		const loading = query.get("loading");
		if (loading === "waiting")
			return visible(
				"#drop[data-part-state=loading] .search-loading[role=status]:not([hidden])",
			);
		if (loading === "failed")
			return (
				visible("#drop[data-part-state=failed]") &&
				visible(".page-notice:popover-open [data-notice-retry]")
			);
		if (!find("#search-status")?.textContent.trim()) return false;
		if (!find("#drop[data-part-state=ready]")) return false;
		if (
			!visible(
				"#results .results > li, #no-cards:not([hidden]) .no-card, #empty:not([hidden])",
			)
		)
			return false;
		const resultPaths = {
			s3: [
				"storage/amazon-s3",
				"security/amazon-macie",
				"analytics/amazon-athena",
				"analytics/aws-lake-formation",
				"migration/aws-transfer-family",
			],
			"elastic disaster recovery": ["storage/aws-elastic-disaster-recovery"],
		};
		const wanted = resultPaths[search];
		if (wanted) {
			const links = [
				...document.querySelectorAll(
					"#results .results > li a.overview-service-link",
				),
			];
			const root = new URL("../", location.href);
			if (
				links.length !== wanted.length ||
				links.some(
					(link, index) =>
						!link.checkVisibility() ||
						link.href !== new URL(`${wanted[index]}/index.html`, root).href,
				)
			)
				return false;
		}
		return true;
	};
	const matchesSoupPhoneControls = () => {
		if (phone && query.has("search") && !visible("#search.open")) return false;
		if (
			phone &&
			query.get("dialog") === "areas" &&
			!(
				find("#drawer[role=dialog][aria-modal=true] #side.open") &&
				find(
					"#drawer[role=dialog][aria-modal=true] #services[aria-expanded=true]",
				)
			)
		)
			return false;
		return true;
	};
	const reachedSoup = () => {
		if (query.get("search") && !reachedSoupSearch()) return false;
		if (!matchesSoupPhoneControls()) return false;
		if (query.get("dialog") === "about" && !find("#about:modal[open]"))
			return false;
		if (fragment) {
			const target = document.getElementById(fragment);
			if (!target || location.hash !== url.hash) return false;
			if (
				fragment.startsWith("term-") &&
				!target.querySelector(".row-button[aria-expanded=true]")
			)
				return false;
		}
		return reachedSoupHeading();
	};
	const matchesSunsetDial = (words) => {
		const date =
			query.get("day-moves-to") ?? query.get("day") ?? words.checkedOn;
		const day = date.length === MONTH_LENGTH ? `${date}-01` : date;
		const start = Date.parse(words.start);
		const parsed = Date.parse(`${day}T00:00:00Z`);
		const valid =
			Number.isFinite(parsed) &&
			new Date(parsed).toISOString().startsWith(`${day}T`);
		const elapsed = (valid ? parsed : Date.parse(words.checkedOn)) - start;
		const index = Math.max(0, Math.min(words.span, elapsed / DAY_MS));
		const selectedDay = new Date(start + index * DAY_MS);
		const selected = selectedDay.toISOString().slice(0, "YYYY-MM-DD".length);
		const dialDate = find(".dial-date");
		const slots = {
			day: selectedDay.getUTCDate(),
			month: words.months[selectedDay.getUTCMonth()],
			year: selectedDay.getUTCFullYear(),
		};
		const label = words.day.replace(/\{(\w+)\}/g, (_, key) => slots[key]);
		if (
			Number(find("#when")?.value) !== index ||
			dialDate?.dateTime !== selected ||
			!dialDate.checkVisibility() ||
			dialDate.textContent.trim() !== label
		)
			return false;
		return true;
	};
	const reachedSunset = () => {
		if (
			!(
				document.documentElement.classList.contains("is-live") &&
				find("main h2")
			)
		)
			return false;
		if (
			query.get("search") &&
			find("#find-input")?.value !== query.get("search")
		)
			return false;
		if (query.get("dialog") === "about" && !find("#about")?.open) return false;
		const words = readJson("sunset-words");
		if (!matchesSunsetDial(words)) return false;
		if (fragment) {
			const entries = [
				...document.querySelectorAll(
					"main .row:has(.row-knob[aria-expanded=true])",
				),
			];
			return (
				entries.length === 1 &&
				entries[0].id === (words.anchors[fragment] ?? fragment) &&
				location.hash === url.hash
			);
		}
		return true;
	};
	const readers = {
		cloudforest: reachedForest,
		cloudballoon: reachedBalloon,
		cloudsoup: reachedSoup,
		cloudsunset: reachedSunset,
	};
	if (!Object.hasOwn(readers, product))
		throw new Error(`No screen expectation for ${product}`);
	return readers[product]();
};
