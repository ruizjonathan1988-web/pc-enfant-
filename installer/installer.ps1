# Flocon : installation clé en main sur l'ordinateur familial (Windows 10 ou 11).
# Lancé par « Installer Flocon.cmd », qui demande les droits administrateur.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
# Windows PowerShell 5.1 écrit parfois une liste en {"value":[…],"Count":n} : on l'en empêche.
Remove-TypeData System.Array -ErrorAction SilentlyContinue
$VersionElectron = '45.5.0'
$Racine = Split-Path -Parent $PSScriptRoot
$SourceApp = Join-Path $Racine 'app'
$Dest = Join-Path $env:ProgramFiles 'Flocon'
$Donnees = Join-Path $env:ProgramData 'Flocon'
$Journal = Join-Path $env:TEMP 'flocon-installation.log'
Start-Transcript -Path $Journal -Append | Out-Null

# Installation sans clavier : FLOCON_REPONSES désigne un fichier JSON de réponses
# (choix, pin, prenom, compte, motDePasse, jetons, max, logiciels). Sert aux tests automatiques et aux installations en série.
$Auto = $null
if ($env:FLOCON_REPONSES) { $Auto = Get-Content $env:FLOCON_REPONSES -Raw -Encoding UTF8 | ConvertFrom-Json }
function Demander($texte, $cle, [switch]$Secret) {
  if ($Auto) {
    $v = if ($null -ne $Auto.$cle) { [string]$Auto.$cle } else { '' }
    Write-Host "  $texte : [automatique]"
    if ($Secret) { if ($v) { return (ConvertTo-SecureString $v -AsPlainText -Force) } else { return (New-Object Security.SecureString) } }
    return $v
  }
  if ($Secret) { return (Read-Host $texte -AsSecureString) }
  return (Read-Host $texte)
}
function Pause { if (-not $Auto) { Read-Host '  Entrée pour fermer' | Out-Null } }
function Refus($t) { if ($Auto) { throw "Réponse automatique refusée : $t" } else { Attention $t } }

function Titre($t) { Write-Host ''; Write-Host "  $t" -ForegroundColor Cyan; Write-Host ('  ' + ('-' * $t.Length)) -ForegroundColor DarkCyan }
function Ok($t) { Write-Host "  [ok] $t" -ForegroundColor Green }
function Info($t) { Write-Host "  $t" }
function Attention($t) { Write-Host "  [!] $t" -ForegroundColor Yellow }

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { Write-Host 'Il faut lancer « Installer Flocon.cmd » (droits administrateur).' -ForegroundColor Red; Pause; exit 1 }
if (-not (Test-Path (Join-Path $SourceApp 'main.js'))) { Write-Host "Dossier app introuvable à côté de l'installateur." -ForegroundColor Red; Pause; exit 1 }

Clear-Host
Write-Host ''
Write-Host '   Flocon  ·  un ordinateur qui apprend à s''en passer' -ForegroundColor White
Write-Host '   Installation : une dizaine de minutes, surtout des téléchargements.' -ForegroundColor Gray

