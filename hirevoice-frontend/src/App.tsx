import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Landing } from './pages/Landing'
import { CandidateFlow } from './pages/CandidateFlow'
import { Dashboard } from './pages/Dashboard'
import { VoiceTest } from './pages/VoiceTest'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/interview/:configId" element={<CandidateFlow />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/voice-test" element={<VoiceTest />} />
      </Routes>
    </BrowserRouter>
  )
}
