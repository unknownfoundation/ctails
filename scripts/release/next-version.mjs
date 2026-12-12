// Raises the site's version in package.json by the commits since its last raise, read in their conventional form: a
// breaking change (`type!:` or a `BREAKING CHANGE:` footer) raises the major number, a `feat` the minor one, any other
// commit the patch one. It prints the new version and the commits that decided it; with `--dry-run` it writes nothing.
//   node scripts/release/next-version.mjs [--since=<revision>] [--dry-run]
// Without `--since`, the commits counted are those after the last commit that changed the version in package.json.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { requireGitTree, ROOT } from "../build/places.mjs";

const MANIFEST = "package.json";
const VERSION = /^(\d+)\.(\d+)\.(\d+)$/;
const VERSION_FIELD = /("version"\s*:\s*")(\d+\.\d+\.\d+)(")/;
const BREAKING = /^[a-z]+(?:\([^)]*\))?!:|^BREAKING CHANGE:/m;
const FEATURE = /^feat(?:\([^)]*\))?:/;
// a separator no commit message holds, so each message is read whole with its body
const MESSAGE_END = "\u001e";

export function nextVersion(current, messages) {
	const parts = VERSION.exec(current);
	if (!parts)
		throw new Error(
			`package.json: version ${current} is not three whole numbers`,
		);
	if (!messages.length) return null;
	const [major, minor, patch] = parts.slice(1).map(Number);
	const breaking = messages.filter((message) => BREAKING.test(message));
	const features = messages.filter((message) => FEATURE.test(message));
	if (breaking.length)
		return { version: `${major + 1}.0.0`, raise: "major", because: breaking };
	if (features.length)
		return {
			version: `${major}.${minor + 1}.0`,
			raise: "minor",
			because: features,
		};
	return {
		version: `${major}.${minor}.${patch + 1}`,
		raise: "patch",
		because: messages,
	};
}

export function raisedManifest(manifest, version) {
	if (!VERSION_FIELD.test(manifest))
		throw new Error("package.json: no version field");
	return manifest.replace(
		VERSION_FIELD,
		(_, before, _old, after) => before + version + after,
	);
}

function git(...args) {
	return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
}

function lastRaise() {
	const path = git("rev-parse", "--show-prefix").trim() + MANIFEST;
	const commit = git(
		"log",
		"-1",
		"--format=%H",
		"-G",
		'"version"',
		"--",
		":(top,literal)" + path,
	).trim();
	if (!commit)
		throw new Error(
			"package.json: no commit has set its version; pass --since=<revision>",
		);
	return commit;
}

function run({ since, isDryRun }) {
	requireGitTree(ROOT);
	const from = since ?? lastRaise();
	const messages = git("log", "--format=%B" + MESSAGE_END, from + "..HEAD")
		.split(MESSAGE_END)
		.map((message) => message.trim())
		.filter(Boolean);
	const manifest = readFileSync(join(ROOT, MANIFEST), "utf8");
	const current = JSON.parse(manifest).version;
	const next = nextVersion(current, messages);
	if (!next) {
		console.error(
			`version: no commit since ${from.slice(0, 8)}; ${current} stays`,
		);
		return 1;
	}
	if (!isDryRun)
		writeFileSync(join(ROOT, MANIFEST), raisedManifest(manifest, next.version));
	console.log(
		`version: ${current} -> ${next.version} (${next.raise})${isDryRun ? ", not written" : ""}`,
	);
	for (const message of next.because)
		console.log("  " + message.split("\n")[0]);
	return 0;
}

if (
	process.argv[1] &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
	const args = process.argv.slice(2);
	const unknown = args.filter(
		(arg) => arg !== "--dry-run" && !arg.startsWith("--since="),
	);
	if (unknown.length) {
		console.error(
			"Usage: node scripts/release/next-version.mjs [--since=<revision>] [--dry-run]",
		);
		process.exitCode = 2;
	} else {
		const since = args
			.find((arg) => arg.startsWith("--since="))
			?.slice("--since=".length);
		process.exitCode = run({ since, isDryRun: args.includes("--dry-run") });
	}
}
