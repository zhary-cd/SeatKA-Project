import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Sensus from './pages/Sensus';
import BottomNav from './components/BottomNav';
import Search from './pages/Search';
import DetailKategori from './pages/DetailKategori';
import SeatMap from './pages/SeatMap';
import Editor from './pages/Editor';
import About from './pages/About';
import ScrollToTop from './components/ScrollToTop';

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <div className="min-h-screen bg-slate-50 relative flex flex-col font-sans">
        <div className="flex-1 pb-16 md:pb-0">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/search" element={<Search />} />
            <Route path="/kategori/:id" element={<DetailKategori />} />
            {/* RUTE BARU: Pakai nomorKa */}
            <Route path="/seatmap/:nomorKa" element={<SeatMap />} />
            <Route path="/sensus" element={<Sensus />} />
            <Route path="/editor" element={<Editor />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </div>
        <BottomNav />
      </div>
    </BrowserRouter>
  );
}

export default App;