# AI Civic Intelligence Platform Start Helper
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "Starting AI Civic Intelligence Platform..." -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan

# 1. Check if MongoDB is running
Write-Host "Checking MongoDB status..." -ForegroundColor Yellow
$mongoService = Get-Service -Name "MongoDB" -ErrorAction SilentlyContinue
if ($mongoService) {
    if ($mongoService.Status -ne "Running") {
        Write-Host "MongoDB service is installed but not running. Attempting to start..." -ForegroundColor Yellow
        Start-Service -Name "MongoDB" -ErrorAction SilentlyContinue
    } else {
        Write-Host "MongoDB service is running." -ForegroundColor Green
    }
} else {
    # Check if we can reach MongoDB port 27017
    $connection = Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -WarningAction SilentlyContinue
    if ($connection.TcpTestSucceeded) {
        Write-Host "MongoDB is accessible on port 27017." -ForegroundColor Green
    } else {
        Write-Host "WARNING: Could not connect to MongoDB on port 27017. Please ensure MongoDB is running locally." -ForegroundColor Red
    }
}

# 2. Check if root node_modules exists
if (-not (Test-Path "node_modules")) {
    Write-Host "Installing root dev runner dependencies..." -ForegroundColor Yellow
    npm install
}

# 3. Start Frontend & Backend concurrently
Write-Host "Spinning up Dev Servers..." -ForegroundColor Green
npm run dev
