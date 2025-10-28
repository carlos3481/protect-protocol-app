import React from 'react'

export default function FormRenderer({ schema, responses, setResponses }) {
  if (!schema) return null
  const onChange = (id, value) => setResponses(prev => ({ ...prev, [id]: value }))
  const visible = (item) => {
    if (!item.showIf) return true
    const target = responses[item.showIf.id]
    return String(target) === String(item.showIf.equals)
  }

  return (
    <div className="grid gap-4">
      {schema.instructions && (
        <div className="text-sm text-slate-700">{schema.instructions}</div>
      )}

      {schema.items.filter(visible).map(item => (
        <div key={item.id} className="card p-4">
          <div className="font-medium mb-3 text-slate-800">{item.text}</div>

          {item.type === 'likert' && (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {item.options.map((opt, idx) => (
                <label key={idx} className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    className="w-4 h-4"
                    type="radio"
                    name={item.id}
                    value={opt.value}
                    checked={String(responses[item.id]) === String(opt.value)}
                    onChange={e => onChange(item.id, e.target.value)}
                  />
                  <span className="text-sm">{opt.label}</span>
                </label>
              ))}
            </div>
          )}

          {item.type === 'select' && (
            <select
              className="select"
              value={responses[item.id] || ''}
              onChange={e=>onChange(item.id, e.target.value)}
            >
              <option value="">Seleccione…</option>
              {item.options.map((opt, idx) => (
                <option key={idx} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          )}

          {item.type === 'text' && (
            <input
              className="input"
              value={responses[item.id] || ''}
              onChange={e=>onChange(item.id, e.target.value)}
              placeholder="Escriba su respuesta"
            />
          )}
        </div>
      ))}
    </div>
  )
}
