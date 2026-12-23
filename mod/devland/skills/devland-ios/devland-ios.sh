#!/bin/sh
# Compila apps de iPhone no Linux (DevLand Cloud) com o xtool. Sem assinatura e sem credenciais da Apple: quem instala
# assina no próprio aparelho.
#   devland-ios.sh status | setup | new <Nome> | build [pasta]
set -eu

DIR=${DEVLAND_IOS_DIR:-$HOME/.devland/ios}
SWIFT_VERSION=6.4.4
XTOOL_VERSION=1.26.0
SWIFT="$DIR/swift/usr/bin/swift"
XTOOL="$DIR/xtool/AppRun"
export PATH="$DIR/swift/usr/bin:$PATH"

die() { echo "devland-ios: $*" >&2; exit 1; }
has_sdk() { [ -x "$XTOOL" ] && "$XTOOL" sdk status 2>/dev/null | grep -qi 'installed' && ! "$XTOOL" sdk status 2>/dev/null | grep -qi 'not installed'; }

status() {
  [ -x "$SWIFT" ] && echo "swift: ok" || echo "swift: falta (rode setup)"
  [ -x "$XTOOL" ] && echo "xtool: ok" || echo "xtool: falta (rode setup)"
  has_sdk && echo "sdk do iOS: ok" || echo "sdk do iOS: falta (precisa do Xcode .xip e de setup)"
  df -h "$HOME" | tail -1
}

install_swift() {
  [ -x "$SWIFT" ] && return 0
  arch=$(uname -m)
  [ "$arch" = aarch64 ] && suffix=-aarch64 || suffix=
  name="swift-$SWIFT_VERSION-RELEASE-debian12$suffix"
  url="https://download.swift.org/swift-$SWIFT_VERSION-release/debian12$suffix/swift-$SWIFT_VERSION-RELEASE/$name.tar.gz"
  free=$(df -Pk "$HOME" | awk 'NR==2 {print $4}')
  [ "$free" -gt 6000000 ] || die "o Swift precisa de 6 GB livres em $HOME; avise a pessoa antes de apagar qualquer coisa"
  tmp="$DIR/download"
  rm -rf "$tmp" && mkdir -p -m 700 "$tmp/gpg"
  echo "Baixando o Swift $SWIFT_VERSION (cerca de 1 GB)..."
  curl -fsSL -o "$tmp/swift.tar.gz" "$url"
  curl -fsSL -o "$tmp/swift.tar.gz.sig" "$url.sig"
  curl -fsSL --compressed -o "$tmp/keys.asc" https://www.swift.org/keys/all-keys.asc
  gpg --homedir "$tmp/gpg" -q --import "$tmp/keys.asc" >/dev/null 2>&1 || true
  gpg --homedir "$tmp/gpg" --status-fd 1 --verify "$tmp/swift.tar.gz.sig" "$tmp/swift.tar.gz" >"$tmp/verify.txt" 2>/dev/null || true
  grep -q '^\[GNUPG:\] VALIDSIG' "$tmp/verify.txt" || die "a assinatura do Swift não confere"
  grep -q 'BADSIG' "$tmp/verify.txt" && die "a assinatura do Swift não confere"
  rm -rf "$DIR/swift" && mkdir -p "$DIR/swift"
  tar xzf "$tmp/swift.tar.gz" -C "$DIR/swift" --strip-components=1
  rm -rf "$tmp"
}

install_xtool() {
  [ -x "$XTOOL" ] && return 0
  tmp="$DIR/download"
  rm -rf "$tmp" && mkdir -p "$tmp"
  curl -fsSL -o "$tmp/xtool.AppImage" "https://github.com/xtool-org/xtool/releases/download/$XTOOL_VERSION/xtool-$(uname -m).AppImage"
  chmod +x "$tmp/xtool.AppImage"
  (cd "$tmp" && ./xtool.AppImage --appimage-extract >/dev/null)
  rm -rf "$DIR/xtool" && mv "$tmp/squashfs-root" "$DIR/xtool"
  rm -rf "$tmp"
}

setup() {
  command -v gpg >/dev/null || die "falta o gpg nesta máquina (atualize o DevLand)"
  mkdir -p "$DIR"
  install_swift
  install_xtool
  if ! has_sdk; then
    xip=$(ls /workspace/Xcode*.xip 2>/dev/null | head -1 || true)
    [ -n "$xip" ] || die "falta o SDK do iOS: a pessoa precisa baixar o Xcode (.xip) em developer.apple.com/download e colocar em /workspace"
    "$XTOOL" sdk install "$xip" --slim
    echo "SDK instalado; o arquivo $xip pode ser apagado (pergunte à pessoa)."
  fi
  status
}

ready() { [ -x "$SWIFT" ] && has_sdk || die "ambiente incompleto: rode setup"; }

new_app() {
  [ -n "${1:-}" ] || die "diga o nome do app: new <Nome>"
  ready
  "$XTOOL" new "$1" --skip-setup
}

build() {
  ready
  cd "${1:-.}"
  if [ ! -f Package.swift ] || [ ! -f xtool.yml ]; then
    ls -d ./*.xcodeproj ./*.xcworkspace >/dev/null 2>&1 && die "projeto do Xcode (.xcodeproj) ainda não compila aqui: só Swift Package com xtool.yml"
    die "não achei Package.swift e xtool.yml nesta pasta"
  fi
  "$XTOOL" dev build --ipa
  ipa=$(ls -t "$PWD"/xtool/*.ipa | head -1)
  echo "IPA: $ipa"
}

cmd=${1:-status}
[ $# -gt 0 ] && shift
case "$cmd" in
  status) status ;;
  setup) setup ;;
  new) new_app "$@" ;;
  build) build "$@" ;;
  *) die "uso: status | setup | new <Nome> | build [pasta]" ;;
esac
