import { build } from "esbuild";
await build({ entryPoints: ["src/benchmark-paid-books.ts"], bundle: true, platform: "node", format: "esm", target: "node24", outfile: "dist/benchmark-paid-books.mjs" });
await import("../dist/benchmark-paid-books.mjs");
