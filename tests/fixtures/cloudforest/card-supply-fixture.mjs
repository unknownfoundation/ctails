// Seats, settings and play helpers that the card supply tests share.
import { card } from "./table-fixtures.mjs";

export const FOUR_SEATS = 4;

export const FIXED_SEED = 17;

export const BILLING_QUESTIONS = 29;

export const BAND_COUNT = 4;

export const BILLING_SERVICES = 4;

export const CHECKPOINT_BYTE_LIMIT = 65536;

export const fiveQuestions = ["low", "middle", "court", "low", "middle"].map(
	(band, index) =>
		card(String(index), {
			band,
			service: `service-${index}`,
			hasServiceIcon: true,
		}),
);

// Checking supply through long play includes the explicit deck move.
// These runs prove that the supply never runs dry over many passes; the deck limit, which ends a game on purpose,
// is lifted so it does not end them first.
export const UNBOUNDED_DECKS = {
	deckRebuildLimit: 1_000_000,
	deckChoices: [1_000_000],
};

export function drawUntilPlayable(position) {
	let refilled = false;
	while (position.actions("draw").length) {
		position.act("draw");
		refilled ||= position.events.some((event) => event.type === "rebuilt");
	}
	return refilled;
}
