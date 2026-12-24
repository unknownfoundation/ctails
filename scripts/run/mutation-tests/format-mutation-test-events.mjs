// Node's structured reporter distinguishes an assertion from a crash, failed import or hook.
export default async function* formatMutationTestEvents(events) {
	let hasAssertionFailed = false;
	let hasTestErrored = false;
	let hasTestPassed = false;

	for await (const event of events) {
		// An empty module cannot prove a behavior just because Node supplies a synthetic pass.
		if (
			event.type === "test:pass" &&
			event.data.entryFile &&
			event.data.details.type === "test" &&
			!event.data.skip &&
			!event.data.todo
		)
			hasTestPassed = true;
		if (event.type !== "test:fail") continue;
		const error = event.data.details.error;
		if (error.failureType === "subtestsFailed") continue;
		if (
			error.failureType === "testCodeFailure" &&
			error.cause?.code === "ERR_ASSERTION"
		)
			hasAssertionFailed = true;
		else hasTestErrored = true;
	}
	if (hasAssertionFailed && !hasTestErrored) yield "assertion failed\n";
	else if (hasTestPassed) yield "tests ran\n";
}
