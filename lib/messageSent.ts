/** The boat on the puddle sets sail when somebody sends me a message. */
export const messageWatchers = new Set<() => void>();
