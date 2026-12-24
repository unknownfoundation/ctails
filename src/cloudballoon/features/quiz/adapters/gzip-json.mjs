// Decode the embedded catalogue and the verified area-part payloads.
export const readGzipJson = (text) => {
	const bytes = Uint8Array.from(atob(text), (character) =>
		character.charCodeAt(0),
	);
	const stream = new Blob([bytes])
		.stream()
		.pipeThrough(new DecompressionStream("gzip"));
	return new Response(stream).json();
};
