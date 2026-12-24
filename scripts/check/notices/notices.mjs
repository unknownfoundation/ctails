// Every delivered page needs its required notices, with an AWS credit wherever the page shows an AWS icon.
// Products: held
// Usage: [<site>] [--dry] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { BUILT_EVIDENCE } from "../built-evidence/settings.mjs";
import { NOTICE_WORDS } from "./notice-words.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import {
	CHECK_POLICIES,
	readCheckPolicy,
} from "../check-policies/read-check-policy.mjs";
import { runBuilt } from "../built-evidence/read-built-evidence.mjs";
import { checkPageNotices } from "./check-page-notices.mjs";
import { PLANTS } from "./build-finding-plants.mjs";

export const runNotices = (
	checkContext,
	{ readPolicy = readCheckPolicy } = {},
) =>
	runBuilt({
		checkContext,
		policy: CHECK_POLICIES,
		readPolicy,
		check: "notices",
		plants: PLANTS,
		checkPages: (input) => checkPageNotices(input, NOTICE_WORDS),
		units: [
			[
				"notices",
				"the pages of a held site hold no element marked data-notice",
			],
		],
	});

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), {
		...CHECK_CONTEXT,
		evidence: BUILT_EVIDENCE,
	});
	process.exitCode = writeOutputReport(runNotices(context));
}
