# Installs the Sunrise launcher for this user on Windows:
#
#   irm https://playsunrise.net/install.ps1 | iex
#
# It finds the newest launcher release of sunrise-org/sunrise on GitHub and downloads the per-user setup, the
# release's SHA256SUMS and SHA256SUMS.sig. It goes on only when the signature is valid for this release and comes from
# Sunrise's release key, and the setup matches SHA256SUMS; otherwise it runs nothing. Then it runs the setup, which
# installs into your user folder without asking for administrator rights, and prints where the launcher went. It
# sends nothing anywhere: the only requests are to GitHub, for the release.
#
# The signature is a raw Ed25519 signature (one base64 line per key) over "horizon release launcher@<version>`n" and
# then SHA256SUMS, as sunrise-org/sunrise's tools/ci/sign_release.sh writes it. Windows has no Ed25519 check of its
# own, so a small one is built in below (C#, compiled by PowerShell's Add-Type; no download, no extra tool).
#
# Settings, for testing: SUNRISE_DRY_RUN=1 downloads and checks but runs nothing; SUNRISE_API and SUNRISE_REPO point
# at another GitHub API and repository, and with SUNRISE_API set, SUNRISE_RELEASE_KEYS replaces the trusted keys.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

# Sunrise's release signing key: the public half, as published in sunrise-org/sunrise at
# crates/sunrise-release-sign/release-keys.txt (and in the site's release-keys.txt beside this script).
$trustedKeys = @('r53xb3cuafGxZSicLz06KC+xXp9NJdPH8snNmXo5pAc=')
if ($env:SUNRISE_API -and $env:SUNRISE_RELEASE_KEYS) { $trustedKeys = @($env:SUNRISE_RELEASE_KEYS -split '\s+' | Where-Object { $_ }) }

function Fail([string]$Message) {
  Write-Host "sunrise: $Message" -ForegroundColor Red
  throw "sunrise: $Message"
}

$api = if ($env:SUNRISE_API) { $env:SUNRISE_API.TrimEnd('/') } else { 'https://api.github.com' }
$repo = if ($env:SUNRISE_REPO) { $env:SUNRISE_REPO } else { 'sunrise-org/sunrise' }
$file = 'sunrise-launcher-setup.exe'
# Downloads only from the release's own address on GitHub (or the test API's).
$downloadBase = if ($env:SUNRISE_API) { "$api/" } else { "https://github.com/$repo/releases/download/" }

# Windows PowerShell 5.1 still offers old TLS versions by default; GitHub needs TLS 1.2.
if ($PSVersionTable.PSVersion.Major -lt 6) {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
}

# The setup is for x64; Windows on ARM runs it too.
if ($env:PROCESSOR_ARCHITECTURE -and $env:PROCESSOR_ARCHITECTURE -notin @('AMD64', 'ARM64')) {
  Fail "the launcher is built for 64-bit Windows, and this computer is $($env:PROCESSOR_ARCHITECTURE)"
}

Write-Host 'Looking for the newest Sunrise launcher...'
try {
  $releases = Invoke-RestMethod -UseBasicParsing -Uri "$api/repos/$repo/releases?per_page=100" -Headers @{ accept = 'application/vnd.github+json' }
} catch {
  Fail "couldn't read the releases of $repo from GitHub"
}

# The launcher@ release with the highest version that has the setup. Launcher releases are never GitHub's latest
# release, so this reads the list instead of /releases/latest.
$newest = $null
foreach ($r in $releases) {
  if ($r.draft -or -not ($r.tag_name -like 'launcher@*')) { continue }
  $asset = $r.assets | Where-Object { $_.name -eq $file } | Select-Object -First 1
  $sums = $r.assets | Where-Object { $_.name -eq 'SHA256SUMS' } | Select-Object -First 1
  $sig = $r.assets | Where-Object { $_.name -eq 'SHA256SUMS.sig' } | Select-Object -First 1
  if (-not $asset) { continue }
  $version = $null
  if (-not [version]::TryParse(($r.tag_name -replace '^launcher@', ''), [ref]$version)) { continue }
  if (-not $newest -or $version -gt $newest.Version) {
    $newest = [pscustomobject]@{ Version = $version; Tag = $r.tag_name; Url = $asset.browser_download_url; Sums = $sums.browser_download_url; Sig = $sig.browser_download_url }
  }
}
if (-not $newest) { Fail "no launcher release has $file yet" }
if (-not $newest.Sums) { Fail "the release has no SHA256SUMS, so $file can't be checked; nothing was installed" }
if (-not $newest.Sig) { Fail "the release has no SHA256SUMS.sig, so its checksums can't be trusted; nothing was installed" }

