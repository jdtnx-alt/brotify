# Rules for Brotify Project

## Server Execution Rules
- **Backend Server**: Always start on port **3001** (`PORT=3001` in `backend/.env`). Execute command from `backend` directory (`npm run dev` or `node index.js`).
- **Frontend Server**: Always start on port **5173** (`port: 5173` in `frontend/vite.config.js`). Execute command from `frontend` directory (`npm run dev`).
- Whenever the user asks to start the server ("iniciar el servidor"), launch both the backend (port 3001) and frontend (port 5173) background tasks using these specified fixed ports.
