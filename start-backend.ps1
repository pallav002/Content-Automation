# Kill any stuck process on port 8000 first
$proc = netstat -ano | findstr ":8000 " | ForEach-Object { ($_ -split '\s+')[-1] } | Select-Object -First 1
if ($proc) {
    taskkill /PID $proc /F
    Write-Host "Cleared old process on port 8000." -ForegroundColor Yellow
}

Write-Host "Starting Spring Boot backend on port 8000..." -ForegroundColor Cyan
Set-Location "$PSScriptRoot\java-backend"
mvn spring-boot:run
