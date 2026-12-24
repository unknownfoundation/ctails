export function readEntranceCloud({
	isDesktopEntranceVisible,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
}) {
	return isDesktopEntranceVisible()
		? readDesktopEntranceCloud()
		: readPhoneEntranceCloud();
}
