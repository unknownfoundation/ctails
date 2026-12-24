// The rung belongs to the seat plate. The shared question window reads this verdict.
export const renderLadderBoard = ({ state, showQuestion, question }) => {
	return { state, html: "", ...(showQuestion && { question: question() }) };
};
