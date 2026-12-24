export function paintReviewSeats({ table, main, end }, seats) {
	table.dataset.seats = seats;
	main.dataset.seats = seats;
	if (end) end.dataset.seats = seats;
}

export function paintReviewAnswer(table, dialog, $, way) {
	table.dataset.answers = way;
	if (!dialog) return;
	const field = $('input[name="answers"][value="' + way + '"]', dialog);
	if (field) field.checked = true;
	return field;
}

export const checkReviewAnswer = (field) => {
	if (field) field.checked = true;
};

export function checkReviewSeat(dialog, $$, name, seats) {
	const field = $$('input[name="' + name + '"]', dialog).find(
		(input) => input.value === seats && !input.closest("label").hidden,
	);
	if (field) field.checked = true;
}

export function checkNarrowReviewSeat(dialog, $, name, seats) {
	$('input[name="' + name + '"][value="' + seats + '"]', dialog).checked = true;
}

export function paintReviewName(field, text) {
	field.value = text;
	field.setAttribute("data-sample", "");
}
