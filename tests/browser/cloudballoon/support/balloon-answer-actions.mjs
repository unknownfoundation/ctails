import assert from "node:assert/strict";

const MIN_SELECTION_DRAG_PX = 10;

const UNKNOWN_ANSWER_FORMAT = 7;

const reselectPick = async ({ open, press, page }) => {
	await open("?screen=question&state=picked&example=two-answers");
	const selected = () =>
		page.read(() =>
			[
				...document.querySelectorAll(
					".question.is-current .choice[aria-checked=true]",
				),
			].map((button) => button.dataset.choice),
		);
	const [first, second] = await selected();
	assert.ok(first && second, "two choices start selected");
	const firstChoice = `.question.is-current .choice[data-choice=${JSON.stringify(first)}]`;
	await press(firstChoice, { scroll: true });
	assert.deepEqual(await selected(), [second]);
	await press(firstChoice, { scroll: true });
	assert.deepEqual(await selected(), [first, second]);
	assert.equal(
		await page.read(
			() =>
				document.querySelectorAll(".question.is-current.has-verdict").length,
		),
		0,
	);
};

const checkRedeployedAnswers = async ({ open, press, page }) => {
	const key = "cloudballoon.answered.storage",
		id = "amazon-s3-bucket-policy-scope";
	const next = "amazon-s3-distant-upload";
	const modal = () =>
		page.read(() =>
			Boolean(document.querySelector(".page-notice:popover-open")),
		);
	const written = () =>
		page.read(
			(storageKey) => JSON.parse(localStorage.getItem(storageKey)),
			key,
		);
	for (const old of [{ v: 2, fingerprint: "previous" }, { v: 1 }]) {
		await open("?screen=home", {
			[key]: { ...old, ids: ["removed-first", id, "removed-last"] },
		});
		const fingerprint = await page.read(
			() =>
				JSON.parse(document.querySelector("#catalogue").textContent)
					.fingerprint,
		);
		assert.deepEqual(await written(), { v: 2, fingerprint, ids: [id] });
		assert.equal(await modal(), false);
	}
	// Another document of this origin owns its own Storage object. Its v1 write fires a native storage event.
	await page.read(
		(storageKey, targetId) => {
			const frame = document.createElement("iframe");
			frame.hidden = true;
			document.body.append(frame);
			frame.contentWindow.localStorage.setItem(
				storageKey,
				JSON.stringify({ v: 1, ids: [targetId, "retired"] }),
			);
		},
		key,
		next,
	);
	await page.until(
		(storageKey) => JSON.parse(localStorage.getItem(storageKey))?.v === 2,
		"The previous-build write was migrated",
		key,
	);
	assert.deepEqual((await written()).ids, [id, next]);
	assert.equal(await modal(), false);
	const retired = "cloudballoon.answered.retired";
	await page.read(
		(retiredEntries, targetId) => {
			document
				.querySelector("iframe[hidden]")
				.contentWindow.localStorage.setItem(
					retiredEntries,
					JSON.stringify({ v: 1, ids: [targetId] }),
				);
		},
		retired,
		"amazon-s3-bucket-event-destination",
	);
	await page.until(
		(retiredEntries) => localStorage.getItem(retiredEntries) === null,
		"The previous-build area was retired",
		retired,
	);
	assert.deepEqual((await written()).ids, [
		id,
		next,
		"amazon-s3-bucket-event-destination",
	]);
	assert.equal(await modal(), false);
	for (const raw of ["{", { v: UNKNOWN_ANSWER_FORMAT, ids: [id] }]) {
		await open("?screen=home", { [key]: raw });
		await page.until(
			() => Boolean(document.querySelector(".page-notice:popover-open")),
			"Lost progress dialog",
		);
		assert.equal(
			await page.read(
				() =>
					document.querySelector(".page-notice:popover-open .notice-words")
						.textContent,
			),
			"Your saved right answers couldn’t be restored, so questions you answered may come up again.",
		);
		assert.equal(
			await page.read(
				() =>
					document.querySelectorAll(
						".page-notice:popover-open button:not([hidden])",
					).length,
			),
			1,
		);
		await press("[data-notice-acknowledge]");
		await page.until(
			() => !document.querySelector(".page-notice:popover-open"),
			"Got it dismisses the notice",
		);
		assert.equal(await written(), null);
	}
};

