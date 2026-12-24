// Preview commands share a local browser connection and report destination.
import { REPORT_FOLDERS } from "../config/report-folders.mjs";
import { ROOT } from "../testing/roots.mjs";

export const LOOK_PREVIEW = Object.freeze({
	site: ROOT,
	folder: REPORT_FOLDERS.frames,
	port: 9720,
	lastPort: 65535,
	loadWait: 900,
	captureWidths: "360,1440",
	captureMaxChecks: "2",
	pairHeight: 900,
	labelHeight: 28,
	pairGap: 24,
	settleMs: 150,
	phoneBoxBelow: 1000,
	anchorMargin: 80,
	stepSettleMs: 1200,
});

export const BROWSER_SESSION = Object.freeze({
	// the tail of a browser's startup output kept to find its debugging address
	startupStderrBytes: 4096,
	// the one 32-bit cell a synchronous pause waits on
	pauseBytes: 4,
});
