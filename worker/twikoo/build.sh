#!/usr/bin/env bash
# 重新產生 server.js。升級時先改版本號，也要改 package.json 的 twikoo。
# 需要 Node 26 以上。
set -euo pipefail
VERSION=2.0.23
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
git clone -q --depth 1 --branch "$VERSION" https://github.com/twikoojs/twikoo "$tmp"
cd "$tmp/packages/server-cloudflare"
cp "$here"/*.mjs src/
sed -i.bak "s/\"version\": \"0.0.0\"/\"version\": \"$VERSION\"/" package.json ../server-common/package.json ../shared/package.json
cat > blog.config.mjs <<'EOF'
import base from "./tsdown.config.ts";
import { fileURLToPath } from "node:url";
const src = (name) => fileURLToPath(new URL(`./src/${name}`, import.meta.url));
export default {
  ...base,
  entry: { server: "src/entry.mjs" },
  outDir: "blog",
  dts: false,
  sourcemap: false,
  minify: true,
  alias: { ...base.alias, jsdom: src("jsdom.mjs"), dompurify: src("sanitize.mjs"), mongodb: base.alias.lokijs },
  outputOptions: { ...base.outputOptions, codeSplitting: false },
};
EOF
pnpm="npx -y pnpm@12.5.1"
$pnpm add xss@1.0.17 --ignore-scripts
$pnpm -r --filter '@twikoojs/cloudflare...' build
$pnpm exec tsdown -c blog.config.mjs
cp blog/server.js "$here/server.js"
cp "$tmp/LICENSE" "$here/LICENSE"
