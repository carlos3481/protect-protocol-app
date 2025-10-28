import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { patientService, questionnaireService } from '../services/api'
import { QrCode, FileDown, FileSpreadsheet } from 'lucide-react'

export default function PatientDetail() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [qLink, setQLink] = useState(null)
  const [qType, setQType] = useState('KORQ')
  const [timepoint, setTimepoint] = useState('baseline')

  async function load() {
    const d = await patientService.getById(id)
    setData(d)
  }
  useEffect(()=>{ load() }, [id])

  async function createLink() {
    const res = await questionnaireService.createLink({ patient_id: id, questionnaire_type: qType, timepoint })
    setQLink(res)
    await load()
  }

  if (!data) return <div>Cargando...</div>
  const { patient, visits } = data

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <section className="card p-5 lg:col-span-2">
        <h2 className="text-lg font-semibold mb-3">Paciente</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="card p-4">
            <div className="text-sm text-slate-500">Nombre</div>
            <div className="font-medium">{patient.name}</div>
          </div>
          <div className="card p-4">
            <div className="text-sm text-slate-500">Nacimiento</div>
            <div className="font-medium">{patient.birth || '-'}</div>
          </div>
          <div className="card p-4">
            <div className="text-sm text-slate-500">Teléfono</div>
            <div className="font-medium">{patient.phone || '-'}</div>
          </div>
          <div className="card p-4">
            <div className="text-sm text-slate-500">Flags</div>
            <div className="font-medium flex gap-2">
              <span className="badge">{patient.enrolled ? 'Enrolled' : 'No enrolled'}</span>
              <span className="badge">{patient.consent ? 'Consent' : 'Sin consentimiento'}</span>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="font-semibold mb-2">Visitas</h3>
          {(!visits || visits.length===0) ? <div className="text-slate-500">Sin visitas aún.</div> :
            <ul className="list-disc list-inside space-y-1">
              {visits.map(v=> <li key={v.id}>{v.visit_type} — {v.visit_date || '-'}</li>)}
            </ul>
          }
        </div>

        {data.questionnaires && data.questionnaires.length > 0 && (
          <section className="mt-6">
            <h3 className="font-semibold mb-2">Cuestionarios del paciente</h3>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr><th>Instrumento</th><th>Timepoint</th><th>Estado</th><th>Acciones</th></tr>
                </thead>
                <tbody>
                  {data.questionnaires.map(q => (
                    <tr key={q.id}>
                      <td>{q.questionnaire_type}</td>
                      <td>{q.timepoint}</td>
                      <td>{q.completed ? `Completado ${q.completed_at||''}` : 'Pendiente'}</td>
                      <td>
                        {q.completed ? (
                          <button className="btn" onClick={async ()=>{
                            const blob = await questionnaireService.exportPDFById(q.id)
                            const url = URL.createObjectURL(blob)
                            const a = document.createElement('a')
                            a.href = url; a.download = `cuestionario-${q.id}.pdf`; a.click()
                            URL.revokeObjectURL(url)
                          }}>PDF</button>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </section>

      <section className="card p-5">
        <h3 className="font-semibold mb-3">Cuestionarios</h3>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <select className="select" value={qType} onChange={e=>setQType(e.target.value)}>
              <option value="KORQ">KORQ</option>
              <option value="NEI-VFQ-25">NEI-VFQ-25</option>
            </select>
            <select className="select" value={timepoint} onChange={e=>setTimepoint(e.target.value)}>
              <option value="baseline">Baseline</option>
              <option value="6m">6 meses</option>
              <option value="12m">12 meses</option>
            </select>
          </div>
          <button className="btn btn-primary" onClick={createLink}><span className="inline-flex items-center gap-2"><QrCode className="w-4 h-4" /> Generar link + QR</span></button>
          {qLink && (
            <div className="mt-4 grid gap-2">
              <div className="text-sm">
                <b>Link: </b><a className="text-brand-700 hover:underline" href={qLink.link} target="_blank" rel="noreferrer">{qLink.link}</a>
              </div>
              <img alt="QR" src={qLink.qrCode} className="w-48 h-48 border rounded-xl" />
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button className="btn" onClick={async ()=>{
              const blob = await patientService.exportToPDF(patient.id)
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url; a.download = `patient-${patient.id}.pdf`; a.click()
              URL.revokeObjectURL(url)
            }}><span className="inline-flex items-center gap-2"><FileDown className="w-4 h-4" /> PDF paciente</span></button>

            <button className="btn" onClick={async ()=>{
              const blob = await patientService.exportAllToCSV()
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url; a.download = `patients.csv`; a.click()
              URL.revokeObjectURL(url)
            }}><span className="inline-flex items-center gap-2"><FileSpreadsheet className="w-4 h-4" /> CSV pacientes</span></button>
          </div>
        </div>
      </section>
    </div>
  )
}
