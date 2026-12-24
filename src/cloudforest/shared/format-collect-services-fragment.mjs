const COLLECT_SERVICES_FRAGMENT_PREFIX = "services-";

export const formatCollectServicesFragment = (services, defaultListEntries) =>
	services === defaultListEntries
		? ""
		: COLLECT_SERVICES_FRAGMENT_PREFIX + services;
