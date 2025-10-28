# PRoTECT Protocol – App completa (UI + Formularios + Scoring + PDF)

## Local
```bash
# Terminal 1 (API)
cd server
npm install
npm run dev

# Terminal 2 (Web)
cd ../client
npm install
npm start
```
- Frontend: http://localhost:3000
- Backend:  http://localhost:5000  (health: `/api/health`)
- Formularios: `/api/forms/korq`, `/api/forms/nei-vfq-25`

## Deploy Render
- **Backend (Web Service)**:
  - Build: `cd server && npm install`
  - Start: `cd server && npm start`
  - ENV: `FRONTEND_URL=https://<tu-frontend>.onrender.com`
- **Frontend (Static Site)**:
  - Build: `cd client && npm install && npm run build`
  - Publish Dir: `client/dist`
  - ENV: `VITE_API_URL=https://<tu-backend>.onrender.com/api`

## Cuestionarios
- Edita `server/forms/korq.json` y `server/forms/nei-vfq-25.json` para tus textos finales.
- Scoring:
  - KORQ: 0 (mejor) → 100 (peor). Subescalas: `activity_limitation`, `symptoms` y total.
  - NEI-VFQ-25: 0 (peor) → 100 (mejor). Subescalas: visión general, dolor ocular, actividades cercanas, a distancia, social, rol, salud mental, dependencia, manejo.

## PDF
- Por token: `GET /api/questionnaire/:token/report/pdf`
- Por ID:    `GET /api/questionnaires/:id/report/pdf`
- Paciente:  `GET /api/patients/:id/export/pdf`
