// Every face reads the same spoken name for a given joker's art.
export const formatJokerArtKey = (artId) =>
	"card.jokerArt." +
	artId.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
