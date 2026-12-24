import { readScreenCondition } from "../../../shared/adapters/screen.mjs";

export function buildLayout(browser = globalThis) {
	const desktop = readScreenCondition("--condition-desktop", browser);
	return {
		isDesktop: () => desktop.matches,
		onResponsiveChange: (order) => desktop.addEventListener("change", order),
	};
}
