export const checkForestBoardPresentation = ({
	game,
	state,
	query,
	rect,
	find,
	style,
	alpha,
	all,
	visible,
	box,
	board,
	phone,
	check,
	near,
	centreY,
	seatCount,
	centreX,
}) => {
	const checkSideSeatAlignment = () => {
		if (!phone && seatCount === board.maxSeats) {
			const left = rect('.seat[data-place="left"] .hand');
			const right = rect('.seat[data-place="right"] .hand');
			const bounds = rect("#table");
			const leftPlate = rect('.seat[data-place="left"] .plate'),
				rightPlate = rect('.seat[data-place="right"] .plate');
			const leftEdge = left.left - bounds.left,
				calculateRightEdge = bounds.right - right.right;
			const leftPlateEdge = leftPlate.left - bounds.left,
				rightPlateEdge = bounds.right - rightPlate.right;
			const edges = [
				leftEdge,
				calculateRightEdge,
				leftPlateEdge,
				rightPlateEdge,
			];
			const acting = find(".seat.is-turn").dataset.place;
			const pairedWidths = (turn, waiting) =>
				near(turn, waiting) ||
				(turn > waiting && turn <= waiting * board.turnCardShare + 1);
			const widthsMatch = (() => {
				if (acting === "left") {
					return pairedWidths(left.width, right.width);
				}
				if (acting === "right") {
					return pairedWidths(right.width, left.width);
				}
				return near(left.width, right.width);
			})();
			check(
				"side-seat-alignment",
				edges.every((edge) => edge >= 0) &&
					near(leftEdge, calculateRightEdge) &&
					near(leftPlateEdge, rightPlateEdge) &&
					widthsMatch &&
					near(leftPlate.width, rightPlate.width),
				{ edges, acting, widths: [left.width, right.width] },
			);
		}
	};

	const checkLastCardPresentation = () => {
		// A replaced lost game is a fresh deal, so its hands are not the prepared ones.
		if (
			game === "last-card" &&
			state === "your-turn" &&
			!query.has("turn") &&
			!query.has("notice")
		) {
			const outer = rect(".glow");
			const shade = find(".shade-ground")
				? style(".shade-ground").fill
				: style(".table", "::before").backgroundColor;
			const spot = style(".turn-light");
			const light = [
				outer.width,
				outer.height,
				alpha(style(".glow").backgroundColor),
				alpha(spot.backgroundColor),
				alpha(shade),
			];
			const spotlight = rect(".turn-light");
			const cards = all(".seat.is-turn .hand .card").filter(visible).map(box);
			const hand = rect(".seat.is-turn .hand");
			const handCentre =
				cards.length &&
				(Math.min(...cards.map((card) => card.top)) +
					Math.max(...cards.map((card) => card.bottom))) /
					2;
			const cardHeight = find(".seat.is-turn .hand .card").offsetHeight;
			const { padShare, poolHeightShare } = board.turnLight;
			const spread = 1 + padShare;
			const paintedWidth = phone
				? hand.width
				: Math.max(...cards.map((card) => card.right)) -
					Math.min(...cards.map((card) => card.left));
			const expectedWidth = Math.max(
				paintedWidth * spread,
				(cardHeight * spread) / poolHeightShare,
			);
			check(
				"turn-light-fits-hand",
				cards.length > 1 &&
					Math.abs(spotlight.width - expectedWidth) <= board.tiltReach &&
					near(spotlight.height, spotlight.width * poolHeightShare) &&
					near(centreY(spotlight), handCentre),
				{
					seatCount,
					spot: [spotlight.width, spotlight.height, centreY(spotlight)],
					expectedWidth,
					handCentre,
				},
			);
			check(
				"lantern-and-hand-light",
				light.every(
					(value, index) => Math.abs(value - board.lights[index]) < 0.02,
				),
				light,
			);
			const picks = all(".seat.is-turn .hand .pick");
			const faded = picks.filter(
				(pick) =>
					getComputedStyle(pick.querySelector(".card")).opacity !== "1" ||
					getComputedStyle(pick.querySelector(".card"), "::after").content !==
						"none",
			);
			check(
				"playable-card-appearance",
				picks.some((pick) => pick.matches(":enabled:has([data-playable])")) &&
					!faded.length &&
					picks.every(
						(pick) => pick.disabled === !pick.querySelector("[data-playable]"),
					),
				{ picks: picks.length, faded: faded.length },
			);
			const hedgehog = find(".critter-hedgehog");
			const cloud = hedgehog.querySelector(".hedgehog-cloud");
			const hog = hedgehog.querySelector(".hedgehog-drawing");
			const cloudOffset =
				cloud && hog ? centreX(box(cloud)) - centreX(box(hog)) : null;
			check(
				"hedgehog-cloud-alignment",
				cloudOffset !== null &&
					near(cloudOffset, 0) &&
					!hedgehog.querySelector(".critter-ground") &&
					getComputedStyle(hog).filter.includes("drop-shadow"),
				cloudOffset,
			);
			checkSideSeatAlignment();
			const mark = find(".pile .follow-mark")?.getBoundingClientRect();
			const pile = rect(".pile-stack");
			const left = rect(".deck .deck-left");
			const front = rect(".deck .stack .card-back:nth-child(3)");
			check(
				"stock-count-and-pile-mark",
				!find(".deck .sp-suit") &&
					(!mark ||
						(mark.left >= pile.left &&
							mark.top >= pile.top &&
							mark.right <= pile.right &&
							mark.bottom <= pile.bottom)) &&
					left.left >= front.left &&
					left.right <= front.right &&
					left.top >= front.top &&
					left.bottom <= front.bottom,
				{ mark, pile, left, front },
			);
		}
	};
	checkLastCardPresentation();
	const checkCollectPresentation = () => {
		if (game === "collect" && state === "your-turn") {
			const aim = find(".collect-aim > li .icon-backing");
			const matched = find(".collect-aim [data-matched]");
			const open = find(".collect-aim > li:not([data-matched])");
			const bar = matched && getComputedStyle(matched, "::after");
			const aimMeasure = [
				box(aim).width,
				getComputedStyle(aim).backgroundColor,
				bar?.height,
				bar?.marginTop,
				bar?.marginLeft,
				bar?.marginRight,
				open && getComputedStyle(open, "::after").content,
			];
			if (matched)
				check(
					"collect-aim-mark",
					aimMeasure.join("|") === "24|rgba(0, 0, 0, 0)|3px|7px|2px|2px|none",
					aimMeasure,
				);
			const faces = all(
				'.seat .collect-face:has([data-caption="service"])',
			).filter(visible);
			const icons = faces.map((face) => {
				const caption = face.querySelector(".caption");
				const icon = caption.querySelector(".icon-backing");
				const { left, bottom } = getComputedStyle(caption);
				const frame = getComputedStyle(icon);
				const seat = face.closest(".seat");
				const acting = seat.classList.contains("is-turn");
				const slot = face.closest(".hand > li");
				let next = slot.nextElementSibling;
				while (next?.matches(".gone,.drawn")) next = next.nextElementSibling;
				const inset = face.offsetWidth * board.rimShare + board.indexGap;
				const covered = Boolean(next);
				const padding = parseFloat(frame.paddingLeft);
				const size = icon.offsetWidth;
				let phoneTurn;
				if (phone && acting) {
					const bounds = box(icon);
					const card = box(face);
					const stripRight = next
						? box(next.querySelector(".card")).left
						: card.right;
					const profile = seat.querySelector(
						".collect-aim .icon-backing",
					)?.offsetWidth;
					const art = box(icon.querySelector("img,svg"));
					const corner = box(face.querySelector(".corner"));
					phoneTurn = {
						profile,
						artWidth: art.width,
						artHeight: art.height,
						leftClearance: bounds.left - card.left,
						rightClearance: stripRight - bounds.right,
						cornerClearance: bounds.top - corner.bottom,
					};
				}
				return {
					acting,
					covered,
					left: parseFloat(left),
					bottom: parseFloat(bottom),
					inset,
					size,
					padding,
					radius: parseFloat(frame.borderRadius),
					phoneTurn,
					count: face.querySelectorAll(".icon-backing").length,
					ground: frame.backgroundColor,
				};
			});
			const coveredPhoneIcons = icons.filter(
				(icon) => icon.phoneTurn && icon.covered,
			);
			// At the normal inset the profile-size frame would extend into the next card.
			const coveredLeft = coveredPhoneIcons[0]?.phoneTurn.leftClearance;
			const fits = ({
				left,
				inset,
				acting,
				covered,
				size,
				padding,
				phoneTurn,
			}) => {
				if (!phoneTurn)
					return near(left, !phone && acting && covered ? 1 : inset);
				return (
					(covered
						? phoneTurn.leftClearance === coveredLeft
						: near(left, inset)) &&
					phoneTurn.leftClearance >= 0 &&
					phoneTurn.rightClearance >= 0 &&
					phoneTurn.cornerClearance >= 0 &&
					phoneTurn.artWidth === phoneTurn.profile &&
					phoneTurn.artHeight === phoneTurn.profile &&
					size === phoneTurn.profile + 2 * padding
				);
			};
			const invalidIcons = icons.filter(
				(icon) =>
					!(fits(icon) && near(icon.bottom, icon.inset)) ||
					icon.size <= 0 ||
					icon.count !== 1 ||
					icon.radius !== board.serviceFrameRadius ||
					icon.padding !== 2 ||
					alpha(icon.ground) === 0,
			);
			check(
				"collect-service-icon-fit",
				icons.some((icon) => icon.acting) && invalidIcons.length === 0,
				{ coveredLeft, invalidIcons },
			);
			if (phone) {
				const hand = find(".seat.is-turn .hand");
				const cards = [...hand.children].map(box);
				const steps = cards
					.slice(1)
					.map((card, index) => card.left - cards[index].left);
				check(
					"phone-collect-hand",
					cards.length === board.collectCount &&
						cards.every(
							(card) =>
								near(card.width, board.collectWidth) &&
								near(card.top, cards[0].top),
						) &&
						steps.every((step) => near(step, board.phoneStep)) &&
						hand.clientWidth === board.phoneRail &&
						hand.scrollWidth === board.phoneRail,
					{
						count: cards.length,
						width: cards[0]?.width,
						steps,
						lane: hand.clientWidth,
						scroll: hand.scrollWidth,
					},
				);
			}
		}
	};
	checkCollectPresentation();
};
