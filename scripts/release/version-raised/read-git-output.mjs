// Release commands read revisions from the same Git tree.
import { execFileSync } from "node:child_process";
import { ROOT } from "../../../src/shared/build/source-files.mjs";

export const buildGitOutputReader =
	({ root = ROOT, execute = execFileSync } = {}) =>
	(...args) => {
		return execute("git", args, { cwd: root, encoding: "utf8" });
	};

export const readGitOutput = buildGitOutputReader();