const checkReviewHistory = async ({ open, press, page, url }) => {
	const area = "compute";
	const review = `?screen=question&state=right&area=${area}&question-number=1`;
	await open(review);
	const questionId = () =>
		page.read(
			() => document.querySelector(".question.is-current")?.dataset.question,
		);
	const id = await questionId();
	const right = await page.read(
		() =>
			document.querySelector(".question.is-current .choice[data-state=right]")
				?.dataset.choice,
	);
	assert.ok(right, "the drawn review verdict shows the correct choice");
	await open(`?screen=question&state=right&area=${area}&question-number=2`);
	const other = await questionId();
	assert.ok(
		id && other && id !== other,
		"the same area has two distinct review questions",
	);
	const key = `cloudballoon.answered.${area}`;
	const fingerprint = await page.read(
		() =>
			JSON.parse(document.querySelector("#catalogue").textContent).fingerprint,
	);
	const record = JSON.stringify({ v: 2, fingerprint, ids: [id, other] });
	const assertHistory = async (action) =>
		assert.equal(
			await page.read((storageKey) => localStorage.getItem(storageKey), key),
			record,
			action,
		);
	await open(review, { [key]: record });
	assert.equal(
		await page.read(
			() =>
				document.querySelector(".question.is-current.is-right")?.dataset
					.question,
		),
		id,
	);
	await assertHistory("drawn verdict keeps the saved history");

	const unanswered = `?screen=question&area=${area}&question-number=1`;
	const choice = `.question.is-current .choice[data-choice=${JSON.stringify(right)}]`;
	for (const input of ["click", "Enter"]) {
		await open(unanswered, { [key]: record });
		assert.equal(await questionId(), id);
		if (input === "click") await press(choice, { scroll: true });
		else {
			assert.ok(
				await page.read((selector) => {
					const button = document.querySelector(selector);
					button?.focus();
					return button && document.activeElement === button;
				}, choice),
				"keyboard focus reaches the correct choice",
			);
			await page.key("Enter");
		}
		await page.until(
			() =>
				document
					.querySelector(".question.is-current")
					?.classList.contains("is-right"),
			`the correct choice gives a right verdict by ${input}`,
		);
		await assertHistory(`${input} keeps the saved history`);
	}

	await open(url, null);
	assert.equal(
		await page.read(() => document.querySelector(".world").dataset.state),
		"home",
	);
	await assertHistory("the plain visit keeps the saved history");
};

const dragChoiceThenClick = async ({ page, tab }) => {
	await tab.js("document.fonts.ready.then(() => true)");
	await tab.settle();
	const touch = await page.read(() => navigator.maxTouchPoints > 0);
	const enableTouch = async (enabled) => {
		const reply = await tab.send("Emulation.setTouchEmulationEnabled", {
			enabled,
		});
		assert.equal(reply.message, undefined);
	};
	const mouse = async (type, point, options) => {
		const reply = await tab.send("Input.dispatchMouseEvent", {
			type,
			...point,
			...options,
		});
		assert.equal(reply.message, undefined);
	};
	if (touch) await enableTouch(false);
	try {
		const gesture = await page.read((minimum) => {
			const card = document.querySelector(".question.is-current");
			const choice = card.querySelector(".choice[role=radio]");
			choice.scrollIntoView({ block: "center", behavior: "instant" });
			const text = choice.querySelector(".choice-text > span").firstChild;
			const range = document.createRange();
			range.selectNodeContents(text);
			const [line] = range.getClientRects();
			if (!line) return null;
			const start = {
				x: Math.ceil(line.left) + 1,
				y: (line.top + line.bottom) / 2,
			};
			const end = { x: Math.floor(line.right) - 1, y: start.y };
			if (
				end.x - start.x < minimum ||
				![start, end].every(({ x, y }) =>
					choice.contains(document.elementFromPoint(x, y)),
				)
			)
				return null;
			window.selectionVerdicts = 0;
			new MutationObserver((records) => {
				const classValues = [
					...records.map((record) => record.oldValue),
					card.className,
				];
				for (let index = 1; index < classValues.length; index++) {
					if (
						!classValues[index - 1].split(/\s+/).includes("has-verdict") &&
						classValues[index].split(/\s+/).includes("has-verdict")
					)
						window.selectionVerdicts++;
				}
			}).observe(card, { attributeFilter: ["class"], attributeOldValue: true });
			return { start, end };
		}, MIN_SELECTION_DRAG_PX);
		assert.ok(gesture, "the single-choice text has a reachable drag range");
		const down = { button: "left", buttons: 1, clickCount: 1 };
		const up = { button: "left", buttons: 0, clickCount: 1 };
		await mouse("mouseMoved", gesture.start);
		await mouse("mousePressed", gesture.start, down);
		await mouse("mouseMoved", gesture.end, { button: "left", buttons: 1 });
		await mouse("mouseReleased", gesture.end, up);
		const afterDrag = await page.read(() => ({
			selection: String(getSelection()),
			verdicts: window.selectionVerdicts,
		}));
		assert.ok(afterDrag.selection.trim(), "the pointer selected choice text");
		assert.equal(
			afterDrag.verdicts,
			0,
			"the drag must leave the question unanswered",
		);

		await page.read(() => getSelection().removeAllRanges());
		await mouse("mousePressed", gesture.start, down);
		await mouse("mouseReleased", gesture.start, up);
		await page.until(
			() => Boolean(document.querySelector(".question.is-current.has-verdict")),
			"the plain click did not show a verdict",
		);
		assert.equal(await page.read(() => window.selectionVerdicts), 1);
	} finally {
		if (touch) await enableTouch(true);
	}
};

const refuseSavedAnswers = (keepQuizFocus) => {
	if (keepQuizFocus) document.querySelector(".quiz-row").focus();
	const read = Storage.prototype.getItem;
	Storage.prototype.getItem = {
		getItem(key) {
			if (key.startsWith("cloudballoon.answered."))
				throw new DOMException("Refused", "SecurityError");
			return read.call(this, key);
		},
	}.getItem;
	window.dispatchEvent(new StorageEvent("storage"));
};

export {
	reselectPick,
	checkRedeployedAnswers,
	checkReviewHistory,
	dragChoiceThenClick,
	refuseSavedAnswers,
};
