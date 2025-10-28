# PRoTECT Protocol – App completa (UI + Formularios + Scoring + PDF)

## Local Development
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

## Deploy en Render.com

### Opción 1: Deploy Automático (Recomendado)
1. Conecta tu repositorio de GitHub a Render.com
2. Render detectará automáticamente el archivo `render.yaml`
3. Los servicios se crearán automáticamente
4. **IMPORTANTE**: Después del deploy, configura las siguientes variables de entorno en el dashboard de Render:

   **Backend (protect-backend)**:
   - `FRONTEND_URL`: URL de tu frontend (ej: `https://protect-frontend.onrender.com`)

   **Frontend (protect-frontend)**:
   - `VITE_API_URL`: URL de tu backend con /api (ej: `https://protect-backend.onrender.com/api`)

### Opción 2: Deploy Manual
Si prefieres crear los servicios manualmente:

#### Backend (Web Service)
- **Environment**: Node
- **Build Command**: `cd server && npm ci`
- **Start Command**: `cd server && node server.js`
- **Health Check Path**: `/api/health`
- **Variables de entorno**:
  - `NODE_ENV=production`
  - `FRONTEND_URL=https://tu-frontend.onrender.com`

#### Frontend (Static Site)
- **Build Command**: `cd client && npm ci && npm run build`
- **Publish Directory**: `client/dist`
- **Variables de entorno**:
  - `VITE_API_URL=https://tu-backend.onrender.com/api`
- **Rewrite Rules**: Ya configurado en render.yaml

### Troubleshooting
- Si el backend falla al iniciar, verifica que `FRONTEND_URL` esté configurado
- Si el frontend no conecta con el backend, verifica `VITE_API_URL`
- El backend debe estar desplegado primero antes de configurar las URLs del frontend
- Render.com usa el puerto proporcionado por la variable de entorno `PORT` automáticamente

## Cuestionarios
- Edita `server/forms/korq.json` y `server/forms/nei-vfq-25.json` para tus textos finales.
- Scoring:
  - KORQ: 0 (mejor) → 100 (peor). Subescalas: `activity_limitation`, `symptoms` y total.
  - NEI-VFQ-25: 0 (peor) → 100 (mejor). Subescalas: visión general, dolor ocular, actividades cercanas, a distancia, social, rol, salud mental, dependencia, manejo.

## PDF
- Por token: `GET /api/questionnaire/:token/report/pdf`
- Por ID:    `GET /api/questionnaires/:id/report/pdf`
- Paciente:  `GET /api/patients/:id/export/pdf`
