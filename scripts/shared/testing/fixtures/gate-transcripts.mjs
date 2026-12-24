export const formatTestSummary = ({
	tests = 2,
	pass = 2,
	fail = 0,
	skipped = 0,
} = {}) => `1..2
# tests ${tests}
# suites 0
# pass ${pass}
# fail ${fail}
# cancelled 0
# skipped ${skipped}
# todo 0
# duration_ms 1
`;
