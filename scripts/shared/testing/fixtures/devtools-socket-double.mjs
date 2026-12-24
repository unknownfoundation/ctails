// A DevTools socket for tests: it opens on the next tick, and a test answers each request through it as the browser would.
export class DevToolsSocketDouble extends EventTarget {
	readyState = WebSocket.CONNECTING;
	constructor() {
		super();
		setImmediate(() => {
			this.readyState = WebSocket.OPEN;
			this.dispatchEvent(new Event("open"));
		});
	}
	writeProtocolMessage(message) {
		this.dispatchEvent(
			new MessageEvent("message", {
				data: JSON.stringify(message),
			}),
		);
	}
	close() {
		this.dispatchEvent(new Event("close"));
	}
}
