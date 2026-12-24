export const findSlotPass = ({ board, size, slot, capacity }) => {
	return Math.floor((board * size + slot) / capacity);
};

export const findFlashQuestionForSlot = ({
	board,
	questions,
	capacity,
	slot,
	used,
	card,
}) => {
	const place = card(questions[slot]);
	const pass = findSlotPass({ board, size: questions.length, slot, capacity });
	return (
		questions.find((id, index) => {
			if (
				used.has(id) ||
				findSlotPass({
					board,
					size: questions.length,
					slot: index,
					capacity,
				}) !== pass
			)
				return false;
			const question = card(id);
			return (
				question.area === place.area &&
				question.band === place.band &&
				question.kind === place.kind
			);
		}) ?? null
	);
};
