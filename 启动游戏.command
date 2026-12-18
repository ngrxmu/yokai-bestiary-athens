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
version="$("$runtime" --input-type=module -e "import {catalog} from './engine/catalog.mjs'; console.log(catalog.build)")" || exit 1
function athens_current_catalog() {
  curl -fsS --max-time 2 "$1/catalog" 2>/dev/null | grep -Fq "\"build\":\"$version\""
}
ports=("${PORT:-4173}")
if [[ -z "$PORT" ]]; then
  ports+=(4174 4175 4176 4177 4178 4179)
fi
for candidate in "${ports[@]}"; do
  url="http://localhost:$candidate"
  if athens_current_catalog "$url"; then
    open "$url"
    exit
  fi
done
for candidate in "${ports[@]}"; do
  url="http://localhost:$candidate"
  if curl -s --max-time 2 "$url/catalog" >/dev/null; then
    echo "$candidate 端口已有其他服务，跳过。"
    continue
  fi
  (for attempt in {1..30}; do
    if athens_current_catalog "$url"; then
      open "$url"
      exit
    fi
    sleep 0.25
  done) &
  PORT="$candidate" exec "$runtime" server.mjs
done
echo "端口已占用。请关闭旧版终端，或指定空闲的 PORT。"
exit 1
