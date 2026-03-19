import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Landing } from './pages/Landing'
import { CandidateFlow } from './pages/CandidateFlow'
import { Dashboard } from './pages/Dashboard'
import { VoiceTest } from './pages/VoiceTest'
import { CandidateLogin } from './pages/CandidateLogin'
import { CandidateDashboard } from './pages/CandidateDashboard'
import { CandidateInterviewDetailPage } from './pages/CandidateInterviewDetail'
import { CandidateVoiceInterview } from './pages/CandidateVoiceInterview'
import { CandidateAuthProvider, RequireAuth } from './contexts/CandidateAuth'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/interview/:configId" element={<CandidateFlow />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/voice-test" element={<VoiceTest />} />

        {/* Candidate space — wrapped in auth provider */}
        <Route
          path="/espace-candidat/*"
          element={
            <CandidateAuthProvider>
              <Routes>
                <Route index element={<CandidateLogin />} />
                <Route
                  path="dashboard"
                  element={
                    <RequireAuth>
                      <CandidateDashboard />
                    </RequireAuth>
                  }
                />
                <Route
                  path="interview/:id"
                  element={
                    <RequireAuth>
                      <CandidateInterviewDetailPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="interview/:id/vocal"
                  element={
                    <RequireAuth>
                      <CandidateVoiceInterview />
                    </RequireAuth>
                  }
                />
              </Routes>
            </CandidateAuthProvider>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}
