// The quiz supplies the translated order of minutes and seconds.
export const SECONDS_PER_MINUTE = 60;
const SECOND_FIGURE_COUNT = 2;

export const formatClockFigure = (
	totalSeconds,
	render = ({ minutes, seconds }) => `${minutes}:${seconds}`,
) => {
	const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
	const seconds = String(totalSeconds % SECONDS_PER_MINUTE).padStart(
		SECOND_FIGURE_COUNT,
		"0",
	);

	return render({ minutes, seconds });
};
