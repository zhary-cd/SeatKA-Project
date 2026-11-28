export interface KategoriRangkaian {
  id: string;
  nama: string;
  img: string;
  kodeKelas: string;
  formasiKursi: string;
  arahKursi: string;
  karakteristikJendela: string;
  deskripsiRailfans: string[];
  tipsKursi: string;
  sheetMatchKeywords: string[];
}

export const kategoriKursi: KategoriRangkaian[] = [
  {
    id: 'ekonomi-premium',
    nama: 'Ekonomi Premium',
    img: '/images/premium.jpg',
    kodeKelas: 'K3 Premium (Mild Steel / Stainless Steel)',
    formasiKursi: '2-2 (80 Kursi)',
    arahKursi: 'Separuh hadap depan, separuh hadap belakang (berhadapan di tengah kereta)',
    karakteristikJendela:
      'Kaca lebar bergaya panorama dengan sekat pilar antar segmen; beberapa baris terkena pilar atau batas kaca.',
    deskripsiRailfans: [
      'Ekonomi Premium (kode sarana K3 keluaran 2017 Mild Steel maupun 2018–2019 Stainless Steel buatan PT INKA) menjadi tonggak peralihan layanan kelas ekonomi KAI menuju standar kenyamanan modern dengan konfigurasi 2-2 berkapasitas 80 tempat duduk per kereta.',
      'Berbeda dengan kelas Eksekutif yang kursinya bisa diputar mengikuti arah laju, kursi Ekonomi Premium dipasang permanen dengan sandaran reclining terbatas dan pola hadap terbagi dua arah—umumnya bertemu saling berhadapan di area baris tengah (sekitar nomor 10–11).',
      'Jendelanya mengusung desain kaca panjang nan lega, namun karena jarak pitch kursi tidak selalu segaris dengan rangka pilar bodi, terdapat kursi dengan pemandangan jendela penuh, sebagian (partial), maupun tertutup dinding pilar (blank).',
    ],
    tipsKursi:
      'Sebelum checkout tiket, pastikan cek nomor kursi di denah SeatKA untuk menghindari baris yang terkena pilar jendela serta memilih sisi baris yang menghadap sesuai arah laju lokomotif.',
    sheetMatchKeywords: ['ekonomi premium', 'premium'],
  },
  {
    id: 'ekonomi-pso',
    nama: 'Ekonomi PSO (Subsidi)',
    img: '/images/pso.jpg',
    kodeKelas: 'K3 PSO (Subsidi Pemerintah)',
    formasiKursi: '3-2 (106 Kursi)',
    arahKursi: 'Saling berhadapan permanen antar baris (50% hadap depan, 50% hadap belakang)',
    karakteristikJendela:
      'Jendela terbagi per segmen dengan tirai gulung; baris dekat bordes dan sambungan pilar dinding cenderung memiliki pandangan terbatas.',
    deskripsiRailfans: [
      'Kereta Ekonomi PSO (Public Service Obligation) adalah armada bersubsidi yang menjadi tulang punggung perjalanan jarak jauh terjangkau di Pulau Jawa dan Sumatera. Mayoritas armadanya merupakan K3 produksi PT INKA dengan interior khas kursi tegak klasik.',
      'Ciri paling ikonik di kalangan railfans adalah konfigurasi kursi 3-2 (ABC–DE) berkapasitas 106 penumpang dengan sandaran tegak 90 derajat permanen yang saling berhadapan antar nomor baris, sehingga pemilihan nomor baris menentukan apakah kamu menghadap searah laju atau mundur sepanjang perjalanan.',
      'Karena posisi kursi terpasang tetap dan sekat rangka bodi terbagi per segmen jendela serta unit AC split, tidak semua nomor kursi mendapatkan jendela penuh—cek denah sangat membantu untuk menghindari posisi tembok atau pilar.',
    ],
    tipsKursi:
      'Periksa arah hadap rangkaian pada rute tujuanmu agar tidak duduk menghadap belakang, dan utamakan baris tengah kereta untuk mendapat bukaan jendela penuh.',
    sheetMatchKeywords: ['ekonomi pso', 'pso', 'subsidi'],
  },
];