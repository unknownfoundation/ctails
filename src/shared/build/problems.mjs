// An isolated build keeps its own live count of faults for the exit status.
/** @type {number} */
let problems = 0;

const writeBuildProblem = (message) => {
	problems++;
	process.stderr.write(`build: ${message}\n`);
};

/** @returns {number} */
const readBuildProblemCount = () => problems;

export { readBuildProblemCount, writeBuildProblem };
