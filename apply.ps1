# Run from inside the extracted kadugo-update folder:  powershell -ExecutionPolicy Bypass -File apply.ps1
$target = "C:\xampp\htdocs\kadugo-new"
if (-not (Test-Path $target)) { Write-Host "Folder not found: $target"; exit 1 }
foreach ($top in "backend","frontend") {
  Copy-Item -Path (Join-Path $PSScriptRoot $top) -Destination $target -Recurse -Force
}
$old = Join-Path $target "frontend\src\pages\PreRegistrations.tsx"
if (Test-Path $old) { Remove-Item $old; Write-Host "Deleted old PreRegistrations.tsx" }
Write-Host "Done. Next: cd backend; npx prisma migrate dev; npx prisma generate"
