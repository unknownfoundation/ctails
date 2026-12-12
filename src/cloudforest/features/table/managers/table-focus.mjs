// After a turn the player can act immediately. A key or pointer movement reveals the focus.
export function focusAfterTableAction(
	t,
	{
		table,
		seat,
		drawButton,
		heading,
		handover,
		action,
		focusTarget,
		pickSelector,
		suitSelector,
		visiblePlayTarget,
		focusPlay,
	},
) {
	const page = table.ownerDocument;
	if (handover || action === "resume") {
		// Collect offers a neighbouring hand and Flash offers the board.
		const picks = [...table.querySelectorAll(pickSelector + ":enabled")].filter(
			visiblePlayTarget,
		);
		const deck = [drawButton].find(visiblePlayTarget);
		const target =
			focusTarget === "deck"
				? deck
				: picks.find(
						(button) =>
							button.closest("[data-card]")?.dataset.card === focusTarget,
					);
		const card = target ?? picks[0] ?? deck;
		if (card) {
			if (!handover) return focusPlay(card);
			const listeners = new AbortController();
			const release = () => {
				card.removeAttribute("data-quiet-focus");
				listeners.abort();
			};
			card.setAttribute("data-quiet-focus", "");
			const options = { capture: true, signal: listeners.signal };
			for (const input of ["keydown", "pointermove", "pointerdown"])
				page.addEventListener(input, release, options);
			card.addEventListener("blur", release, options);
			focusPlay(card);
			return;
		}
	}
	if (
		!action ||
		(page.activeElement !== page.body && visiblePlayTarget(page.activeElement))
	)
		return;
	if (visiblePlayTarget(drawButton)) return focusPlay(drawButton);
	let first;
	if (!t.rules.game.handSize) {
		const panel = table.querySelector(".g-" + t.game);
		if (panel)
			first = [...panel.querySelectorAll("button")].find(visiblePlayTarget);
	} else if (t.phase === "suit") {
		first = [...table.querySelectorAll(suitSelector)].find(visiblePlayTarget);
	} else {
		first = [...seat.querySelectorAll(pickSelector + ":enabled")].find(
			visiblePlayTarget,
		);
	}
	focusPlay(first ?? heading);
}
