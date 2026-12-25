#!/bin/sh
# DevLand Cloud (Dockerfile.cloud): acerta os donos dos volumes antes de subir o servidor. Volume novo nasce com
# dono root; /workspace e /home/dev são do usuário dos agentes, /data só do servidor.
set -eu
chown dev:dev /workspace /home/dev
# Como o próprio usuário: um link simbólico deixado por um agente não pode fazer o root dar a ele outra pasta.
setpriv --reuid=dev --regid=dev --init-groups mkdir -p /home/dev/.claude/projects /home/dev/.codex /home/dev/.devland/usage || true
chown root:root /data
chmod 700 /data

# Atualização nativa (server/updates/self-update.ts): se há uma versão baixada em /data/app/current, roda o código dela em vez
# do da imagem. Só vale se for mais nova que a imagem e usar as mesmas dependências (deps.hash). Se a versão anterior não
# chegou a ficar de pé (o marcador "booting" fica até o servidor passar 60 s no ar), ela é marcada como ruim e volta o código
# da imagem. Qualquer dúvida cai no `exec "$@"` do fim: o container nunca deixa de subir por causa disso.
# O servidor roda como filho deste script: quando ele sai pedindo reinício (código 75) ou cai, só o servidor volta, e os
# terminais (server/pty/host.ts) seguem vivos. Encerrar o container continua encerrando tudo.
# run_server só roda em segundo plano (já é um subshell): o exec troca o próprio subshell pelo node, que recebe os sinais.
export DEVLAND_SUPERVISED=1

run_server() {
  APPDIR=/data/app
  if [ -f "$APPDIR/booting" ]; then
    badv=$(cat "$APPDIR/booting" 2>/dev/null || true)
    [ -n "$badv" ] && touch "$APPDIR/bad-$badv"
    rm -f "$APPDIR/booting" "$APPDIR/current"
  fi
  if [ -f "$APPDIR/current" ]; then
    v=$(cat "$APPDIR/current" 2>/dev/null || true)
    case "$v" in ""|*[!0-9A-Za-z.-]*) v="" ;; esac
    imgv=${DEVLAND_CLOUD_VERSION#cloud-v}
    if [ -n "$v" ] && [ -f "$APPDIR/$v/dist/server/index.js" ] && [ ! -f "$APPDIR/bad-$v" ] \
       && [ "$v" != "$imgv" ] && [ "$(printf '%s\n%s\n' "$v" "$imgv" | sort -V | tail -n 1)" = "$v" ] \
       && [ -f /app/deps.hash ] && cmp -s /app/deps.hash "$APPDIR/$v/deps.hash"; then
      ln -sfn /app/node_modules "$APPDIR/$v/node_modules"
      echo "$v" > "$APPDIR/booting"
      export DEVLAND_CLOUD_VERSION="cloud-v$v"
      cd "$APPDIR/$v"
      exec "$@"
    fi
  fi
  exec "$@"
}

child=""
stopping=0
trap 'stopping=1; [ -n "$child" ] && kill -TERM "$child" 2>/dev/null' TERM INT
crashes=0
while :; do
  started=$(date +%s)
  run_server "$@" &
  child=$!
  code=0
  wait "$child" || code=$?
  # O sinal interrompe o wait: espera o servidor terminar de fechar.
  if [ "$stopping" = 1 ]; then
    wait "$child" 2>/dev/null || true
    # Parado de propósito antes dos 60 s: a versão não é ruim.
    rm -f /data/app/booting
    exit 0
  fi
  [ "$code" = 75 ] && continue
  [ "$code" = 0 ] && exit 0
  # Queda: volta sozinho; três seguidas (menos de um minuto no ar) entregam ao Docker reiniciar o container.
  if [ $(($(date +%s) - started)) -ge 60 ]; then crashes=0; fi
  crashes=$((crashes + 1))
  [ "$crashes" -ge 3 ] && exit "$code"
  sleep 2
done
