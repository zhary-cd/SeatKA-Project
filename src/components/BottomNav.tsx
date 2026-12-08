import { Home, Search, ClipboardList } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { PWAInstallButton } from './PWAInstallButton';
import { SeatKALogo } from './SeatKALogo';
import { RefreshDataButton } from './RefreshDataButton';

export default function BottomNav() {
  const location = useLocation();
  const isDataRoute =
    location.pathname === '/' ||
    location.pathname === '/search' ||
    location.pathname === '/sensus' ||
    location.pathname.startsWith('/kategori/') ||
    location.pathname.startsWith('/seatmap/');
  
  const navItemClass = (path: string) => 
    `flex flex-col md:flex-row items-center gap-1.5 px-4 py-2 rounded-md transition-all text-sm font-medium ${
      location.pathname === path 
        ? 'text-slate-900 md:bg-slate-100' 
        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
    }`;

  return (
    <>
      {isDataRoute && <RefreshDataButton variant="floating" />}

      {/* MOBILE NAV */}
      <div className="md:hidden fixed bottom-0 w-full bg-white border-t border-slate-200 flex justify-around items-center h-17 z-50">
        <Link to="/" className={navItemClass('/')}>
          <Home size={22} strokeWidth={location.pathname === '/' ? 2.5 : 2} />
          <span className="text-[11px]">Beranda</span>
        </Link>
        <Link to="/search" className={navItemClass('/search')}>
          <Search size={22} strokeWidth={location.pathname === '/search' ? 2.5 : 2} />
          <span className="text-[11px]">Cari</span>
        </Link>
        <Link to="/sensus" className={navItemClass('/sensus')}>
          <ClipboardList size={22} strokeWidth={location.pathname === '/sensus' ? 2.5 : 2} />
          <span className="text-[11px]">Sensus</span>
        </Link>
      </div>

      {/* DESKTOP NAV */}
      <div className="hidden md:flex fixed top-0 w-full bg-white border-b border-slate-200 justify-between items-center px-8 h-16 z-50">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5">
            <SeatKALogo variant="badge" />
            <span className="text-xl font-extrabold text-slate-900 tracking-tighter">
              Seat<span className="text-kai">KA</span>
            </span>
          </Link>
          <div className="flex gap-2">
            <Link to="/" className={navItemClass('/')}>Beranda</Link>
            <Link to="/search" className={navItemClass('/search')}>Cari KA</Link>
            <Link to="/sensus" className={navItemClass('/sensus')}>Sensus</Link>
          </div>
        </div>
        
        <div className="flex items-center gap-2.5">
          {isDataRoute && (
            <>
              <RefreshDataButton variant="navbar" />
              <div className="h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />
            </>
          )}
          <PWAInstallButton variant="navbar" />
          <Link to="/about" className="bg-slate-900 text-white px-4 py-2 rounded-md text-sm font-semibold hover:bg-slate-800 transition-colors">
            Apa itu SeatKA?
          </Link>
        </div>
      </div>
    </>
  );
}