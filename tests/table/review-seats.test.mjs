// node --test tests/table/review-seats.test.mjs
// The review addresses of every game with a table honour the seats parameter, and Flash's plate carries its unit.
import { resolveSourceUrl } from "../lib/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { forestIndex, forestOrigin, openTable } from "./table-page.mjs";

const SHARED_WIN_WORDS = JSON.parse(
	readFileSync(resolveSourceUrl("src/cloudforest/locales/end.json"), "utf8"),
);
const WIDTH = 1440;
const SEAT_COUNTS = [2, 3];
const GAMES = [
	["Collect", "?game=collect&state=ready"],

	["Ladder", "?game=ladder&state=choose"],
	["Flash", "?game=flash&state=pick"],
];
const FLASH_TABLE = "?game=flash&state=pick";
const VISIBLE_SEATS =
	"[...document.querySelectorAll('.seat')].filter(seat=>seat.checkVisibility()).length";

let page;
describe("The review addresses of the games", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const [name, address] of GAMES)
		for (const count of SEAT_COUNTS) {
			it(
				name +
					" opens a table of " +
					count +
					" seats when the address asks for " +
					count,
				async () => {
					await openTable(page, address + "&seats=" + count, WIDTH);
					assert.equal(await page.js(VISIBLE_SEATS), count);
				},
			);
		}
	it("shows each seat of Flash's table its score with its unit", async () => {
		await openTable(page, FLASH_TABLE, WIDTH);
		const scores = await page.js(
			"[...document.querySelectorAll('.seat .score')].map(score=>score.textContent.trim())",
		);
		assert.equal(scores.length, 4);
		for (const score of scores) assert.match(score, /^\d+ points?$/);
	});
});

describe("The end review table", () => {
	let page;
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const [width, height] of [
		[1440, 847],
		[360, 780],
	])
		it("opens every linked outcome at " + width, async () => {
			await page.load(new URL("review-cases.html", forestIndex).href, {
				width,
				height,
				wait: 300,
				origin: forestOrigin,
			});
			const links = await page.js(
				"[...document.querySelectorAll('table a')].map(a=>a.search)",
			);
			assert.equal(new Set(links).size, 80);
			for (const link of links) {
				const params = new URLSearchParams(link),
					count = Number(params.get("seats")),
					outcome = params.get("outcome");
				const first =
					outcome === "all-tied"
						? count
						: outcome.startsWith("shared-first-")
							? Number(outcome.at(-1))
							: 1;
				await openTable(page, link + "&ceremony=1", width, height);
				const result = await page.js(`(()=>{
        const end=document.querySelector('#end');
        return {screen:document.querySelector('main').dataset.screen,game:end.dataset.game,winner:end.querySelector('.end-winner').textContent.replaceAll('\u00a0',' '),
          seats:[...end.querySelectorAll('.end-seat')].map(seat=>{
            const figure=seat.querySelector('.end-figure'),box=figure.getBoundingClientRect();
            return {id:seat.dataset.seat,place:Number(seat.dataset.place),height:box.height,stumps:figure.querySelectorAll('.w-stump').length,
              moves:figure.getAnimations({subtree:true}).length>0};
          })};
      })()`);
				assert.equal(result.screen, "end", link);
				assert.equal(result.game, params.get("game"));
				assert.equal(result.seats.length, count);
				const ranks = Array.from({ length: count }, (_, i) =>
					i < first ? 1 : outcome === "shared-second" ? 2 : i + 1,
				);
				assert.deepEqual(
					result.seats.map((s) => s.place),
					ranks,
					link,
				);
				for (const seat of result.seats) {
					assert.equal(seat.stumps, 1, link);
					assert.ok(seat.height > 0);
					assert.equal(
						seat.height,
						result.seats.find((s) => s.place === seat.place).height,
						link,
					);
					assert.equal(seat.moves, seat.place === 1, link);
				}
				// places shared at the top are announced by the headline: two winners by name, three or four as a share of the win
				if (first === 2) assert.match(result.winner, /^.+ and .+ win$/, link);
				if (first === 3)
					assert.equal(result.winner, SHARED_WIN_WORDS.threeWinners, link);
				if (first === 4)
					assert.equal(result.winner, SHARED_WIN_WORDS.fourWinners, link);
				if (count === 1)
					assert.equal(result.winner, SHARED_WIN_WORDS.solo, link);
				else if (first === 1) assert.match(result.winner, /^.+ wins$/, link);
				if (
					params.get("game") === "collect" &&
					count === 4 &&
					params.get("end") === "decks" &&
					outcome === "shared-first-2"
				) {
					assert.deepEqual(
						result.seats.filter((s) => s.moves).map((s) => s.id),
						["1", "3"],
					);
				}
			}
			await openTable(
				page,
				"?screen=end&game=collect&seats=2&end=early&outcome=shared-second",
				width,
				height,
			);
			assert.notEqual(
				await page.js("document.querySelector('main').dataset.screen"),
				"end",
			);
		});
});
