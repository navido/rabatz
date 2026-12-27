// The version from package.json. build.mjs fills it in.
export const VERSION = typeof __VERSION__ === 'undefined' ? 'dev' : __VERSION__;
