import { parseTipeRangkaianList } from './sheets';

export interface KategoriRangkaian {
  id: string;
  nama: string;
  img?: string;
  photoCredit?: string;
  kodeKelas: string;
  formasiKursi: string;
  alwaysForward?: boolean;
  arahKursi: string;
  karakteristikJendela: string;
  deskripsiRailfans: string[];
  tipsKursi: string;
  sheetMatchKeywords: string[];
  sheetExcludeKeywords?: string[];
}

export const kategoriKursi: KategoriRangkaian[] = [
  {
    id: 'ekonomi-pso',
    nama: 'Ekonomi PSO (Subsidi)',
    kodeKelas: 'K3 PSO (Subsidi Pemerintah)',
    formasiKursi: '3-2 (106 Kursi)',
    img: '/images/ekonomi-pso.webp',
    photoCredit: '@zhary.sc',
    alwaysForward: false,
    arahKursi: 'Saling berhadapan permanen antar baris (50% hadap depan, 50% hadap belakang)',
    karakteristikJendela:
      'Jendela terbagi per segmen dengan tirai gulung; baris dekat bordes dan sambungan pilar dinding memiliki pandangan terbatas.',
    deskripsiRailfans: [
      'Kereta Ekonomi PSO (Public Service Obligation) adalah armada bersubsidi dengan interior kursi tegak klasik berkapasitas 106 penumpang.',
      'Konfigurasi 3-2 (ABC–DE) terpasang permanen saling berhadapan antar baris, sehingga nomor baris menentukan kamu menghadap depan atau belakang sepanjang perjalanan.',
      'Posisi jendela terbagi per segmen rangka bodi dan unit AC, jadi pengecekan denah sangat membantu untuk menghindari posisi pilar tembok.',
    ],
    tipsKursi:
      'Periksa arah hadap rangkaian pada rute tujuanmu agar tidak duduk menghadap belakang, dan pilih baris tengah untuk bukaan jendela penuh.',
    sheetMatchKeywords: ['ekonomi pso', 'pso', 'subsidi'],
  },
  {
    id: 'ekonomi-premium',
    nama: 'Ekonomi Premium',
    kodeKelas: 'K3 Premium (Mild Steel / Stainless Steel)',
    formasiKursi: '2-2 (80 Kursi)',
    alwaysForward: false,
    arahKursi: 'Separuh hadap depan, separuh hadap belakang (berhadapan di tengah kereta)',
    karakteristikJendela:
      'Kaca lebar bergaya panorama dengan sekat pilar antar segmen; beberapa baris terkena pilar atau batas kaca.',
    deskripsiRailfans: [
      'Ekonomi Premium (kode sarana K3 keluaran 2017 Mild Steel maupun 2018–2019 Stainless Steel buatan PT INKA) mengusung konfigurasi 2-2 berkapasitas 80 tempat duduk per kereta.',
      'Kursi Ekonomi Premium dipasang permanen dengan pola hadap terbagi dua arah—bertemu saling berhadapan di area baris tengah (sekitar nomor 10–11).',
      'Jendelanya mengusung kaca panjang lega, namun jarak antar baris tidak selalu segaris dengan pilar bodi sehingga ada kursi dengan jendela penuh, setengah, maupun tertutup pilar (blank).',
    ],
    tipsKursi:
      'Cek nomor kursi di denah SeatKA sebelum memesan agar terhindar dari baris pilar dan mendapat arah hadap searah laju kereta.',
    sheetMatchKeywords: ['ekonomi premium', 'k3 premium', 'premium'],
  },
  {
    id: 'ekonomi-new-gen-modifikasi',
    nama: 'Ekonomi New Gen (Modifikasi)',
    kodeKelas: 'K3 New Generation Modifikasi / Retrofit',
    formasiKursi: '2-2 (72 Kursi)',
    alwaysForward: true,
    arahKursi: 'Kursi pasti searah laju kereta',
    karakteristikJendela:
      'Menggunakan rangka jendela kereta lama yang telah diretrofit; beberapa baris di dekat sambungan kaca atau unit kabin bisa terkena pilar.',
    deskripsiRailfans: [
      'Ekonomi New Generation Modifikasi (hasil retrofit Balai Yasa Manggarai) mudah dikenali dari interior captain seat 2-2 berkapasitas 72 kursi yang tampil full berwarna biru.',
      'Di kelas ini kursi pasti searah laju kereta, sehingga penumpang tidak perlu khawatir duduk menghadap belakang.',
      'Karena menggunakan bodi kereta modifikasi dengan tata letak kursi baru, keselarasan baris terhadap pilar jendela dan pilihan sisi kolom A/D menjadi poin utama pengecekan di SeatKA.',
    ],
    tipsKursi:
      'Kursi pasti searah laju kereta, jadi cukup fokus cek baris dengan jendela Full dan pilih sisi kolom A atau D.',
    sheetMatchKeywords: [
      'ekonomi new gen modifikasi',
      'ekonomi modifikasi',
      'ekonomi retrofit',
      'new gen modifikasi',
      'eko new gen modifikasi',
      'eko modifikasi',
      'eko retrofit',
      'k3 modifikasi',
      'ekonomi new gen',
      'eko new gen',
    ],
    sheetExcludeKeywords: ['ssng', 'stainless steel'],
  },
  {
    id: 'ekonomi-ssng',
    nama: 'Ekonomi New Gen (SSNG)',
    kodeKelas: 'K3 Stainless Steel New Generation',
    formasiKursi: '2-2 (72 Kursi)',
    alwaysForward: true,
    arahKursi: 'Kursi pasti searah laju kereta',
    karakteristikJendela:
      'Kaca lebar modern serupa Eksekutif SSNG dengan tirai tarik; baris tertentu dekat sambungan panel dinding perlu dicek posisi kacanya.',
    deskripsiRailfans: [
      'Ekonomi Stainless Steel New Generation (SSNG) buatan PT INKA adalah versi ekonomis yang berbagi desain kabin modern layaknya kembaran Eksekutif SSNG dengan kapasitas 72 kursi (formasi 2-2).',
      'Kursi pasti searah laju kereta dengan ruang kaki lebih lega dan sandaran ergonomis.',
      'Pemetaan di SeatKA difokuskan pada kondisi jendela tiap nomor baris serta posisi sisi kolom A dan D.',
    ],
    tipsKursi:
      'Karena arah kursi pasti searah laju kereta, fokus pilih nomor baris berstatus jendela Full serta sisi A/D sesuai preferensi perjalananmu.',
    sheetMatchKeywords: [
      'ekonomi ssng',
      'ekonomi stainless steel new gen',
      'ekonomi new gen ssng',
      'ekonomi new generation ssng',
      'eko ssng',
      'k3 ssng',
    ],
  },
  {
    id: 'eksekutif-biru-muda',
    nama: 'Eksekutif Biru Muda',
    kodeKelas: 'K1 Interior Kursi Biru Muda (Mild Steel / Stainless Steel)',
    formasiKursi: '2-2 (50 Kursi)',
    alwaysForward: true,
    arahKursi: 'Kursi pasti searah laju kereta',
    karakteristikJendela:
      'Jendela lebar per dua baris dengan tirai; beberapa baris ujung atau area sambungan bodi mendapat jendela setengah/blank.',
    deskripsiRailfans: [
      'Kategori ini mencakup seluruh rangkaian kelas Eksekutif berinterior kursi reclining warna biru muda dengan legrest (baik sarana Mild Steel maupun Stainless Steel generasi sebelumnya) berkapasitas 50 kursi.',
      'Dalam operasionalnya, kursi di kelas ini pasti searah laju kereta sehingga kenyamanan arah duduk selalu terjaga.',
      'Sensus di SeatKA difokuskan pada akurasi bukaan jendela di setiap nomor kursi serta posisi kolom sisi jendela A dan D.',
    ],
    tipsKursi:
      'Utamakan baris dengan jendela Full dan pilih sisi kolom A atau D agar terhindar dari sorotan matahari atau terhalang pilar bodi.',
    sheetMatchKeywords: [
      'eksekutif biru muda',
      'eksekutif biru',
      'eksekutif mild steel',
      'eksekutif stainless steel',
      'eksekutif ss',
      'eks biru muda',
      'eks biru',
      'eks ss',
      'eks lama',
      'eks',
      'ekse biru muda',
      'ekse biru',
      'ekse ss',
      'ekse lama',
      'k1 mild steel',
      'k1 ss',
      'eksekutif',
    ],
    sheetExcludeKeywords: ['ssng', 'new gen', 'new generation'],
  },
  {
    id: 'eksekutif-ssng',
    nama: 'Eksekutif New Gen (SSNG)',
    kodeKelas: 'K1 Stainless Steel New Generation',
    formasiKursi: '2-2 (50 Kursi)',
    alwaysForward: true,
    arahKursi: 'Kursi pasti searah laju kereta',
    karakteristikJendela:
      'Desain kabin terbaru dengan kaca lebar modern; beberapa baris dekat panel elektrik atau sambungan bodi memiliki bukaan jendela berbeda.',
    deskripsiRailfans: [
      'Eksekutif Stainless Steel New Generation (SSNG) hadir dengan interior kabin terbaru, pintu elektrik, serta kursi 2-2 berkapasitas 50 penumpang.',
      'Kursi pada kelas ini pasti searah laju kereta sepanjang perjalanan.',
      'Pemetaan komunitas berfokus pada baris mana saja yang mendapat kaca penuh tanpa terpotong sekat serta perbandingan sisi kolom A dan D.',
    ],
    tipsKursi:
      'Pastikan cek status jendela tiap nomor baris agar tidak terkena sambungan panel dan pilih sisi A/D terbaik untuk rute perjalananmu.',
    sheetMatchKeywords: [
      'eksekutif ssng',
      'eksekutif new gen',
      'eksekutif new generation',
      'eks ssng',
      'eks new gen',
      'ekse ssng',
      'k1 ssng',
    ],
  },
];

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasKeywordMatch(text: string, kw: string): boolean {
  const keyword = normalizeToken(kw);
  if (!keyword) return false;
  if (text === keyword) return true;
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|\\b)${escaped}(\\b|$)`).test(text);
}

export function isEksekutifClass(label: string): boolean {
  return /\b(eks|ekse|eksekutif|k1)\b/i.test(label);
}

export function formatKelasRingkas(label: string): string {
  const clean = label.trim();
  if (!clean) return '';
  const norm = normalizeToken(clean);

  if (norm.includes('pso') || norm.includes('subsidi')) return 'Eko PSO';
  if (norm.includes('ekonomi') && norm.includes('premium')) return 'Eko Premium';
  if (
    (norm.includes('ekonomi') || norm.includes('eko') || norm.includes('k3')) &&
    (norm.includes('modifikasi') || norm.includes('retrofit'))
  ) {
    return 'Eko NG Modif';
  }
  if (
    (norm.includes('ekonomi') || norm.includes('eko') || norm.includes('k3')) &&
    norm.includes('ssng')
  ) {
    return 'Eko SSNG';
  }
  if (norm.includes('ekonomi') && norm.includes('new gen')) return 'Eko NG';

  const hasEks =
    norm.includes('eksekutif') ||
    norm.includes('ekse') ||
    /\beks\b/.test(norm) ||
    norm.includes('k1');

  if (hasEks && (norm.includes('ssng') || norm.includes('new gen'))) {
    return 'Eks SSNG';
  }
  if (hasEks) {
    return 'Eks Biru Muda';
  }

  return clean
    .replace(/\bEkonomi\b/gi, 'Eko')
    .replace(/\bEksekutif\b/gi, 'Eks')
    .replace(/\bEkse\b/gi, 'Eks')
    .replace(/\bNew Generation\b/gi, 'NG')
    .replace(/\bNew Gen\b/gi, 'NG');
}

export function matchKategoriRangkaian(
  rawTipeRangkaian: string | undefined,
  kategori: KategoriRangkaian
): boolean {
  const items = parseTipeRangkaianList(rawTipeRangkaian);
  if (items.length === 0) return false;

  return items.some((item) => {
    const normalized = normalizeToken(item);
    if (
      kategori.sheetExcludeKeywords?.some((ex) => hasKeywordMatch(normalized, ex))
    ) {
      return false;
    }
    return kategori.sheetMatchKeywords.some((kw) =>
      hasKeywordMatch(normalized, kw)
    );
  });
}

export function getAisleSplitIndex(cols: string[], splitAt?: number): number {
  if (cols.length >= 5) {
    const joined = cols.join('').toUpperCase();
    const first = (cols[0] || '').toUpperCase();
    const last = (cols[cols.length - 1] || '').toUpperCase();
    if (joined === 'EDCBA' || first === 'E' || last === 'A') {
      return 2;
    }
    if (joined === 'ABCDE') {
      return 3;
    }
  }
  if (
    typeof splitAt === 'number' &&
    Number.isInteger(splitAt) &&
    splitAt >= 1 &&
    splitAt < cols.length
  ) {
    return splitAt;
  }
  if (cols.length >= 5) {
    return 3;
  }
  return Math.ceil(cols.length / 2);
}