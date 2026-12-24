// A short source excerpt keeps the diagnostic readable.

const QUOTED_TEXT_LENGTH = 40;

export const formatDiagnosticText = (text) =>
	text.length > QUOTED_TEXT_LENGTH
		? `${text.slice(0, QUOTED_TEXT_LENGTH)}...`
		: text;

export const countLineNumber = (text, index) =>
	text.slice(0, index).split("\n").length;
