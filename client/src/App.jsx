import React from 'react'
import { Routes, Route } from 'react-router-dom'
import Patients from './pages/Patients.jsx'
import PatientDetail from './pages/PatientDetail.jsx'
import Questionnaire from './pages/Questionnaire.jsx'
import Layout from './components/Layout.jsx'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Patients />} />
        <Route path="/patients/:id" element={<PatientDetail />} />
        <Route path="/questionnaire/:token" element={<Questionnaire />} />
      </Routes>
    </Layout>
  )
}
