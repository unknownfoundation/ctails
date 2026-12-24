export const readEntranceCloud = ({
	isDesktopEntranceVisible,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
}) => {
	return isDesktopEntranceVisible()
		? readDesktopEntranceCloud()
		: readPhoneEntranceCloud();
};
