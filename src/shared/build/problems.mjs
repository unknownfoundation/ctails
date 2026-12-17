// An isolated build keeps its own live count of faults for the exit status.
let problems = 0;

const writeBuildProblem = (message) => {
	problems++;
	// biome-ignore lint/suspicious/noConsole: The build reports each recorded failure to its caller's diagnostic stream.
	console.error(`build: ${message}`);
};

const readBuildProblemCount = () => problems;

export { readBuildProblemCount, writeBuildProblem };
