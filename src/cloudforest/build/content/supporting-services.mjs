// A thread row names either a service card or a term. Only a service has a card to link and a name to show, so a term row supports no service.

/**
 * @param {{card: {service?: string}, pointer: string}[]} thread the rows of a page's thread
 * @param {{serviceNames: Map<string, string>, buildCardAddress: (card: any, pointer: string) => string}} input
 * @returns {[string, string][]} each supporting service by the address of its card, with its name
 */
export function listSupportingServices(
	thread,
	{ serviceNames, buildCardAddress },
) {
	const supporting = new Map();
	for (const { card, pointer } of thread) {
		if (card.service === undefined) continue;
		const name = serviceNames.get(card.service);
		if (!name)
			throw new Error(`No name for supporting service ${card.service}`);
		supporting.set(buildCardAddress(card, pointer), name);
	}
	return [...supporting];
}
