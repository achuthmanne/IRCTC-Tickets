import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import LandingPage from './pages/LandingPage.jsx';
import IssuePage from './pages/IssuePage.jsx';
import TtePage from './pages/TtePage.jsx';

function PhasePlaceholder({ label }) {
  return (
    <main className="max-w-7xl mx-auto px-6 sm:px-10 py-20 text-center">
      <p className="text-base font-medium text-slate-500">{label}</p>
    </main>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const showLandingNav = pathname === '/';

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {showLandingNav && <Navbar />}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/issue" element={<IssuePage />} />
        <Route path="/tte" element={<TtePage />} />
        <Route path="/central" element={<PhasePlaceholder label="Phase 3 · Central Audit Hub (Coming Next)" />} />
      </Routes>
    </div>
  );
}
