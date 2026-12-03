#!/bin/sh
# Installs the Sunrise launcher for this user, on Linux (x86_64) or macOS (Apple Silicon):
#
#   curl -fsSL https://playsunrise.net/install.sh | sh
#
# It finds the newest launcher release of sunrise-org/sunrise on GitHub and downloads the file for this system, the
# release's SHA256SUMS and SHA256SUMS.sig. It goes on only when the signature is valid for this release and comes from
# Sunrise's release key, and the file matches SHA256SUMS; otherwise it installs nothing. Then it installs per user:
#   Linux: the AppImage as ~/.local/bin/sunrise-launcher, with a menu entry in ~/.local/share/applications and its
#   icon, taken from the same checked AppImage, in ~/.local/share/icons/hicolor as net.playsunrise.launcher.
#   macOS: the app from the disk image into /Applications when that is writable, else ~/Applications.
# It never asks for sudo and sends nothing anywhere: the only requests are to GitHub, for the release.
#
# The signature is a raw Ed25519 signature (one base64 line per key) over "horizon release launcher@<version>\n" and
# then SHA256SUMS, as sunrise-org/sunrise's tools/ci/sign_release.sh writes it and the launcher itself checks it.
# It is checked with OpenSSL 3 where that is installed (most Linux systems), else with the small Perl check below,
# which needs only Perl's own modules (macOS ships Perl; its own openssl, LibreSSL, can't check Ed25519).
#
# Settings, for testing: SUNRISE_DRY_RUN=1 downloads and checks but installs nothing; SUNRISE_API and SUNRISE_REPO
# point at another GitHub API and repository, and with SUNRISE_API set, SUNRISE_RELEASE_KEYS replaces the trusted
# keys; SUNRISE_OS (linux, macos) and SUNRISE_ARCH override what uname says; SUNRISE_VERIFIER (openssl, perl) picks
# the signature check.
set -eu

# Sunrise's release signing key: the public half, as published in sunrise-org/sunrise at
# crates/sunrise-release-sign/release-keys.txt (and in the site's release-keys.txt beside this script). Launchers
# trust the same key for their own updates.
TRUSTED_KEYS="r53xb3cuafGxZSicLz06KC+xXp9NJdPH8snNmXo5pAc="

API="${SUNRISE_API:-https://api.github.com}"
REPO="${SUNRISE_REPO:-sunrise-org/sunrise}"
DRY_RUN="${SUNRISE_DRY_RUN:-}"
if [ -n "${SUNRISE_API:-}" ] && [ -n "${SUNRISE_RELEASE_KEYS:-}" ]; then TRUSTED_KEYS="$SUNRISE_RELEASE_KEYS"; fi

say() { printf '%s\n' "$*"; }
fail() { printf 'sunrise: %s\n' "$*" >&2; exit 1; }

need() { command -v "$1" >/dev/null 2>&1 || fail "this needs $1, which isn't installed"; }
need curl
need uname

os="${SUNRISE_OS:-}"
if [ -z "$os" ]; then
  case "$(uname -s)" in
    Linux) os=linux ;;
    Darwin) os=macos ;;
    *) fail "only Linux and macOS install with this script; on Windows run: irm https://playsunrise.net/install.ps1 | iex" ;;
  esac
fi
arch="${SUNRISE_ARCH:-$(uname -m)}"
case "$os/$arch" in
  linux/x86_64 | linux/amd64) file=sunrise-launcher-linux-x86_64.AppImage ;;
  macos/arm64 | macos/aarch64) file=sunrise-launcher-macos-arm64.dmg ;;
  macos/*) fail "the launcher is built for Apple Silicon Macs only, and this Mac is $arch" ;;
  linux/*) fail "the launcher is built for x86_64 Linux only, and this computer is $arch" ;;
  *) fail "unknown system $os" ;;
esac

if command -v sha256sum >/dev/null 2>&1; then
  sha256() { sha256sum "$1" | cut -d' ' -f1; }
elif command -v shasum >/dev/null 2>&1; then
  sha256() { shasum -a 256 "$1" | cut -d' ' -f1; }
else
  fail "this needs sha256sum or shasum to check the download"
fi

tmp="$(mktemp -d 2>/dev/null || mktemp -d -t sunrise)"
cleanup() {
  if [ -n "${mounted:-}" ]; then hdiutil detach -quiet "$mounted" >/dev/null 2>&1 || true; fi
  rm -rf "$tmp"
}
trap cleanup EXIT INT TERM

# Downloads only from the release's own address on GitHub (or the test API's).
download_base="https://github.com/$REPO/releases/download/"
proto="=https"
if [ -n "${SUNRISE_API:-}" ]; then download_base="$API/"; proto="=https,http"; fi
fetch() {
  case "$1" in
    "$download_base"*) ;;
    *) fail "refusing to download from $1" ;;
  esac
  curl -fsSL --proto "$proto" --proto-redir "$proto" --retry 2 -o "$2" "$1" || fail "couldn't download $1"
}

say "Looking for the newest Sunrise launcher..."
curl -fsSL --proto "$proto" -H 'accept: application/vnd.github+json' "$API/repos/$REPO/releases?per_page=100" -o "$tmp/releases.json" \
  || fail "couldn't read the releases of $REPO from GitHub"

# Every download of this file in a launcher@ release, as "version url"; the highest version wins. Launcher releases
# are never GitHub's latest release, so this reads the list instead of /releases/latest.
# POSIX tools only (grep -E, sed -E), so the same lines run on GNU and on macOS.
file_re="$(printf '%s' "$file" | sed 's/\./\\./g')"
grep -o '"browser_download_url": *"[^"]*"' "$tmp/releases.json" \
  | sed -E 's/^"browser_download_url": *"//; s/"$//' \
  | grep -E "/launcher(%40|@)[0-9][0-9.]*/$file_re\$" \
  | sed -E "s#^(.*/launcher(%40|@)([0-9][0-9.]*)/$file_re)\$#\\3 \\1#" \
  | sort -t. -k1,1n -k2,2n -k3,3n \
  | tail -n 1 >"$tmp/newest" || true
