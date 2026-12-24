import { connectAboutSheet } from "./about-adapter.mjs";
import { bindAboutSheet } from "./about-manager.mjs";
import { bindAboutControls, createAboutView } from "./about-view.mjs";

export { createAboutView };

export function bindAbout(page, onOpen) {
	const trigger = page.$(".about-open");
	return bindAboutSheet(
		{
			...connectAboutSheet(page, trigger),
			...bindAboutControls(page.root, trigger),
		},
		onOpen,
	);
}
