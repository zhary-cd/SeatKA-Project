import type { TrainLayout } from './types';

export const mockKA128: TrainLayout = {
  nomorKa: '128',
  namaKa: 'KA Pangandaran',
  relasi: 'Gambir - Banjar',
  stations: ['Gambir', 'Bekasi', 'Purwakarta', 'Bandung', 'Cibatu', 'Banjar'],
  tipeRangkaian: 'Ekonomi Premium (K3)',
  trainset: [
    { type: 'Loko', name: 'CC 201' },
    { type: 'Pembangkit', name: 'Pembangkit' },
    { type: 'Kursi', name: 'Premium 1', carId: 'P1' },
    { type: 'Kursi', name: 'Premium 2', carId: 'P2' },
    { type: 'Makan', name: 'Restorasi' },
  ],
  cars: [
    {
      id: 'P1',
      name: 'Premium 1',
      rows: 10,
      cols: ['A', 'B', 'C', 'D'],
      items: {
        ...Object.fromEntries(
          Array.from({ length: 10 }).flatMap((_, i) => {
            const row = i + 1;
            return ['A', 'B', 'C', 'D'].map(col => {
              const id = `${row}${col}`;
              let window: 'Full' | 'Partial' | 'Blank' = 'Full';
              if (row > 6) window = 'Blank';
              if (row === 4 || row === 5) window = 'Partial';
              const facing = row <= 5 ? 'Depan' : 'Belakang';
              return [id, { id, type: 'Seat', window, facing }];
            });
          })
        )
      }
    },
    {
      id: 'P2',
      name: 'Premium 2',
      rows: 10,
      cols: ['A', 'B', 'C', 'D'],
      items: {} 
    }
  ]
};