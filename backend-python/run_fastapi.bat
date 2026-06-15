@echo off

:: Activate virtual environment if it exists
if exist "%~dp0venv\Scripts\activate.bat" (
    call "%~dp0venv\Scripts\activate.bat"
)

:: Start FastAPI server
python -m uvicorn main:app --host 0.0.0.0 --port 8000
