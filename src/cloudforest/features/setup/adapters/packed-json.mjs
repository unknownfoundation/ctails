// A packed part is decoded through the browser's gzip stream.
export async function readPackedJson(packed) {
	const bytes = Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0));
	const stream = new Blob([bytes])
		.stream()
		.pipeThrough(new DecompressionStream("gzip"));
	return await new Response(stream).json();
}
