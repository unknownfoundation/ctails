// A Collect question names the visible service rather than a separate sample label.
import { COLLECT_JOKER_KIND } from "./collect-face.mjs";

// The question window names the card being asked: its service, or the joker, or an unmarked card, and how hard it asks.
export function renderCollectBoard({
	t: table,
	q: activeQuestion,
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
		place.kind === COLLECT_JOKER_KIND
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
