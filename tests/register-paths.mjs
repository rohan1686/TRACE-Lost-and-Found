import { register } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootUrl = pathToFileURL(path.resolve(process.cwd(), "src") + path.sep).href;

const loaderCode = `
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SRC_ROOT = ${JSON.stringify(rootUrl)};

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const base = new URL(specifier.slice(2), SRC_ROOT).href;
    for (const candidate of [base + ".ts", base + ".tsx", base + "/index.ts", base]) {
      if (candidate.startsWith("file://") && existsSync(fileURLToPath(candidate))) {
        return nextResolve(candidate, context);
      }
    }
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\\.[a-z]+$/i.test(specifier) && context.parentURL) {
    const base = new URL(specifier, context.parentURL).href;
    for (const candidate of [base + ".ts", base + ".tsx", base + "/index.ts"]) {
      if (candidate.startsWith("file://") && existsSync(fileURLToPath(candidate))) {
        return nextResolve(candidate, context);
      }
    }
  }
  return nextResolve(specifier, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(loaderCode).toString("base64")}`);
