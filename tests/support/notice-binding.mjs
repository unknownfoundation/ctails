// The product logic tests request bundles before minification so the notice receiver can be supplied at its original presentation binding.
export function withNoticeBinding(script) {
	return script.replace(
		"pageNotices = bindNotices(document);",
		"pageNotices = window.notices;",
	);
}