function Get-File([string]$Url, [string]$Path) {
  if (-not $Url.StartsWith($downloadBase)) { Fail "refusing to download from $Url" }
  try {
    Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $Path
  } catch {
    Fail "couldn't download $Url"
  }
}

$tmp = Join-Path ([IO.Path]::GetTempPath()) ("sunrise-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  $setup = Join-Path $tmp $file
  $sumsPath = Join-Path $tmp 'SHA256SUMS'
  Write-Host "Downloading Sunrise launcher $($newest.Version) ($file)..."
  Get-File $newest.Url $setup
  Get-File $newest.Sums $sumsPath
  $sigPath = Join-Path $tmp 'SHA256SUMS.sig'
  Get-File $newest.Sig $sigPath

  # The signature first: SHA256SUMS is trusted only once Sunrise's key has signed it for exactly this release.
  $ed25519 = @'
  using System;
  using System.Numerics;
  using System.Security.Cryptography;
  public static class SunriseEd25519 {
    static readonly BigInteger P = BigInteger.Pow(2, 255) - 19;
    static readonly BigInteger L = BigInteger.Pow(2, 252) + BigInteger.Parse("27742317777372353535851937790883648493");
    static BigInteger M(BigInteger x) { var r = x % P; return r.Sign < 0 ? r + P : r; }
    static BigInteger Inv(BigInteger x) { return BigInteger.ModPow(M(x), P - 2, P); }
    static readonly BigInteger D = M(-121665 * Inv(121666));
    static readonly BigInteger SqrtM1 = BigInteger.ModPow(2, (P - 1) / 4, P);
    static BigInteger Le(byte[] b, int off, int len) { var t = new byte[len + 1]; Array.Copy(b, off, t, 0, len); return new BigInteger(t); }
    static BigInteger? XRecover(BigInteger y, int sign) {
      var y2 = M(y * y); var x2 = M((y2 - 1) * Inv(D * y2 + 1));
      if (x2.IsZero) { if (sign == 1) return null; return BigInteger.Zero; }
      var x = BigInteger.ModPow(x2, (P + 3) / 8, P);
      if (!M(x * x - x2).IsZero) x = M(x * SqrtM1);
      if (!M(x * x - x2).IsZero) return null;
      if ((int)(x % 2) != sign) x = P - x;
      return x;
    }
    static BigInteger[] Add(BigInteger[] p, BigInteger[] q) {
      var a = M((p[1] - p[0]) * (q[1] - q[0])); var b = M((p[1] + p[0]) * (q[1] + q[0]));
      var c = M(p[3] * 2 * D * q[3]); var d = M(p[2] * 2 * q[2]);
      var e = M(b - a); var f = M(d - c); var g = M(d + c); var h = M(b + a);
      return new[] { M(e * f), M(g * h), M(f * g), M(e * h) };
    }
    static BigInteger[] Mul(BigInteger s, BigInteger[] p) {
      var q = new[] { BigInteger.Zero, BigInteger.One, BigInteger.One, BigInteger.Zero };
      for (int i = 255; i >= 0; i--) { q = Add(q, q); if (!((s >> i) & 1).IsZero) q = Add(q, p); }
      return q;
    }
    static byte[] Encode(BigInteger[] p) {
      var zi = Inv(p[2]); var x = M(p[0] * zi); var y = M(p[1] * zi);
      if (!x.IsEven) y += BigInteger.One << 255;
      var raw = y.ToByteArray(); var o = new byte[32]; Array.Copy(raw, o, Math.Min(32, raw.Length)); return o;
    }
    public static bool Verify(byte[] pk, byte[] msg, byte[] sig) {
      if (pk.Length != 32 || sig.Length != 64) return false;
      var n = Le(pk, 0, 32); int sign = (int)((n >> 255) & 1); var y = n & ((BigInteger.One << 255) - 1);
      if (y >= P) return false;
      var ax = XRecover(y, sign); if (ax == null) return false;
      var A = new[] { ax.Value, y, BigInteger.One, M(ax.Value * y) };
      var S = Le(sig, 32, 32); if (S >= L) return false;
      var gy = M(4 * Inv(5)); var gx = XRecover(gy, 0).Value; var B = new[] { gx, gy, BigInteger.One, M(gx * gy) };
      byte[] hb; using (var sha = SHA512.Create()) { var all = new byte[96 + msg.Length]; Array.Copy(sig, 0, all, 0, 32); Array.Copy(pk, 0, all, 32, 32); Array.Copy(msg, 0, all, 64, msg.Length); hb = sha.ComputeHash(all, 0, 64 + msg.Length); }
      var h = Le(hb, 0, 64) % L;
      var negA = new[] { M(-A[0]), A[1], A[2], M(-A[3]) };
      var r = Encode(Add(Mul(S, B), Mul(h, negA)));
      for (int i = 0; i < 32; i++) if (r[i] != sig[i]) return false;
      return true;
    }
  }
'@
  if (-not ('SunriseEd25519' -as [type])) {
    if ($PSVersionTable.PSEdition -eq 'Desktop') { Add-Type -TypeDefinition $ed25519 -ReferencedAssemblies System.Numerics } else { Add-Type -TypeDefinition $ed25519 }
  }
  $message = [Text.Encoding]::UTF8.GetBytes("horizon release $($newest.Tag)`n") + [IO.File]::ReadAllBytes($sumsPath)
  $signed = $false
  foreach ($line in Get-Content -LiteralPath $sigPath) {
    if (-not $line.Trim()) { continue }
    try { $signature = [Convert]::FromBase64String($line.Trim()) } catch { continue }
    foreach ($key in $trustedKeys) {
      if ([SunriseEd25519]::Verify([Convert]::FromBase64String($key), $message, $signature)) { $signed = $true }
    }
  }
  if (-not $signed) { Fail "SHA256SUMS.sig isn't a valid signature of $($newest.Tag) by Sunrise's release key; nothing was installed" }
  Write-Host "Checked: SHA256SUMS is signed by Sunrise's release key"

  $want = $null
  foreach ($line in Get-Content -LiteralPath $sumsPath) {
    $parts = $line -split '\s+', 2
    if ($parts.Count -eq 2 -and $parts[1].TrimStart('*') -eq $file) { $want = $parts[0].ToLowerInvariant(); break }
  }
  if (-not $want) { Fail "the release's SHA256SUMS doesn't list $file, so it can't be checked; nothing was installed" }
  $got = (Get-FileHash -Algorithm SHA256 -LiteralPath $setup).Hash.ToLowerInvariant()
  if ($got -ne $want) { Fail "$file doesn't match the release's SHA256SUMS (expected $want, got $got); nothing was installed" }
  Write-Host "Checked: SHA256 $got"

  if ($env:SUNRISE_DRY_RUN) {
    Write-Host 'Dry run: downloaded and checked, nothing installed.'
    return
  }

  Write-Host 'Running the setup...'
  $run = Start-Process -FilePath $setup -Wait -PassThru
  if ($run.ExitCode -ne 0) { Fail "the setup stopped with code $($run.ExitCode)" }

  # Where the setup put it: its entry under this user's installed programs.
  $entry = Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue |
    Where-Object { $_.DisplayName -like '*Sunrise*' } | Select-Object -First 1
  if ($entry -and $entry.InstallLocation) {
    Write-Host "Installed Sunrise launcher $($newest.Version) to $($entry.InstallLocation)"
  } else {
    Write-Host "Installed Sunrise launcher $($newest.Version) for this user."
  }
  Write-Host 'Start it from the Start menu: Sunrise.'
} finally {
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
