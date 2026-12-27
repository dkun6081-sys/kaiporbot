import { readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

// The repository's own import graph, read from the source text with no dependencies (ci-scope runs it before
// `pnpm install`). Relative imports, `@/` (the renderer's alias) included, that load code when run; `import type` loads
// nothing, except in the graph a typecheck follows (`types`), which also takes each module's declaration file. A path written beside the code counts too: `new URL("./file", import.meta.url)` and `join(ROOT, "server",
// "index.ts")` (ROOT the repository's root), a worker, a script started by path (a fixture that starts the server) or
// a file read.
const importPattern = (types) => new RegExp(String.raw`(?:^|[^\w$.])(?:import|export)\s+${types ? "" : String.raw`(?!type\b)`}(?:[^"'${"`"};]*?\sfrom\s*)?["']([^"']+)["']|(?:^|[^\w$.])(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)|new URL\(\s*["'](\.{1,2}\/[^"']+)["']\s*,\s*import\.meta\.url\s*\)`, "gm");
function rootPathSegments(text) {
  const found = [];
  const call = /\b(?:join|resolve)\(\s*ROOT\s*,/g;
  for (const match of text.matchAll(call)) {
    let at = match.index + match[0].length;
    const parts = [];
    while (at < text.length) {
      while (/\s/.test(text[at] ?? "")) at++;
      if (text[at] !== "\"" && text[at] !== "'") break;
      at++;
      const start = at;
      while (at < text.length && text[at] !== "\"" && text[at] !== "'" && text[at] !== "\n") at++;
      if (at === start || (text[at] !== "\"" && text[at] !== "'")) break;
      parts.push(text.slice(start, at++));
      while (/\s/.test(text[at] ?? "")) at++;
      if (text[at] === ",") {
        at++;
        while (/\s/.test(text[at] ?? "")) at++;
        if (text[at] === ")") found.push(parts);
        else continue;
      } else if (text[at] === ")") found.push(parts);
      break;
    }
  }
  return found;
}
export const CODE = /\.[cm]?[jt]sx?$/;

/** The import graph of the repository at `root`; every path in and out is relative to it, with forward slashes. With
 * `types`, the graph tsc follows: type-only imports too, and a JavaScript module's declaration file beside it. */
export function importGraph(root, { types = false, specifiers } = {}) {
  const IMPORT = importPattern(types);
  const toRelative = (file) => relative(root, file).split("\\").join("/");
  const known = new Map();
  const isFile = (path) => {
    if (!known.has(path)) {
      let file = false;
      try {
        file = statSync(path, { throwIfNoEntry: false })?.isFile() === true;
      } catch (error) {
        if (error?.code !== "ENAMETOOLONG") throw error;
      }
      known.set(path, file);
    }
    return known.get(path);
  };

  function resolveImport(from, specifier) {
    const base = (specifier.startsWith("@/") ? join(root, "src", specifier.slice(2)) : specifier.startsWith(".") ? resolve(dirname(from), specifier) : null)
      ?.replace(/\?.*$/, "");
    if (!base) return null;
    const candidates = [base, base.replace(/\.js$/, ".ts"), ...["ts", "tsx", "mjs", "cjs", "js"].map((extension) => `${base}.${extension}`),
      ...["ts", "tsx", "js"].map((extension) => join(base, `index.${extension}`))];
    return candidates.find(isFile) ?? null;
  }

  const importsOf = new Map();
  /** The repository files one file loads directly. */
  function imports(file) {
    const path = join(root, file);
    if (!importsOf.has(file)) {
      const text = CODE.test(file) && isFile(path) ? readFileSync(path, "utf8") : "";
      const references = specifiers ? specifiers(file, text) : [...text.matchAll(IMPORT)].map(match => match[1] ?? match[2] ?? match[3]);
      const imported = references.flatMap((specifier) => {
        const target = resolveImport(path, specifier);
        if (!target) return [];
        const declaration = types ? target.replace(/\.([cm]?)js$/, ".d.$1ts") : target;
        return [toRelative(target), ...(declaration !== target && isFile(declaration) ? [toRelative(declaration)] : [])];
      });
      const named = specifiers ? [] : rootPathSegments(text).flatMap((segments) => {
        const target = join(root, ...segments);
        return isFile(target) ? [toRelative(target)] : [];
      });
      importsOf.set(file, [...new Set([...imported, ...named])]);
    }
    return importsOf.get(file);
  }

  /** Every repository file the given files load, transitively, themselves included; a file in `stop` is included but
   * what it loads is not followed. */
  function closure(entries, { stop = new Set() } = {}) {
    const seen = new Set();
    const pending = [...entries];
    while (pending.length > 0) {
      const file = pending.pop();
      if (seen.has(file)) continue;
      seen.add(file);
      if (!stop.has(file)) pending.push(...imports(file).filter((target) => !seen.has(target)));
    }
    return [...seen];
  }

  return { imports, closure };
}