# ------------------------------------------------------------------ outils
# Nom de dossier d'un compte : identique à dossierCompte() dans app/lib/enfants.js.
function DossierCompte($c) { $s = ([string]$c).ToLower().Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', '' -replace '[^a-z0-9._-]', '_'; if (-not $s) { 'enfant' } else { $s } }

# Un enfant lu dans config.json, remis en table ordonnée (les listes restent des listes, même d'un seul élément).
function EnfantDepuis($o, $racine) {
  $src = if ($racine) { $racine } else { $o }
  $h = [ordered]@{
    compte = [string]$o.compte; prenom = [string]$o.prenom; sid = $o.sid
    jetonsSemaine = $(if ($null -ne $src.jetonsSemaine) { [int]$src.jetonsSemaine } else { 8 })
    maxParSeance = $(if ($null -ne $src.maxParSeance) { [int]$src.maxParSeance } else { 5 })
    niveau = $(if ($null -ne $src.niveau) { [int]$src.niveau } else { 1 })
  }
  if ($null -ne $src.sites) { $h.sites = @($src.sites) } else { $h.sites = $null }
  if ($src.jeux) { $h.jeux = @($src.jeux) } else { $h.jeux = @() }
  $h.logiciels = $src.logiciels
  if ($src.interdits) { $h.interdits = @($src.interdits) }
  # Tout autre réglage d'un enfant (ajouté par une version plus récente) est gardé tel quel : une mise à jour ne perd rien.
  if (-not $racine) { foreach ($pr in $o.PSObject.Properties) { if (-not $h.Contains($pr.Name)) { $h[$pr.Name] = $pr.Value } } }
  return $h
}

# Questions pour un nouvel enfant, création de son compte Windows si besoin.
function DemanderEnfant($existants) {
  $prenom = ''
  while (-not $prenom.Trim()) { $prenom = Demander '  Prénom de l''enfant (ou « Test » pour un compte d''essai)' 'prenom' }
  $prenom = $prenom.Trim()
  $defaut = ($prenom.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', '' -replace '[^A-Za-z0-9]', '')
  if (-not $defaut) { $defaut = 'Enfant' }
  while ($true) {
    $compte = Demander "  Nom du compte Windows à créer ou utiliser [$defaut]" 'compte'
    if (-not $compte.Trim()) { $compte = $defaut }
    $compte = $compte.Trim()
    if (@($existants | Where-Object { $_.compte -eq $compte }).Count) { Refus "« $compte » est déjà un enfant de Flocon."; continue }
    break
  }
  # Par défaut : de quoi faire 1 h par jour en semaine et 1 h 30 le mercredi, le samedi et le dimanche
  # (4 × 4 + 3 × 6 = 34 jetons), avec ce temps par jour (tempsJour, ci-dessous). Tout se change dans l'Espace parent.
  $j = Demander '  Jetons de 15 minutes par semaine [34 = 8 h 30 : 1 h par jour, 1 h 30 le mercredi et le week-end]' 'jetons'
  $j = if ($j -match '^\d+$') { [int]$j } else { 34 }
  $m = Demander '  Maximum de jetons par séance [5 = 1 h 15]' 'max'
  $m = if ($m -match '^\d+$') { [int]$m } else { 5 }
  if (-not (Get-LocalUser -Name $compte -ErrorAction SilentlyContinue)) {
    Info "Création du compte local « $compte » (compte standard, sans droits d'administration)."
    $mdp = Demander "  Mot de passe pour ce compte (laisser vide = aucun mot de passe)" 'motDePasse' -Secret
    if ($mdp.Length -gt 0) { New-LocalUser -Name $compte -FullName $prenom -Password $mdp -PasswordNeverExpires -UserMayNotChangePassword -Description 'Compte enfant Flocon' | Out-Null }
    else { New-LocalUser -Name $compte -FullName $prenom -NoPassword -Description 'Compte enfant Flocon' | Out-Null; Set-LocalUser -Name $compte -PasswordNeverExpires $true }
    Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $compte -ErrorAction SilentlyContinue
    Ok "Compte « $compte » créé."
  } else { Ok "Le compte « $compte » existe déjà : je l'utilise." }
  # Temps par jour d'un nouvel enfant (minutes) : identique à TEMPS_JOUR_DEFAUT dans app/lib/tirelire.js.
  # Seulement ici, pour un enfant ajouté : une mise à jour ne crée jamais ce réglage pour un enfant existant.
  $tempsJour = [ordered]@{ semaine = 60; mercredi = 90; weekend = 90 }
  return [ordered]@{ compte = $compte; prenom = $prenom; sid = $null; jetonsSemaine = $j; maxParSeance = $m; niveau = 1; sites = $null; jeux = @(); logiciels = $null; tempsJour = $tempsJour }
}

# ------------------------------------------------------------------ installation existante ?
$configChemin = Join-Path $Donnees 'config.json'
$ancien = $null
if (Test-Path $configChemin) { try { $ancien = Get-Content $configChemin -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $ancien = $null } }
$enfants = New-Object System.Collections.ArrayList
if ($ancien -and $ancien.pinHash) {
  if ($ancien.enfants) { foreach ($o in @($ancien.enfants)) { [void]$enfants.Add((EnfantDepuis $o $null)) } }
  elseif ($ancien.enfant -and $ancien.enfant.compte) { [void]$enfants.Add((EnfantDepuis $ancien.enfant $ancien)) }   # installation 1.4.x, un seul enfant
}
$mode = 'neuf'
if ($enfants.Count) {
  Titre 'Flocon est déjà installé'
  foreach ($e in $enfants) { Info "$($e.prenom) (compte « $($e.compte) ») : permis niveau $($e.niveau), $($e.jetonsSemaine) jetons par semaine." }
  Write-Host ''
  Info '1. Mettre à jour Flocon : rien ne change pour les enfants (code, jetons, niveau, sites, jeux, tirelire).'
  Info '2. Ajouter un enfant, par exemple un compte Test.'
  Info '3. Tout recommencer : nouveau code, un seul enfant, réglages remis à zéro.'
  Info '4. Préparer un rapport pour l''aide : un fichier sur votre bureau, à envoyer si quelque chose ne marche pas.'
  $r = Demander '  Votre choix [1]' 'choix'
  $mode = switch ($r.Trim()) { '2' { 'ajout' } '3' { 'neuf' } '4' { 'rapport' } default { 'maj' } }
}

# ------------------------------------------------------------------ rapport pour l'aide (choix 4)
# Ce qu'il faut pour comprendre un souci sans deviner : versions, tâches, journaux, imprimantes, réglages.
# Jamais le code parent (pinHash, pinSel retirés), jamais ses créations ni ses carnets. Rien n'est envoyé : c'est un
# fichier texte sur le bureau de l'adulte, qu'il lit et envoie lui-même s'il le veut.
function Rapport {
  $l = New-Object System.Collections.Generic.List[string]
  $t = { param($titre) $l.Add(''); $l.Add('==================== ' + $titre + ' ====================') }
  $fin = { param($chemin, $n) if (Test-Path $chemin) { try { Get-Content $chemin -Tail $n -Encoding UTF8 -ErrorAction Stop | ForEach-Object { $l.Add($_) } } catch { $l.Add("(illisible : $($_.Exception.Message))") } } else { $l.Add("(absent : $chemin)") } }
  $l.Add('Rapport Flocon, ' + (Get-Date -Format 'yyyy-MM-dd HH:mm'))
  & $t 'Versions'
  $l.Add('Flocon installé : ' + (Get-Content (Join-Path $Dest 'resources\app\VERSION') -ErrorAction SilentlyContinue))
  $l.Add('Flocon téléchargé : ' + (Get-Content (Join-Path $Racine 'VERSION') -ErrorAction SilentlyContinue))
  try { $os = Get-CimInstance Win32_OperatingSystem; $l.Add("Windows : $($os.Caption) $($os.Version) (build $($os.BuildNumber)), $($os.OSArchitecture)") } catch { }
  try { $l.Add('Mode S : ' + ((Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy' -ErrorAction Stop).SkuPolicyRequired -eq 1)) } catch { $l.Add('Mode S : non') }
  & $t 'Réglages (sans le code parent)'
  if (Test-Path $configChemin) {
    try { $c = Get-Content $configChemin -Raw -Encoding UTF8 | ConvertFrom-Json; $c.PSObject.Properties.Remove('pinHash'); $c.PSObject.Properties.Remove('pinSel'); $l.Add(($c | ConvertTo-Json -Depth 8)) } catch { $l.Add('(config illisible)') }
  }
  & $t 'Tâches planifiées'
  Get-ScheduledTask -TaskPath '\Flocon\' -ErrorAction SilentlyContinue | ForEach-Object { $i = $_ | Get-ScheduledTaskInfo -ErrorAction SilentlyContinue; $l.Add("$($_.TaskName) : $($_.State), dernier lancement $($i.LastRunTime), résultat $($i.LastTaskResult)") }
  & $t 'Réseau et tableau du téléphone'
  try { Get-NetConnectionProfile | ForEach-Object { $l.Add("$($_.Name) : $($_.NetworkCategory)") } } catch { }
  $l.Add('Règle du pare-feu : ' + [bool](Get-NetFirewallRule -DisplayName 'Flocon - tableau parent' -ErrorAction SilentlyContinue))
  & $t 'Imprimantes'
  try { Get-CimInstance Win32_Printer | ForEach-Object { $l.Add("$($_.Name)$(if ($_.Default) { ' (par défaut pour ce compte)' })") } } catch { }
  foreach ($e in $enfants) {
    & $t "Enfant « $($e.compte) »"
    $f = Join-Path $Donnees ("enfants\" + $e.compte.ToLower() + '\etat.json'); & $fin $f 40
    $sidE = $e.sid; if (-not $sidE) { try { $sidE = (Get-LocalUser -Name $e.compte -ErrorAction Stop).SID.Value } catch { } }
    $profil = $null; if ($sidE) { $profil = (Get-CimInstance Win32_UserProfile -ErrorAction SilentlyContinue | Where-Object { $_.SID -eq $sidE }).LocalPath }
    if ($profil) { $l.Add('--- lancements.log'); & $fin (Join-Path $profil 'AppData\Roaming\Flocon\lancements.log') 150 } else { $l.Add('(session jamais ouverte)') }
  }
  & $t 'Journal du gardien (fin)'; & $fin (Join-Path $Donnees 'gardien.log') 300
  & $t 'Journal de la dernière installation (fin)'; & $fin $Journal 150
  $sortie = Join-Path ([Environment]::GetFolderPath('Desktop')) ('Rapport Flocon ' + (Get-Date -Format 'yyyy-MM-dd HH''h''mm') + '.txt')
  [IO.File]::WriteAllLines($sortie, $l, (New-Object System.Text.UTF8Encoding $true))
  return $sortie
}
if ($mode -eq 'rapport') {
  Titre 'Rapport pour l''aide'
  $f = Rapport
  Ok "Rapport prêt sur votre bureau : $(Split-Path -Leaf $f)"
  Info 'Ouvrez-le si vous voulez le relire : il ne contient ni votre code ni ses créations. Envoyez-le à la personne qui vous aide.'
  Stop-Transcript | Out-Null
  Pause
  exit 0
}

# ------------------------------------------------------------------ questions
if ($mode -eq 'neuf') {
  Titre '1. Quelques questions'
  $pin = ''
  while ($true) {
    $s1 = Demander '  Code parent (4 chiffres, pour le temps à deux et les réglages)' 'pin' -Secret
    $p1 = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s1))
    if ($p1 -notmatch '^\d{4}$') { Refus 'Quatre chiffres, s''il vous plaît.'; continue }
    $s2 = Demander '  Le même code, encore une fois' 'pin' -Secret
    $p2 = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s2))
    if ($p1 -ne $p2) { Attention 'Les deux codes ne sont pas identiques.'; continue }
    $pin = $p1; break
  }
  $sel = -join ((1..16) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
  $sha = [Security.Cryptography.SHA256]::Create()
  $pinSel = $sel
  $pinHash = -join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes("$($sel):$pin")) | ForEach-Object { $_.ToString('x2') })
  $aDeuxMax = 120; $grace = 5
  $enfants.Clear()
  Titre '2. Votre enfant'
  [void]$enfants.Add((DemanderEnfant $enfants))
  $r = Demander '  Installer aussi les logiciels (Scratch, Tux Paint, MyPaint, Krita, LibreOffice, Audacity, Steam, Minecraft) ? [O/n]' 'logiciels'
  $avecLogiciels = -not ($r -match '^[nN]')
} else {
  $pinSel = $ancien.pinSel; $pinHash = $ancien.pinHash
  $aDeuxMax = $(if ($ancien.aDeuxMaxMinutes) { [int]$ancien.aDeuxMaxMinutes } else { 120 })
  $grace = $(if ($ancien.graceMinutes) { [int]$ancien.graceMinutes } else { 5 })
  if ($mode -eq 'ajout') { Titre '2. Le nouvel enfant'; [void]$enfants.Add((DemanderEnfant $enfants)) }
  $r = Demander '  Vérifier aussi les logiciels (installe ceux qui manquent, plus long) ? [o/N]' 'logiciels'
  $avecLogiciels = $r -match '^[oO]'
}

# ------------------------------------------------------------------ comptes des enfants
Titre 'Les comptes des enfants'
foreach ($e in $enfants) {
  $u = Get-LocalUser -Name $e.compte -ErrorAction SilentlyContinue
  if (-not $u) { $e.sid = $null; Attention "Le compte « $($e.compte) » n'existe plus : Flocon l'ignore tant qu'il n'est pas recréé."; continue }
  $estAdmin = Get-LocalGroupMember -SID 'S-1-5-32-544' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match "\\$([regex]::Escape($e.compte))$" }
  if ($estAdmin) {
    Remove-LocalGroupMember -SID 'S-1-5-32-544' -Member $e.compte
    Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $e.compte -ErrorAction SilentlyContinue
    Ok "« $($e.compte) » était administrateur : il est repassé en compte standard."
  }
  $e.sid = $u.SID.Value
  Ok "$($e.prenom) : compte « $($e.compte) »."
}

# ------------------------------------------------------------------ logiciels
if ($avecLogiciels) {
  Titre '3. Les logiciels (via winget)'
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if (-not $winget) {
    Attention "winget est absent. Installez « App Installer » depuis le Microsoft Store, puis relancez l'installation. Je continue sans les logiciels."
  } else {
    $paquets = @(
      @{ id = 'MITMediaLab.Scratch.3'; nom = 'Scratch' },
      @{ id = 'NewBreedSoftware.TuxPaint'; nom = 'Tux Paint (dessin)' },
      @{ id = 'MyPaint.MyPaint'; nom = 'MyPaint (peinture)' },
      @{ id = 'KDE.Krita'; nom = 'Krita' },
      @{ id = 'TheDocumentFoundation.LibreOffice'; nom = 'LibreOffice' },
      @{ id = 'Audacity.Audacity'; nom = 'Audacity' },
      @{ id = 'Valve.Steam'; nom = 'Steam' },
      @{ id = 'Mojang.MinecraftLauncher'; nom = 'Minecraft Launcher' }
    )
    foreach ($p in $paquets) {
      Info "Installation de $($p.nom)…"
      $deja = winget list --id $p.id -e --accept-source-agreements 2>$null | Select-String -SimpleMatch $p.id
      if ($deja) { Ok "$($p.nom) déjà installé."; continue }
      winget install --id $p.id -e --silent --scope machine --accept-package-agreements --accept-source-agreements --disable-interactivity | Out-Null
      if ($LASTEXITCODE -ne 0) { winget install --id $p.id -e --silent --accept-package-agreements --accept-source-agreements --disable-interactivity | Out-Null }
      if ($LASTEXITCODE -eq 0) { Ok "$($p.nom) installé." } else { Attention "$($p.nom) : échec (code $LASTEXITCODE). Vous pourrez l'installer plus tard." }
    }
    Info 'Stop Motion Studio vient du Microsoft Store : il s''installe par compte. Voir la notice, étape « Stop Motion Studio ».'
    Info 'GCompris s''installe à la main depuis gcompris.net (le paquet winget n''installe que l''outil des enseignants).'
  }
}

# ------------------------------------------------------------------ Electron + application
Titre '4. L''application Flocon'
$tmp = Join-Path $env:TEMP "flocon-$VersionElectron"
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$zip = Join-Path $tmp "electron-v$VersionElectron-win32-x64.zip"
$base = "https://github.com/electron/electron/releases/download/v$VersionElectron"
if (-not (Test-Path $zip)) {
  Info "Téléchargement du moteur (environ 150 Mo)…"
  Invoke-WebRequest -Uri "$base/electron-v$VersionElectron-win32-x64.zip" -OutFile $zip -UseBasicParsing
}
Info 'Vérification de l''empreinte du téléchargement…'
# GitHub sert ce fichier en application/octet-stream : on l'enregistre puis on le relit comme texte.
$fichierSommes = Join-Path $tmp 'SHASUMS256.txt'
Invoke-WebRequest -Uri "$base/SHASUMS256.txt" -OutFile $fichierSommes -UseBasicParsing
$sommes = Get-Content -Path $fichierSommes -Raw -Encoding UTF8
$attendu = ($sommes -split "`n" | Where-Object { $_ -match "electron-v$VersionElectron-win32-x64\.zip" } | Select-Object -First 1) -replace '\s.*$', ''
$obtenu = (Get-FileHash -Algorithm SHA256 $zip).Hash.ToLower()
if (-not $attendu -or $attendu.Trim().ToLower() -ne $obtenu) { Remove-Item $zip -Force; throw "Empreinte incorrecte : le téléchargement est corrompu. Relancez l'installation." }
Ok 'Téléchargement vérifié.'

# Avant de remplacer les fichiers : le gardien (chaque minute) et le lancement automatique relanceraient Flocon.exe
# pendant la suppression, ce qui verrouille le fichier. On met les tâches en pause, on arrête Flocon dans toutes
# les sessions, puis on supprime en réessayant. Les tâches sont réactivées (ou recréées plus bas) quoi qu'il arrive.
$tachesFlocon = @(Get-ScheduledTask -TaskPath '\Flocon\' -ErrorAction SilentlyContinue)
$tachesFlocon | ForEach-Object { Stop-ScheduledTask -InputObject $_ -ErrorAction SilentlyContinue; Disable-ScheduledTask -InputObject $_ -ErrorAction SilentlyContinue | Out-Null }
try {
  if (Test-Path $Dest) {
    $supprime = $false
    for ($essai = 1; $essai -le 15 -and -not $supprime; $essai++) {
      cmd.exe /d /c "taskkill /F /T /IM Flocon.exe >nul 2>&1"
      Start-Sleep -Seconds 1
      try { Remove-Item -Recurse -Force $Dest -ErrorAction Stop; $supprime = $true }
      catch { if ($essai -eq 15) { throw "Impossible de remplacer $Dest : un fichier reste utilisé ($($_.Exception.Message)). Redémarrez l'ordinateur puis relancez l'installation." } Start-Sleep -Seconds 2 }
    }
  }
} catch {
  $tachesFlocon | ForEach-Object { Enable-ScheduledTask -InputObject $_ -ErrorAction SilentlyContinue | Out-Null }
  throw
}
New-Item -ItemType Directory -Force -Path $Dest | Out-Null
$tar = Get-Command tar.exe -ErrorAction SilentlyContinue
if ($tar) { & $tar.Source -xf $zip -C $Dest } else { Expand-Archive -Path $zip -DestinationPath $Dest -Force }
if (-not (Test-Path (Join-Path $Dest 'electron.exe'))) { throw "Extraction du moteur incomplète." }
Rename-Item (Join-Path $Dest 'electron.exe') 'Flocon.exe'
Remove-Item (Join-Path $Dest 'resources\default_app.asar') -ErrorAction SilentlyContinue
Copy-Item -Recurse -Force $SourceApp (Join-Path $Dest 'resources\app')
Copy-Item -Force (Join-Path $Racine 'VERSION') (Join-Path $Dest 'resources\app\VERSION') -ErrorAction SilentlyContinue  # lu par le rapport (choix 4)
# La désinstallation reste sur le PC (l'archive téléchargée par Installer-Flocon.exe est temporaire) et Flocon apparaît
# dans « Applications installées » de Windows, avec son bouton Désinstaller.
Copy-Item -Force (Join-Path $PSScriptRoot 'desinstaller.ps1') (Join-Path $Dest 'desinstaller.ps1')
$cleDes = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Flocon'
New-Item -Path $cleDes -Force | Out-Null
$valeurs = @{ DisplayName = 'Flocon'; DisplayVersion = [string](Get-Content (Join-Path $Racine 'VERSION') -ErrorAction SilentlyContinue); Publisher = 'Flocon'
  DisplayIcon = (Join-Path $Dest 'Flocon.exe'); InstallLocation = $Dest
  UninstallString = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $Dest 'desinstaller.ps1')`"" }
foreach ($k in $valeurs.Keys) { Set-ItemProperty -Path $cleDes -Name $k -Value $valeurs[$k] }
Set-ItemProperty -Path $cleDes -Name NoModify -Value 1 -Type DWord; Set-ItemProperty -Path $cleDes -Name NoRepair -Value 1 -Type DWord
Ok "Flocon installé dans $Dest"
# Raccourci « Flocon » du menu Démarrer : au niveau 4 du permis, elle peut fermer Flocon et le rouvrir elle-même.
$lnk = Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs\Flocon.lnk'
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($lnk); $sc.TargetPath = (Join-Path $Dest 'Flocon.exe'); $sc.Arguments = '--ouvrir'; $sc.WorkingDirectory = $Dest; $sc.Save()
Ok 'Raccourci Flocon ajouté au menu Démarrer.'

# ------------------------------------------------------------------ données et droits
Titre '5. Tirelires et réglages'
New-Item -ItemType Directory -Force -Path (Join-Path $Donnees 'boite') | Out-Null
$config = [ordered]@{ version = 2; pinSel = $pinSel; pinHash = $pinHash; aDeuxMaxMinutes = $aDeuxMax; graceMinutes = $grace; enfants = @($enfants) }
[IO.File]::WriteAllText($configChemin, ($config | ConvertTo-Json -Depth 8), (New-Object Text.UTF8Encoding($false)))
# Tirelire d'une installation 1.4.x : elle devient celle du premier enfant.
$ancienEtat = Join-Path $Donnees 'etat.json'
$etatPremier = Join-Path $Donnees ('enfants\' + (DossierCompte $enfants[0].compte) + '\etat.json')
if ($mode -eq 'neuf') { Remove-Item -Recurse -Force (Join-Path $Donnees 'enfants') -ErrorAction SilentlyContinue; Remove-Item $ancienEtat -Force -ErrorAction SilentlyContinue }
elseif ((Test-Path $ancienEtat) -and -not (Test-Path $etatPremier)) { New-Item -ItemType Directory -Force -Path (Split-Path $etatPremier) | Out-Null; Move-Item $ancienEtat $etatPremier }
Remove-Item (Join-Path $Donnees 'boite\demande.json'), (Join-Path $Donnees 'boite\parent.json') -Force -ErrorAction SilentlyContinue
# Droits : SYSTEM et administrateurs écrivent, les utilisateurs lisent seulement.
# Chaque enfant n'écrit que dans sa propre boîte aux lettres (boite\<compte>).
icacls $Donnees /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-32-545:(OI)(CI)RX' | Out-Null
icacls (Join-Path $Donnees 'boite') /remove:g '*S-1-5-32-545' | Out-Null
foreach ($e in $enfants) {
  if (-not $e.sid) { continue }
  $d = DossierCompte $e.compte
  New-Item -ItemType Directory -Force -Path (Join-Path $Donnees "enfants\$d") | Out-Null
  $b = Join-Path $Donnees "boite\$d"
  New-Item -ItemType Directory -Force -Path $b | Out-Null
  icacls $b /grant "*$($e.sid):(OI)(CI)M" | Out-Null
}
if ($mode -eq 'maj') { Ok 'Réglages et tirelires conservés.' } else { foreach ($e in $enfants) { Ok "$($e.prenom) : $($e.jetonsSemaine) jetons par semaine, $($e.maxParSeance) maximum par séance." } }

# ------------------------------------------------------------------ tâches planifiées
Titre '6. Le gardien et le lancement automatique'
$exe = Join-Path $Dest 'Flocon.exe'
$gardien = Join-Path $Dest 'resources\app\gardien.js'
$debut = (Get-Date).AddMinutes(1).ToString('yyyy-MM-ddTHH:mm:ss')
$xmlGardien = @"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>Flocon : compte le temps de la séance et tient la tirelire. Tourne chaque minute.</Description></RegistrationInfo>
  <Triggers>
    <BootTrigger><Enabled>true</Enabled><Repetition><Interval>PT1M</Interval><StopAtDurationEnd>false</StopAtDurationEnd></Repetition></BootTrigger>
    <TimeTrigger><StartBoundary>$debut</StartBoundary><Enabled>true</Enabled><Repetition><Interval>PT1M</Interval><StopAtDurationEnd>false</StopAtDurationEnd></Repetition></TimeTrigger>
  </Triggers>
  <Principals><Principal id="Systeme"><UserId>S-1-5-18</UserId><RunLevel>HighestAvailable</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable><ExecutionTimeLimit>PT2M</ExecutionTimeLimit><Hidden>true</Hidden>
    <IdleSettings><StopOnIdleEnd>false</StopOnIdleEnd><RestartOnIdle>false</RestartOnIdle></IdleSettings>
  </Settings>
  <Actions Context="Systeme"><Exec><Command>cmd.exe</Command><Arguments>/d /c "set ELECTRON_RUN_AS_NODE=1&amp;&amp; "$exe" "$gardien""</Arguments></Exec></Actions>
</Task>
"@
# Le tableau parent (téléphone, Wi-Fi de la maison) : un petit serveur qui tourne en permanence, relancé s'il s'arrête.
$serveurParent = Join-Path $Dest 'resources\app\serveur-parent.js'
$xmlParent = @"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>Flocon : le tableau parent pour le téléphone, sur le réseau de la maison (port 4747).</Description></RegistrationInfo>
  <Triggers>
    <BootTrigger><Enabled>true</Enabled><Repetition><Interval>PT5M</Interval><StopAtDurationEnd>false</StopAtDurationEnd></Repetition></BootTrigger>
    <TimeTrigger><StartBoundary>$debut</StartBoundary><Enabled>true</Enabled><Repetition><Interval>PT5M</Interval><StopAtDurationEnd>false</StopAtDurationEnd></Repetition></TimeTrigger>
  </Triggers>
  <Principals><Principal id="Systeme"><UserId>S-1-5-18</UserId><RunLevel>HighestAvailable</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable><ExecutionTimeLimit>PT0S</ExecutionTimeLimit><Hidden>true</Hidden>
    <IdleSettings><StopOnIdleEnd>false</StopOnIdleEnd><RestartOnIdle>false</RestartOnIdle></IdleSettings>
  </Settings>
  <Actions Context="Systeme"><Exec><Command>cmd.exe</Command><Arguments>/d /c "set ELECTRON_RUN_AS_NODE=1&amp;&amp; "$exe" "$serveurParent""</Arguments></Exec></Actions>
</Task>
"@
function XmlSession($sid) {
@"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>Flocon : ouvre l'accueil à la connexion et le relance s'il est fermé.</Description></RegistrationInfo>
  <Triggers>
    <LogonTrigger><Enabled>true</Enabled><UserId>$sid</UserId><Repetition><Interval>PT1M</Interval><StopAtDurationEnd>false</StopAtDurationEnd></Repetition></LogonTrigger>
  </Triggers>
  <Principals><Principal id="Enfant"><UserId>$sid</UserId><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable><ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <IdleSettings><StopOnIdleEnd>false</StopOnIdleEnd><RestartOnIdle>false</RestartOnIdle></IdleSettings>
  </Settings>
  <Actions Context="Enfant"><Exec><Command>$exe</Command></Exec></Actions>
</Task>
"@
}
Register-ScheduledTask -TaskName 'Flocon Gardien' -TaskPath '\Flocon\' -Xml $xmlGardien -Force | Out-Null
# Une tâche « Flocon Session » par enfant ; celles des versions précédentes ou d'enfants retirés sont effacées.
Get-ScheduledTask -TaskPath '\Flocon\' -ErrorAction SilentlyContinue | Where-Object { $_.TaskName -like 'Flocon Session*' } | Unregister-ScheduledTask -Confirm:$false
foreach ($e in $enfants) {
  if (-not $e.sid) { continue }
  Register-ScheduledTask -TaskName "Flocon Session $($e.compte)" -TaskPath '\Flocon\' -Xml (XmlSession $e.sid) -Force | Out-Null
  Ok "Lancement automatique installé pour « $($e.compte) »."
}
# Une tâche recréée ne se répète qu'à la connexion suivante : si sa session est déjà ouverte (une mise à jour pendant
# qu'elle joue, ou session seulement verrouillée), on la démarre tout de suite, et Flocon revient sans déconnexion.
# Session fermée : Windows refuse, rien ne se passe, Flocon s'ouvrira à sa connexion.
foreach ($e in $enfants) {
  if (-not $e.sid) { continue }
  try {
    Start-ScheduledTask -TaskPath '\Flocon\' -TaskName "Flocon Session $($e.compte)" -ErrorAction Stop
    Start-Sleep -Seconds 2
    if ((Get-ScheduledTask -TaskPath '\Flocon\' -TaskName "Flocon Session $($e.compte)").State -eq 'Running') { Ok "Flocon relancé dans la session ouverte de « $($e.compte) »." }
  } catch { }
}
Start-ScheduledTask -TaskPath '\Flocon\' -TaskName 'Flocon Gardien'
Ok 'Gardien installé (compte SYSTEM, chaque minute).'
Register-ScheduledTask -TaskName 'Flocon Parent' -TaskPath '\Flocon\' -Xml $xmlParent -Force | Out-Null
# Le pare-feu ne l'ouvre que sur un réseau « privé » (la maison), jamais sur un Wi-Fi public.
Get-NetFirewallRule -DisplayName 'Flocon - tableau parent' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName 'Flocon - tableau parent' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 4747 -Profile Private -Program $exe | Out-Null
Start-ScheduledTask -TaskPath '\Flocon\' -TaskName 'Flocon Parent'
Ok 'Tableau parent installé : sur votre téléphone, dans le Wi-Fi de la maison (adresse dans l''espace parent de Flocon).'

# ------------------------------------------------------------------ verrous des comptes enfants (si leur profil existe déjà)
# C'est le gardien qui les pose, selon le niveau de chaque enfant : une seule liste, celle de app\gardien.js.
foreach ($e in $enfants) {
  $sid = $e.sid
  if (-not $sid) { continue }
  $profil = (Get-CimInstance Win32_UserProfile | Where-Object { $_.SID -eq $sid }).LocalPath
  if ($profil -and (Test-Path (Join-Path $profil 'NTUSER.DAT'))) {
    $charge = Test-Path "Registry::HKEY_USERS\$sid"
    if (-not $charge) { cmd.exe /d /c "reg load HKU\$sid `"$(Join-Path $profil 'NTUSER.DAT')`" >nul 2>&1" }
    if (Test-Path "Registry::HKEY_USERS\$sid") {
      $env:ELECTRON_RUN_AS_NODE = '1'
      # Flocon.exe est une application graphique : le pipeline oblige PowerShell à attendre la fin.
      try { & $exe $gardien verrous $e.compte | Out-String | Out-Null; $code = $LASTEXITCODE } finally { Remove-Item Env:ELECTRON_RUN_AS_NODE }
      if (-not $charge) { [GC]::Collect(); Start-Sleep -Milliseconds 500; cmd.exe /d /c "reg unload HKU\$sid >nul 2>&1" }
      if ($code -eq 0) { Ok "$($e.prenom) : verrous posés pour le niveau $($e.niveau)." } else { Attention "$($e.prenom) : verrous non posés (code $code), le gardien s'en chargera à sa connexion." }
    } else { Info "$($e.prenom) : sa session est ouverte ailleurs, le gardien posera les verrous." }
  } else {
    Info "$($e.prenom) : session jamais ouverte, le gardien posera les verrous à la première connexion."
  }
}

