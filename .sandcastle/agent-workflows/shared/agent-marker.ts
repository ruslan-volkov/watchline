export const AGENT_MARKER = '<!-- factory:agent -->';

export const withAgentMarker = (body: string): string => `${body}\n\n${AGENT_MARKER}`;

export const hasAgentMarker = (body: string): boolean => body.includes(AGENT_MARKER);
