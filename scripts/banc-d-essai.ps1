# Lance le banc d'essai des modèles (ticket 28) en demandant la clé OpenRouter sans l'afficher. La clé ne vit que
# dans ce processus : elle n'est ni écrite sur le disque ni gardée dans le terminal.
#   powershell -ExecutionPolicy Bypass -File .\scripts\banc-d-essai.ps1 [modèle…]
$secrete = Read-Host -Prompt "Colle ta cle OpenRouter (masquee), puis Entree" -AsSecureString
$env:OPENROUTER_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secrete))
try {
  node (Join-Path $PSScriptRoot "banc-d-essai.ts") @args
} finally {
  Remove-Item Env:OPENROUTER_API_KEY -ErrorAction SilentlyContinue
}
