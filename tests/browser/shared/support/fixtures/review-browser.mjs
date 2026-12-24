// The planted runners import this page double in their scratch copy. Every picture and sound comes from the fixture.
import { frame } from "../../../../../scripts/shared/testing/fixtures/review-fixture.mjs";

const PLANTED_WIDTH = 3;

const FULL_INTENSITY = 255;

export const sleep = () => undefined;

export const viewsOf = () => [[String(PLANTED_WIDTH), PLANTED_WIDTH, 1]];

export const browser = (_port, { score }) => {
	let url;
	const source = () => new URL(url).pathname.includes("/design/");
	return {
		load(address) {
			url = address;
			return true;
		},
		js(script) {
			if (script === "document.documentElement.scrollHeight") return 2;
			if (script === "document.documentElement.scrollWidth")
				return PLANTED_WIDTH;
			if (script.startsWith("window.scrollTo(")) return;
			if (script.includes("querySelectorAll(")) return ["button · Play · "];
			if (script === "location.href") return url;
			throw new Error(`unexpected expression in planted page: ${script}`);
		},
		act: () => undefined,
		press() {
			return true;
		},
		hold() {
			return 1;
		},
		animations() {
			return ["slide"];
		},
		errors() {
			return [];
		},
		heard() {
			return [source() ? "tone A" : "tone B"];
		},
		captureFrame() {
			return frame([0, source() || score ? 0 : FULL_INTENSITY, 0]);
		},
		close: () => undefined,
	};
};

export const loadFramePage = ({ page, url, options }) =>
	page.load(url, options);
