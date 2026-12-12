// Exercise both journal commands with a private journal and its frames.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	readFileSync,
	readdirSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { copySourceFiles, makeTree, removeTrees } from "../checks/tree.mjs";

const screen = "cloudsoup/index.html";
const registry = { states: [{ page: screen, state: "" }] };
const journal = "journal.json";
const published = "reports/changes/published/index.html";
const removal = {
	id: "cloudsoup-001",
	site: "cloudsoup",
	screen,
	what: "Old link",
	kind: "removed",
	was: "A link",
	is: null,
	why: "The destination closed",
	removal: 7,
	frames: {
		before: {
			360: "frames/cloudsoup-001-before-360.png",
			1440: "frames/cloudsoup-001-before-1440.png",
		},
		after: null,
	},
};

function journalTree(t, files) {
	const root = makeTree({
		"src/cloudsoup/pages.json": registry,
		[journal]: [removal],
		...Object.fromEntries(
			Object.values(removal.frames.before).map((path) => [path, "Held frame"]),
		),
		...files,
	});
	t.after(removeTrees);
	for (const folder of ["scripts/changes", "scripts/test", "tests/lib"]) {
		cpSync(new URL("../../../" + folder, import.meta.url), join(root, folder), {
			recursive: true,
		});
	}
	for (const path of [
		"src/shared/lib/escape.mjs",
		"scripts/build/places.mjs",
	]) {
		cpSync(new URL("../../../" + path, import.meta.url), join(root, path));
	}
	copySourceFiles(root);
	return root;
}

const command = (root, name, ...args) =>
	spawnSync(process.execPath, [`scripts/changes/${name}.mjs`, ...args], {
		cwd: root,
		encoding: "utf8",
	});