version="$(cut -d' ' -f1 <"$tmp/newest")"
url="$(cut -d' ' -f2 <"$tmp/newest")"
if [ -z "$version" ] || [ -z "$url" ]; then fail "no launcher release has $file yet"; fi
sums_url="${url%/*}/SHA256SUMS"

say "Downloading Sunrise launcher $version ($file)..."
fetch "$url" "$tmp/$file"
fetch "$sums_url" "$tmp/SHA256SUMS"
fetch "$sums_url.sig" "$tmp/SHA256SUMS.sig"

# The signature first: SHA256SUMS is trusted only once Sunrise's key has signed it for exactly this release.
{ printf 'horizon release launcher@%s\n' "$version"; cat "$tmp/SHA256SUMS"; } >"$tmp/message"
verified=""
verify_openssl() {
  command -v openssl >/dev/null 2>&1 || return 1
  while IFS= read -r line || [ -n "$line" ]; do
    [ -n "$line" ] || continue
    printf '%s\n' "$line" | openssl base64 -d -A >"$tmp/signature" 2>/dev/null || continue
    for key in $TRUSTED_KEYS; do
      # An Ed25519 public key's DER: the fixed SubjectPublicKeyInfo header, then its 32 bytes.
      { printf '\060\052\060\005\006\003\053\145\160\003\041\000'; printf '%s\n' "$key" | openssl base64 -d -A; } >"$tmp/key.der"
      if openssl pkeyutl -verify -pubin -inkey "$tmp/key.der" -keyform DER -rawin -in "$tmp/message" -sigfile "$tmp/signature" >/dev/null 2>&1; then
        return 0
      fi
    done
  done <"$tmp/SHA256SUMS.sig"
  return 1
}
verify_perl() {
  command -v perl >/dev/null 2>&1 || return 1
  cat >"$tmp/ed25519.pl" <<'PERL'
# Ed25519 signature check (RFC 8032 §5.1.7) with Perl's core Math::BigInt and Digest::SHA.
# perl ed25519.pl <message file> <signatures file> <base64 key>...: exit 0 when a line of the signatures file is a
# valid signature of the message by one of the keys, 1 otherwise.
use strict; use warnings; use Math::BigInt try => 'GMP'; use Digest::SHA qw(sha512); use MIME::Base64 qw(decode_base64);
my ($msgf, $sigf, @keys) = @ARGV;
my $p = Math::BigInt->new(2) ** 255 - 19;
my $L = Math::BigInt->new(2) ** 252 + Math::BigInt->new('27742317777372353535851937790883648493');
sub md { return $_[0] % $p }
my $pm2 = $p - 2;
sub inv { return Math::BigInt::bmodpow($_[0] + 0, $pm2, $p) }
my $d = md(Math::BigInt->new(-121665) * inv(Math::BigInt->new(121666)));
my $sqrtm1 = Math::BigInt::bmodpow(Math::BigInt->new(2), ($p - 1) / 4, $p);
sub lenum { return Math::BigInt->from_hex(unpack('H*', scalar reverse $_[0])) }
sub xrecover {
  my ($y, $sign) = @_;
  my $y2 = md($y * $y);
  my $x2 = md(($y2 - 1) * inv(md($d * $y2 + 1)));
  if ($x2->is_zero) { return $sign ? undef : Math::BigInt->new(0) }
  my $x = Math::BigInt::bmodpow($x2 + 0, ($p + 3) / 8, $p);
  $x = md($x * $sqrtm1) unless md($x * $x - $x2)->is_zero;
  return undef unless md($x * $x - $x2)->is_zero;
  $x = $p - $x if ($x->is_odd ? 1 : 0) != $sign;
  return $x;
}
sub decode {
  my $s = shift; return undef unless length($s) == 32;
  my $n = lenum($s); my $sign = ($n >> 255)->is_one ? 1 : 0;
  my $y = $n & ((Math::BigInt->new(1) << 255) - 1);
  return undef if $y >= $p;
  my $x = xrecover($y, $sign); return undef unless defined $x;
  return [$x, $y, Math::BigInt->new(1), md($x * $y)];
}
sub add {
  my ($P, $Q) = @_;
  my $A = md(($P->[1] - $P->[0]) * ($Q->[1] - $Q->[0]));
  my $B = md(($P->[1] + $P->[0]) * ($Q->[1] + $Q->[0]));
  my $C = md($P->[3] * 2 * $d * $Q->[3]);
  my $D = md($P->[2] * 2 * $Q->[2]);
  my ($E, $F, $G, $H) = (md($B - $A), md($D - $C), md($D + $C), md($B + $A));
  return [md($E * $F), md($G * $H), md($F * $G), md($E * $H)];
}
sub mul {
  my ($s, $P) = @_;
  my $Q = [Math::BigInt->new(0), Math::BigInt->new(1), Math::BigInt->new(1), Math::BigInt->new(0)];
  for my $bit (split //, substr($s->as_bin, 2)) { $Q = add($Q, $Q); $Q = add($Q, $P) if $bit }
  return $Q;
}
sub encode {
  my $P = shift; my $zi = inv($P->[2]);
  my ($x, $y) = (md($P->[0] * $zi), md($P->[1] * $zi));
  my $n = $y + 0; $n = $n | (Math::BigInt->new(1) << 255) if $x->is_odd;
  my $out = ''; for (1 .. 32) { $out .= chr(($n % 256)->numify); $n = $n >> 8 } return $out;
}
my $gy = md(Math::BigInt->new(4) * inv(Math::BigInt->new(5)));
my $Bp = [xrecover($gy, 0), $gy, Math::BigInt->new(1)]; push @$Bp, md($Bp->[0] * $Bp->[1]);
sub verify {
  my ($pk, $msg, $sig) = @_;
  return 0 unless length($pk) == 32 && length($sig) == 64;
  my $A = decode($pk) or return 0;
  my $S = lenum(substr($sig, 32)); return 0 if $S >= $L;
  my $h = lenum(sha512(substr($sig, 0, 32) . $pk . $msg)) % $L;
  my $negA = [md(-$A->[0]), $A->[1], $A->[2], md(-$A->[3])];
  return encode(add(mul($S, $Bp), mul($h, $negA))) eq substr($sig, 0, 32) ? 1 : 0;
}
open(my $mf, '<:raw', $msgf) or exit 1; local $/; my $msg = <$mf>; close $mf;
open(my $sf, '<', $sigf) or exit 1; my @sigs = split /\n/, <$sf>; close $sf;
for my $line (@sigs) {
  $line =~ s/\s+//g; next unless length $line;
  my $sig = decode_base64($line);
  for my $k (@keys) { exit 0 if verify(decode_base64($k), $msg, $sig) }
}
exit 1;
PERL
  # shellcheck disable=SC2086 # one argument per trusted key
  perl "$tmp/ed25519.pl" "$tmp/message" "$tmp/SHA256SUMS.sig" $TRUSTED_KEYS
}
case "${SUNRISE_VERIFIER:-}" in
  openssl) verify_openssl && verified=OpenSSL ;;
  perl) verify_perl && verified=Perl ;;
  *) if verify_openssl; then verified=OpenSSL; elif verify_perl; then verified=Perl; fi ;;
