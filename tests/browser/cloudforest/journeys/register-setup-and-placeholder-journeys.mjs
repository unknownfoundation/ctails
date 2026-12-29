import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { gunzipSync } from "node:zlib";
import { findScriptAddress } from "../../../../scripts/shared/delivery/script-addresses.mjs";
import { findCheckpointKey } from "../../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { test } from "../../shared/support/register-case.mjs";
import {
	forestBuildIndex,
	forestIndex,
	forestOrigin,
} from "../support/table-page.mjs";

export const registerSetupAndPlaceholderJourneys = ({ open, liveBindings }) => {
	test("gives each unselected setup option a visible edge in forced colours", async () => {
		await liveBindings.page.send("Emulation.setEmulatedMedia", {
			features: [{ name: "forced-colors", value: "active" }],
		});
		try {
			for (const [step, game, name] of [
				[2, "last-card", "seats"],
				[3, "last-card", "timer"],
				[3, "ladder", "length"],
			]) {
				await open({
					query: `?screen=setup&step=${step === 2 || step === "2" ? "players" : "game"}&game=${game}`,
					width: 1440,
				});
				const widths =
					await liveBindings.page.js(`[...document.querySelectorAll('input[name="${name}"]:not(:checked) + span')]
          .filter(el=>el.checkVisibility()).map(el=>parseFloat(getComputedStyle(el).borderTopWidth))`);
				assert.ok(widths.length && widths.every((w) => w > 0), name);
			}
		} finally {
			await liveBindings.page.send("Emulation.setEmulatedMedia", {
				features: [],
			});
		}
	});

	test("paints a styled table placeholder while an address or restore waits for table.css", async () => {
		let checkpoint;
		runInNewContext(
			readFileSync(
				findScriptAddress(new URL("parts/review-flash.js", forestBuildIndex)),
				"utf8",
			),
			{
				window: {
					CTales: {
						parts: {
							register(_name, record) {
								const part =
									typeof record === "string"
										? JSON.parse(gunzipSync(Buffer.from(record, "base64")))
										: record;
								const entry =
									part.positions["game=flash&screen=table&state=your-turn"];
								assert.ok(
									entry,
									"the built Flash pick address contains a checkpoint",
								);
								checkpoint = Object.fromEntries(
									Object.entries(entry).map(([key, i]) => [
										key,
										part.fields[key][i],
									]),
								);
							},
						},
					},
				},
			},
		);
		assert.ok(checkpoint?.tableId);
		const injection = await liveBindings.page.send(
			"Page.addScriptToEvaluateOnNewDocument",
			{
				source: `
      if(location.pathname===${JSON.stringify(forestIndex.pathname)}) {
        if(!location.search) {
          const key=${JSON.stringify(findCheckpointKey(checkpoint.game))};
          localStorage.setItem(key,${JSON.stringify(JSON.stringify({ ...checkpoint, savedAt: Date.now() }))});
          localStorage.setItem('cloudforest.current-table-key',key);
        }
        const before=Element.prototype.before;
        Element.prototype.before=function(...nodes){
          if(nodes[0]?.getAttribute?.('href')==='table.css') window.releaseTableStyle=()=>before.apply(this,nodes);
          else before.apply(this,nodes);
        };
      }`,
			},
		);
		try {
			for (const query of ["?screen=table&game=collect&state=right", ""]) {
				assert.ok(
					await liveBindings.page.load(forestIndex.href + query, {
						width: 360,
						height: 740,
						wait: 500,
						origin: forestOrigin,
					}),
				);
				assert.ok(
					await liveBindings.page.js(`typeof releaseTableStyle==='function' && document.querySelector('.opening-table .masthead-logo').checkVisibility({visibilityProperty:true}) &&
          document.querySelector('nav.fam').checkVisibility({visibilityProperty:true}) && !document.querySelector('.setup').checkVisibility()`),
				);
				await liveBindings.page.js("releaseTableStyle()");
				for (
					let i = 0;
					i < 100 &&
					!(await liveBindings.page.js(
						"document.querySelector('#table').dataset.game",
					));
					i++
				)
					await sleep(30);
				assert.ok(
					await liveBindings.page.js(
						"document.querySelector('#table').checkVisibility() && !document.querySelector('.opening-table').checkVisibility()",
					),
				);
				assert.deepEqual(liveBindings.page.errors(), []);
			}
		} finally {
			await liveBindings.page.send("Page.removeScriptToEvaluateOnNewDocument", {
				identifier: injection.identifier,
			});
		}
	});
};
