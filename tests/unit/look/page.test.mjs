// Review jobs keep their full address. Even an output parent linked back into the repository is rejected.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	existsSync,
	mkdtempSync,
	realpathSync,
	rmSync,
	symlinkSync,
} from "node:fs";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { ROOT } from "../../lib/roots.mjs";
import { reportFixture } from "../../lib/report-fixture.mjs";
import {
	loadPage,
	pageJobs,
	reviewOutputPath,
} from "../../../scripts/look/page.mjs";

describe("browser tool arguments", () => {
	it("keeps query values and refuses duplicate names and traversal", () => {
		assert.deepEqual(pageJobs(["blue sky=page?q=a=b"]), [
			{ name: "blue sky", address: "page?q=a=b" },
		]);
		assert.throws(() => pageJobs(["same=a", "same=b"]), /repeated/);
		assert.throws(() => pageJobs(["../escape=a"]), /invalid/);
	});
	it("RP.01 refuses absolute and relative output paths outside the site", (t) => {
		const dir = mkdtempSync(join(tmpdir(), "review-output-"));
		t.after(() => rmSync(dir, { recursive: true, force: true }));
		for (const path of [dir, relative(process.cwd(), dir)]) {
			assert.throws(
				() => reviewOutputPath(path),
				/output must be in reports\/frames/,
			);
		}
	});

	it("RP.01 resolves relative and absolute frame paths inside the frames report kind", (t) => {
		const folder = reportFixture(t, "frames");
		const expected = join(realpathSync(folder), "frame.png");
		const direct = join(folder, "frame.png");
		const link = join(folder, "alias");
		symlinkSync(folder, link, "dir");
		for (const path of [
			direct,
			relative(process.cwd(), direct),
			join(link, "frame.png"),
		]) {
			assert.equal(reviewOutputPath(path), expected);
		}
		assert.equal(
			reviewOutputPath(join(ROOT, "reports/frames/direct.png")),
			join(realpathSync(ROOT), "reports/frames/direct.png"),
		);
		assert.throws(
			() => reviewOutputPath(join(ROOT, "reports/frame.png")),
			/output must be in reports\/frames/,
		);
	});

	it("opens a relative page path with its query and fragment", async () => {
		const loaded = [];
		const page = {
			load(url) {
				loaded.push(url);
			},
			js() {
				return true;
			},
			send() {
				return { frameTree: { frame: { url: loaded[0] } } };
			},
		};
		await loadPage(page, "page.html?view=cards#title", {
			width: 360,
			height: 740,
		});
		assert.match(loaded[0], /^file:.*\/page\.html\?view=cards#title$/);
	});

	it("RP.01 refuses links into or out of the frame report kind before a frame can be written", (t) => {
		const outside = mkdtempSync(join(tmpdir(), "review-output-"));
		t.after(() => rmSync(outside, { recursive: true, force: true }));
		const inside = reportFixture(t, "frames");
		symlinkSync(inside, join(outside, "incoming"), "dir");
		symlinkSync(outside, join(inside, "outgoing"), "dir");
		for (const path of [
			join(outside, "incoming", "frame.png"),
			join(inside, "outgoing", "frame.png"),
		]) {
			assert.throws(
				() => reviewOutputPath(path),
				/output must be in reports\/frames/,
			);
		}
		assert.ok(!existsSync(join(outside, "frame.png")));
		assert.ok(!existsSync(join(inside, "frame.png")));
	});
});
