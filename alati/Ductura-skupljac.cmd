@echo off
chcp 65001 >nul
title Ductura - skupljanje hrvatskih stranica
set "DUCTURA_DAT=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:DUCTURA_DAT,[Text.Encoding]::UTF8); Invoke-Expression $t.Substring($t.LastIndexOf('#POCETAK'))"
echo.
pause
exit /b
#POCETAK
# Skuplja hrvatske web-stranice i pakete seli na Google Drive. Sve je u %LOCALAPPDATA%\Ductura; brisanjem te mape nestaje.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$Mapa = Join-Path $env:LOCALAPPDATA 'Ductura'
$Node = Join-Path $Mapa 'node'
$Kod = Join-Path $Mapa 'kod'
$Podaci = Join-Path $Mapa 'podaci'

function Preuzmi($adresa, $datoteka) { Invoke-WebRequest -Uri $adresa -OutFile $datoteka -UseBasicParsing }
function Raspakiraj($zip, $cilj) {
  if (Test-Path $cilj) { Remove-Item $cilj -Recurse -Force }
  New-Item -ItemType Directory -Force $cilj | Out-Null
  & tar -xf $zip -C $cilj --strip-components=1
  if ($LASTEXITCODE -ne 0) { throw "Raspakiravanje nije uspjelo: $zip" }
  Remove-Item $zip
}

function Pripremi-Node {
  if (Test-Path (Join-Path $Node 'node.exe')) { return }
  Write-Host 'Preuzimam Node (samo prvi put)...'
  $arh = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
  $osnova = 'https://nodejs.org/dist/latest-v24.x'
  $popis = (Invoke-WebRequest -Uri "$osnova/SHASUMS256.txt" -UseBasicParsing).Content
  if ($popis -is [byte[]]) { $popis = [Text.Encoding]::UTF8.GetString($popis) }
  $m = [regex]::Match($popis, "([0-9a-f]{64})\s+(node-v24[0-9.]+-win-$arh\.zip)")
  if (-not $m.Success) { throw 'Ne nalazim Node 24.' }
  $zip = Join-Path $Mapa 'node.zip'
  Preuzmi "$osnova/$($m.Groups[2].Value)" $zip
  if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLower() -ne $m.Groups[1].Value) { Remove-Item $zip; throw 'Preuzeti Node nije ispravan. Pokreni ponovno.' }
  Raspakiraj $zip $Node
}

function Pripremi-Kod {
  $znak = Join-Path $Kod 'preuzeto.txt'
  if ((Test-Path $znak) -and ((Get-Item $znak).LastWriteTime -gt (Get-Date).AddDays(-7))) { return }
  Write-Host 'Preuzimam skupljač...'
  $novi = Join-Path $Mapa 'kod-novi'
  try {
    foreach ($grana in 'main', 'claude/determined-turing-0kpyuy') {
      $zip = Join-Path $Mapa 'kod.zip'
      try { Preuzmi "https://codeload.github.com/ductura/Ductura-plagijat-cisto/zip/refs/heads/$grana" $zip } catch { continue }
      Raspakiraj $zip $novi
      if (Test-Path (Join-Path $novi 'src/agent/paketi.ts')) { break }
    }
    if (-not (Test-Path (Join-Path $novi 'src/agent/paketi.ts'))) { throw 'Skupljač nije dostupan na GitHubu.' }
    Push-Location $novi
    try { & (Join-Path $Node 'node.exe') (Join-Path $Node 'node_modules/npm/bin/npm-cli.js') ci --omit=dev --omit=optional --ignore-scripts --no-audit --no-fund --silent } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw 'Instalacija paketa nije uspjela.' }
    Set-Content (Join-Path $novi 'preuzeto.txt') (Get-Date)
    if (Test-Path $Kod) { Remove-Item $Kod -Recurse -Force }
    Move-Item $novi $Kod
  } catch {
    if (-not (Test-Path $znak)) { throw }
    Write-Host "Nova verzija nije preuzeta ($($_.Exception.Message)). Radim s postojećom."
  }
}

# Google Drive za računalo u načinu rada u kojem datoteke ostaju u oblaku ima vlastiti disk (obično G:).
function Nadji-Drive {
  foreach ($d in [IO.DriveInfo]::GetDrives()) {
    try { if (-not $d.IsReady -or $d.VolumeLabel -notlike 'Google Drive*') { continue } } catch { continue }
    foreach ($ime in 'My Drive', 'Moj disk', 'Moj pogon') { $p = Join-Path $d.Name $ime; if (Test-Path $p) { return $p } }
    $p = Get-ChildItem $d.Name -Directory | Where-Object { $_.Name -match '^(My|Moj|Mein|Mon|Mi) ' } | Select-Object -First 1
    if ($p) { return $p.FullName }
  }
}

function Glavno {
  New-Item -ItemType Directory -Force $Mapa, $Podaci | Out-Null
  $drive = Nadji-Drive
  while (-not $drive) {
    Write-Host ''
    Write-Host 'Ne nalazim Google Drive za računalo.' -ForegroundColor Yellow
    Write-Host '1. Instaliraj ga i prijavi se: https://www.google.com/drive/download/'
    Write-Host '2. U njegovim postavkama, pod Google Drive, odaberi strujanje datoteka (Stream files), ne zrcaljenje.'
    if ((Read-Host 'Kad je spreman, pritisni Enter (ili upiši K za kraj)') -eq 'K') { return }
    $drive = Nadji-Drive
  }
  $cilj = Join-Path $drive 'Ductura-baza'
  New-Item -ItemType Directory -Force $cilj | Out-Null
  Pripremi-Node
  Pripremi-Kod

  # Računalo ne smije zaspati dok je ovaj prozor otvoren; zaslon se smije ugasiti.
  Add-Type -Namespace Ductura -Name Budno -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint s);'
  [Ductura.Budno]::SetThreadExecutionState([uint32]2147483649) | Out-Null
  (Get-Process -Id $PID).PriorityClass = 'BelowNormal'
  Write-Host ''
  Write-Host "Skupljam. Paketi idu u: $cilj" -ForegroundColor Green
  Write-Host 'Za prekid zatvori prozor. Idući put nastavlja gdje je stalo. Poklopac laptopa ostavi otvoren.'
  do {
    & (Join-Path $Node 'node.exe') (Join-Path $Kod 'alati/skupi-web.ts') --minuta 720 --katalozi --ponovi-kvar --slobodno-gb 5 --red (Join-Path $Podaci 'skupljac.sqlite') --paketi (Join-Path $Podaci 'paketi') --odrediste $cilj
    $kod = $LASTEXITCODE
  } while ($kod -eq 0)
  if ($kod -eq 3) { Write-Host 'Na računalu je manje od 5 GB slobodno. Provjeri šalje li Google Drive datoteke, oslobodi mjesto i pokreni ponovno.' -ForegroundColor Yellow }
  else { Write-Host "Skupljač je stao (kod $kod). Pošalji snimku ovog prozora." -ForegroundColor Red }
}

$brava = New-Object Threading.Mutex($false, 'DucturaSkupljac')
$moja = $false
try { $moja = $brava.WaitOne(0) } catch [Threading.AbandonedMutexException] { $moja = $true }
if (-not $moja) { Write-Host 'Skupljač već radi u drugom prozoru.' }
else { try { Glavno } catch { Write-Host "Greška: $($_.Exception.Message)" -ForegroundColor Red } finally { $brava.ReleaseMutex() } }
