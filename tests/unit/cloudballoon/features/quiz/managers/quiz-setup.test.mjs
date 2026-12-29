import assert from "node:assert/strict";
import { it } from "node:test";
import {
	areas,
	envelope,
	gzip,
	madePage,
} from "../../../../../fixtures/cloudballoon/startup-fixture.mjs";
import {
	lengthChoices,
	openArea,
} from "../../../../../support/cloudballoon/startup-page.mjs";

it("shows setup loading progress for the selected area's question part", async () => {
	const page = madePage("?screen=setup&area=storage&loading=waiting");
	await page.ready;
	assert.equal(page.start.disabled, true);
	assert.equal(
		page.select(".set-load span[role=status]").textContent,
		"Loading the questions…",
	);
});

const rowFor = (page, area) => page.select(`.quiz-row[data-area="${area}"]`);

const statusFor = (page) => page.select(".set-load span[role=status]");

const holdDecodes = (page, count) => {
	const arrived = Array.from({ length: count }, () => Promise.withResolvers());
	const releases = arrived.map(() => Promise.withResolvers());
	let next = 0;
	const decode = (response) => {
		const index = next++;
		arrived[index].resolve();
		if (next < count) page.decodeNext(decode);
		return releases[index].promise.then(() => response.json());
	};
	page.decodeNext(decode);
	return {
		arrived: arrived.map(({ promise }) => promise),
		release: (index) => releases[index].resolve(),
		releaseAll() {
			for (const { resolve } of releases) resolve();
		},
	};
};

const openHeldStorage = async () => {
	const page = madePage("", { observeSetup: true });
	await page.ready;
	const decode = holdDecodes(page, 1);
	const opening = page.setup.applyQuizSetRequest(rowFor(page, "storage"));
	return { page, decode, opening };
};

it("withdrawing a Setup request before its late decode leaves Start disabled and publishes no parts", {
	timeout: 5000,
}, async () => {
	const { page, decode, opening } = await openHeldStorage();
	try {
		await decode.arrived[0];
		assert.ok(page.set.open);
		assert.equal(page.start.disabled, true);

		page.setup.stopSetupRequests();
	} finally {
		decode.releaseAll();
		await opening;
	}
	assert.equal(page.start.disabled, true);
	assert.deepEqual(Array.from(page.setup.readActiveQuizParts()), []);
});

it("All areas announces one of three parts while the second part is still pending", {
	timeout: 5000,
}, async () => {
	const page = madePage("", {
		observeSetup: true,
		quizRows: ["all", "compute", "storage", "cost"],
	});
	await page.ready;
	const decode = holdDecodes(page, 3);
	const opening = page.setup.applyQuizSetRequest(rowFor(page, "all"));
	const status = statusFor(page);
	try {
		await decode.arrived[0];
		assert.equal(status.dataset.label, "setup.loadingAll");
		assert.equal(status.textContent, "Loading the questions: 0 of 3 areas…");
		decode.release(0);
		await decode.arrived[1];

		assert.equal(status.dataset.label, "setup.loadingAll");
		assert.equal(status.textContent, "Loading the questions: 1 of 3 areas…");
		assert.equal(page.start.disabled, true);
	} finally {
		decode.releaseAll();
		await opening;
	}
	assert.equal(page.start.disabled, false);
});

it("ready Setup enables Start and clears the loading text and both labels", {
	timeout: 5000,
}, async () => {
	const { page, decode, opening } = await openHeldStorage();
	const status = statusFor(page);
	try {
		await decode.arrived[0];
		assert.equal(status.textContent, "Loading the questions…");
		assert.equal(status.dataset.label, "setup.loading");
		status.setAttribute("data-label-fill", '{"pending":1}');
		assert.equal(status.hasAttribute("data-label-fill"), true);
	} finally {
		decode.releaseAll();
		await opening;
	}

	assert.equal(page.start.disabled, false);
	assert.equal(status.textContent, "");
	assert.equal(status.hasAttribute("data-label"), false);
	assert.equal(status.hasAttribute("data-label-fill"), false);
});

it("opens Setup for the chosen area with its name and icons, and starts the length and minutes the visitor chose", async () => {
	const page = madePage("");
	await page.ready;
	await openArea(page, "compute");

	const row = rowFor(page, "compute");
	assert.equal(page.set.dataset.area, "compute");
	assert.equal(
		page.select(".set-name").textContent,
		row.querySelector(".quiz-name").textContent,
	);
	assert.equal(
		page.set.querySelector(".quiz-icons").innerHTML,
		row.querySelector(".quiz-icons").innerHTML,
	);

	await page.select('input[name="len"][value="40"]').click();
	await page.select('input[name="time"][value="180"]').click();
	await page.start.click();

	assert.equal(page.sittingLength, 40);
	assert.equal(page.select(".timer-figure").textContent, "3:00");
});

it("offers only the lengths that the pool of the chosen area can fill", async () => {
	const full = madePage("");
	await full.ready;
	await openArea(full, "storage");
	assert.deepEqual(lengthChoices(full), [
		[20, false, true],
		[40, false, false],
		[60, true, false],
	]);

	const short = madePage("", {
		catalogue: JSON.stringify({
			...envelope,
			areaIds: gzip({ ...areas, storage: areas.storage.slice(0, 25) }),
		}),
	});
	await short.ready;
	await openArea(short, "storage");
	assert.deepEqual(lengthChoices(short), [
		[20, false, true],
		[40, true, false],
		[60, true, false],
	]);
});

it("offers Retry when opening an area fails before question loading begins", async () => {
	const page = madePage("");
	await page.ready;
	const select = page.set.querySelector.bind(page.set);
	const failure = new Error("setup unavailable");
	let failed = false;
	page.set.querySelector = (selector) => {
		if (selector === ".set-name" && !failed) {
			failed = true;
			throw failure;
		}
		return select(selector);
	};
	await rowFor(page, "storage").click();
	assert.ok(page.logged.includes(failure.message));
	assert.equal(page.start.disabled, true);
	assert.equal(page.notice()?.label, "notice.questions");

	await page.retryNotice();
	assert.equal(page.set.open, true);
	assert.equal(page.set.dataset.area, "storage");
	assert.equal(page.start.disabled, false);
});
