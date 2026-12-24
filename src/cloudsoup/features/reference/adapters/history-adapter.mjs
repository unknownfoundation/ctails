import { BACK_FORWARD } from "../../../adapters/reference-page.mjs";
import { logError } from "../../../../shared/logger.mjs";

const READING_POSITION = "soupReadingPosition";

export const bindReadingPosition = ({
	window,
	history,
	pageDocument,
	navigation,
}) => {
	window.addEventListener("pagehide", () => {
		history.replaceState(
			{ ...history.state, [READING_POSITION]: window.scrollY },
			"",
		);
	});
	window.addEventListener("pageshow", (event) => {
		const position = history.state?.[READING_POSITION];
		if (
			(!event.persisted && navigation.type !== BACK_FORWARD) ||
			!Number.isFinite(position)
		)
			return;
		const scheduleReadingPosition = () => {
			window.requestAnimationFrame(() => {
				window.scrollTo({ top: position, behavior: "instant" });
			});
		};
		return pageDocument.fonts.ready
			.then(scheduleReadingPosition)
			.catch(logError);
	});
};

export const writePageFragment = (history, location, fragment) => {
	if (fragment !== location.hash)
		history.pushState(null, "", fragment || new URL("", location.href));
};
