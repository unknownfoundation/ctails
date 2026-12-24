import { registry as readSiteRegistry } from "../../../scripts/shared/testing/roots.mjs";
import { part, views } from "../../support/cloudforest/built-board.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	resolveSelectedOffer,
	isOfferReady,
} from "../../../src/cloudforest/engine/offer.mjs";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { endReviews } from "../../../src/cloudforest/build/review-states/end-reviews.mjs";
import { isReviewAddressMode } from "../../../src/shared/build/review-addresses.mjs";

const checkPausedAwayBackSleptIncludes = ({
	state,
	t,
	row,
	engine,
	view,
	controls,
	viewMarkup,
}) => {
	if (["paused", "away", "back", "slept"].includes(state)) {
		assert.ok(t.covers.includes({ away: "away" }[state] ?? "pause"), row.state);
		assert.ok(t.question, row.state);
	} else if (state) {
		const cycleStates = {
			// Ladder's seat draws one card a press, so its must-take is a legal draw; the other games owe one
			"must-take": () =>
				t.ladder
					? engine.listLegalActions(t).some((a) => a.type === "draw")
					: t.phase === "owing" && t.askedThisTurn,
			"no-deck": () => t.phase === "choose" && t.zones.deck.length === 0,
			shuffle: () => t.rebuilds > 0 && t.zones.deck.length > 0,
			"last-deck": () =>
				t.rules.game.deckRebuildLimit - t.rebuilds === 1 &&
				t.zones.deck.length > 0,
			"round-finishing": () => t.finishingRound?.toPlay[0] === t.turnSeat,
		};
		if (cycleStates[state]) assert.ok(cycleStates[state](), row.state);
		const equivalent = cycleStates[state]
			? t.phase
			: ({
					signal30: "question",
					deck: "question",
					"deck-right": "right",
					"board-two": "pick",
					exchanged: "ready",
				}[state] ?? state);
		assert.equal(view.state, equivalent, row.state);
	}
	for (const move of controls(viewMarkup(view)))
		assert.ok(
			engine
				.listLegalActions(t)
				.some((a) => JSON.stringify(a) === JSON.stringify(move)),
		);
};

const registerNamesServiceAwsTopicSourceCases = ({
	game,
	cards,
	tableFor,
	draw,
	viewMarkup,
}) => {
	it(`${game.id} names the service and each AWS topic in its source links`, () => {
		const group = part(`review-${game.id}`),
			deck = cards;
		const engine = tableFor(game, deck);
		const state = { collect: "right", ladder: "up", flash: "shown" }[game.id];
		const refs = group.positions[`game=${game.id}&state=${state}`];
		const table = Object.fromEntries(
			Object.entries(refs).map(([k, i]) => [k, group.fields[k][i]]),
		);
		const view = draw({
			table,
			engine,
			deck,
			detail: {
				state,
				drawing: group.drawing,
			},
		});
		const links = [...listMarkupNodes(parseHtml(viewMarkup(view)))].filter(
			(n) => n.name === "a" && n.attributes.target === "_blank",
		);
		const webSearches = links.filter((node) =>
			Object.hasOwn(node.attributes, "data-web-search"),
		);
		assert.deepEqual(webSearches, table.question.judged ? [links.at(-1)] : []);
		const anchors = links.filter(
			(node) => !Object.hasOwn(node.attributes, "data-web-search"),
		);
		const { page } = deck.find((c) => c.id === table.question.id);
		assert.ok(page.soup.length);
		assert.deepEqual(
			anchors.map((n) => n.attributes.href),
			[page.soup[0], ...page.sources],
		);
		for (const link of anchors) {
			const label = [...listMarkupNodes(link)]
				.filter((n) => n.type === "text")
				.map((n) => n.text)
				.join("");
			if (page.soup.includes(link.attributes.href))
				assert.equal(label, "Cloud Soup");
			else assert.equal(label, "AWS page");
		}
	});
};

const registerOpensRegisteredReviewShippedCheckpointCases = ({
	game,
	cards,
	tableFor,
	draw,
	controls,
	viewMarkup,
}) => {
	it(`${game.id} opens every registered review from its shipped checkpoint`, () => {
		const gallery = part(`review-${game.id}`),
			deck = cards,
			engine = tableFor(game, deck);
		// the build registers the page's states and, on a review build, every end of the matrix (build.mjs)
		const ends = endReviews
			.filter((row) => row.game === game.id)
			.map(({ state }) => ({ page: "cloudforest/index.html", state }));
		const rows = [
			...readSiteRegistry("cloudforest").states,
			...(isReviewAddressMode(process.env) ? ends : []),
		].filter((row) => {
			const q = new URLSearchParams(row.state);
			return (
				row.page.endsWith("/index.html") &&
				q.get("game") === game.id &&
				!q.has("step") &&
				(q.has("state") || ["rules", "end"].includes(q.get("screen")))
			);
		});
		// an end the page's list names and the matrix names again is one position
		const keys = new Set(
			rows.map((row) => {
				const q = new URLSearchParams(row.state);
				q.sort();
				return q.toString();
			}),
		);
		assert.equal(keys.size, Object.keys(gallery.positions).length);
		for (const row of rows) {
			const q = new URLSearchParams(row.state);
			q.sort();
			const refs = gallery.positions[q.toString()];
			const t = Object.fromEntries(
				Object.entries(refs).map(([k, index]) => [k, gallery.fields[k][index]]),
			);
			if (q.get("screen") === "end") {
				assert.ok(t.report, row.state);
				continue;
			}
			assert.ok(engine.isCheckpointValid(t), row.state);
			const state = q.get("state"),
				view = draw({
					table: t,
					engine,
					deck,
					detail: { state, drawing: gallery.drawing },
				});
			checkPausedAwayBackSleptIncludes({
				state,
				t,
				row,
				engine,
				view,
				controls,
				viewMarkup,
			});
		}
	});
};

export const registerBoardCompletionCases = ({
	cards,
	tableFor,
	draw,
	viewMarkup,
	controls,
	areas,
}) => {
	for (const game of [collect, ladder, flash]) {
		registerNamesServiceAwsTopicSourceCases({
			game,
			cards,
			tableFor,
			draw,
			viewMarkup,
		});
		registerOpensRegisteredReviewShippedCheckpointCases({
			game,
			cards,
			tableFor,
			draw,
			controls,
			viewMarkup,
		});
	}

	it("all four rules can offer a table without an offline measurement", () => {
		for (const game of [lastCardGame, ladder, collect, flash]) {
			const rule = ruleBook.games[game.id],
				seats = rule.seats[0];
			const offer = resolveSelectedOffer({
				rule,
				game,
				cards,
				areas,
				seats,
				answerSeconds: ruleBook.shared.timer.chosen,
			});
			assert.equal(isOfferReady(rule, offer), true, game.id);
		}
		assert.equal(Object.hasOwn(views, "offerModel"), false);
	});
};
