export type WindowStatus = 'Full' | 'Partial' | 'Blank' | 'Belum Pasti';
export type FacingStatus = 'Depan' | 'Belakang' | 'Belum Pasti';
export type TrainsetType = 'Loko' | 'Pembangkit' | 'Kursi' | 'Makan' | 'MakanPembangkit' | 'Bagasi' | 'BelumTersedia';
export type CarCensusStatus = 'verified' | 'estimated';

export interface SeatItem {
  id: string;
  window: WindowStatus;
  facing: FacingStatus;
  censused?: boolean;
}

export interface CarLayout {
  id: string;
  name: string;
  unmapped?: boolean;
  status?: CarCensusStatus;
  verifiedAt?: string;
  nomorSeri?: string;
  rows: number;
  cols: string[];
  splitAt?: number;
  reverse?: boolean;
  items: Record<string, SeatItem>;
}

export interface TrainsetItem {
  type: TrainsetType;
  name: string;
  carId?: string;
}

export interface TrainLayout {
  nomorKa: string;
  namaKa: string;
  relasi: string;
  stations: string[];
  balikArahDi?: string;
  tipeRangkaian: string;
  trainset?: TrainsetItem[];
  cars: CarLayout[];
}