$version = Get-Content (Join-Path $Racine 'VERSION') -ErrorAction SilentlyContinue
# Le guide des parents sur le bureau de l'adulte (pas sur celui des enfants), à jour à chaque installation.
foreach ($nomGuide in 'Guide Flocon.pdf', 'Guide complet Flocon.pdf') {
  $guide = Join-Path $Racine $nomGuide
  if (Test-Path $guide) { try { Copy-Item -Force $guide (Join-Path ([Environment]::GetFolderPath('Desktop')) $nomGuide) } catch { } }
}
Ok 'Les guides sont sur votre bureau : « Guide Flocon.pdf » pour commencer, « Guide complet Flocon.pdf » pour le détail.'
if ($mode -eq 'maj') {
  Titre 'C''est à jour'
  Info "Flocon est passé en version $version. Rien n'a changé pour les enfants : réglages, tirelires et créations sont intacts."
  Info "Si la session d'un enfant était ouverte et que Flocon n'y revient pas dans la minute, déconnectez-la (Démarrer, son nom, Se déconnecter) : il s'ouvrira à sa prochaine connexion."
} else {
  $nouveau = $enfants[$enfants.Count - 1]
  Titre 'C''est installé'
  Info "Prochaine étape : fermez votre session et ouvrez celle de « $($nouveau.compte) »."
  Info 'L''atelier de première connexion démarre tout seul ; le pacte se signe à la fin avec votre code.'
}
Info "Notice complète : LISEZMOI.html, à côté de l'installateur. Journal : $Journal"
Stop-Transcript | Out-Null
Pause
