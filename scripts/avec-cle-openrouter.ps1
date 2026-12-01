# Lance un script de scripts/ (banc d'essai du ticket 28, sonde du ticket 30...) en demandant la cle OpenRouter sans
# l'afficher. La cle ne vit que dans ce processus : elle n'est ni ecrite sur le disque ni gardee dans le terminal.
#   powershell -ExecutionPolicy Bypass -File .\scripts\avec-cle-openrouter.ps1 banc-d-essai.ts [arguments...]
param([Parameter(Mandatory = $true)][string]$Script)
$secrete = Read-Host -Prompt "Colle ta cle OpenRouter (masquee), puis Entree" -AsSecureString
$env:OPENROUTER_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secrete))
try {
  node (Join-Path $PSScriptRoot $Script) @args
} finally {
  Remove-Item Env:OPENROUTER_API_KEY -ErrorAction SilentlyContinue
}
