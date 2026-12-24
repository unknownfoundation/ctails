// The recap expresses a duration as a clock reading.

const SECOND_MS = 1000;
const MINUTE_SECONDS = 60;
const HOUR_SECONDS = MINUTE_SECONDS * MINUTE_SECONDS;

export function tableClock(milliseconds) {
	const seconds = Math.floor(milliseconds / SECOND_MS);
	const hours = Math.floor(seconds / HOUR_SECONDS);
	const minutes = Math.floor(seconds / MINUTE_SECONDS) % MINUTE_SECONDS;
	const digits = (value) => String(value).padStart(2, "0");
	return hours
		? hours + ":" + digits(minutes) + ":" + digits(seconds % MINUTE_SECONDS)
		: minutes + ":" + digits(seconds % MINUTE_SECONDS);
}
