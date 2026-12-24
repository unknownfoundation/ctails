import {
	CARD,
	CARD_CAPTION,
	LIVE_TABLE_PARTS,
	QUESTION_BODY,
	QUESTION_PANEL,
	SUIT_WINDOW,
	TABLE_OWL_GROUP,
} from "../consts/table-markup.mjs";

export function buildPlayElement(page, tag, cls, text) {
	const element = page.createElement(tag);
	element.className = cls;
	if (text !== undefined) element.textContent = text;
	return element;
}

export const readQuestionScroll = (dialog, $) =>
	$(QUESTION_BODY, dialog).scrollTop;

export const readQuestionBody = (dialog, $) => $(QUESTION_BODY, dialog);

export function paintQuestionScroll(dialog, $, top) {
	$(QUESTION_BODY, dialog).scrollTop = top;
}

export function closeQuestionPanel(dialog) {
	dialog.close();
	dialog.hidden = true;
}

export function showQuestionPanel(dialog) {
	dialog.hidden = false;
	dialog.show();
}

export const readTablePhase = (table) => table.dataset.state;

export function paintTableHold(table, $, $$, { questionOpen, held, suitOpen }) {
	table.toggleAttribute("data-question-open", questionOpen);
	for (const part of $$(".ft,.skip")) part.inert = held;
	for (const part of table.children) {
		const followCue = questionOpen && part.matches(TABLE_OWL_GROUP);
		part.inert = held && !part.matches(LIVE_TABLE_PARTS) && !followCue;
		if (part.matches(SUIT_WINDOW))
			part.toggleAttribute("data-window-open", suitOpen);
		if (part.matches(TABLE_OWL_GROUP)) $("button", part).disabled = held;
	}
}

export function paintQuestionPanel(dialog, $, game, timerMarkup, view) {
	dialog.dataset.game = game;
	dialog.toggleAttribute("data-revealed", view.revealed);
	const panel = $(QUESTION_PANEL, dialog);
	for (const field of ["suit", "band"]) {
		if (view[field] === null) delete panel.dataset[field];
		else panel.dataset[field] = view[field];
	}
	panel.dataset.card = view.card;
	$(".question-context", panel).innerHTML = view.header;
	const timer = $(".question-timer", panel);
	if (view.timed !== Boolean(timer.firstElementChild))
		timer.innerHTML = view.timed ? timerMarkup : "";
	$(".question-content", panel).innerHTML = view.body;
	$(".question-actions", panel).innerHTML = view.actions;
}

export function paintQuestionPortrait(dialog, $, $$, seat) {
	$(".question-portraits", dialog).replaceChildren(
		...(seat ? $$(".portrait", seat).map((el) => el.cloneNode(true)) : []),
	);
}

export function paintQuestionTurn(dialog, $, announcement) {
	const turn = $(".question-turn", dialog);
	if (turn.textContent !== announcement) turn.textContent = announcement;
}

export const isLiftedCard = (row) => row.classList.contains("picked");

export const paintLiftedCard = (row) => row.classList.add("picked");

export const readLiftedCardLabel = (button, $, name) =>
	button.getAttribute("aria-label") ?? name($(CARD, button));

export function paintCardMarkup(container, markup) {
	container.innerHTML = markup;
}

export const clearCardCaption = (container, $) =>
	$(CARD_CAPTION, container)?.remove();
