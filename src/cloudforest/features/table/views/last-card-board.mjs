// The verdict describes the penalty or the effect the actor can carry out.
import {
	LAST_CARD_NUMBER,
	questionCardEffect,
} from "../../../engine/games/last-card-effect.mjs";

export function lastCardBoard({ t, activeQuestion, result, words, question }) {
	if (!activeQuestion) return { state: t.phase, html: "" };
	let effect = "";
	if (result) {
		const pending = questionCardEffect(t, result.outcome);
		const losesEffect =
			pending?.kind === "penalty" &&
			t.cardPlaces[activeQuestion.placeId].kind !== LAST_CARD_NUMBER;
		const key =
			pending && !["penalty", "king"].includes(pending.kind)
				? "card.effect." + pending.kind
				: null;
		effect =
			(result.outcome === "late"
				? '<p class="late-rule">' + words("verdict.lateRule") + "</p>"
				: "") +
			(losesEffect
				? '<p class="effect" data-label="verdict.specialMiss">' +
					words("verdict.specialMiss") +
					"</p>"
				: "") +
			(key
				? '<p class="effect">' +
					words(key, { count: pending.count }, pending.count) +
					"</p>"
				: "");
	}
	return {
		state:
			result?.outcome ??
			(activeQuestion.revealed
				? "shown"
				: activeQuestion.picks.length
					? "picked"
					: "played"),
		html: "",
		question: question({ effect }),
	};
}
