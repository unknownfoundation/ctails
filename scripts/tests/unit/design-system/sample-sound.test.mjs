import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildSoundScript } from "../../../shared/browser-bundles/build-sound-script.mjs";
import { BUNDLE_SETTINGS } from "../../../shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../shared/config/delivery-support.mjs";
import { ROOT } from "../../../../src/shared/build/source-files.mjs";
import { renderSoundPage } from "../../../design-system/design-system.mjs";

const SCRIPT = /<script>(.*?)<\/script>/;
it("plays a sample on each visit while the saved site sound stays off", () => {
	const sample = renderSoundPage("<html><head></head><body></body></html>");
	const initial = SCRIPT.exec(sample)?.[1];
	assert.ok(initial);
	const source = buildSoundScript(
		{ title: "Sample", api: "sample", settings: { sounds: { pick: [] } } },
		ROOT,
		{ environment: {}, bundle: BUNDLE_SETTINGS, support: DELIVERY_SUPPORT },
	);
	const saved = new Map([["sound", "off"]]);
	let plays = 0;
	for (const visit of [1, 2]) {
		const frame = {
			URLSearchParams,
			document: { documentElement: {}, querySelector: () => null },
			getComputedStyle: () => ({ getPropertyValue: () => "5ms" }),
			localStorage: {
				getItem: (key) => saved.get(key),
				setItem: assert.fail,
				removeItem: assert.fail,
			},
			AudioContext: class {
				createDynamicsCompressor() {
					return {
						threshold: {},
						knee: {},
						ratio: {},
						attack: {},
						release: {},
						connect() {
							plays++;
						},
					};
				}
				createGain() {
					return {
						gain: {},
						connect() {
							return this;
						},
					};
				}
			},
		};
		frame.window = frame;
		assert.equal(saved.get("sound"), "off");
		runInNewContext(initial, frame);
		runInNewContext(source, frame);
		const player = Object.values(frame).find((entry) => entry?.sample)?.sample;
		assert.ok(player.isOn());
		player.play("pick");
		assert.equal(plays, visit);
		assert.deepEqual([...saved], [["sound", "off"]]);
	}
});
