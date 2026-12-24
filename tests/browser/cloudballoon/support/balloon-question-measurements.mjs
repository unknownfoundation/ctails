export const checkBalloonQuestion = ({
	card,
	find,
	width,
	phoneWidth: casePhoneWidth,
	sky,
	require,
	visible,
	state,
	all,
	text,
	modal,
	close,
	pressable,
	greenChannelLead: caseGreenChannelLead,
	greenChannelFloor: caseGreenChannelFloor,
}) => {
	if (!card) return;
	const balloon = find(".flyer .aerostat");
	if (width <= casePhoneWidth && sky && balloon) {
		const band = sky.getBoundingClientRect();
		const box = balloon.getBoundingClientRect();
		require(box.width > 0 &&
			box.height > 0 &&
			box.left >= band.left &&
			box.right <= band.right &&
			box.top >= band.top &&
			box.bottom <=
				band.bottom, "the entire balloon fits inside the phone sky");
	}
	const confirm = card.querySelector(".confirm-two");
	const choices = [...card.querySelectorAll(".choice")];
	const answered = card.classList.contains("has-verdict");
	const isPair = choices.some(
		(choice) => choice.getAttribute("role") === "checkbox",
	);
	const action = card.querySelector(
		".question-actions > .action-button:not([hidden])",
	);
	const row = card.querySelector(".question-actions");
	const reading = card.querySelector(".question-reading");
	// the scale's own lengths, read where the page reads them
	const lengthOf = (value) => {
		const probe = document.createElement("i");
		probe.style.paddingTop = value;
		document.body.append(probe);
		const length = Number.parseFloat(getComputedStyle(probe).paddingTop);
		probe.remove();
		return length;
	};
	const colourOf = (value) => {
		const probe = document.createElement("i");
		probe.style.color = value;
		document.body.append(probe);
		const colour = getComputedStyle(probe).color;
		probe.remove();
		return colour;
	};
	if (answered) {
		require(!visible(
			card.querySelector(".timer"),
		), "an answered question has no visible clock");
		if (state === "late") {
			require(all(".verdict-late, .signal-log > span").filter(
				(element) => visible(element) && /Time is up/.test(text(element)),
			).length === 1, "the timeout is said once");
		}
	}
	if (modal) return;
	require(choices.length > 0, "the question has answer choices");
	require((() => {
		if (answered) {
			return action?.classList.contains("next");
		}
		if (isPair) {
			return action === confirm;
		}
		return !action;
	})(), "the action row offers Next question after an answer, Confirm for two answers and nothing for one");
	const checkChoiceGeometry = () => {
		const clippers = new Set();
		for (const choice of choices) {
			for (
				let box = choice.parentElement;
				box && box !== document.documentElement;
				box = box.parentElement
			) {
				const { overflowX, overflowY } = getComputedStyle(box);
				if (overflowX !== "visible" || overflowY !== "visible")
					clippers.add(`${box.localName}.${box.className}`);
			}
		}
		require(clippers.size ===
			0, "nothing of the card scrolls or clips by itself: " +
			[...clippers].join(", "));
		const { paddingBlockStart, paddingBlockEnd } = getComputedStyle(
			card.firstElementChild,
		);
		require(paddingBlockStart ===
			paddingBlockEnd, "OW.05 the question card has equal top and bottom padding");
		const offCentre = choices.flatMap((choice) => {
			const mark = choice.querySelector(".choice-mark").getBoundingClientRect();
			const face = choice.querySelector(".choice-face").getBoundingClientRect();
			const lines = Math.round(
				choice.querySelector(".choice-text").getBoundingClientRect().height /
					Number.parseFloat(
						getComputedStyle(choice.querySelector(".choice-text")).lineHeight,
					),
			);
			return close((mark.top + mark.bottom) / 2, (face.top + face.bottom) / 2)
				? []
				: [`${choice.dataset.state} of ${lines} lines`];
		});
		require(offCentre.length ===
			0, "the mark of a choice is centred on its row, whatever its lines: " +
			offCentre.join(", "));
	};
	checkChoiceGeometry();
	const isAvailable =
		action &&
		action.getAttribute("aria-disabled") !== "true" &&
		!action.disabled;
	const mainFace = colourOf("var(--main-face)");
	const wearers = all("main *").flatMap((element) =>
		visible(element)
			? ["", "::before", "::after"].filter(
					(pseudo) =>
						getComputedStyle(element, pseudo).backgroundColor === mainFace,
				)
			: [],
	);
	require(wearers.length ===
		(isAvailable
			? 1
			: 0), "exactly one thing on the question's screen wears the main action's ground, and only an available one: " +
		wearers.length);
	const checkActionScrolling = () => {
		if (action) {
			const originalScroll = window.scrollY;
			const cardBody = card.firstElementChild;
			action.scrollIntoView({ block: "center" });
			require(pressable(
				action,
			), "the question action can be brought into view and pressed");
			if (answered) {
				// G9 keeps the verdict's sources clear of an inner clipping box, so the page scrolls the answer past its action row.
				require(getComputedStyle(reading).overflowY ===
					"visible", "the verdict scrolls with the page");
				require(getComputedStyle(row).position ===
					"sticky", "OW.06 the action row stays at the foot of the screen while the answer scrolls");
			}
			cardBody.scrollIntoView({ block: "end" });
			const rowBox = row.getBoundingClientRect();
			const lastBlock = [...cardBody.children]
				.filter(
					(block) => block !== row && block.getBoundingClientRect().height > 0,
				)
				.at(-1);
			require(lastBlock.getBoundingClientRect().bottom <=
				rowBox.top +
					1, "the last line clears the action row at the end of the scroll");
			require(Number.parseFloat(getComputedStyle(row).borderTopWidth) >=
				1, "a rule divides the action row from the content");
			require(close(
				action.getBoundingClientRect().right,
				rowBox.right,
			), "the action stands at the end of its row");
			for (const choice of choices) {
				choice.scrollIntoView({ block: "center" });
				const box = choice.getBoundingClientRect();
				require(pressable(choice) &&
					box.bottom <=
						row.getBoundingClientRect().top +
							1, "every choice can be reached clear of the action row");
			}
			window.scrollTo(0, originalScroll);
			if (isAvailable) {
				require(getComputedStyle(action.firstElementChild).backgroundColor ===
					mainFace &&
					getComputedStyle(action.firstElementChild).color ===
						colourOf(
							"var(--main-ink)",
						), "the action wears the main action's face and ink, as the setup's Start does");
			}
		}
	};
	checkActionScrolling();
	const checkPairActions = () => {
		if (isPair && !answered) {
			const picks = choices.filter(
				(choice) => choice.getAttribute("aria-checked") === "true",
			).length;
			require(picks === 2
				? text(confirm) === "Confirm"
				: new RegExp(`pick ${2 - picks} more`, "i").test(
						text(confirm),
					), "Confirm says in its name how many picks are still to make");
			const capped = choices.filter((choice) =>
				choice.classList.contains("is-capped"),
			);
			require(capped.length ===
				(picks === 2
					? choices.length - 2
					: 0), "only with both picks made is every other choice capped");
			const pick = card.querySelector(".pick-count");
			const stem = card.querySelector(".stem");
			require(close(
				pick.getBoundingClientRect().top - stem.getBoundingClientRect().bottom,
				lengthOf("var(--heading-gap)"),
			) &&
				close(
					choices[0].getBoundingClientRect().top -
						pick.getBoundingClientRect().bottom,
					lengthOf("var(--heading-gap)"),
				), '"Pick 2" stands under the stem, and above the choices, at the scale\'s heading gap');
		}
	};
	checkPairActions();
	const checkQuestionClock = () => {
		if (card.querySelector(".timer") && visible(card.querySelector(".timer"))) {
			require(!card.querySelector(".pips, .timer-say") &&
				/^Time left\s+\d+:\d\d$/.test(
					card.querySelector(".timer-top").innerText.trim(),
				), "the clock shows its label and one reading of the time, with no sentence and no dots");
		}
	};
	checkQuestionClock();
	const checkAnsweredQuestion = () => {
		if (answered) {
			require(!find(
				".question-result svg, .flyer .choice-sign, .vmark, .scene-mark",
			), "the verdict heading and scene carry no verdict glyph");
			require(all(".question.is-current .verdict-say").filter(visible)
				.length === 1, "the verdict is said once in words");
			const rightGround = colourOf("var(--verdict-right)"),
				wrongGround = colourOf("var(--verdict-wrong)");
			const groundOf = (choice) =>
				getComputedStyle(choice.querySelector(".choice-face"), "::after")
					.backgroundColor;
			for (const choice of choices) {
				const ground = {
					right: rightGround,
					answer: rightGround,
					wrong: wrongGround,
				}[choice.dataset.state];
				if (ground) {
					require(groundOf(choice) === ground, "a " +
						choice.dataset.state +
						" row is the colour of its verdict");
					require(visible(
						choice.querySelector(".choice-sign"),
					), "a judged choice carries its verdict glyph");
				}
			}
			const checkVerdictGreen = () => {
				const isGreen = (value) => {
					const [red, green, blue] = value
						.match(/\d+(?:\.\d+)?/g)
						?.map(Number) ?? [0, 0, 0];
					return (
						green > red + caseGreenChannelLead &&
						green > blue + caseGreenChannelLead &&
						green > caseGreenChannelFloor
					);
				};
				const greens = new Set(
					all("main *")
						.filter(visible)
						.flatMap((element) =>
							["", "::before", "::after"].flatMap((pseudo) => {
								const style = getComputedStyle(element, pseudo);
								return [
									style.backgroundColor,
									style.color,
									style.borderTopColor,
									style.fill,
									style.stroke,
								];
							}),
						)
						.filter(isGreen),
				);
				require(greens.size <= 1 &&
					[...greens].every(
						(green) => green === rightGround,
					), `right is one green on the screen: ${[...greens].join(" ")}`);
			};
			checkVerdictGreen();
			const checkVerdictGrouping = () => {
				const groups = [...card.querySelectorAll(".choices > li")];
				const blocksOf = (group) =>
					[
						group.querySelector(".choice"),
						...(group.querySelector(".choice-explanation")?.children ?? []),
					].filter((block) => block.getBoundingClientRect().height > 0);
				const inside = groups.flatMap((group) =>
					blocksOf(group)
						.slice(1)
						.map(
							(block, at) =>
								block.getBoundingClientRect().top -
								blocksOf(group)[at].getBoundingClientRect().bottom,
						),
				);
				const between = groups
					.slice(1)
					.map(
						(group, at) =>
							group.querySelector(".choice").getBoundingClientRect().top -
							blocksOf(groups[at]).at(-1).getBoundingClientRect().bottom,
					);
				const GROUP_GAP_RATIO = 2;
				require(inside.length === 0 ||
					(between.length > 0 &&
						Math.min(...between) >=
							GROUP_GAP_RATIO *
								Math.max(
									...inside,
								)), "the gap between two groups is clearly larger than any gap inside one: " +
					Math.min(...between) +
					" against " +
					Math.max(...inside));
			};
			checkVerdictGrouping();
		}
	};
	checkAnsweredQuestion();
	window.scrollTo(0, 0);
};
