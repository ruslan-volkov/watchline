const { runInThisContext } = require('node:vm');

const missingFromJsdom = ['Request', 'Response', 'ReadableStream', 'TextDecoder', 'TextEncoder'];

for (const name of missingFromJsdom) globalThis[name] ??= runInThisContext(name);
