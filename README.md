# TradeSight - Stock Market Prediction Platform

TradeSight is a full-stack application for stock market prediction and analysis, featuring a React frontend and Python backend with ML capabilities.

## Project Structure

```
TradeSight/
├── frontend/          # React + Vite frontend
├── backend/           # Python backend with ML models
├── notebooks/         # Jupyter notebooks for analysis
└── ForeSight/         # Python virtual environment
```

## Getting Started

### Frontend Setup

Navigate to the frontend directory and install dependencies:

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:5173` (or the port Vite assigns).

### Backend Setup

1. Activate the virtual environment:
   ```bash
   # Windows PowerShell
   .\ForeSight\Scripts\Activate.ps1
   
   # Or if renamed to .venv
   .\.venv\Scripts\Activate.ps1
   ```

2. Install Python dependencies:
   ```bash
   cd backend
   pip install -r requirements.txt
   ```

3. Run the backend:
   ```bash
   python main.py
   ```

### Working with Notebooks

Notebooks are located in the `notebooks/` directory. The data path in notebooks references `../backend/data/NEPSE.csv`.

To run notebooks:
```bash
# Activate virtual environment first
.\ForeSight\Scripts\Activate.ps1

# Start Jupyter
jupyter notebook
```

## Available Scripts

### Frontend (from `frontend/` directory)
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## Technologies

- **Frontend**: React 19, Vite, Tailwind CSS
- **Backend**: Python, Nixtla (TimeGPT), TA-Lib, Pandas
- **Notebooks**: Jupyter

## Note

After reorganization, all frontend commands must be run from the `frontend/` directory. The `package.json` file is now located there.
