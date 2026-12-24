// A table slot lies inside the table; on a desktop the whole table is one screen, on a phone the first screen holds the
// title, the tools, the centre and the acting seat, and the waiting seats and creatures follow below it. Where the centre is a board of
// cards longer than the screen (Flash's twenty cards on a phone), the first screen holds the title, the tools and the top of the board, the
// rest of the page follows below it, and a card is a target where the screen holds it.
// biome-ignore lint/complexity/useMaxParams: serialized into the page by addressPage.read, which passes function arguments positionally and drops functions inside objects
const measureTableSlots = (
	target,
	handTarget,
	cornerInset,
	rounding,
	isWholeTableInScreen,
	isBoardLongerThanScreen,
	readEllipsis,
) => {
	const table = document.querySelector("#table");
	const box = (element) => element.getBoundingClientRect();
	const visible = (element) =>
		element.checkVisibility({ visibilityProperty: true });
	const bar = document.querySelector(".fam").getBoundingClientRect();
	// The middle is its objects (the deck, the pile, the lantern with its clock, the pile's rule line and a game's board), not the layer that holds
	// them, and a hand is its cards as well as its lane: a card of a hand lying over the deck, the pile or the lantern is an overlap, as a plate
	// over a card is (the cards of one hand overlap by design and are not read against one another). A narrow table's hand is a row that scrolls, whose
	// cards out of sight lie outside the table by design, so its cards are read on the wide table only.
	const stencil =
		"#table :is(.title,.tools,.heap .deck,.heap .pile,.heap .timer,.heap .rule,.centre > .game-panel,.plate,.hand,.earned-cards,.critter)";
	const isWideTable =
		getComputedStyle(document.querySelector("#table .centre")).position ===
		"absolute";
	// a card of a row that scrolls, out of sight beyond its lane, is not on the table
	const isInSight = (element) => {
		const hand = element.closest(".hand[data-hand-scroll]");
		if (!(hand && element.matches(".card"))) return true;
		const card = box(element),
			lane = box(hand);
		return (
			card.left >= lane.left - rounding && card.right <= lane.right + rounding
		);
	};
	const slots = [
		...document.querySelectorAll(
			stencil + (isWideTable ? ", #table .hand li .card" : ""),
		),
	]
		.filter(visible)
		.filter(isInSight);
	const name = (element) =>
		element.className + (element.closest(".seat")?.dataset.seat ?? "");
	const tableBox = box(table);
	const isInFirstScreen = (element) =>
		isWholeTableInScreen ||
		element.matches(".title,.tools") ||
		(!isBoardLongerThanScreen && element.closest(".centre,.seat.is-turn"));
	const clipped = slots.flatMap((element) => {
		const bounds = box(element);
		const bottom = isInFirstScreen(element) ? innerHeight : tableBox.bottom;
		return bounds.left < tableBox.left - rounding ||
			bounds.right > tableBox.right + rounding ||
			bounds.top < bar.bottom - rounding ||
			bounds.bottom > bottom + rounding
			? [{ name: name(element), box: bounds.toJSON(), bottom }]
			: [];
	});
	const hitPoints = (bounds) => {
		const x = bounds.left + bounds.width / 2,
			y = bounds.top + bounds.height / 2;
		const left = bounds.left + cornerInset,
			right = bounds.right - cornerInset,
			top = bounds.top + cornerInset,
			bottom = bounds.bottom - cornerInset;
		return [
			[x, y],
			[left, top],
			[right, top],
			[left, bottom],
			[right, bottom],
		];
	};
	const isTextCut = (plate) => {
		const control = plate.querySelector(".hand-toggle");
		const controlBox = control && visible(control) ? box(control) : null;
		const slot = box(plate);
		return [...plate.querySelectorAll(".who b,.stand .score-pair,.hand-count")]
			.filter(visible)
			.some((text) => {
				const range = document.createRange();
				range.selectNodeContents(text);
				const ellipsis = readEllipsis(text);
				const [first, ...rest] = ellipsis?.name
					? [box(text)]
					: range.getClientRects();
				return (
					!first ||
					[first, ...rest].some(
						(line) =>
							line.left < slot.left - rounding ||
							line.right > slot.right + rounding ||
							(text.matches(".who b") &&
								Math.abs(line.top - first.top) > rounding) ||
							(controlBox &&
								Math.min(line.right, controlBox.right) >
									Math.max(line.left, controlBox.left) &&
								Math.min(line.bottom, controlBox.bottom) >
									Math.max(line.top, controlBox.top)),
					)
				);
			});
	};
	const cut = slots
		.filter((element) => element.matches(".plate") && isTextCut(element))
		.map(name);
	const isInside = (inner, outer) =>
		inner.left >= outer.left - rounding &&
		inner.right <= outer.right + rounding &&
		inner.top >= outer.top - rounding &&
		inner.bottom <= outer.bottom + rounding;
	const linesOf = (element) => {
		const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		const lines = [];
		for (let node = texts.nextNode(); node; node = texts.nextNode()) {
			const text = node.parentElement;
			const style = getComputedStyle(text);
			if (
				!node.data.trim() ||
				text.closest("svg") ||
				!visible(text) ||
				style.clipPath === "inset(50%)"
			)
				continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const fragments = [...range.getClientRects()];
			if (
				text.matches(".caption-text") &&
				style.overflow === "hidden" &&
				(Number(style.webkitLineClamp) > 0 || readEllipsis(text)?.name)
			) {
				const bounds = box(text);
				lines.push(
					...fragments
						.filter((fragment) => fragment.bottom <= bounds.bottom + rounding)
						.map((fragment) =>
							style.textOverflow === "ellipsis"
								? {
										left: Math.max(fragment.left, bounds.left),
										right: Math.min(fragment.right, bounds.right),
										top: fragment.top,
										bottom: fragment.bottom,
									}
								: fragment,
						),
				);
			} else lines.push(...fragments);
		}
		return lines;
	};
	const isCardCut = (card) => {
		const field = box(card.querySelector(".field"));
		const fieldLabel = card.querySelector(".field > :not(svg)");
		if (
			fieldLabel &&
			!linesOf(fieldLabel).every((line) => isInside(line, field))
		)
			return true;
		const caption = card.querySelector(".caption");
		if (!(caption && visible(caption))) return false;
		const captionBox = box(caption);
		const icon = caption.querySelector(".icon-backing");
		return (
			(Math.min(field.right, captionBox.right) >
				Math.max(field.left, captionBox.left) &&
				Math.min(field.bottom, captionBox.bottom) >
					Math.max(field.top, captionBox.top)) ||
			!linesOf(caption).every((line) => isInside(line, captionBox)) ||
			(Boolean(icon) && !(visible(icon) && isInside(box(icon), captionBox)))
		);
	};
	// a waiting hand's cards are tilted and scaled, which turns every inner rectangle into the box that holds it: a card's rows are read upright
	const tilted = [...table.querySelectorAll(".hand > li")].filter(
		(li) =>
			getComputedStyle(li).rotate !== "none" ||
			getComputedStyle(li).scale !== "none",
	);
	for (const li of tilted) {
		li.style.transition = "none";
		li.style.rotate = "none";
		li.style.scale = "none";
	}
	const cardsCut = [...table.querySelectorAll(".hand .card,.pile .card")]
		.filter((card) => visible(card) && isCardCut(card))
		.map((card) => card.dataset.id);
	for (const li of tilted) {
		li.style.removeProperty("transition");
		li.style.removeProperty("rotate");
		li.style.removeProperty("scale");
	}
	const opacityOf = (element) => {
		let product = 1;
		for (let node = element; node && node !== table; node = node.parentElement)
			product *= Number(getComputedStyle(node).opacity);
		return product;
	};
	const seeThrough = slots
		.filter(
			(element) =>
				element.matches(".plate,.hand,.earned-cards") && opacityOf(element) < 1,
		)
		.map(name);
	const isPartOfOther = (first, second) =>
		first.contains(second) ||
		second.contains(first) ||
		(Boolean(first.closest(".hand")) &&
			first.closest(".hand") === second.closest(".hand"));
	const overlaps = slots.flatMap((first, index) =>
		slots.slice(index + 1).flatMap((second) => {
			if (isPartOfOther(first, second)) return [];
			const a = box(first),
				b = box(second);
			return Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
				Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)
				? [[name(first), name(second)]]
				: [];
		}),
	);
	const hand = table.querySelector(".seat.is-turn .hand");
	const controls = hand
		? [...hand.querySelectorAll("button:has([data-playable])")]
		: [];
	const scroll = hand?.scrollLeft;
	const pageTop = window.scrollY;
	const misses = controls.flatMap((control, index) => {
		const slot = box(hand);
		control.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: "instant",
		});
		const before = box(control);
		hand.scrollTo({
			left:
				hand.scrollLeft +
				before.left -
				slot.left -
				(slot.width - before.width) / 2,
			behavior: "instant",
		});
		const bounds = box(control);
		const left = Math.max(bounds.left, slot.left, 0),
			top = Math.max(bounds.top, slot.top, bar.bottom);
		// an open row's cards overlap by a small step, each over the one before it: a press lands on the part of a card in sight, which ends where the next begins
		const nextCard = control
			.closest("li")
			?.nextElementSibling?.querySelector(".card");
		const right = Math.min(
			bounds.right,
			nextCard ? box(nextCard).left : Infinity,
			slot.left + hand.clientWidth,
			innerWidth,
		);
		const bottom = Math.min(
			bounds.bottom,
			slot.top + hand.clientHeight,
			innerHeight,
		);
		if (right - left < handTarget - rounding || bottom - top < target)
			return [{ index, width: right - left, height: bottom - top }];
		const x = (left + right) / 2,
			y = (top + bottom) / 2,
			inset = handTarget / 2 - 1;
		const points = [
			[x, y],
			[x - inset, y - inset],
			[x + inset, y - inset],
			[x - inset, y + inset],
			[x + inset, y + inset],
		];
		const covered = points.filter(
			([pointX, pointY]) =>
				!control.contains(document.elementFromPoint(pointX, pointY)),
		);
		return covered.length ? [{ index, covered }] : [];
	});
	if (hand) hand.scrollLeft = scroll;
	window.scrollTo({ top: pageTop, behavior: "instant" });
	const centreTargets = [
		...table.querySelectorAll(".centre button,.tools :is(button,a[href])"),
	].filter(
		(button) =>
			visible(button) &&
			!button.disabled &&
			(!isBoardLongerThanScreen || box(button).bottom <= innerHeight),
	);
	const cardPoints = (bounds) => {
		const x = bounds.left + bounds.width / 2,
			y = bounds.top + bounds.height / 2,
			inset = target / 2 - 1;
		return [
			[x, y],
			[x - inset, y - inset],
			[x + inset, y - inset],
			[x - inset, y + inset],
			[x + inset, y + inset],
		];
	};
	const blocked = centreTargets
		.filter((control) => {
			const bounds = box(control);
			return (
				Math.min(bounds.width, bounds.height) < target ||
				!(
					control.matches(".pick") ? cardPoints(bounds) : hitPoints(bounds)
				).every(([px, py]) =>
					control.contains(document.elementFromPoint(px, py)),
				)
			);
		})
		.map((control) => control.id || control.dataset.move);
	return {
		clipped,
		overlaps,
		misses,
		blocked,
		cut,
		cardsCut,
		seeThrough,
		cards: controls.length,
		faces: hand?.children.length ?? 0,
		plates: slots.filter((node) => node.matches(".plate")).length,
		centre: slots.some((node) =>
			node.matches(".heap .deck,.heap .timer,.centre > .game-panel"),
		),
		current: table.querySelectorAll(".seat[aria-current=true]").length,
		flights: table.querySelectorAll(".dealing-card").length,
		horizontal: document.documentElement.scrollWidth - innerWidth,
	};
};

export { measureTableSlots };
