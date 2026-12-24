// The quiz supplies the translated order of minutes and seconds.
import {
	MILLISECONDS_PER_SECOND,
	MINUTES_PER_HOUR,
	SECONDS_PER_MINUTE,
} from "../consts/time.mjs";

const SECONDS_PER_HOUR = SECONDS_PER_MINUTE * MINUTES_PER_HOUR;

const SECOND_FIGURE_COUNT = 2;

const formatSecondDigits = (value) =>
	String(value).padStart(SECOND_FIGURE_COUNT, "0");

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

export const buildElapsedClock = (
	milliseconds,
	{ showsHours = false } = {},
) => {
	const seconds = Math.floor(milliseconds / MILLISECONDS_PER_SECOND);
	const hours = Math.floor(seconds / SECONDS_PER_HOUR);
	const minutes = Math.floor(seconds / SECONDS_PER_MINUTE) % MINUTES_PER_HOUR;
	const remainingSeconds = seconds % SECONDS_PER_MINUTE;
	const secondsFigure = formatSecondDigits(remainingSeconds);
	const duration = `PT${hours}H${minutes}M${remainingSeconds}S`;
	if (showsHours)
		return {
			reading: `${formatSecondDigits(hours)}:${formatSecondDigits(minutes)}:${secondsFigure}`,
			duration,
		};

	const reading = hours
		? `${hours}:${formatSecondDigits(minutes)}:${secondsFigure}`
		: `${minutes}:${secondsFigure}`;

	return { reading, duration };
};
