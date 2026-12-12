// The Collect board draws the supplied list and its active question.
import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
// A Collect question names the visible service rather than a separate sample label.

// The question window names the card being asked: its service, or the joker, or an unmarked card, and how hard it asks.
export function renderCollectBoard({
	t: table,
	activeQuestion,
	result,
	word,
	words,
	question,
	serviceName,
}) {
	const { phase } = table;
	if (!activeQuestion) return { state: phase, html: "" };
	const place = table.cardPlaces[activeQuestion.placeId];
	if (!place)
		throw new Error("Collect question has no card: " + activeQuestion.id);
	const difficulty = words("collect.difficulty." + place.type);
	const service =
		place.kind === JOKER_KIND_ID
			? word("card.joker")
			: place.service
				? serviceName(place.service)
				: word("collect.unmarked");
	if (!service)
		throw new Error(
			"Collect question card " +
				place.id +
				" has no service name: " +
				place.service,
		);
	const header =
		'<p class="collect-question-source">' +
		words("collect.visibleSource", { difficulty, service }) +
		"</p>";
	return {
		state: result?.outcome ?? phase,
		html: "",
		question: question({ header }),
	};
}
