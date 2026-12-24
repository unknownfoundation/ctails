import assert from "node:assert/strict";
import { sleep } from "../../shared/support/browser-session.mjs";

const preparePlain = ({ page, tab }) => {
	const plain = page.address;
	const startsSoFar = () =>
		page.read(() =>
			[...window.__pecks].sort((first, second) => {
				const firstText = String(first);
				const secondText = String(second);
				return Number(firstText > secondText) - Number(firstText < secondText);
			}),
		);
	const turnsAgainSoFar = () => page.read(() => [...window.__repeats]);
	const openCounting = async (url) => {
		const added = await tab.send("Page.addScriptToEvaluateOnNewDocument", {
			source: COUNT_PECKS,
		});
		assert.ok(
			added.identifier,
			added.message ?? "The browser did not install the peck counter",
		);
		try {
			await page.open(url);
		} finally {
			const removed = await tab.send(
				"Page.removeScriptToEvaluateOnNewDocument",
				{ identifier: added.identifier },
			);
			assert.equal(removed.message, undefined, removed.message);
		}
	};
	// time enough for the peck to end and for a second one, if the page started one, to have begun
	const letThePeckEnd = async () => {
		const step = await page.read(() =>
			parseFloat(
				getComputedStyle(document.documentElement).getPropertyValue(
					"--duration-4",
				),
			),
		);
		await sleep(step * PECK_STEPS * PECK_WAITS);
	};
	const bringHeronIntoView = () =>
		page.read(() =>
			document
				.querySelector(".hero-heron")
				.scrollIntoView({ block: "center", behavior: "instant" }),
		);
	const bringHeronOutOfView = () =>
		page.read(() => {
			document.scrollingElement.scrollTo(0, 0);
			document.body.scrollTo(0, 0);
		});
	return {
		plain,
		startsSoFar,
		turnsAgainSoFar,
		openCounting,
		letThePeckEnd,
		bringHeronIntoView,
		bringHeronOutOfView,
	};
};

const checkOpenCountingPlain = async ({
	openCounting,
	plain,
	page,
	view,
	bringHeronIntoView,
	letThePeckEnd,
	startsSoFar,
	tab,
	turnsAgainSoFar,
}) => {
	await openCounting(plain);
	const heronTop = await page.read(
		() => document.querySelector(".hero-heron").getBoundingClientRect().top,
	);
	// The narrower opening view can end before the sky. The natural peck is owed only in sight.
	if (heronTop >= view.height) await bringHeronIntoView();
	await page.until(
		() => window.__heronVisibleAt !== undefined,
		"The heron never came into view before the natural peck",
	);
	assert.ok(
		(await page.read(() => window.__heronVisibleAt)) < FIRST_NATURAL_PECK,
		"The heron must be visible before the natural peck is due",
	);
	const elapsed = await page.read(() => performance.now());
	await sleep(Math.max(0, FIRST_NATURAL_PECK - elapsed));
	await page.until(
		(parts) => window.__pecks.length >= parts,
		"SM.02 D10 the natural heron peck did not start",
		PECK_PARTS.length,
	);
	const delay = await page.read(() => window.__heronPeckAt);
	assert.ok(
		delay >= FIRST_NATURAL_PECK && delay <= LAST_NATURAL_PECK,
		`T.26 natural onset was ${Math.round(delay)} ms after opening`,
	);
	await letThePeckEnd();
	assert.deepEqual(
		await startsSoFar(),
		PECK_PARTS,
		"opening gave more or fewer than one peck",
	);
	assert.ok(
		await tab.press('document.querySelector(".hero-heron")'),
		"the heron cannot be pressed",
	);
	await page.until(
		(parts) => window.__pecks.length >= parts,
		"a press on the heron did not make it peck",
		PECK_PARTS.length * 2,
	);
	await letThePeckEnd();
	assert.deepEqual(
		await startsSoFar(),
		[...PECK_PARTS, ...PECK_PARTS].sort((first, second) => {
			const firstText = String(first);
			const secondText = String(second);
			return Number(firstText > secondText) - Number(firstText < secondText);
		}),
		"a press gave more or fewer than one peck",
	);
	assert.deepEqual(
		await turnsAgainSoFar(),
		[],
		"a peck ran more than one turn",
	);

	assert.ok(
		await tab.press('document.querySelector(".hero-heron")'),
		"the second heron press is reachable",
	);
	await page.until(
		(parts) => window.__pecks.length >= parts,
		"RR.06 R092 the second press did not peck",
		PECK_PARTS.length * PECKS_BEFORE_FLIGHT,
	);
	assert.ok(
		await tab.press('document.querySelector(".hero-heron")'),
		"the third heron press is reachable",
	);
	assert.ok(
		await page.read(() =>
			document
				.querySelector(".hero-heron")
				.getAnimations()
				.some((animation) => animation.animationName === "fly-up"),
		),
		"RR.06 R092 the third press sends the heron away even while the second peck is playing",
	);
	await page.until(
		() => document.querySelector(".hero-heron").classList.contains("is-gone"),
		"R092 the heron did not leave the scene",
	);
	// the address's own peck waits for the heron where it stands below the opening view, and comes once
	const shortView = Math.floor(heronTop / 2);
	assert.ok(
		shortView >= LEAST_SHORT_VIEW,
		`the heron stands at ${heronTop}px, too high to open a short view below it`,
	);
	await page.setViewport({
		width: view.width,
		height: shortView,
		mobile: view.mobile,
	});
	await openCounting(`${plain}?peck`);
};

