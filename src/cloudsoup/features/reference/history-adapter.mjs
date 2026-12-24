import { BACK_FORWARD } from "../../adapters/reference-page.mjs";

const READING_POSITION = "soupReadingPosition";

export function bindReadingPosition({
	window,
	history,
	pageDocument,
	navigation,
}) {
	window.addEventListener("pagehide", () => {
		history.replaceState(
			{ ...history.state, [READING_POSITION]: window.scrollY },
			"",
		);
	});
	window.addEventListener("pageshow", (event) => {
		const position = history.state?.[READING_POSITION];
		if (
			(!event.persisted && navigation?.type !== BACK_FORWARD) ||
			!Number.isFinite(position)
		)
			return;
		Promise.resolve(pageDocument.fonts?.ready).then(() => {
			window.requestAnimationFrame(() => {
				window.scrollTo({ top: position, behavior: "instant" });
			});
		});
	});
}

export function writePageFragment(history, location, fragment) {
	if (fragment !== location.hash)
		history.pushState(null, "", fragment || new URL("", location.href));
}
