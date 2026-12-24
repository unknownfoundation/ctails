export const readHands = () => {
	return [...document.querySelectorAll(".seat:not([hidden])")].map((seat) => ({
		seat: seat.dataset.seat,
		inTurn: seat.classList.contains("is-turn"),
		cards: [...seat.querySelectorAll(".hand li[data-card]")].map((slot) => {
			const card = slot.querySelector(".card");
			return {
				id: slot.dataset.card,
				suit: card.dataset.suit,
				face: card.textContent.trim(),
			};
		}),
	}));
};
