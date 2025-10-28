import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { questionnaireService } from '../services/api'
import FormRenderer from '../components/FormRenderer'

function mapTypeToSlug(type) {
  if (!type) return ''
  const t = type.toLowerCase()
  if (t.includes('korq')) return 'korq'
  if (t.includes('nei')) return 'nei-vfq-25'
  return t
}

export default function Questionnaire() {
  const { token } = useParams()
  const [meta, setMeta] = useState(null)
  const [schema, setSchema] = useState(null)
  const [responses, setResponses] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [lastScores, setLastScores] = useState(null)

  useEffect(()=>{
    (async () => {
      try {
        const m = await questionnaireService.getByToken(token)
        setMeta(m)
        const slug = mapTypeToSlug(m.questionnaire_type)
        const res = await fetch(`/api/forms/${slug}`)
        const s = await res.json()
        setSchema(s)
      } catch (e) {
        setMeta({ error: true })
      } finally {
        setLoading(false)
      }
    })()
  }, [token])

  async function submit(e) {
    e.preventDefault()
    const r = await questionnaireService.submit(token, responses)
    setLastScores(r.scores)
    setSubmitted(true)
  }

  if (loading) return <div className="text-slate-500">Cargando...</div>
  if (meta && meta.error) return <div>Token inválido</div>
  if (submitted) return (
    <div className="max-w-xl mx-auto card p-6 grid gap-3">
      <div className="text-green-600 font-semibold">¡Gracias! Respuestas enviadas.</div>
      {lastScores && (
        <>
          <div className="font-medium">Puntuaciones (0–100):</div>
          <ul className="list-disc list-inside text-sm">
            {Object.entries(lastScores.subscales || {}).map(([k,v]) => v!=null && <li key={k}>{k}: {v}</li>)}
          </ul>
          {lastScores.overall!=null && <div className="text-sm"><b>Índice global:</b> {lastScores.overall}</div>}
        </>
      )}
      <div>
        <button className="btn btn-primary" onClick={async ()=>{
          const blob = await questionnaireService.exportPDF(token)
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url; a.download = `cuestionario-${token}.pdf`; a.click()
          URL.revokeObjectURL(url)
        }}>PDF resultados</button>
      </div>
    </div>
  )

  return (
    <div className="max-w-3xl mx-auto grid gap-4">
      <h2 className="text-xl font-semibold">{schema?.title || 'Cuestionario'} — <span className="text-slate-500">{meta.questionnaire_type} / {meta.timepoint}</span></h2>
      <form onSubmit={submit} className="grid gap-4">
        <FormRenderer schema={schema} responses={responses} setResponses={setResponses} />
        <div>
          <button className="btn btn-primary">Enviar</button>
        </div>
      </form>
    </div>
  )
}
