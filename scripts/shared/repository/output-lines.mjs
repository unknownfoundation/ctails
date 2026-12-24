// Command messages keep their stream, formatting and final line break.
import { formatWithOptions } from "node:util";

const writeLine = (stream, values) => {
	const options = {
		colors: stream.isTTY === true && stream.getColorDepth?.() > 2,
	};

	stream.write(formatWithOptions(options, ...values) + "\n");
};

export const buildOutputWriters = (streams) => ({
	writeOutputLine: (...values) => writeLine(streams.stdout, values),
	writeProblemLine: (...values) => writeLine(streams.stderr, values),
});

export const { writeOutputLine, writeProblemLine } =
	buildOutputWriters(process);

export const writeOutputReport = ({ lines, code }) => {
	for (const line of lines) writeOutputLine(line);

	return code;
};