describe("the journal of changes", () => {
	it("RP.01 RP.02 publishes the journal and its frames only in the changes report kind", (t) => {
		const root = journalTree(t, {});
		const added = {
			...removal,
			kind: "added",
			removal: null,
			was: null,
			is: "A link",
			frames: {
				before: null,
				after: {
					360: "frames/cloudsoup-001-after-360.png",
					1440: "frames/cloudsoup-001-after-1440.png",
				},
			},
		};
		writeFileSync(join(root, journal), JSON.stringify([added]));
		for (const path of Object.values(added.frames.after))
			writeFileSync(join(root, path), "Held frame");
		const render = (output) => command(root, "page", journal, output);
		const accepted = render("reports/changes/review");
		assert.equal(accepted.status, 0, accepted.stderr);
		assert.match(accepted.stdout, /1 rows .*2 frames copied/);
		assert.match(
			readFileSync(join(root, "reports/changes/review/index.html"), "utf8"),
			/cloudsoup-001/,
		);
		assert.deepEqual(
			readdirSync(join(root, "reports/changes/review/frames")).sort(),
			["cloudsoup-001-after-1440.png", "cloudsoup-001-after-360.png"],
		);

		for (const output of [
			"reports",
			["test", "results"].join("-"),
			"published",
		]) {
			const refused = render(output);
			assert.equal(refused.status, 2, refused.stdout + refused.stderr);
			assert.match(refused.stderr, /output must be in reports\/changes/);
			assert.ok(!existsSync(join(root, output, "index.html")));
		}
	});

	it("N038 names a missing removal list and publishes a red row for a missing number", (t) => {
		const root = journalTree(t, { [published]: "Previous publication" });
		const allowed = "allowed.md";
		const render = (...args) =>
			command(root, "page", journal, "reports/changes/published", ...args);
		const missing = render("--allowed=" + allowed);
		assert.equal(missing.status, 2, missing.stderr);
		assert.equal(
			missing.stderr.trim(),
			"changes page: allowed.md: list of allowed removals is missing",
		);
		assert.equal(
			readFileSync(join(root, published), "utf8"),
			"Previous publication",
		);

		writeFileSync(join(root, allowed), "| 8 | Unrelated link | Soup |\n");
		const red = render("--allowed=" + allowed);
		assert.equal(red.status, 1, red.stderr || red.stdout);
		assert.match(
			red.stdout,
			/^changes page: red: cloudsoup-001: item 7 is not on the list of allowed removals$/m,
		);
		assert.match(
			red.stdout,
			/1 removed without an allowed item, written to reports\/changes\/published\/index\.html/,
		);
		assert.match(
			readFileSync(join(root, published), "utf8"),
			/id="cloudsoup-001" class="row is-red"/,
		);

		writeFileSync(join(root, allowed), "| 7 | Old link | Soup |\n");
		const green = render("--allowed=" + allowed);
		assert.equal(green.status, 0, green.stderr);
		assert.match(
			green.stdout,
			/2 frames copied, 0 removed without an allowed item/,
		);
		assert.doesNotMatch(
			readFileSync(join(root, published), "utf8"),
			/class="row is-red"/,
		);
	});

	it("N039 leaves the last journal and frames intact if a matching after capture fails", (t) => {
		const root = journalTree(t, {
			[`reference/dist/${screen}`]: "<p>Before</p>",
			[`dist/${screen}`]: "<p>After</p>",
			[published]: "Previous publication",
			"fail-after": "",
		});
		writeFileSync(
			join(root, "tests/lib/browser.mjs"),
			`
      import { existsSync } from 'node:fs';
      export const viewsOf = widths => widths.split(',').map(Number).map(width => [String(width), width, 900]);
      export async function browser() {
        let capture;
        return {
          async load(url, { width }) {
            capture = (new URL(url).pathname.includes('/reference/') ? 'before' : 'after') + ' at ' + width;
            return true;
          },
          async frame() {
            console.log('capture ' + capture);
            if (capture === 'after at 360' && existsSync('fail-after')) throw new Error('recorded screenshot failure');
            return Buffer.from(capture);
          },
          async close() { console.log('capture closed'); },
        };
      }
    `,
		);
		const record = () =>
			command(
				root,
				"add",
				journal,
				"--site=cloudsoup",
				"--screen=" + screen,
				"--kind=changed",
				"--what=Link",
				"--was=Old link",
				"--is=New link",
				"--why=Moved",
				"--before=reference",
			);
		const file = join(root, journal);
		const original = readFileSync(file);
		const frameFolder = join(root, "frames");
		const held = Object.values(removal.frames.before).map((path) =>
			readFileSync(join(root, path)),
		);
		const listing = readdirSync(frameFolder);
		const refused = record();
		assert.equal(refused.status, 3, refused.stderr);
		assert.deepEqual(refused.stdout.trim().split("\n"), [
			"capture before at 360",
			"capture before at 1440",
			"capture after at 360",
			"capture closed",
		]);
		assert.deepEqual(readFileSync(file), original);
		assert.deepEqual(readdirSync(frameFolder), listing);
		assert.deepEqual(
			Object.values(removal.frames.before).map((path) =>
				readFileSync(join(root, path)),
			),
			held,
		);
		assert.equal(
			readFileSync(join(root, published), "utf8"),
			"Previous publication",
		);
		assert.match(
			refused.stderr,
			/after at 360: could not capture frames\/cloudsoup-002-after-360\.png: recorded screenshot failure/,
		);

		unlinkSync(join(root, "fail-after"));
		const recorded = record();
		assert.equal(recorded.status, 0, recorded.stderr);
		assert.match(
			recorded.stdout,
			/cloudsoup-002.*4 frames, 2 rows in the journal/,
		);
		const rows = JSON.parse(readFileSync(file, "utf8"));
		assert.equal(rows.length, 2);
		assert.deepEqual(rows[0], removal);
		for (const side of ["before", "after"]) {
			for (const width of [360, 1440]) {
				const path = `frames/cloudsoup-002-${side}-${width}.png`;
				assert.equal(rows[1].frames[side][width], path);
				assert.equal(
					readFileSync(join(root, path), "utf8"),
					`${side} at ${width}`,
				);
			}
		}
	});
});
