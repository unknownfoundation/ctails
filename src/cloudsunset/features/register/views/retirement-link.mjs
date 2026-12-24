// Leave a ready link alone when its destination stays the same.
export const paintRetirementLink = (link, linkAddress) => {
	if (link.getAttribute("href") !== linkAddress)
		link.setAttribute("href", linkAddress);
};
