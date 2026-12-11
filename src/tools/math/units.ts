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
    label: 'Chiều dài',
    defaults: ['km', 'mi'],
    units: [
      u('nm', 'Nanômét (nm)', 1e-9),
      u('um', 'Micrômét (µm)', 1e-6),
      u('mm', 'Milimét (mm)', 1e-3),
      u('cm', 'Xentimét (cm)', 1e-2),
      u('dm', 'Đềximét (dm)', 0.1),
      u('m', 'Mét (m)', 1),
      u('km', 'Kilômét (km)', 1000),
      u('in', 'Inch (in)', 0.0254),
      u('ft', 'Foot (ft)', 0.3048),
      u('yd', 'Yard (yd)', 0.9144),
      u('mi', 'Dặm (mi)', 1609.344),
      u('nmi', 'Hải lý (nmi)', 1852),
    ],
  },
  {
    id: 'mass',
    label: 'Khối lượng',
    defaults: ['kg', 'lb'],
    units: [
      u('mg', 'Miligam (mg)', 1e-6),
      u('g', 'Gam (g)', 1e-3),
      u('lang', 'Lạng (100 g)', 0.1),
      u('kg', 'Kilôgam (kg)', 1),
      u('yen', 'Yến (10 kg)', 10),
      u('ta', 'Tạ (100 kg)', 100),
      u('t', 'Tấn (t)', 1000),
      u('oz', 'Ounce (oz)', 0.028349523125),
      u('lb', 'Pound (lb)', 0.45359237),
      u('st', 'Stone (st)', 6.35029318),
      u('chi', 'Chỉ vàng (3,75 g)', 0.00375),
      u('luong', 'Lượng / cây vàng (37,5 g)', 0.0375),
    ],
  },
  {
    id: 'temperature',
    label: 'Nhiệt độ',
    defaults: ['c', 'f'],
    units: [u('c', 'Độ C (°C)', 1), u('f', 'Độ F (°F)', 1), u('k', 'Kelvin (K)', 1)],
  },
  {
    id: 'area',
    label: 'Diện tích',
    defaults: ['m2', 'ft2'],
    units: [
      u('mm2', 'Milimét vuông (mm²)', 1e-6),
      u('cm2', 'Xentimét vuông (cm²)', 1e-4),
      u('m2', 'Mét vuông (m²)', 1),
      u('sao-bb', 'Sào Bắc Bộ (360 m²)', 360),
      u('sao-tb', 'Sào Trung Bộ (500 m²)', 500),
      u('cong', 'Công Nam Bộ (1000 m²)', 1000),
      u('ha', 'Hécta (ha)', 1e4),
      u('km2', 'Kilômét vuông (km²)', 1e6),
      u('in2', 'Inch vuông (in²)', 0.00064516),
      u('ft2', 'Foot vuông (ft²)', 0.09290304),
      u('yd2', 'Yard vuông (yd²)', 0.83612736),
      u('ac', 'Mẫu Anh (acre)', 4046.8564224),
      u('mi2', 'Dặm vuông (mi²)', 2589988.110336),
    ],
  },
  {
    id: 'volume',
    label: 'Thể tích',
    defaults: ['l', 'gal'],
    units: [
      u('ml', 'Mililít (mL)', 1e-3),
      u('cl', 'Xentilít (cL)', 1e-2),
      u('l', 'Lít (L)', 1),
      u('m3', 'Mét khối (m³)', 1000),
      u('cm3', 'Xentimét khối (cm³)', 1e-3),
      u('tsp', 'Thìa cà phê Mỹ (tsp)', 0.00492892159375),
      u('tbsp', 'Thìa canh Mỹ (tbsp)', 0.01478676478125),
      u('floz', 'Fluid ounce Mỹ (fl oz)', 0.0295735295625),
      u('cup', 'Cup Mỹ', 0.2365882365),
      u('pt', 'Pint Mỹ (pt)', 0.473176473),
      u('qt', 'Quart Mỹ (qt)', 0.946352946),
      u('gal', 'Gallon Mỹ (gal)', 3.785411784),
      u('galuk', 'Gallon Anh', 4.54609),
      u('in3', 'Inch khối (in³)', 0.016387064),
      u('ft3', 'Foot khối (ft³)', 28.316846592),
    ],
  },
  {
    id: 'speed',
    label: 'Tốc độ',
    defaults: ['kmh', 'mph'],
    units: [
      u('ms', 'Mét/giây (m/s)', 1),
      u('kmh', 'Kilômét/giờ (km/h)', 1 / 3.6),
      u('mph', 'Dặm/giờ (mph)', 0.44704),
      u('kn', 'Hải lý/giờ (knot)', 1852 / 3600),
      u('fts', 'Foot/giây (ft/s)', 0.3048),
      u('mach', 'Mach (ở 20 °C)', 343),
      u('c', 'Tốc độ ánh sáng (c)', 299792458),
    ],
  },
  {
    id: 'time',
    label: 'Thời gian',
    defaults: ['h', 'min'],
    units: [
      u('ns', 'Nano giây (ns)', 1e-9),
      u('us', 'Micro giây (µs)', 1e-6),
      u('ms', 'Mili giây (ms)', 1e-3),
      u('s', 'Giây (s)', 1),
      u('min', 'Phút', 60),
      u('h', 'Giờ', 3600),
      u('d', 'Ngày', 86400),
      u('wk', 'Tuần', 604800),
      u('mo', 'Tháng (30,4375 ngày)', 2629800),
      u('yr', 'Năm (365,25 ngày)', 31557600),
    ],
  },
  {
    id: 'data',
    label: 'Dữ liệu',
    defaults: ['MB', 'MiB'],
    units: [
      u('bit', 'Bit (b)', 1 / 8),
      u('B', 'Byte (B)', 1),
      u('kbit', 'Kilobit (kb)', 125),
      u('kB', 'Kilobyte (kB = 1000 B)', 1e3),
      u('KiB', 'Kibibyte (KiB = 1024 B)', 1024),
      u('Mbit', 'Megabit (Mb)', 125e3),
      u('MB', 'Megabyte (MB)', 1e6),
      u('MiB', 'Mebibyte (MiB)', 1024 ** 2),
      u('Gbit', 'Gigabit (Gb)', 125e6),
      u('GB', 'Gigabyte (GB)', 1e9),
      u('GiB', 'Gibibyte (GiB)', 1024 ** 3),
      u('TB', 'Terabyte (TB)', 1e12),
      u('TiB', 'Tebibyte (TiB)', 1024 ** 4),
      u('PB', 'Petabyte (PB)', 1e15),
      u('PiB', 'Pebibyte (PiB)', 1024 ** 5),
    ],
  },
  {
    id: 'pressure',
    label: 'Áp suất',
    defaults: ['bar', 'psi'],
    units: [
      u('Pa', 'Pascal (Pa)', 1),
      u('hPa', 'Hectopascal (hPa / mbar)', 100),
      u('kPa', 'Kilopascal (kPa)', 1000),
      u('MPa', 'Megapascal (MPa)', 1e6),
      u('bar', 'Bar', 1e5),
      u('atm', 'Atmốtphe (atm)', 101325),
      u('psi', 'PSI (lbf/in²)', 6894.757293168),
      u('mmHg', 'Milimét thuỷ ngân (mmHg)', 133.322387415),
      u('kgcm2', 'kgf/cm²', 98066.5),
    ],
  },
  {
    id: 'energy',
    label: 'Năng lượng',
    defaults: ['kWh', 'kJ'],
    units: [
      u('J', 'Jun (J)', 1),
      u('kJ', 'Kilôjun (kJ)', 1000),
      u('MJ', 'Mêgajun (MJ)', 1e6),
      u('cal', 'Calo (cal)', 4.184),
      u('kcal', 'Kilôcalo (kcal)', 4184),
      u('Wh', 'Oát giờ (Wh)', 3600),
      u('kWh', 'Kilôoát giờ (kWh — số điện)', 3.6e6),
      u('BTU', 'BTU', 1055.05585262),
      u('eV', 'Electronvolt (eV)', 1.602176634e-19),
      u('ftlb', 'Foot-pound (ft·lbf)', 1.3558179483314),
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
  const t = category.units.find((x) => x.id === to)
  if (!f || !t) return NaN
  return (value * f.factor) / t.factor
}
