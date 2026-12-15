#!/bin/zsh
cd -- "${0:A:h}" || exit 1
runtime="$(command -v node)"
if [[ -z "$runtime" && -x /Applications/ChatGPT.app/Contents/Resources/node ]]; then
  runtime=/Applications/ChatGPT.app/Contents/Resources/node
fi
if [[ ! -x "$runtime" ]]; then
  echo "需要 Node.js 20 或更高版本。"
  exit 1
fi
url="http://localhost:${PORT:-4173}"
if ! curl -fsS "$url/catalog" 2>/dev/null | grep -q '雅典娜的猫头鹰'; then
  (for attempt in {1..30}; do
    if curl -fsS "$url/catalog" >/dev/null 2>&1; then
      open "$url"
      exit
    fi
    sleep 0.25
  done) &
  exec "$runtime" server.mjs
else
  open "$url"
fi