// the heron's peck is two animations a trigger: the neck's tilt and the head's reach
const PECK_PARTS = ["peck-reach", "peck-tilt"];

// the peck lasts this many of the step --duration-4, and a second one would have begun within as many again
const PECK_STEPS = 2;

const PECK_WAITS = 2;

const PECKS_BEFORE_FLIGHT = 3;

const FIRST_NATURAL_PECK = 8_000;

const LAST_NATURAL_PECK = 12_000;

// the least height the page can be opened at for the heron to stand below the opening view
const LEAST_SHORT_VIEW = 200;

// every start of the heron's animations, and every turn one begins again, counted from the first moment of the document
const COUNT_PECKS = `window.__pecks = []; window.__repeats = [];
  addEventListener('DOMContentLoaded', () => {
    const observer = new IntersectionObserver(entries => {
      const first = entries.find(entry => entry.isIntersecting);
      if (first) { window.__heronVisibleAt = first.time; observer.disconnect(); }
    });
    observer.observe(document.querySelector('.hero-heron'));
  }, { once: true });
  addEventListener('animationstart', event => {
    if (!event.animationName.startsWith('peck-')) return;
    window.__pecks.push(event.animationName);
    window.__heronPeckAt ??= performance.now();
  }, true);
  addEventListener('animationiteration', (event) => { if (event.animationName.startsWith('peck-')) window.__repeats.push(event.animationName); }, true);`;

const checkSunsetHeronPecks = async ({ page, tab, view }) => {
	const {
		plain,
		startsSoFar,
		turnsAgainSoFar,
		openCounting,
		letThePeckEnd,
		bringHeronIntoView,
		bringHeronOutOfView,
	} = preparePlain({ page, tab });
	try {
		await checkOpenCountingPlain({
			openCounting,
			plain,
			page,
			view,
			bringHeronIntoView,
			letThePeckEnd,
			startsSoFar,
			tab,
			turnsAgainSoFar,
		});
		assert.ok(
			await page.read(
				() =>
					document.querySelector(".hero-heron").getBoundingClientRect().top >=
					innerHeight,
			),
			"the heron is not below the opening view",
		);
		await letThePeckEnd();
		assert.deepEqual(
			await startsSoFar(),
			[],
			"the peck of the address played while the heron was out of view",
		);
		await bringHeronIntoView();
		await page.until(
			(parts) => window.__pecks.length >= parts,
			"the address's peck did not play when the heron came into view",
			PECK_PARTS.length,
		);
		await letThePeckEnd();
		assert.deepEqual(
			await startsSoFar(),
			PECK_PARTS,
			"the address gave more or fewer than one peck",
		);
		await bringHeronOutOfView();
		await bringHeronIntoView();
		await letThePeckEnd();
		assert.deepEqual(
			await startsSoFar(),
			PECK_PARTS,
			"the heron pecked again on coming into view once more",
		);
	} finally {
		await page.setViewport({
			width: view.width,
			height: view.height,
			mobile: view.mobile,
		});
	}
};

export { checkSunsetHeronPecks };
