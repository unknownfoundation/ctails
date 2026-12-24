// Leave a ready link alone when its destination stays the same.
export function paintRetirementLink(link, href) {
	if (link.getAttribute("href") !== href) link.setAttribute("href", href);
}
