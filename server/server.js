
const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

app.use(express.json({ limit: '4mb' }));
app.use(cors({
  origin: [FRONTEND_URL, 'http://localhost:3000'].filter(Boolean),
  credentials: true
}));

const DB_FILE = process.env.SQLITE_FILE || path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(DB_FILE);

// Initialize tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS patients (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    birth TEXT,
    identifier TEXT,
    phone TEXT,
    enrolled INTEGER DEFAULT 0,
    interested_only INTEGER DEFAULT 0,
    consent INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS visits (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL,
    visit_type TEXT NOT NULL,
    visit_date TEXT,
    data TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS questionnaires (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL,
    questionnaire_type TEXT NOT NULL,
    timepoint TEXT NOT NULL,
    responses TEXT NOT NULL,
    access_token TEXT UNIQUE,
    completed INTEGER DEFAULT 0,
    completed_at DATETIME,
    scores TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  )`);

  // In case DB existed without 'scores' column
  db.run("ALTER TABLE questionnaires ADD COLUMN scores TEXT", (err) => {/* ignore if exists */});
});

function rowToJson(row) {
  if (!row) return row;
  const out = { ...row };
  try { if (typeof out.data === 'string') out.data = JSON.parse(out.data); } catch {}
  try { if (typeof out.responses === 'string') out.responses = JSON.parse(out.responses); } catch {}
  try { if (typeof out.scores === 'string') out.scores = JSON.parse(out.scores); } catch {}
  return out;
}

// ---------- SCORING HELPERS ----------
function avg(arr) {
  const v = (arr || []).filter(x => typeof x === 'number' && !Number.isNaN(x));
  if (!v.length) return null;
  return v.reduce((a,b)=>a+b,0)/v.length;
}
function scale100_fromRange(v, minV, maxV, invert=false) {
  if (v===null || v===undefined) return null;
  const x = (v - minV) / (maxV - minV);
  const s = invert ? (1 - x) : x;
  return Math.round(s * 100);
}

// KORQ: items 1..4 (1=mejor → 4=peor), 'NA' excluye; report 0 (mejor) → 100 (peor)
function scoreKORQ(responses) {
  const hvIds = Array.from({length:18}, (_,i)=>`korq_hv_${i+1}`);
  const symIds = Array.from({length:11}, (_,i)=>`korq_sym_${i+1}`);
  const read = (id) => {
    const v = responses?.[id];
    if (v==='NA' || v===undefined || v===null || v==='') return null;
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return scale100_fromRange(n, 1, 4, false); // 1→0, 4→100
  };
  const hv = hvIds.map(read).filter(x=>x!==null);
  const sym = symIds.map(read).filter(x=>x!==null);
  const sub_hv = hv.length ? Math.round(avg(hv)) : null;
  const sub_sym = sym.length ? Math.round(avg(sym)) : null;
  const overall = avg([sub_hv, sub_sym].filter(x=>x!==null));
  return {
    instrument: 'KORQ',
    version: 'v1',
    direction: '0=mejor,100=peor',
    subscales: {
      activity_limitation: sub_hv,
      symptoms: sub_sym
    },
    overall: overall!==null ? Math.round(overall) : null
  };
}

// NEI-VFQ-25: normalizado 0 (peor) → 100 (mejor)
function scoreNEIVFQ(responses) {
  const vis5 = (v)=> scale100_fromRange(Number(v), 1, 5, true); // 1 (mejor) → 100
  const pain5 = (v)=> scale100_fromRange(Number(v), 1, 5, true);
  const freq5 = (v)=> scale100_fromRange(Number(v), 1, 5, true);
  const agree5 = (v)=> scale100_fromRange(Number(v), 1, 5, true);
  const diff6 = (v)=> {
    if (v==='NA') return null;
    const n = Number(v); if (!Number.isFinite(n)) return null;
    if (n===5) return 0; // peor: no puede por su vista
    return scale100_fromRange(n, 1, 4, true); // 1→100, 4→0
  };
  const drive4 = (v)=> scale100_fromRange(Number(v), 1, 4, true);
  const gv = responses?.['nei_q1']; // general vision
  const op = responses?.['nei_q3']; // ocular pain

  const near = avg(['nei_q4','nei_q5','nei_q6'].map(id=>diff6(responses?.[id])).filter(x=>x!==null));
  const dist = avg(['nei_q7','nei_q8','nei_q9'].map(id=>diff6(responses?.[id])).filter(x=>x!==null));
  const social = avg(['nei_q12','nei_q13'].map(id=>diff6(responses?.[id])).filter(x=>x!==null));
  const role = avg(['nei_q15','nei_q16'].map(id=>freq5(responses?.[id])).filter(x=>x!==null));
  const mental = responses?.['nei_q19'] ? agree5(responses['nei_q19']) : null;
  const dep = avg(['nei_q21','nei_q22'].map(id=>agree5(responses?.[id])).filter(x=>x!==null));
  let driving = null;
  if (String(responses?.['nei_q14']) === 'si') {
    driving = avg(['nei_q14c','nei_q14d'].map(id=>drive4(responses?.[id])).filter(x=>x!==null));
  }

  const subs = {
    general_vision: gv ? Math.round(vis5(gv)) : null,
    ocular_pain: op ? Math.round(pain5(op)) : null,
    near_activities: near!==null ? Math.round(near) : null,
    distance_activities: dist!==null ? Math.round(dist) : null,
    social_functioning: social!==null ? Math.round(social) : null,
    role_difficulties: role!==null ? Math.round(role) : null,
    mental_health: mental!==null ? Math.round(mental) : null,
    dependency: dep!==null ? Math.round(dep) : null,
    driving: driving!==null ? Math.round(driving) : null
  };
  const vals = Object.values(subs).filter(x=>x!==null);
  const overall = vals.length? Math.round(avg(vals)) : null;

  return { instrument: 'NEI-VFQ-25', version: 'v1', direction: '0=peor,100=mejor', subscales: subs, overall };
}

// ---------- ROUTES ----------

// Patients
app.get('/api/patients', (req, res) => {
  db.all('SELECT * FROM patients ORDER BY created_at DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(rowToJson));
  });
});

app.get('/api/patients/:id', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM patients WHERE id = ?', [id], (err, patient) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!patient) return res.status(404).json({ error: 'Not found' });
    db.all('SELECT * FROM visits WHERE patient_id = ? ORDER BY visit_date DESC', [id], (e2, visits) => {
      if (e2) return res.status(500).json({ error: e2.message });
      db.all('SELECT id, questionnaire_type, timepoint, completed, completed_at, access_token FROM questionnaires WHERE patient_id=? ORDER BY created_at DESC', [id], (e3, qsts) => {
        if (e3) return res.status(500).json({ error: e3.message });
        res.json({ patient: rowToJson(patient), visits: (visits||[]).map(rowToJson), questionnaires: (qsts||[]).map(rowToJson) });
      });
    });
  });
});

app.post('/api/patients', (req, res) => {
  const { name, birth, identifier, phone, enrolled = 0, interested_only = 0, consent = 0 } = req.body || {};
  const id = uuidv4();
  db.run('INSERT INTO patients (id, name, birth, identifier, phone, enrolled, interested_only, consent) VALUES (?,?,?,?,?,?,?,?)',
    [id, name, birth, identifier, phone, enrolled?1:0, interested_only?1:0, consent?1:0],
    (err)=>{
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id, name, birth, identifier, phone, enrolled: !!enrolled, interested_only: !!interested_only, consent: !!consent });
    });
});

app.put('/api/patients/:id', (req, res) => {
  const { id } = req.params;
  const { name, birth, identifier, phone, enrolled = 0, interested_only = 0, consent = 0 } = req.body || {};
  db.run('UPDATE patients SET name=?, birth=?, identifier=?, phone=?, enrolled=?, interested_only=?, consent=? WHERE id=?',
    [name, birth, identifier, phone, enrolled?1:0, interested_only?1:0, consent?1:0, id],
    (err)=>{
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id, name, birth, identifier, phone, enrolled: !!enrolled, interested_only: !!interested_only, consent: !!consent });
    });
});

// Visits
app.put('/api/visits/:id', (req, res) => {
  const { id } = req.params;
  const { visit_type, visit_date, data, status } = req.body || {};
  db.run('UPDATE visits SET visit_type=?, visit_date=?, data=?, status=? WHERE id=?',
    [visit_type, visit_date, JSON.stringify(data||{}), status||'pending', id],
    (err)=>{
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id, visit_type, visit_date, data: data||{}, status: status||'pending' });
    });
});

// Questionnaires: create link/QR
app.post('/api/questionnaires/create-link', async (req, res) => {
  const { patient_id, questionnaire_type = 'KORQ', timepoint = 'baseline' } = req.body || {};
  if (!patient_id) return res.status(400).json({ error: 'patient_id required' });
  const id = uuidv4();
  const access_token = uuidv4();
  db.run('INSERT INTO questionnaires (id, patient_id, questionnaire_type, timepoint, responses, access_token, completed) VALUES (?,?,?,?,?,?,0)',
    [id, patient_id, questionnaire_type, timepoint, JSON.stringify({}), access_token],
    async (err)=>{
      if (err) return res.status(500).json({ error: err.message });
      const origin = FRONTEND_URL;
      const link = `${origin}/questionnaire/${access_token}`;
      const qrCode = await QRCode.toDataURL(link);
      res.json({ id, link, qrCode, access_token });
    });
});

// Questionnaire by token
app.get('/api/questionnaire/:token', (req, res) => {
  const { token } = req.params;
  db.get('SELECT * FROM questionnaires WHERE access_token=?', [token], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(rowToJson(row));
  });
});

// Submit with scoring
app.post('/api/questionnaire/:token/submit', (req, res) => {
  const { token } = req.params;
  const { responses } = req.body || {};
  const now = new Date().toISOString();

  db.get('SELECT * FROM questionnaires WHERE access_token=?', [token], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Not found' });

    let scores = null;
    try {
      const t = (row.questionnaire_type || '').toUpperCase();
      if (t.includes('KORQ')) scores = scoreKORQ(responses);
      else if (t.includes('NEI')) scores = scoreNEIVFQ(responses);
    } catch (e) { scores = null; }

    db.run('UPDATE questionnaires SET responses=?, completed=1, completed_at=?, scores=? WHERE access_token=?',
      [JSON.stringify(responses || {}), now, JSON.stringify(scores || {}), token],
      (updErr)=>{
        if (updErr) return res.status(500).json({ error: updErr.message });
        res.json({ ok: true, completed_at: now, scores });
      });
  });
});

// Forms schema
app.get('/api/forms/:name', (req, res) => {
  const name = (req.params.name || '').replace(/[^a-z0-9\-]/gi,'');
  const fpath = path.join(__dirname, 'forms', `${name}.json`);
  if (!fs.existsSync(fpath)) return res.status(404).json({ error: 'schema not found' });
  try {
    const raw = fs.readFileSync(fpath, 'utf-8');
    const json = JSON.parse(raw);
    return res.json(json);
  } catch (e) {
    return res.status(500).json({ error: 'invalid schema' });
  }
});

// Questionnaire PDF by token
app.get('/api/questionnaire/:token/report/pdf', (req, res) => {
  const { token } = req.params;
  db.get('SELECT * FROM questionnaires WHERE access_token=?', [token], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Not found' });

    const R = rowToJson(row);
    const doc = new PDFDocument({ margin: 40 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="questionnaire-${token}.pdf"`);
    doc.pipe(res);

    doc.fontSize(18).text('Resultados de Cuestionario', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(12).text(`Instrumento: ${R.questionnaire_type}`);
    doc.text(`Timepoint: ${R.timepoint}`);
    doc.text(`Completado: ${R.completed ? 'Sí' : 'No'}${R.completed_at ? ` — ${R.completed_at}` : ''}`);
    doc.moveDown();

    const scores = R.scores || {};
    const subs = scores.subscales || {};
    doc.fontSize(14).text('Puntuaciones (0–100):');
    doc.moveDown(0.3);
    Object.keys(subs).forEach(k => {
      const v = subs[k];
      if (v !== null && v !== undefined) doc.fontSize(12).text(`• ${k}: ${v}`);
    });
    if (scores.overall !== null && scores.overall !== undefined) {
      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').text(`Índice global: ${scores.overall}`);
      doc.font('Helvetica');
    }
    doc.moveDown();

    const responses = R.responses || {};
    doc.fontSize(14).text('Respuestas:');
    doc.moveDown(0.3);
    Object.keys(responses).forEach(k => {
      doc.fontSize(10).text(`${k}: ${responses[k]}`);
    });

    doc.end();
  });
});

