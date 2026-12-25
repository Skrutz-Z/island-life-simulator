# Saves the GitHub OAuth client secret to Cloudflare. The secret is never printed.
$secure = Read-Host "Paste the GitHub client secret, then press Enter" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $s = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }

Write-Host "Received $($s.Length) characters."
if ($s.Length -ne 40 -or $s -notmatch '^[0-9a-f]+$') {
  Write-Host "A GitHub client secret is 40 characters of 0-9 and a-f. That doesn't look like one, so nothing was saved." -ForegroundColor Yellow
  Write-Host "Generate a new client secret on the OAuth App page, click its copy icon, and run this again."
  exit 1
}
$s | npx wrangler secret put GITHUB_CLIENT_SECRET
$s = $null
Write-Host "Done. Refresh the island tab and sign in with GitHub." -ForegroundColor Green
