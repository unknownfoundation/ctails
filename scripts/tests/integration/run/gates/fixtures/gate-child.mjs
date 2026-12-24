import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { formatTestSummary } from "../../../../../shared/testing/fixtures/gate-transcripts.mjs";

const [stage, outcome] = process.argv.slice(2);
const modeFile = join(process.cwd(), "publication-mode");
const writeLine = (line) => process.stdout.write(`${line}\n`);

switch (stage) {
	case "build":
	case "review-build":
		writeFileSync(
			modeFile,
			process.env.SITE_REVIEW_ADDRESSES === "1" ? "review" : "published",
		);
		writeLine("site: 4 products, 1 shared files, 5 files total");
		process.exitCode = Number(stage === "build" && outcome === "blocked");
		break;
	case "published-addresses":
		writeLine(`address publication build: ${readFileSync(modeFile, "utf8")}`);
		writeLine("all: 1 checks run, 0 failed");
		break;
	case "golden":
		writeLine("build: no golden saved");
		break;
	case "unit":
	case "build-tests":
		process.stdout.write(formatTestSummary());
		process.exitCode = Number(stage === "unit" && outcome === "failed");
		break;
	case "browser":
		writeLine(`acceptance build: ${readFileSync(modeFile, "utf8")}`);
		writeLine("accept: 4 products, 4 accepted, 0 refused");
		break;
	default:
		throw new Error(`Unrecognized fixture stage ${stage}`);
}
