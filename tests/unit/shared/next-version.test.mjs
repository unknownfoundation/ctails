// The next version is chosen by the commits since the last raise, by the conventional form of their messages:
// a change that breaks what readers or saved progress rely on raises the major number, a new feature the minor one,
// anything else the patch one; no commit since the last raise raises nothing.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	nextVersion,
	raisedManifest,
} from "../../../scripts/release/next-version.mjs";

describe("the next version of the site", () => {
	it("raises the patch number when the commits only fix and tidy", () => {
		const next = nextVersion("1.1.0", [
			"fix: Collect icons stay behind their frame",
			"chore: shorter comments",
		]);
		assert.equal(next.version, "1.1.1");
		assert.equal(next.raise, "patch");
	});

	it("raises the minor number and resets the patch one when a commit adds a feature", () => {
		const next = nextVersion("1.1.3", [
			"fix: a gap",
			"feat: one Search the web tool for the four sites",
		]);
		assert.equal(next.version, "1.2.0");
		assert.equal(next.raise, "minor");
		assert.deepEqual(next.because, [
			"feat: one Search the web tool for the four sites",
		]);
	});

	it("raises the major number for a breaking change, by the mark after the type or a footer", () => {
		assert.equal(
			nextVersion("1.4.2", ["feat!: pages move to new addresses"]).version,
			"2.0.0",
		);
		assert.equal(
			nextVersion("1.4.2", [
				"fix(forest): saves\n\nBREAKING CHANGE: saved games of 1.x no longer open",
			]).version,
			"2.0.0",
		);
	});

	it("raises nothing when no commit stands since the last raise", () => {
		assert.equal(nextVersion("1.1.0", []), null);
	});

	it("refuses a version that is not three whole numbers", () => {
		assert.throws(() => nextVersion("1.1", ["fix: a gap"]), /1\.1/);
	});

	it("writes the new version into the manifest and keeps the rest of its text", () => {
		const manifest =
			'{\n  "name": "ctales",\n  "version": "1.1.0",\n  "private": true\n}\n';
		assert.equal(
			raisedManifest(manifest, "1.2.0"),
			manifest.replace('"1.1.0"', '"1.2.0"'),
		);
	});
});
