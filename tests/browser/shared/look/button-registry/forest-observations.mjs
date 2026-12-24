// Read the painted rules and sample each opening flight from source to destination.
export const observeRules = () => {
	const reading = document.querySelector("#rules .rules-body");
	const box = (node) => node.getBoundingClientRect();
	const transparent = "rgba(0, 0, 0, 0)";
	const painted = (node, pseudo) => {
		const style = getComputedStyle(node, pseudo);
		return (
			style.backgroundColor !== transparent || style.backgroundImage !== "none"
		);
	};
	const pictureRows = [...reading.querySelectorAll("li")].map((row) => {
		const picture = row.querySelector(".rule-picture");
		const drawing = picture?.firstElementChild;
		const pictured = Boolean(drawing && !drawing.matches(".rule-dot"));
		const pictures = pictured ? [...picture.children] : [];
		return {
			words: row.querySelector(".rule-copy").textContent.trim(),
			pictured,
			bullet:
				getComputedStyle(row).display.includes("list-item") &&
				getComputedStyle(row).listStyleType !== "none" &&
				!["none", '""', "''"].includes(
					getComputedStyle(row, "::marker").content,
				),
			lineHeight: parseFloat(getComputedStyle(row).lineHeight),
			height: pictured
				? Math.max(...pictures.map((node) => box(node).height))
				: 0,
		};
	});
	const faces = [...reading.querySelectorAll(".rule-picture .card")].map(
		(card) => {
			const rank = card.querySelector(".rank");
			const suit =
				card.querySelector(".sign") ??
				card.querySelector('.effect-sign[data-effect="joker"]');
			const art = card.querySelector(".art");
			const visibleDrawing = (node) =>
				node &&
				box(node).width > 1 &&
				box(node).height > 1 &&
				(!node.querySelector("use") ||
					document.getElementById(
						node.querySelector("use").getAttribute("href").slice(1),
					));
			return {
				kind: card.dataset.kind,
				face:
					painted(card) &&
					painted(card.querySelector(".field")) &&
					painted(card.querySelector(".corner")),
				index: Boolean(
					rank?.textContent.trim() &&
						visibleDrawing(rank) &&
						getComputedStyle(rank).clipPath === "none" &&
						visibleDrawing(suit),
				),
				art: Boolean(visibleDrawing(art)),
			};
		},
	);
	const decks = [...reading.querySelectorAll(".rule-deck-example")].map(
		(deck) => {
			const backs = [...deck.querySelectorAll(".card-back")];
			return {
				backs: backs.length,
				painted: backs.every(
					(back) =>
						painted(back) &&
						painted(back, "::before") &&
						painted(back, "::after"),
				),
				layered:
					backs.length < 2 ||
					backs
						.slice(1)
						.every(
							(back, index) =>
								box(back).left > box(backs[index]).left &&
								box(back).left < box(backs[index]).right,
						),
			};
		},
	);
	const shadows = [
		...reading.querySelectorAll(".rule-picture, .rule-picture *"),
	].filter((node) =>
		[null, "::before", "::after"].some((pseudo) => {
			const style = getComputedStyle(node, pseudo);
			return (
				(!pseudo || style.content !== "none") &&
				(style.boxShadow !== "none" || /drop-shadow/.test(style.filter))
			);
		}),
	).length;
	const plates = [
		...reading.querySelectorAll(
			".rule-picture, .rule-deck-example, .rule-levels",
		),
	].filter((node) =>
		[null, "::before", "::after"].some((pseudo) => painted(node, pseudo)),
	).length;
	return { faces, decks, rows: pictureRows, plates, shadows };
};

export const watchDeal = ({ plant, seed }) => {
	crypto.getRandomValues = (values) => values.fill(seed);
	const table = document.querySelector("#table");
	const rect = (element) => element.getBoundingClientRect().toJSON();
	const center = ({ x, y, width, height }) => ({
		x: x + width / 2,
		y: y + height / 2,
	});
	const animations = [];
	const animate = Element.prototype.animate;
	Element.prototype.animate = {
		animate(frames, timing) {
			if (!this.matches(".dealing-card"))
				return animate.call(this, frames, timing);
			if (plant && animations.length === 0) this.style.left = "0px";
			const id = this.firstElementChild.dataset.id;
			const row = [
				...table.querySelectorAll(".seat:not([hidden]) .hand > li"),
			].find((li) => li.dataset.card === id);
			const hand = row?.parentElement;
			const seat = hand?.closest(".seat");
			const target = hand?.checkVisibility()
				? hand
				: seat?.querySelector(".hand-toggle");
			const deck = table.querySelector(".deck .stack");
			const flight = {
				id,
				seat: seat?.dataset.seat,
				side: seat?.dataset.place ?? seat?.dataset.at,
				origin: rect(deck),
				target: target ? rect(target) : null,
				end: center(rect(this)),
				timing,
				path: [],
			};
			animations.push(flight);
			const motion = animate.call(this, frames, timing);
			const sample = () => {
				if (motion.currentTime === null) return;
				const point = center(rect(motion.effect.target));
				flight.path.push({ time: motion.currentTime - timing.delay, ...point });
			};
			const track = () => {
				if (motion.playState === "finished" || motion.playState === "idle")
					return;
				sample();
				requestAnimationFrame(track);
			};
			requestAnimationFrame(track);
			return motion;
		},
	}.animate;
	window.openingDeal = () => {
		if (!animations.length || table.hasAttribute("data-opening-deal"))
			return null;
		Element.prototype.animate = animate;
		const hands = [...table.querySelectorAll(".seat:not([hidden])")].map(
			(seat) => ({
				seat: seat.dataset.seat,
				side: seat.dataset.place ?? seat.dataset.at,
				cards: [...seat.querySelectorAll(".hand > li")].map(
					(row) => row.dataset.card,
				),
			}),
		);
		return { hands, flights: animations };
	};
	return true;
};
