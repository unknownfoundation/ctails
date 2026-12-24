// The planted runners import this page double in their scratch copy. Every picture and sound comes from the fixture.
import { frame } from "./review-fixture.mjs";

export const sleep = () => {};
export const viewsOf = () => [["3", 3, 1]];

export function browser(_port, { score }) {
	let url;
	const source = () => new URL(url).pathname.includes("/design/");
	return {
		load(address) {
			url = address;
			return true;
		},
		js(script) {
			if (script === "document.documentElement.scrollHeight") return 2;
			if (script === "document.documentElement.scrollWidth") return 3;
			if (script.startsWith("window.scrollTo(")) return;
			if (script.includes("querySelectorAll(")) return ["button · Play · "];
			if (script === "location.href") return url;
			throw new Error("unexpected expression in planted page: " + script);
		},
		act() {},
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
		frame() {
			return frame([0, source() || score ? 0 : 255, 0]);
		},
		close() {},
	};
}
