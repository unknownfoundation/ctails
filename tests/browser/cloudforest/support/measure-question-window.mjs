export const measureQuestionWindow = ([
	action,
	choiceCount = 0,
	verdict,
	portraitCount = 1,
	letters = 0,
]) => {
	const sheet = document.querySelector("#question-window");
	if (!sheet?.checkVisibility()) return ["question window is missing"];
	const panel = sheet.querySelector(".question-panel");
	const heading = sheet.querySelector("#question-heading");
	const actions = [...sheet.querySelectorAll(".question-actions button")];
	const problems = [];
	const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
	const contains = (outer, inner) =>
		inner.width > 0 &&
		inner.height > 0 &&
		inner.left >= outer.left - 1 &&
		inner.right <= outer.right + 1 &&
		inner.top >= outer.top - 1 &&
		inner.bottom <= outer.bottom + 1;
	const sheetBox = sheet.getBoundingClientRect();
	// the window is laid on the table below the head, so it is centred across the screen and in the space the head leaves
	const spaceTop = parseFloat(getComputedStyle(sheet).top);
	if (
		Math.abs(sheetBox.left + sheetBox.right - innerWidth) > 2 ||
		Math.abs(sheetBox.top - spaceTop - (innerHeight - sheetBox.bottom)) > 2
	) {
		problems.push("question window is off centre");
	}
	if (!heading?.textContent.trim())
		return [...problems, "question ask is missing"];
	const reading = sheet.querySelector(".question-body");
	const readingTop = reading.scrollTop;
	const checkClippingAncestors = (element, box) => {
		for (
			let parent = element.parentElement;
			parent;
			parent = parent.parentElement
		) {
			const style = getComputedStyle(parent),
				edge = parent.getBoundingClientRect();
			const left = edge.left + parent.clientLeft,
				top = edge.top + parent.clientTop;
			const clips = (axis) => /(auto|scroll|clip|hidden)/.test(axis);
			if (
				(clips(style.overflowX) &&
					(box.left < left - 1 || box.right > left + parent.clientWidth + 1)) ||
				(clips(style.overflowY) &&
					(box.top < top - 1 || box.bottom > top + parent.clientHeight + 1))
			) {
				problems.push(`${element.className} clipped by ${parent.className}`);
			}
		}
	};
	const checkWindowHitPoints = (element, box) => {
		if (element === sheet || actions.includes(element)) {
			const style = getComputedStyle(element);
			const inset = (radius) => Math.ceil(parseFloat(radius) / 2) + 1;
			const corners = [
				[box.left, box.top, 1, 1, style.borderTopLeftRadius],
				[box.right, box.top, -1, 1, style.borderTopRightRadius],
				[box.left, box.bottom, 1, -1, style.borderBottomLeftRadius],
				[box.right, box.bottom, -1, -1, style.borderBottomRightRadius],
			];
			const hits = [
				[box.x + box.width / 2, box.y + box.height / 2],
				...corners.map(([x, y, h, v, r]) => [
					x + h * inset(r),
					y + v * inset(r),
				]),
			];
			for (const [x, y] of hits) {
				if (!element.contains(document.elementFromPoint(x, y))) {
					problems.push(`${element.className} covered at ${x}, ${y}`);
				}
			}
		}
	};

	for (const element of [sheet, panel, heading, ...actions]) {
		if (actions.includes(element))
			element.scrollIntoView({
				block: "nearest",
				inline: "nearest",
				behavior: "instant",
			});
		const box = element.getBoundingClientRect();
		if (!contains(viewport, box))
			problems.push(`${element.className} outside viewport`);
		checkClippingAncestors(element, box);
		checkWindowHitPoints(element, box);
	}
	reading.scrollTop = readingTop;
	const checkAnsweringPortraits = () => {
		const portraits = [...sheet.querySelectorAll(".question-portraits img")];
		if (portraits.length !== portraitCount)
			problems.push(
				"expected " +
					portraitCount +
					" answering portraits, found " +
					portraits.length,
			);
		for (const portrait of portraits) {
			const box = portrait.getBoundingClientRect();
			if (
				!contains(viewport, box) ||
				box.bottom > panel.getBoundingClientRect().top
			)
				problems.push("portrait overlaps window or leaves viewport");
			// Include the decorative image in the visual stacking probe without changing the controls' hit test.
			const pointerEvents = portrait.style.pointerEvents;
			portrait.style.pointerEvents = "auto";
			const hit = document.elementFromPoint(
				box.x + box.width / 2,
				box.y + box.height / 2,
			);
			portrait.style.pointerEvents = pointerEvents;
			if (!portrait.contains(hit)) problems.push("portrait covered");
		}
	};
	checkAnsweringPortraits();
	const checkChoiceRows = () => {
		const choiceElements = [...sheet.querySelectorAll(".choice-item")];
		if (
			choiceElements.length !== choiceCount ||
			choiceElements.some(
				(choice) =>
					!(choice.textContent.trim() && choice.querySelector("button")),
			)
		) {
			problems.push(`expected ${choiceCount} labelled choices`);
		}
		const choices = choiceElements.map((choice) =>
			choice.getBoundingClientRect(),
		);
		if (
			choices.some(
				(box, index) => index && box.top <= choices[index - 1].bottom,
			)
		)
			problems.push("choices share a row or touch");
	};
	checkChoiceRows();
	// the table's own three buttons stay pressable above the window's veil, so the window is not modal
	if (sheet.matches(":modal") || document.querySelector("#table").inert)
		problems.push("question sheet made the table inert");
	for (const id of ["pause", "rules-open", "over"]) {
		const control = document.getElementById(id),
			box = control.getBoundingClientRect();
		if (
			!control.contains(
				document.elementFromPoint(
					box.x + box.width / 2,
					box.y + box.height / 2,
				),
			)
		)
			problems.push(`${id} is covered while the question is open`);
	}
	const checkRequestedQuestionAction = () => {
		if (action === "write" && !sheet.querySelector("[role=timer]"))
			problems.push("writing clock is missing");
		if (
			action !== "write" &&
			!actions.some(
				(button) =>
					button.dataset.gameGo === action ||
					(action === "confirm" && button.matches(".confirm")) ||
					(action === "reveal" && button.dataset.label === "act.showAnswer"),
			)
		)
			problems.push(`${action} action is missing from footer`);
		if (
			action === "mark" &&
			actions.filter((button) => button.matches("[data-verdict-pick]"))
				.length !== 2
		)
			problems.push("judgement pair is missing");
		if (sheet.querySelectorAll(".letters li b").length !== letters)
			problems.push(`expected ${letters} lettered choices`);
		if (
			verdict &&
			!(
				sheet.querySelector(".answer-line b")?.textContent.trim() &&
				sheet.querySelector(`.verdict-${verdict}`)?.textContent.trim()
			)
		)
			problems.push(`${verdict} result is missing`);
	};
	checkRequestedQuestionAction();
	if (getComputedStyle(sheet).boxShadow === "none")
		problems.push("the window casts no shadow over the table");
	if (document.activeElement !== heading)
		problems.push("question heading does not have focus");
	return problems;
};
