// Setup offers every configured seat count and height with a selected area.
import {
	listCollectIcons,
	buildCollectOpeningSupply,
} from "./games/collect-supply.mjs";
import { GAME_FLASH, GAME_LADDER, ANSWERS_ALOUD } from "./game-vocabulary.mjs";

export const GAME_LAST_CARD = "last-card";
export const GAME = Object.freeze({
	lastCard: GAME_LAST_CARD,
	collect: "collect",
	ladder: GAME_LADDER,
	flash: GAME_FLASH,
});
export const COLLECT_NO_LIST = "collect-list-undersupplied";
export const SPOKEN_WAY = ANSWERS_ALOUD;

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

export function selectedOffer({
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
	const reason = !rule.enabled
		? "owner-disabled"
		: !rule.seats.includes(seats)
			? "unsupported-seats"
			: !selection.length
				? "empty-selection"
				: !pool.length
					? "empty-question-pool"
					: rule.listKits && !counts.length
						? COLLECT_NO_LIST
						: rule.listKits &&
								services !== undefined &&
								!counts.includes(services)
							? "collect-list-too-long"
							: null;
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
