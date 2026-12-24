// Setup offers every configured seat count and height with a selected area.
import {
	listCollectIcons,
	buildCollectOpeningSupply,
} from "./collect-opening-supply.mjs";
import { GAME } from "../consts/game-vocabulary.mjs";

export const COLLECT_NO_LIST = "collect-list-undersupplied";

export const isOfferReady = (_rule, offer) =>
	Boolean(offer && !offer.reasons.length);

export function findDefaultOfferCount(rule, offer) {
	if (rule.listKits)
		return offer.counts.includes(rule.defaultListEntries)
			? rule.defaultListEntries
			: offer.counts.at(-1);
	return rule.heights
		? offer.counts[Math.floor(offer.counts.length / 2)]
		: undefined;
}

export function findSeatRange(seats) {
	const counts = seats.filter(Number.isInteger);
	return { minimum: Math.min(...counts), maximum: Math.max(...counts) };
}

export function buildCatalogueOffer(rule) {
	if (!Object.values(GAME).includes(rule.id))
		throw new Error("Unknown offer game " + rule.id);
	return { capable: rule.enabled, enabled: rule.enabled, reasons: [] };
}

export function resolveSelectedOffer({
	rule,
	cards,
	seats,
	areas,
	services,
	histories = {},
}) {
	const populated = [...new Set(cards.map((card) => card.area))];
	const selection = areas ?? populated;
	const pool = cards.filter((card) => selection.includes(card.area));
	const shouldRestart =
		pool.length > 0 &&
		pool.every((card) => (histories[card.area] ?? []).includes(card.id));
	const menu = rule.listKits
		? rule.listKits.map(({ services }) => services)
		: rule.heights;
	let counts = menu ?? [];
	if (rule.listKits) {
		const icons = listCollectIcons(pool);
		counts = counts.filter((entries) => {
			const supply = buildCollectOpeningSupply({ icons, seats, entries, rule });
			return supply && !supply.needsMoreSpares;
		});
	}
	const reason = findOfferRefusal({
		rule,
		seats,
		selection,
		pool,
		counts,
		services,
	});
	return {
		areas: selection,
		seats,
		pool,
		reasons: reason ? [{ code: reason }] : [],
		restart: shouldRestart,
		counts,
		...(menu && { menu }),
	};
}

export function formatSeatName(value, limit) {
	return [...value.trim()].slice(0, limit).join("");
}

export function readStoredTableSettings(table) {
	return table &&
		!Array.isArray(table) &&
		typeof table.game === "string" &&
		Array.isArray(table.seats) &&
		table.seats.every(
			(seat) =>
				seat &&
				typeof seat.id === "string" &&
				Array.isArray(seat.slots) &&
				seat.slots.every(Number.isSafeInteger) &&
				Array.isArray(seat.animals) &&
				seat.animals.every((animal) => typeof animal === "string") &&
				seat.slots.length === seat.animals.length,
		) &&
		Array.isArray(table.areas) &&
		table.areas.every((area) => typeof area === "string") &&
		typeof table.way === "string" &&
		Number.isFinite(table.answerSeconds) &&
		(table.decks === undefined || Number.isSafeInteger(table.decks)) &&
		(table.game === GAME.ladder
			? Number.isSafeInteger(table.height) &&
				typeof table.captionShown === "boolean"
			: table.game === GAME.lastCard || table.game === GAME.flash
				? typeof table.captionShown === "boolean"
				: table.game === GAME.collect &&
					(table.services === undefined ||
						Number.isSafeInteger(table.services)) &&
					!Object.hasOwn(table, "length") &&
					!Object.hasOwn(table, "captionShown"))
		? table
		: null;
}

export function buildOpeningSettings({ game, rule, areas, offer, shared }) {
	if (game !== rule.id) throw new Error("Unknown settings game " + game);
	const value = findDefaultOfferCount(rule, offer);
	return {
		game,
		areas: [...areas],
		way: rule.ways[0],
		answerSeconds: shared.timer.chosen,
		...(rule.deckChoices && { decks: rule.deckRebuildLimit }),
		...(rule.listKits && { services: rule.defaultListEntries }),
		...(game === GAME.ladder
			? { height: value ?? null, captionShown: rule.captionShown }
			: game === GAME.lastCard || game === GAME.flash
				? { captionShown: rule.captionShown }
				: {}),
	};
}

function findOfferRefusal({ rule, seats, selection, pool, counts, services }) {
	if (!rule.enabled) return "owner-disabled";
	if (!rule.seats.includes(seats)) return "unsupported-seats";
	if (!selection.length) return "empty-selection";
	if (!pool.length) return "empty-question-pool";
	if (rule.listKits && !counts.length) return COLLECT_NO_LIST;
	if (rule.listKits && services !== undefined && !counts.includes(services))
		return "collect-list-too-long";
	return null;
}
