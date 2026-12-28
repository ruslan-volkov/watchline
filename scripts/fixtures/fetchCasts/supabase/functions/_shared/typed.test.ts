import { fakeFetch, jsonReply } from './fakeFetch';

const typed: typeof fetch = async () => new Response('{}');
global.fetch = fakeFetch(() => jsonReply({})).fetch;
