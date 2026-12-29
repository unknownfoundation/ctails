import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const prepareUrl = ({ built, page, tab }) => {
	const url = (address) =>
		new URL(address, pathToFileURL(`${resolve(built)}/`)).href;
	const ready = () =>
		page.until(
			() => document.documentElement.classList.contains("inks-ready"),
			"The card did not finish opening",
		);
	const visit = async (address) => {
		await page.open(url(address));
		await ready();
	};
	// The card is scrolled this far before the reader leaves; a link of the card is then brought to the middle of the
	// window, so the position kept is the one a link was pressed at.
	const placeAtLink = async () => {
		const placed = await page.read(() => {
			const link = [
				...document.querySelectorAll("main a[href], #bar a[href]"),
			].find(
				(candidate) =>
					!(
						candidate.target || candidate.getAttribute("href").startsWith("#")
					) &&
					candidate.href.endsWith("/index.html") &&
					candidate.getBoundingClientRect().top + scrollY > innerHeight * 2,
			);
			if (!link) return null;
			link.dataset.leaveBy = "true";
			scrollTo(0, link.getBoundingClientRect().top + scrollY - innerHeight / 2);
			return Math.round(scrollY);
		});
		assert.ok(
			placed > 0,
			"The card holds no link below its second screen to leave by",
		);
		await page.until(
			(expected) => Math.round(scrollY) === expected,
			"The scroll did not settle",
			placed,
		);
		return placed;
	};
	const pressBack = async () => {
		const { currentIndex, entries } = await send(
			tab,
			"Page.getNavigationHistory",
			{},
		);
		assert.ok(currentIndex > 0, "The tab holds no earlier page to go back to");
		await send(tab, "Page.navigateToHistoryEntry", {
			entryId: entries[currentIndex - 1].id,
		});
	};
	const standsAt = (expected, description) =>
		page.until(
			(position, tolerance) =>
				document.readyState === "complete" &&
				Math.abs(scrollY - position) <= tolerance,
			description,
			expected,
			SCROLL_TOLERANCE,
		);
	const checkAddressedSearch = async () => {
		for (const [query, shouldShowEmpty] of [
			[SERVICE_SEARCH, false],
			[EMPTY_SEARCH, true],
		]) {
			const address = url(`${STORAGE}?search=${encodeURIComponent(query)}`);
			await page.open(address);
			await page.until(
				() =>
					document.querySelector("#drop").dataset.partState === "ready" &&
					Boolean(document.querySelector("#search-status").textContent.trim()),
				"The search did not finish",
			);
			const observed = await page.read(() => ({
				query: document.querySelector("#find").value,
				status: document.querySelector("#search-status").textContent.trim(),
				empty: document.querySelector("#empty").checkVisibility(),
				focused: document.activeElement === document.querySelector("#find"),
			}));
			assert.equal(observed.query, query);
			assert.ok(observed.status.includes(query));
			assert.equal(observed.empty, shouldShowEmpty);
			assert.equal(observed.focused, true);
		}
	};
	return {
		url,
		ready,
		visit,
		placeAtLink,
		pressBack,
		standsAt,
		checkAddressedSearch,
	};
};

const STORAGE = "storage/index.html";

const SERVICE_SEARCH = "elastic disaster recovery";

const EMPTY_SEARCH = "zzzz";

// where a returning page may differ from where it was left: a box edge is measured in fractions of a pixel
const SCROLL_TOLERANCE = 2;

const send = async (tab, method, params) => {
	const result = await tab.send(method, params);
	if (result.message) throw new Error(`${method}: ${result.message}`);
	return result;
};

export { prepareUrl, send, SERVICE_SEARCH, STORAGE };
