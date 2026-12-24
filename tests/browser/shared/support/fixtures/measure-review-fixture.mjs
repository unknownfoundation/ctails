// Fake reviews, loaders and captures that the review runner tests share.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { reportFixture } from "../../../../../scripts/shared/testing/fixtures/report-fixture.mjs";
import { settleSunsetFrame } from "../frames/sunset-arrival-settle.mjs";
import { folder } from "../../../../../scripts/shared/testing/fixtures/review-fixture.mjs";
import { PLANTED_SITE, state, plant } from "./plant-review-runner.mjs";

const DEFAULT_VIEW_WIDTH = 3;

export const measure = ({ t, runnerFile, browserCode, flags }) => {
	const dir = folder(t);
	const out = reportFixture(t, "frames");
	plant(dir, runnerFile);
	const browserPath = join(
		dir,
		"scripts/shared/browser-preview/chrome-devtools-session.mjs",
	);
	unlinkSync(browserPath);
	writeFileSync(
		browserPath,
		`
    import { frame } from ${JSON.stringify(new URL("../../../../../scripts/shared/testing/fixtures/review-fixture.mjs", import.meta.url).href)};
    export const sleep = async () => {};
    export const viewsOf = value => value.split(',').map(width => [width, Number(width), 1]);
    export function browser(_port, options) {
      if (${Boolean(browserCode.sunset)} && !options.softwareRaster) throw new Error('Sunset frame test needs software rasterization');
      const opens = new Map();
      let url, capture, moment, sunsetReady;
      const reference = () => new URL(url).pathname.includes('/design/');
      const changes = () => ${browserCode.changes ?? "false"};
      return {
        load(address) {
          url = address;
          sunsetReady = false;
          capture = (opens.get(url) ?? 0) + 1;
          opens.set(url, capture);
          process.stdout.write('take ' + (reference() ? 'A' : 'B') + ' ' + capture + '\\n');
          return ${browserCode.loads ?? "true"};
        },
        js(expression) {
          if (expression === 'location.href') return url;
          if (expression === 'document.querySelector(".dial-date").dateTime') return ${JSON.stringify(browserCode.day ?? "")};
          if (expression === 'Math.round(window.scrollY)') return 0;
          if (expression.startsWith('getComputedStyle(document.body)')) return false;
          if (expression.includes(${JSON.stringify(String(settleSunsetFrame))})) {
            sunsetReady = true;
            return true;
          }
          if (expression.includes('getClientRects')) return ${browserCode.layout ?? '["layout"]'};
          if (expression.includes('querySelectorAll')) return ${browserCode.controls ?? '["button · Play · "]'};
          return 1;
        },
        captureFrame() { return ${browserCode.frame ?? "frame([0, changes() ? 255 : 0, 0])"}; },
        hold(at) { moment = at; process.stdout.write('held ' + at + '\\n'); return 1; },
        press() { process.stdout.write('pressed\\n'); return true; },
        heard() { return [reference() ? 'tone A' : 'tone B']; },
        act() {}, errors: () => ${browserCode.errors ?? "[]"}, animations: () => ['slide'], close() {},
      };
    }
  `,
	);
	if (browserCode.state) {
		const candidate = { ...state, state: browserCode.state };
		mkdirSync(join(dir, "src", PLANTED_SITE), { recursive: true });
		writeFileSync(
			join(dir, "src", PLANTED_SITE, "page-registry.json"),
			JSON.stringify({ states: [candidate], pages: { [state.page]: {} } }),
		);
	}
	if (browserCode.scene) {
		mkdirSync(join(dir, "tests", "browser", PLANTED_SITE, "motion"), {
			recursive: true,
		});
		writeFileSync(
			join(dir, "tests", "browser", PLANTED_SITE, "motion", "scenes.json"),
			JSON.stringify([browserCode.scene]),
		);
	}
	const view = `--views=${browserCode.width ?? DEFAULT_VIEW_WIDTH}`;
	const entry = browserCode.sunset
		? [
				"tests/browser/shared/support/frames/same.mjs",
				"9250",
				join(dir, "design"),
				join(dir, "dist"),
				join(dir, "src", PLANTED_SITE, "page-registry.json"),
				"--site=cloudsunset",
			]
		: [runnerFile, "site", `--design=${join(dir, "design")}`];
	const [script, ...operands] = entry;
	const result = spawnSync(
		process.execPath,
		[join(dir, script), ...operands, view, `--out=${out}`, ...flags],
		{ encoding: "utf8" },
	);
	assert.equal(
		result.status,
		browserCode.status ?? 1,
		result.stdout + result.stderr,
	);
	return {
		output: result.stdout,
		out,
		pairs: JSON.parse(readFileSync(join(out, "index.json"))).pairs,
	};
};
