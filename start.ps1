Write-Host "===================================================" -ForegroundColor Cyan
Write-Host "Starting Sanskriti Boutique Services..." -ForegroundColor Cyan
Write-Host "===================================================" -ForegroundColor Cyan

# Start Flask APIs in the background
Write-Host "[1/3] Starting Sanskriti ML API (Port 5000)..." -ForegroundColor Yellow
$flaskApi = Start-Process python -ArgumentList "flask_api.py" -NoNewWindow -PassThru

Write-Host "[2/3] Starting AI Image Search API (Port 5002)..." -ForegroundColor Yellow
$searchApi = Start-Process python -ArgumentList "-u", "ai_image_search_system/search_api.py" -NoNewWindow -PassThru

# Start Express/Vite frontend in the foreground
Write-Host "[3/3] Starting Web App Server (Port 3000)..." -ForegroundColor Yellow
try {
    npm run dev
} finally {
    # Ensure processes are cleaned up when the script exits or is stopped
    Write-Host "Shutting down background services..." -ForegroundColor Red
    Stop-Process -Id $flaskApi.Id -Force -ErrorAction SilentlyContinue
    Stop-Process -Id $searchApi.Id -Force -ErrorAction SilentlyContinue
}
