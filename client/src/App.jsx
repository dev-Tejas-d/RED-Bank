import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { DemoOutboxDrawer } from './components/DemoOutboxDrawer';
import { HomePage } from './pages/HomePage';
import { NeedBloodPage } from './pages/NeedBloodPage';
import { BecomeDonorPage } from './pages/BecomeDonorPage';
import { RespondRequestPage } from './pages/RespondRequestPage';
import { TrackRequestPage } from './pages/TrackRequestPage';
import { RewardsPage } from './pages/RewardsPage';

export default function App() {
  return (
    <BrowserRouter>
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <main style={{ flex: 1 }}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/need-blood" element={<NeedBloodPage />} />
            <Route path="/become-donor" element={<BecomeDonorPage />} />
            <Route path="/respond/:responseToken" element={<RespondRequestPage />} />
            <Route path="/track" element={<TrackRequestPage />} />
            <Route path="/rewards" element={<RewardsPage />} />
          </Routes>
        </main>
        <Footer />
        <DemoOutboxDrawer />
      </div>
    </BrowserRouter>
  );
}
