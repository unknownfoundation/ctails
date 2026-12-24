import { paintTableSeatCount } from "../../../shared/page-screen.mjs";
import { ANSWERS_INPUT } from "../consts/setup-markup.mjs";

export const paintReviewSeats = ({ table, main, end }, seats) => {
	paintTableSeatCount(main, table, seats);
	if (end) end.dataset.seats = seats;
};

export const paintReviewAnswer = ({ table, dialog, findElement, way }) => {
	table.dataset.answers = way;
	const field = findElement(
		`input[name="${ANSWERS_INPUT}"][value="${way}"]`,
		dialog,
	);
	field.checked = true;
	return field;
};

export const paintReviewAnswerSelection = (field) => {
	field.checked = true;
};

export const paintReviewSeat = ({ dialog, selectElements, name, seats }) => {
	const field = selectElements(`input[name="${name}"]`, dialog).find(
		(input) => input.value === seats && !input.closest("label").hidden,
	);
	if (field) field.checked = true;
};

export const paintNarrowReviewSeat = ({ dialog, findElement, name, seats }) => {
	findElement(`input[name="${name}"][value="${seats}"]`, dialog).checked = true;
};

export const paintReviewName = (field, text) => {
	field.value = text;
	field.setAttribute("data-sample", "");
};

export const paintReviewNameFocus = (holder, focused) => {
	if (focused) holder.classList.add("is-focus");
	else holder.classList.remove("is-focus");
};
