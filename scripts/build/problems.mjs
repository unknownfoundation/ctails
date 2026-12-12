// A build's problems: warn() says one, and `problems` holds their count (a live binding: an importer reads it as it
// stands). Each site's build is a process of its own, so the count is that build's; it ends on the count and fails on
// any.
let problems = 0;

const warn = (message) => {
	problems++;
	console.error("build: " + message);
};

export { problems, warn };
