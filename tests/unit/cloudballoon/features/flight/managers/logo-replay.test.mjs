// The home masthead keeps a press made during its rise and replays its own aerostat.
import assert from "node:assert/strict";
import { it } from "node:test";
import { bindLogoReplay } from "../../../../../../src/cloudballoon/features/flight/managers/logo-replay.mjs";

const masthead = (t, playState) => {
	const logo = new EventTarget();
	const aerostat = new EventTarget();
	const classes = new Set();
	const animation = { animationName: "masthead-aerostat-rise", playState };
	aerostat.classList = {
		add(...names) {
			for (const name of names) classes.add(name);
		},
		remove: (name) => classes.delete(name),
		contains: (name) => classes.has(name),
	};
	aerostat.getAnimations = () => [animation];
	aerostat.closest = () => logo;
	globalThis.document = { querySelector: () => aerostat };
	t.after(() => Reflect.deleteProperty(globalThis, "document"));
	bindLogoReplay();
	return {
		press: () => logo.dispatchEvent(new Event("click")),
		finish(animationName) {
			animation.playState = "finished";
			const event = Object.assign(new Event("animationend"), { animationName });
			aerostat.dispatchEvent(event);
		},
		replaying: () => classes.has("is-again"),
	};
};

it("one or more presses during the first rise start one replay when it ends", (t) => {
	const logo = masthead(t, "running");
	logo.press();
	logo.press();
	assert.equal(logo.replaying(), false);
	logo.finish("masthead-aerostat-rise");
	assert.equal(logo.replaying(), true);
	logo.press();
	logo.finish("masthead-again");
	assert.equal(logo.replaying(), false);
});

it("an already finished entrance lets a press start the replay immediately", (t) => {
	const logo = masthead(t, "finished");
	logo.press();
	assert.equal(logo.replaying(), true);
	logo.finish("masthead-aerostat-rise");
	assert.equal(logo.replaying(), true);
	logo.finish("masthead-again");
	assert.equal(logo.replaying(), false);
	logo.press();
	assert.equal(logo.replaying(), true);
});
