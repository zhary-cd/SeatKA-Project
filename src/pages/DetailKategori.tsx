import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Train,
  TrainFront,
  Compass,
  LayoutGrid,
  Lightbulb,
  Loader2,
  Star,
  PanelTop,
  Camera,
  ExternalLink,
} from 'lucide-react';
import { kategoriKursi, matchKategoriRangkaian, formatKelasRingkas, isEksekutifClass } from '../data';
import {
  fetchKeretaData,
  fetchStasiunData,
  buildStationMap,
  resolveStationName,
  parseTipeRangkaianList,
  SEATKA_REFRESH_EVENT,
} from '../sheets';
import type { KeretaData, StasiunData } from '../sheets';
import {
  getFavorites,
  isTrainFavorite,
  toggleTrainFavorite,
} from '../utils/favorites';
import type { FavoriteTrain } from '../utils/favorites';

export default function DetailKategori() {
  const { id } = useParams();
  const kategori = kategoriKursi.find((k) => k.id === id);

  const [dataKA, setDataKA] = useState<KeretaData[]>([]);
  const [dataStasiun, setDataStasiun] = useState<StasiunData[]>([]);
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState<FavoriteTrain[]>(() => getFavorites());

  useEffect(() => {
    let active = true;
    const loadData = async (force = false) => {
      setLoading(true);
      try {
        const [kaRes, stasiunRes] = await Promise.all([
          fetchKeretaData(force),
          fetchStasiunData(force),
        ]);
        if (active) {
          setDataKA(kaRes);
          setDataStasiun(stasiunRes);
        }
      } catch (err) {
        console.error('Gagal memuat daftar kereta:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData(false);
    const onRefresh = () => loadData(true);
    window.addEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    return () => {
      active = false;
      window.removeEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    };
  }, [id]);

  const stationMap = useMemo(() => buildStationMap(dataStasiun), [dataStasiun]);

  const keretaTerkait = useMemo(() => {
    if (!kategori) return [];
    return dataKA.filter((ka) =>
      matchKategoriRangkaian(ka.Tipe_Rangkaian || ka.Tipe_Kursi, kategori)
    );
  }, [dataKA, kategori]);

  const handleToggleFavorite = (
    ka: KeretaData,
    relasiAsli: string,
    e: React.MouseEvent
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setFavorites((prev) =>
      toggleTrainFavorite(prev, {
        nomorKa: ka.Nomor_KA,
        namaKa: ka.Nama_KA,
        tipeKursi: ka.Tipe_Rangkaian || ka.Tipe_Kursi,
        relasi: relasiAsli,
      })
    );
  };

  if (!kategori) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-6 text-center">
        <TrainFront size={40} className="text-slate-300 mb-3" />
        <h1 className="text-2xl font-bold text-slate-900 mb-2">
          Tipe Rangkaian Tidak Ditemukan
        </h1>
        <p className="text-sm text-slate-500 mb-6">
          Kategori rangkaian yang kamu cari belum tersedia.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 bg-slate-900 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-kai transition-colors"
        >
          <ArrowLeft size={16} /> Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const isEksekutif = kategori.id.startsWith('eksekutif');

  return (
    <div className="w-full bg-slate-50 min-h-screen pb-16">
      {/* FOTO HEADING / HERO BANNER */}
      <div className={`relative h-72 md:h-88 overflow-hidden ${isEksekutif ? 'bg-blue-950' : 'bg-slate-900'}`}>
        {kategori.img ? (
          <img
            src={kategori.img}
            alt={kategori.nama}
            className="w-full h-full object-cover opacity-75"
          />
        ) : (
          <div
            className="absolute inset-0 opacity-10"
            style={{
              backgroundImage:
                'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
          />
        )}
        <div
          className={`absolute inset-0 bg-linear-to-t ${
            isEksekutif
              ? 'from-slate-950 via-blue-950/60 to-blue-900/35'
              : 'from-slate-950 via-slate-900/60 to-slate-900/40'
          }`}
        />

        <div className="absolute inset-0 flex flex-col justify-between max-w-5xl mx-auto px-4 md:px-6 pt-6 md:pt-24 pb-8">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2 bg-slate-900/70 backdrop-blur-sm text-white border border-white/20 px-3.5 py-2 rounded-lg text-xs font-semibold hover:bg-slate-900 transition-colors"
            >
              <ArrowLeft size={15} /> Kembali ke Beranda
            </Link>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span
                className={`inline-block text-[11px] font-bold uppercase tracking-wider text-white px-2.5 py-1 rounded mb-3 ${
                  isEksekutif ? 'bg-blue-600' : 'bg-kai'
                }`}
              >
                {kategori.kodeKelas}
              </span>
              <h1 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">
                {kategori.nama}
              </h1>
              <p className="text-slate-200 text-xs md:text-sm mt-1.5 font-medium">
                Formasi {kategori.formasiKursi}
              </p>
            </div>
            {kategori.img ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-300 font-medium shrink-0">
                <Camera size={13} className="text-slate-400" />
                <span>Foto oleh {kategori.photoCredit || 'Kontributor SeatKA'}</span>
              </p>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-400 font-medium shrink-0">
                <Camera size={13} />
                <span>Foto interior belum tersedia</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* KONTEN UTAMA */}
      <div className="max-w-5xl mx-auto px-4 md:px-6 -mt-4 relative z-10 space-y-6">
        {/* DESKRIPSI ALA RAILFANS */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-7 shadow-sm">
          <h2 className="text-base md:text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
            <TrainFront size={20} className={isEksekutif ? 'text-blue-600' : 'text-kai'} /> Profil Rangkaian
          </h2>
          <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
            {kategori.deskripsiRailfans.map((paragraf, idx) => (
              <p key={idx}>{paragraf}</p>
            ))}
          </div>

          {/* SPESIFIKASI KURSI & JENDELA */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-6 pt-5 border-t border-slate-100">
            <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                <LayoutGrid size={13} className={isEksekutif ? 'text-blue-600' : 'text-kai'} /> Formasi Kursi
              </div>
              <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                {kategori.formasiKursi}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                <Compass size={13} className={isEksekutif ? 'text-blue-600' : 'text-kai'} /> Pola Arah Hadap
              </div>
              <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                {kategori.arahKursi}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                <PanelTop size={13} className={isEksekutif ? 'text-blue-600' : 'text-kai'} /> Kondisi Jendela
              </div>
              <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                {kategori.karakteristikJendela}
              </p>
            </div>
          </div>

          {/* TIPS RAILFANS */}
          <div
            className={`mt-4 rounded-lg p-4 flex items-start gap-3 border ${
              isEksekutif
                ? 'bg-blue-50/70 border-blue-200'
                : 'bg-orange-50/70 border-orange-200'
            }`}
          >
            <Lightbulb
              size={18}
              className={`shrink-0 mt-0.5 ${isEksekutif ? 'text-blue-600' : 'text-kai'}`}
            />
            <div>
              <p
                className={`text-xs font-bold uppercase tracking-wider mb-0.5 ${
                  isEksekutif ? 'text-blue-900' : 'text-orange-900'
                }`}
              >
                Tips Pilih Kursi
              </p>
              <p
                className={`text-xs leading-relaxed ${
                  isEksekutif ? 'text-blue-900/90' : 'text-orange-900/90'
                }`}
              >
                {kategori.tipsKursi}
              </p>
            </div>
          </div>
        </div>

        {/* DOKUMENTASI INTERIOR & KREDIT FOTO */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-6 shadow-sm">
          {kategori.img ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                  <Camera size={18} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Dokumentasi Interior
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Foto sampul kelas ini didokumentasikan oleh{' '}
                    <span className="font-bold text-slate-900">
                      {kategori.photoCredit || 'Kontributor SeatKA'}
                    </span>
                    . Punya foto interior yang lebih tajam, terang, dan rapi (posisi horisontal/landscape tanpa wajah penumpang)? Simpan fotonya di{' '}
                    <span className="font-semibold text-slate-800">Google Drive</span> lalu kirimkan tautannya ke{' '}
                    <span className="font-semibold text-slate-800">@zhary.sc</span>—foto pengganti terpilih berhak mendapat apresiasi{' '}
                    <span className="font-semibold text-slate-900">Rp5.000/foto</span>{' '}
                    serta kredit permanen.
                  </p>
                </div>
              </div>
              <a
                href="https://www.instagram.com/zhary.sc/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 text-xs font-bold bg-slate-900 text-white px-4 py-2.5 rounded-lg hover:bg-slate-800 transition-colors shrink-0 whitespace-nowrap"
              >
                Kirim Link ke @zhary.sc <ExternalLink size={13} />
              </a>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${
                    isEksekutif
                      ? 'bg-blue-50 border-blue-200 text-blue-600'
                      : 'bg-orange-50 border-orange-200 text-kai'
                  }`}
                >
                  <Camera size={19} />
                </div>
                <div>
                  <h2 className="text-sm md:text-base font-bold text-slate-900">
                    SeatKA Butuh Foto Sampul Interior
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Kelas <span className="font-semibold text-slate-800">{kategori.nama}</span> belum memiliki foto sampul interior. Unggah foto kabin terbaikmu ke{' '}
                    <span className="font-semibold text-slate-800">Google Drive</span> (terang, jernih, komposisi rapi, posisi horisontal/landscape, tanpa wajah penumpang lain) lalu kirimkan tautannya ke{' '}
                    <span className="font-semibold text-slate-800">@zhary.sc</span>. Foto terpilih sesuai standar berhak mendapat apresiasi{' '}
                    <span className="font-semibold text-slate-900">Rp5.000 per foto</span>{' '}
                    plus kredit permanen <span className="font-semibold text-slate-800">Foto oleh @akunmu</span> di halaman ini.
                  </p>
                </div>
              </div>
              <div className="flex items-center shrink-0">
                <a
                  href="https://www.instagram.com/zhary.sc/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center justify-center gap-1.5 text-xs font-bold text-white px-4 py-2.5 rounded-lg transition-colors whitespace-nowrap ${
                    isEksekutif
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-kai hover:bg-[#d97318]'
                  }`}
                >
                  Kirim Link ke @zhary.sc <ExternalLink size={13} />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* DAFTAR KERETA YANG MENGGUNAKAN RANGKAIAN INI */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-7 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4 md:mb-5">
            <h2 className="text-sm md:text-lg font-bold text-slate-900 flex items-center gap-2 whitespace-nowrap">
              <Train className={`w-4 h-4 md:w-5 md:h-5 shrink-0 ${isEksekutif ? 'text-blue-600' : 'text-kai'}`} /> Kereta dengan Rangkaian Ini
            </h2>
            {!loading && (
              <span className="text-xs font-mono font-bold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md whitespace-nowrap shrink-0">
                {keretaTerkait.length} KA
              </span>
            )}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-400">
              <Loader2 className={`animate-spin mb-3 ${isEksekutif ? 'text-blue-600' : 'text-kai'}`} size={28} />
              <p className="text-sm">Memuat daftar kereta dari database...</p>
            </div>
          ) : keretaTerkait.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-6 text-center">
              <p className="text-sm font-bold text-slate-800 mb-1">
                Belum Ada Sensus untuk {kategori.nama}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto mb-5 leading-relaxed">
                {kategori.alwaysForward
                  ? 'Pada kelas ini kursi pasti searah laju kereta. Bantu laporkan foto posisi jendela dan sisi kolom A/D supaya denahnya segera kami petakan!'
                  : 'Data kereta akan otomatis tampil di sini begitu sensus untuk rangkaian ini masuk dan diverifikasi admin.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  to="/sensus"
                  className={`inline-flex items-center gap-2 text-xs font-bold text-white px-4 py-2.5 rounded-lg transition-colors shadow-sm ${
                    isEksekutif
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-kai hover:bg-[#d97318]'
                  }`}
                >
                  Kirim Sensus Sekarang <ArrowRight size={14} />
                </Link>
                <Link
                  to="/search"
                  className="inline-flex items-center gap-2 text-xs font-bold bg-white border border-slate-200 text-slate-700 px-4 py-2.5 rounded-lg hover:border-slate-900 transition-colors"
                >
                  Cari Kereta Lainnya
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {keretaTerkait.map((ka, idx) => {
                const asalAsli = resolveStationName(
                  ka.Kode_Keberangkatan,
                  stationMap
                );
                const tujuanAsli = resolveStationName(
                  ka.Kode_Tujuan,
                  stationMap
                );
                const relasiAsli = `${asalAsli} - ${tujuanAsli}`;
                const favorited = isTrainFavorite(favorites, ka.Nomor_KA);
                const kelasList = parseTipeRangkaianList(
                  ka.Tipe_Rangkaian || ka.Tipe_Kursi
                );

                return (
                  <Link
                    key={`${ka.Nomor_KA}-${idx}`}
                    to={`/seatmap/${ka.Nomor_KA}`}
                    className="block bg-slate-50 border border-slate-200 rounded-xl p-3.5 md:p-4 hover:border-slate-900 focus-visible:border-slate-900 active:border-slate-900 hover:bg-white transition-colors group"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center justify-between gap-3 flex-1 min-w-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="bg-white border border-slate-200 p-2.5 rounded-lg text-slate-600 group-hover:bg-slate-100 group-hover:text-slate-900 group-hover:border-slate-300 transition-colors shrink-0">
                            <Train size={20} />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-slate-900 text-sm md:text-base truncate">
                              {ka.Nama_KA}
                            </h3>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-1">
                              <span className="font-mono bg-white border border-slate-200 px-2 py-0.5 rounded whitespace-nowrap shrink-0 text-slate-700">
                                KA {ka.Nomor_KA}
                              </span>
                              {kelasList.length > 0 && (
                                <span className="font-semibold">
                                  {kelasList.map((kelas, i) => (
                                    <span key={i}>
                                      {i > 0 && <span className="text-slate-300 mx-1">·</span>}
                                      <span className={isEksekutifClass(kelas) ? 'text-blue-600' : 'text-kai'}>
                                        {formatKelasRingkas(kelas)}
                                      </span>
                                    </span>
                                  ))}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) =>
                            handleToggleFavorite(ka, relasiAsli, e)
                          }
                          className={`p-2 rounded-full border transition-colors shrink-0 sm:hidden ${
                            favorited
                              ? 'bg-orange-50 border-orange-200 text-kai'
                              : 'bg-white border-slate-200 text-slate-400 hover:border-slate-900 hover:text-slate-900'
                          }`}
                          title={
                            favorited
                              ? 'Hapus dari favorit'
                              : 'Simpan ke favorit'
                          }
                          aria-label={
                            favorited
                              ? `Hapus ${ka.Nama_KA} dari favorit`
                              : `Simpan ${ka.Nama_KA} ke favorit`
                          }
                        >
                          <Star
                            size={16}
                            className={favorited ? 'fill-kai' : ''}
                          />
                        </button>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 sm:flex-initial bg-white px-3.5 py-2 rounded-lg border border-slate-200 flex items-center justify-center sm:justify-start gap-2.5 text-xs md:text-sm font-semibold text-slate-700 whitespace-nowrap">
                          <span>{asalAsli}</span>
                          <ArrowRight size={13} className="text-slate-400 shrink-0" />
                          <span>{tujuanAsli}</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) =>
                            handleToggleFavorite(ka, relasiAsli, e)
                          }
                          className={`hidden sm:inline-flex p-2 rounded-lg border transition-colors shrink-0 ${
                            favorited
                              ? 'bg-orange-50 border-orange-200 text-kai'
                              : 'bg-white border-slate-200 text-slate-400 hover:border-slate-900 hover:text-slate-900'
                          }`}
                          title={
                            favorited
                              ? 'Hapus dari favorit'
                              : 'Simpan ke favorit'
                          }
                          aria-label={
                            favorited
                              ? `Hapus ${ka.Nama_KA} dari favorit`
                              : `Simpan ${ka.Nama_KA} ke favorit`
                          }
                        >
                          <Star
                            size={16}
                            className={favorited ? 'fill-kai' : ''}
                          />
                        </button>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}