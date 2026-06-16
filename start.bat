@echo off
title Sanskriti Boutique runner
echo ===================================================
echo Starting Sanskriti Boutique Services...
echo ===================================================

echo [1/3] Starting Sanskriti ML API (Port 5000)...
start "Sanskriti ML API" /b python flask_api.py

echo [2/3] Starting AI Image Search API (Port 5002)...
start "AI Image Search API" /b python -u ai_image_search_system/search_api.py

echo [3/3] Starting Web App Server (Port 3000)...
npm run dev