esac
if [ -z "$verified" ]; then
  if ! command -v openssl >/dev/null 2>&1 && ! command -v perl >/dev/null 2>&1; then
    fail "checking the release's signature needs OpenSSL 3 or Perl, and neither is installed; nothing was installed"
  fi
  fail "SHA256SUMS.sig isn't a valid signature of launcher@$version by Sunrise's release key; nothing was installed"
fi
say "Checked: SHA256SUMS is signed by Sunrise's release key (checked with $verified)"

want="$(awk -v f="$file" '$2 == f || $2 == "*" f { print $1 }' "$tmp/SHA256SUMS" | head -n 1)"
[ -n "$want" ] || fail "the release's SHA256SUMS doesn't list $file, so it can't be checked; nothing was installed"
got="$(sha256 "$tmp/$file")"
[ "$got" = "$want" ] || fail "$file doesn't match the release's SHA256SUMS (expected $want, got $got); nothing was installed"
say "Checked: SHA256 $got"

if [ -n "$DRY_RUN" ]; then
  say "Dry run: downloaded and checked, nothing installed."
  exit 0
fi

if [ "$os" = linux ]; then
  bin_dir="$HOME/.local/bin"
  data_dir="${XDG_DATA_HOME:-$HOME/.local/share}"
  apps_dir="$data_dir/applications"
  icons_dir="$data_dir/icons/hicolor"
  # The icon's own name, so it never clashes with another "sunrise" icon; the window's class is the same, so docks
  # group the running launcher under its menu entry.
  icon=net.playsunrise.launcher
  mkdir -p "$bin_dir" "$apps_dir"
  target="$bin_dir/sunrise-launcher"
  chmod 755 "$tmp/$file"

  # The icons come from the AppImage just checked, so nothing else is downloaded; --appimage-extract needs no FUSE.
  # Running the script again removes the old icons first, so a size the new release dropped doesn't linger.
  for old in "$icons_dir"/*/apps/"$icon".png "$icons_dir"/*/apps/"$icon".svg; do
    if [ -f "$old" ] || [ -L "$old" ]; then rm -f "$old"; fi
  done
  icons=0
  if (cd "$tmp" && "./$file" --appimage-extract 'usr/share/icons/*' >/dev/null 2>&1); then
    for src in "$tmp"/squashfs-root/usr/share/icons/hicolor/*/apps/sunrise.png "$tmp"/squashfs-root/usr/share/icons/hicolor/*/apps/sunrise.svg; do
      # Only plain files, in a size folder named as hicolor names them (48x48, or scalable for the SVG).
      if [ ! -f "$src" ] || [ -L "$src" ]; then continue; fi
      size="$(basename "$(dirname "$(dirname "$src")")")"
      case "$size" in
        scalable) ;;
        *[!0-9x]* | x* | *x | *x*x*) continue ;;
        *x*) ;;
        *) continue ;;
      esac
      mkdir -p "$icons_dir/$size/apps"
      if cp "$src" "$icons_dir/$size/apps/$icon.${src##*.}"; then icons=$((icons + 1)); fi
    done
  fi
  mv -f "$tmp/$file" "$target"
  {
    printf '%s\n' '[Desktop Entry]' 'Type=Application' 'Name=Sunrise' 'Comment=Minecraft: Java Edition 26.3, rebuilt in Rust'
    printf 'Exec="%s"\n' "$target"
    if [ "$icons" -gt 0 ]; then printf 'Icon=%s\n' "$icon"; fi
    printf 'StartupWMClass=%s\n' "$icon"
    printf '%s\n' 'Terminal=false' 'Categories=Game;'
  } >"$apps_dir/sunrise-launcher.desktop"
  # Menus read these caches where they exist; a missing tool or a failure here never fails the install.
  if [ "$icons" -gt 0 ] && command -v gtk-update-icon-cache >/dev/null 2>&1; then
    gtk-update-icon-cache -q -t "$icons_dir" >/dev/null 2>&1 || true
  fi
  if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database -q "$apps_dir" >/dev/null 2>&1 || true
  fi
  say "Installed Sunrise launcher $version to $target"
  say "Menu entry: $apps_dir/sunrise-launcher.desktop"
  if [ "$icons" -eq 0 ]; then say "The menu entry has no icon: it couldn't be taken from the AppImage."; fi
  case ":${PATH:-}:" in
    *":$bin_dir:"*) say "Start it with: sunrise-launcher" ;;
    *) say "Start it from your apps menu, or with: $target" ;;
  esac
  command -v fusermount >/dev/null 2>&1 || command -v fusermount3 >/dev/null 2>&1 \
    || say "If it doesn't start, install FUSE (the libfuse2 package), which AppImages need."
else
  need hdiutil
  mounted="$tmp/mount"
  mkdir -p "$mounted"
  hdiutil attach -quiet -nobrowse -readonly -mountpoint "$mounted" "$tmp/$file" || fail "couldn't open the disk image"
  app="$(find "$mounted" -maxdepth 1 -name '*.app' -print | head -n 1)"
  [ -n "$app" ] || fail "the disk image has no app in it"
  if [ -w /Applications ]; then dest=/Applications; else dest="$HOME/Applications"; mkdir -p "$dest"; fi
  name="$(basename "$app")"
  rm -rf "${dest:?}/$name"
  cp -R "$app" "$dest/"
  say "Installed Sunrise launcher $version to $dest/$name"
  say "Start it from Launchpad, or with: open \"$dest/$name\""
fi
