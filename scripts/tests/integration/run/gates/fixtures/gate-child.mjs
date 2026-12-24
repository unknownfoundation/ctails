import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { formatTestSummary } from "../../../../../shared/testing/fixtures/gate-transcripts.mjs";
import { readMatrixCensus } from "../../../../../shared/testing/fixtures/read-matrix-census.mjs";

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
	case "unit":
	case "integration-tests":
		process.stdout.write(formatTestSummary());
		process.exitCode = Number(stage === "unit" && outcome === "failed");
		break;
	case "review-checks":
		if (process.env.SITE_REVIEW_ADDRESSES !== "1")
			throw new Error("review checks require review mode");
		writeLine("all: 41 checks run, 0 failed");
		break;
	case "forest-matrix": {
		const { cellCount, gameCount } = readMatrixCensus();
		writeLine(
			`played-games: ${cellCount} cells, ${gameCount} games, 123456 steps, 0 findings`,
		);
		break;
	}
	case "browser":
		if (
			process.env.SITE_TEST_BUILD_READY !== "1" ||
			process.env.SITE_REVIEW_ADDRESSES !== "1"
		)
			throw new Error("browser acceptance requires the prepared review build");
		writeLine(
			JSON.stringify({
				stats: { expected: 4, unexpected: 0, flaky: 0, skipped: 0 },
				mode: readFileSync(modeFile, "utf8"),
			}),
		);
		break;
	default:
		throw new Error(`Unrecognized fixture stage ${stage}`);
}
