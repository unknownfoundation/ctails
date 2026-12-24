import assert from "node:assert/strict";

const checkSunsetRemovals = async (page) => {
	const original = await page.read(() => {
		const dial = document.querySelector("#when");
		const day = dial.value;
		dial.value = dial.max;
		dial.dispatchEvent(new Event("input", { bubbles: true }));
		return day;
	});
	await page.until(
		() =>
			getComputedStyle(document.querySelector(".sky-background"), "::after")
				.opacity === "1",
		"RR.06 the sky did not darken at the end of the dial",
	);
	await page.read(async (day) => {
		const dial = document.querySelector("#when");
		dial.value = day;
		dial.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((resolve) => requestAnimationFrame(resolve));
	}, original);

	await page.until(
		() => document.documentElement.classList.contains("is-entered"),
		"Sunset did not finish entering",
	);
	const replays = await page.read(() => {
		const drawings = [
			...document.querySelectorAll(
				".sun-disc, .masthead-large .masthead-logo, .section-drawing",
			),
		];
		const motions = (drawing) => drawing.getAnimations({ subtree: true });
		return drawings.map((drawing) => {
			const before = new Set(drawings.flatMap(motions));
			const { x, y, width, height } = drawing.getBoundingClientRect();
			drawing.dispatchEvent(
				new MouseEvent("click", {
					bubbles: true,
					clientX: x + width / 2,
					clientY: y + height / 2,
				}),
			);
			const replayed = drawings.filter((other) =>
				motions(other).some((animation) => !before.has(animation)),
			);
			return {
				drawing: drawing.classList[0],
				own: replayed.includes(drawing),
				others: replayed.length - Number(replayed.includes(drawing)),
			};
		});
	});
	assert.ok(
		replays.some(({ drawing }) => drawing === "section-drawing"),
		"R093 the register has landmark drawings",
	);
	assert.deepEqual(
		replays.filter(({ own, others }) => !own || others),
		[],
		"R093 each sun and landmark replays its own drawing only",
	);

	const opened = await page.read(() => {
		const knobs = [
			...document.querySelectorAll("main .row:not(.is-open) .row-knob"),
		].slice(0, 2);
		for (const knob of knobs) knob.click();
		return knobs.map((knob) => knob.getAttribute("aria-expanded"));
	});
	assert.deepEqual(
		opened,
		["true", "true"],
		"RR.06 R025 opening a row preserves its neighbour",
	);

	const search = await page.read(() => {
		const q = document.querySelector("#find-input");
		const originalSearch = location.search;
		q.value = "zzzz";
		q.dispatchEvent(new Event("input", { bubbles: true }));
		const form = q.form;
		form.dispatchEvent(new Event("submit", { cancelable: true }));
		const submitted = location.search;
		document.querySelector(".find-clear").click();
		return { original: originalSearch, submitted, cleared: location.search };
	});
	assert.equal(
		search.submitted,
		search.original,
		"RR.06 R024 submitting a live search leaves the address alone",
	);
	assert.equal(
		search.cleared,
		search.original,
		"RR.06 R024 clearing a live search preserves other parameters",
	);

	const conflicting = new URL("?q=zzzz#amazon-chime", page.address);
	await page.open(conflicting.href);
	await page.until(
		() => document.documentElement.classList.contains("is-live"),
		"The register did not settle",
	);
	assert.deepEqual(
		await page.read(() => {
			const row = document.getElementById("amazon-chime");
			return {
				hidden: row.parentElement.hidden,
				open: row.querySelector(".row-knob").getAttribute("aria-expanded"),
			};
		}),
		{ hidden: false, open: "true" },
		"RR.06 R035 a linked entry opens when the search would hide it",
	);
};

export { checkSunsetRemovals };
