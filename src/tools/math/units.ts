import { t } from '../../i18n/index.ts'

export interface Unit {
  id: string
  label: string
  /** Hệ số quy về đơn vị gốc của nhóm (bỏ qua với nhiệt độ) */
  factor: number
}

export interface UnitCategory {
  id: string
  label: string
  units: Unit[]
  /** Hai đơn vị mặc định khi mở nhóm */
  defaults: [string, string]
}

const u = (id: string, label: string, factor: number): Unit => ({ id, label, factor })

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    label: t('Chiều dài'),
    defaults: ['km', 'mi'],
    units: [
      u('nm', t('Nanômét (nm)'), 1e-9),
      u('um', t('Micrômét (µm)'), 1e-6),
      u('mm', t('Milimét (mm)'), 1e-3),
      u('cm', t('Xentimét (cm)'), 1e-2),
      u('dm', t('Đềximét (dm)'), 0.1),
      u('m', t('Mét (m)'), 1),
      u('km', t('Kilômét (km)'), 1000),
      u('in', t('Inch (in)'), 0.0254),
      u('ft', t('Foot (ft)'), 0.3048),
      u('yd', t('Yard (yd)'), 0.9144),
      u('mi', t('Dặm (mi)'), 1609.344),
      u('nmi', t('Hải lý (nmi)'), 1852),
    ],
  },
  {
    id: 'mass',
    label: t('Khối lượng'),
    defaults: ['kg', 'lb'],
    units: [
      u('mg', t('Miligam (mg)'), 1e-6),
      u('g', t('Gam (g)'), 1e-3),
      u('lang', t('Lạng (100 g)'), 0.1),
      u('kg', t('Kilôgam (kg)'), 1),
      u('yen', t('Yến (10 kg)'), 10),
      u('ta', t('Tạ (100 kg)'), 100),
      u('t', t('Tấn (t)'), 1000),
      u('oz', t('Ounce (oz)'), 0.028349523125),
      u('lb', t('Pound (lb)'), 0.45359237),
      u('st', t('Stone (st)'), 6.35029318),
      u('chi', t('Chỉ vàng (3,75 g)'), 0.00375),
      u('luong', t('Lượng / cây vàng (37,5 g)'), 0.0375),
    ],
  },
  {
    id: 'temperature',
    label: t('Nhiệt độ'),
    defaults: ['c', 'f'],
    units: [u('c', t('Độ C (°C)'), 1), u('f', t('Độ F (°F)'), 1), u('k', t('Kelvin (K)'), 1)],
  },
  {
    id: 'area',
    label: t('Diện tích'),
    defaults: ['m2', 'ft2'],
    units: [
      u('mm2', t('Milimét vuông (mm²)'), 1e-6),
      u('cm2', t('Xentimét vuông (cm²)'), 1e-4),
      u('m2', t('Mét vuông (m²)'), 1),
      u('sao-bb', t('Sào Bắc Bộ (360 m²)'), 360),
      u('sao-tb', t('Sào Trung Bộ (500 m²)'), 500),
      u('cong', t('Công Nam Bộ (1000 m²)'), 1000),
      u('ha', t('Hécta (ha)'), 1e4),
      u('km2', t('Kilômét vuông (km²)'), 1e6),
      u('in2', t('Inch vuông (in²)'), 0.00064516),
      u('ft2', t('Foot vuông (ft²)'), 0.09290304),
      u('yd2', t('Yard vuông (yd²)'), 0.83612736),
      u('ac', t('Mẫu Anh (acre)'), 4046.8564224),
      u('mi2', t('Dặm vuông (mi²)'), 2589988.110336),
    ],
  },
  {
    id: 'volume',
    label: t('Thể tích'),
    defaults: ['l', 'gal'],
    units: [
      u('ml', t('Mililít (mL)'), 1e-3),
      u('cl', t('Xentilít (cL)'), 1e-2),
      u('l', t('Lít (L)'), 1),
      u('m3', t('Mét khối (m³)'), 1000),
      u('cm3', t('Xentimét khối (cm³)'), 1e-3),
      u('tsp', t('Thìa cà phê Mỹ (tsp)'), 0.00492892159375),
      u('tbsp', t('Thìa canh Mỹ (tbsp)'), 0.01478676478125),
      u('floz', t('Fluid ounce Mỹ (fl oz)'), 0.0295735295625),
      u('cup', t('Cup Mỹ'), 0.2365882365),
      u('pt', t('Pint Mỹ (pt)'), 0.473176473),
      u('qt', t('Quart Mỹ (qt)'), 0.946352946),
      u('gal', t('Gallon Mỹ (gal)'), 3.785411784),
      u('galuk', t('Gallon Anh'), 4.54609),
      u('in3', t('Inch khối (in³)'), 0.016387064),
      u('ft3', t('Foot khối (ft³)'), 28.316846592),
    ],
  },
  {
    id: 'speed',
    label: t('Tốc độ'),
    defaults: ['kmh', 'mph'],
    units: [
      u('ms', t('Mét/giây (m/s)'), 1),
      u('kmh', t('Kilômét/giờ (km/h)'), 1 / 3.6),
      u('mph', t('Dặm/giờ (mph)'), 0.44704),
      u('kn', t('Hải lý/giờ (knot)'), 1852 / 3600),
      u('fts', t('Foot/giây (ft/s)'), 0.3048),
      u('mach', t('Mach (ở 20 °C)'), 343),
      u('c', t('Tốc độ ánh sáng (c)'), 299792458),
    ],
  },
  {
    id: 'time',
    label: t('Thời gian'),
    defaults: ['h', 'min'],
    units: [
      u('ns', t('Nano giây (ns)'), 1e-9),
      u('us', t('Micro giây (µs)'), 1e-6),
      u('ms', t('Mili giây (ms)'), 1e-3),
      u('s', t('Giây (s)'), 1),
      u('min', t('Phút'), 60),
      u('h', t('Giờ'), 3600),
      u('d', t('Ngày'), 86400),
      u('wk', t('Tuần'), 604800),
      u('mo', t('Tháng (30,4375 ngày)'), 2629800),
      u('yr', t('Năm (365,25 ngày)'), 31557600),
    ],
  },
  {
    id: 'data',
    label: t('Dữ liệu'),
    defaults: ['MB', 'MiB'],
    units: [
      u('bit', t('Bit (b)'), 1 / 8),
      u('B', t('Byte (B)'), 1),
      u('kbit', t('Kilobit (kb)'), 125),
      u('kB', t('Kilobyte (kB = 1000 B)'), 1e3),
      u('KiB', t('Kibibyte (KiB = 1024 B)'), 1024),
      u('Mbit', t('Megabit (Mb)'), 125e3),
      u('MB', t('Megabyte (MB)'), 1e6),
      u('MiB', t('Mebibyte (MiB)'), 1024 ** 2),
      u('Gbit', t('Gigabit (Gb)'), 125e6),
      u('GB', t('Gigabyte (GB)'), 1e9),
      u('GiB', t('Gibibyte (GiB)'), 1024 ** 3),
      u('TB', t('Terabyte (TB)'), 1e12),
      u('TiB', t('Tebibyte (TiB)'), 1024 ** 4),
      u('PB', t('Petabyte (PB)'), 1e15),
      u('PiB', t('Pebibyte (PiB)'), 1024 ** 5),
    ],
  },
  {
    id: 'pressure',
    label: t('Áp suất'),
    defaults: ['bar', 'psi'],
    units: [
      u('Pa', t('Pascal (Pa)'), 1),
      u('hPa', t('Hectopascal (hPa / mbar)'), 100),
      u('kPa', t('Kilopascal (kPa)'), 1000),
      u('MPa', t('Megapascal (MPa)'), 1e6),
      u('bar', t('Bar'), 1e5),
      u('atm', t('Atmốtphe (atm)'), 101325),
      u('psi', t('PSI (lbf/in²)'), 6894.757293168),
      u('mmHg', t('Milimét thuỷ ngân (mmHg)'), 133.322387415),
      u('kgcm2', 'kgf/cm²', 98066.5),
    ],
  },
  {
    id: 'energy',
    label: t('Năng lượng'),
    defaults: ['kWh', 'kJ'],
    units: [
      u('J', t('Jun (J)'), 1),
      u('kJ', t('Kilôjun (kJ)'), 1000),
      u('MJ', t('Mêgajun (MJ)'), 1e6),
      u('cal', t('Calo (cal)'), 4.184),
      u('kcal', t('Kilôcalo (kcal)'), 4184),
      u('Wh', t('Oát giờ (Wh)'), 3600),
      u('kWh', t('Kilôoát giờ (kWh — số điện)'), 3.6e6),
      u('BTU', 'BTU', 1055.05585262),
      u('eV', t('Electronvolt (eV)'), 1.602176634e-19),
      u('ftlb', t('Foot-pound (ft·lbf)'), 1.3558179483314),
    ],
  },
]

function toKelvin(v: number, unit: string): number {
  return unit === 'c' ? v + 273.15 : unit === 'f' ? ((v - 32) * 5) / 9 + 273.15 : v
}

function fromKelvin(k: number, unit: string): number {
  return unit === 'c' ? k - 273.15 : unit === 'f' ? ((k - 273.15) * 9) / 5 + 32 : k
}

export function convertUnit(value: number, category: UnitCategory, from: string, to: string): number {
  if (category.id === 'temperature') return fromKelvin(toKelvin(value, from), to)
  const f = category.units.find((x) => x.id === from)
  const target = category.units.find((x) => x.id === to)
  if (!f || !target) return NaN
  return (value * f.factor) / target.factor
}
