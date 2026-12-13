import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import LandingPage from './pages/LandingPage.jsx';
import IssuePage from './pages/IssuePage.jsx';
import TtePage from './pages/TtePage.jsx';
import CentralPage from './pages/CentralPage.jsx';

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
        <Route path="/central" element={<CentralPage />} />
      </Routes>
    </div>
  );
}
