// Each tool's report kind has one output folder.
export const REPORT_ROOT = "reports";

export const REPORT_FOLDERS = Object.freeze({
	checks: `${REPORT_ROOT}/checks`,
	tests: `${REPORT_ROOT}/tests`,
	acceptance: `${REPORT_ROOT}/acceptance`,
	addresses: `${REPORT_ROOT}/addresses`,
	frames: `${REPORT_ROOT}/frames`,
	designSystem: `${REPORT_ROOT}/design-system`,
});
