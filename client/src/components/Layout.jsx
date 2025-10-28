import React from 'react'
import { Link } from 'react-router-dom'
import { Stethoscope } from 'lucide-react'

export default function Layout({ children }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b border-slate-200">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2 text-brand-700 font-semibold">
            <Stethoscope className="w-5 h-5" />
            PRoTECT
          </Link>
          <nav className="ml-auto flex items-center gap-4 text-sm">
            <Link className="hover:text-brand-700" to="/">Pacientes</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 py-8 text-xs text-slate-500">
        PRoTECT • Research use only
      </footer>
    </div>
  )
}