// Questionnaire PDF by ID (for dashboard convenience)
app.get('/api/questionnaires/:id/report/pdf', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM questionnaires WHERE id=?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Not found' });
    const token = row.access_token;
    res.redirect(302, `/api/questionnaire/${token}/report/pdf`);
  });
});

// Exports
app.get('/api/patients/:id/export/pdf', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM patients WHERE id = ?', [id], (err, patient) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!patient) return res.status(404).json({ error: 'Not found' });

    const doc = new PDFDocument({ margin: 40 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="patient-${id}.pdf"`);
    doc.pipe(res);
    doc.fontSize(18).text('PRoTECT – Resumen de Paciente', { underline: true });
    doc.moveDown();
    doc.fontSize(12).text(`Nombre: ${patient.name}`);
    doc.text(`Nacimiento: ${patient.birth || '-'}`);
    doc.text(`Identificador: ${patient.identifier || '-'}`);
    doc.text(`Teléfono: ${patient.phone || '-'}`);
    doc.text(`Enrolled: ${patient.enrolled ? 'Sí' : 'No'}`);
    doc.text(`Consentimiento: ${patient.consent ? 'Sí' : 'No'}`);
    doc.end();
  });
});

app.get('/api/export/csv', (req, res) => {
  db.all('SELECT * FROM patients ORDER BY created_at DESC', [], async (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const filename = `export-patients.csv`;
    const filepath = path.join(__dirname, filename);
    const csvWriter = createCsvWriter({
      path: filepath,
      header: [
        { id: 'id', title: 'ID' },
        { id: 'name', title: 'Name' },
        { id: 'birth', title: 'Birth' },
        { id: 'identifier', title: 'Identifier' },
        { id: 'phone', title: 'Phone' },
        { id: 'enrolled', title: 'Enrolled' },
        { id: 'interested_only', title: 'InterestedOnly' },
        { id: 'consent', title: 'Consent' },
        { id: 'created_at', title: 'CreatedAt' }
      ]
    });
    await csvWriter.writeRecords(rows || []);
    res.download(filepath, filename, () => { try { fs.unlinkSync(filepath); } catch {} });
  });
});

// Health
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
