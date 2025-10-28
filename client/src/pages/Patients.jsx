import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { patientService } from '../services/api'
import { PlusCircle } from 'lucide-react'

export default function Patients() {
  const [patients, setPatients] = useState([])
  const [form, setForm] = useState({ name:'', birth:'', identifier:'', phone:'', enrolled:false, interested_only:false, consent:false })
  const [loading, setLoading] = useState(false)

  async function load() {
    const data = await patientService.getAll()
    setPatients(data)
  }
  useEffect(() => { load() }, [])

  async function create(e) {
    e.preventDefault()
    setLoading(true)
    try {
      await patientService.create(form)
      setForm({ name:'', birth:'', identifier:'', phone:'', enrolled:false, interested_only:false, consent:false })
      await load()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <section className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Pacientes</h2>
          <span className="badge">{patients.length} total</span>
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>ID</th>
                <th>Teléfono</th>
                <th>Enrolled</th>
              </tr>
            </thead>
            <tbody>
              {patients.map(p => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-2">
                    <Link to={`/patients/${p.id}`} className="text-brand-700 hover:underline">{p.name}</Link>
                  </td>
                  <td>{p.identifier || '-'}</td>
                  <td>{p.phone || '-'}</td>
                  <td>{p.enrolled ? 'Sí' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-semibold mb-3">Agregar paciente</h2>
        <form onSubmit={create} className="grid gap-3">
          <div>
            <label className="label">Nombre</label>
            <input className="input" placeholder="Nombre" value={form.name} onChange={e=>setForm({...form, name:e.target.value})} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Fecha de nacimiento</label>
              <input className="input" placeholder="YYYY-MM-DD" value={form.birth} onChange={e=>setForm({...form, birth:e.target.value})} />
            </div>
            <div>
              <label className="label">Identificador</label>
              <input className="input" placeholder="ID interno" value={form.identifier} onChange={e=>setForm({...form, identifier:e.target.value})} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Teléfono</label>
              <input className="input" placeholder="55..." value={form.phone} onChange={e=>setForm({...form, phone:e.target.value})} />
            </div>
            <div className="flex items-center gap-4 mt-6">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={form.enrolled} onChange={e=>setForm({...form, enrolled:e.target.checked})}/>
                Enrolled
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={form.interested_only} onChange={e=>setForm({...form, interested_only:e.target.checked})}/>
                Solo interesado
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={form.consent} onChange={e=>setForm({...form, consent:e.target.checked})}/>
                Consentimiento
              </label>
            </div>
          </div>
          <button type="submit" className="btn btn-primary inline-flex gap-2" disabled={loading}>
            <PlusCircle className="w-4 h-4" /> {loading ? 'Guardando...' : 'Crear'}
          </button>
        </form>
      </section>
    </div>
  )
}
