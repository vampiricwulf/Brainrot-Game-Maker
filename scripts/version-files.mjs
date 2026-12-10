// The files that carry the version, kept apart from scripts/version.mjs so the unit tests (scripts/version-files.test.ts)
// can load them without running it.

/**
 * How to read the version in a file's text (undefined: it isn't there), and the text with another version in it.
 * @typedef {{ get: (text: string) => string | undefined, set: (text: string, version: string) => string }} VersionFile
 */

/** The first "version" in the file: package.json's and tauri.conf.json's own. @type {VersionFile} */
const json = {
  get: (t) => JSON.parse(t).version,
  set: (t, v) => t.replace(/("version":\s*")[^"]*(")/, `$1${v}$2`),
};

/** @type {VersionFile} */
const npmLock = {
  get: (t) => JSON.parse(t).version,
  // The lock file has the version twice: at the top and for the root package ("packages" → "").
  set: (t, v) => {
    const lock = JSON.parse(t);
    lock.version = v;
    if (lock.packages?.['']) lock.packages[''].version = v;
    return JSON.stringify(lock, null, 2) + '\n';
  },
};

/** @type {VersionFile} */
const cargoToml = {
  get: (t) => /^\[package\][^[]*?^version\s*=\s*"([^"]*)"/ms.exec(t)?.[1],
  set: (t, v) => t.replace(/^(\[package\][^[]*?^version\s*=\s*")[^"]*(")/ms, `$1${v}$2`),
};

/**
 * The app's own entry in its Cargo.lock, by its name in Cargo.toml. (\r?: a Windows checkout has Windows line ends.)
 * @param {string} name
 * @returns {VersionFile}
 */
const cargoLock = (name) => ({
  get: (t) => new RegExp(`name = "${name}"\\r?\\nversion = "([^"]*)"`).exec(t)?.[1],
  set: (t, v) => t.replace(new RegExp(`(name = "${name}"\\r?\\nversion = ")[^"]*(")`), `$1${v}$2`),
});

/**
 * One app's files, in its folder (`dir`: '' or a path ending in /).
 * @param {string} dir
 * @param {string} cargoName
 * @returns {Record<string, VersionFile>}
 */
const appFiles = (dir, cargoName) => ({
  [`${dir}package.json`]: json,
  [`${dir}package-lock.json`]: npmLock,
  [`${dir}src-tauri/tauri.conf.json`]: json,
  [`${dir}src-tauri/Cargo.toml`]: cargoToml,
  [`${dir}src-tauri/Cargo.lock`]: cargoLock(cargoName),
});

/**
 * Every file that carries the version, by its path from the top folder. Shared Lists comes out in the same releases, so
 * it carries their number too.
 */
export const FILES = {
  ...appFiles('', 'brainrot-game-maker'),
  ...appFiles('tools/shared-lists/', 'shared-lists'),
};
