// A hidden HTML comment at the end of every comment a factory agent posts on a
// pull request. The factory posts with FACTORY_PAT, a person's token, so GitHub
// shows the agent's comments under that person's name: the marker is the only
// way to tell them apart from the person's own replies.
export const AGENT_MARKER = '<!-- factory:agent -->';

export const withAgentMarker = (body: string): string => `${body}\n\n${AGENT_MARKER}`;

export const hasAgentMarker = (body: string): boolean => body.includes(AGENT_MARKER);
