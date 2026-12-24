// Setup offers every configured seat count and height with a selected area.

import { GAME } from "../consts/game-vocabulary.mjs";
import {
	buildCollectOpeningSupply,
	listCollectIcons,
} from "./collect-opening-supply.mjs";
import { selectGameSettingsFields } from "./game-settings-fields.mjs";

const COLLECT_LIST_UNDERSUPPLIED = "collect-list-undersupplied";

const findOfferRefusal = ({
	rule,
	seats,
	selection,
	pool,
	counts,
	services,
}) => {
	if (!rule.enabled) return "owner-disabled";
	if (!rule.seats.includes(seats)) return "unsupported-seats";
	if (!selection.length) return "empty-selection";
	if (!pool.length) return "empty-question-pool";
	if (rule.listKits && !counts.length) return COLLECT_LIST_UNDERSUPPLIED;
	if (rule.listKits && services !== undefined && !counts.includes(services))
		return "collect-list-too-long";
	return null;
};

export const isOfferReady = (offer) => Boolean(offer && !offer.reasons.length);

export const findDefaultOfferCount = (rule, offer) => {
	if (rule.listKits)
		return offer.counts.includes(rule.defaultListEntries)
			? rule.defaultListEntries
			: offer.counts.at(-1);
	return rule.heights
		? offer.counts[Math.floor(offer.counts.length / 2)]
		: undefined;
};

export const findSeatRange = (seats) => {
	const counts = seats.filter(Number.isInteger);
	return { minimum: Math.min(...counts), maximum: Math.max(...counts) };
};

export const buildCatalogueOffer = (rule) => {
	if (!Object.values(GAME).includes(rule.id))
		throw new Error(`Unknown offer game ${rule.id}`);
	return { enabled: rule.enabled, reasons: [] };
};

export const resolveSelectedOffer = ({
	rule,
	cards,
	seats,
	areas,
	services,
	histories = {},
}) => {
	const populated = [...new Set(cards.map((card) => card.area))];
	const selection = areas ?? populated;
	const pool = cards.filter((card) => selection.includes(card.area));
	const shouldRestart =
		pool.length > 0 &&
		pool.every((card) => (histories[card.area] ?? []).includes(card.id));
	const menu = rule.listKits
		? rule.listKits.map(({ services: kitSize }) => kitSize)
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
};

export const buildOpeningSettings = ({ game, rule, areas, offer, shared }) => {
	const value = findDefaultOfferCount(rule, offer);
	return {
		game,
		areas: [...areas],
		way: rule.ways[0],
		answerSeconds: shared.timer.chosen,
		...(rule.deckChoices && { decks: rule.deckCount }),
		...selectGameSettingsFields(game, {
			...(rule.listKits && { services: rule.defaultListEntries }),
			height: value ?? null,
			captionShown: rule.captionShown,
		}),
	};
};
