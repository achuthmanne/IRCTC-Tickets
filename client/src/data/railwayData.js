export const STATIONS = [
  { code: 'SC', name: 'Secunderabad Jn', km: 0 },
  { code: 'HYB', name: 'Hyderabad Deccan', km: 10 },
  { code: 'KZJ', name: 'Kazipet Jn', km: 132 },
  { code: 'WL', name: 'Warangal', km: 142 },
  { code: 'BZA', name: 'Vijayawada Jn', km: 351 },
  { code: 'GNT', name: 'Guntur Jn', km: 383 },
  { code: 'RJY', name: 'Rajahmundry', km: 500 },
  { code: 'VSKP', name: 'Visakhapatnam', km: 701 },
  { code: 'TPTY', name: 'Tirupati', km: 660 },
  { code: 'MAS', name: 'MGR Chennai Central', km: 780 },
  { code: 'SBC', name: 'KSR Bengaluru', km: 640 },
  { code: 'CSMT', name: 'Mumbai CSMT', km: 775 },
  { code: 'NDLS', name: 'New Delhi', km: 1665 },
  { code: 'HWH', name: 'Howrah Jn', km: 1580 },
];

export const TRAINS = [
  {
    number: '12728',
    name: 'Godavari Superfast Exp',
    dep: '17:15',
    arr: '22:40',
    duration: '5h 25m',
    classes: ['1A', '2A', '3A', '3E', 'SL', '2S'],
    baseMultiplier: 1.0,
  },
  {
    number: '20701',
    name: 'Vande Bharat Express',
    dep: '06:00',
    arr: '10:35',
    duration: '4h 35m',
    classes: ['EC', 'CC'],
    baseMultiplier: 1.55,
  },
  {
    number: '12760',
    name: 'Charminar Superfast Exp',
    dep: '18:30',
    arr: '00:15',
    duration: '5h 45m',
    classes: ['1A', '2A', '3A', 'SL'],
    baseMultiplier: 1.0,
  },
  {
    number: '12704',
    name: 'Falaknuma Superfast Exp',
    dep: '15:55',
    arr: '21:10',
    duration: '5h 15m',
    classes: ['2A', '3A', '3E', 'SL', '2S'],
    baseMultiplier: 1.0,
  },
  {
    number: '17016',
    name: 'Visakha Express',
    dep: '16:50',
    arr: '23:20',
    duration: '6h 30m',
    classes: ['2A', '3A', 'SL'],
    baseMultiplier: 0.9,
  },
];

export const CLASS_INFO = {
  '1A': { label: 'AC First Class (1A)', perKm: 4.1, minFare: 1120 },
  '2A': { label: 'AC 2 Tier (2A)', perKm: 2.35, minFare: 680 },
  '3A': { label: 'AC 3 Tier (3A)', perKm: 1.65, minFare: 495 },
  '3E': { label: 'AC 3 Economy (3E)', perKm: 1.48, minFare: 440 },
  EC: { label: 'Exec. Chair Car (EC)', perKm: 3.15, minFare: 1290 },
  CC: { label: 'AC Chair Car (CC)', perKm: 1.65, minFare: 640 },
  SL: { label: 'Sleeper (SL)', perKm: 0.65, minFare: 195 },
  '2S': { label: 'Second Sitting (2S)', perKm: 0.4, minFare: 115 },
};

export function getDistanceKm(fromCode, toCode) {
  const from = STATIONS.find((s) => s.code === fromCode);
  const to = STATIONS.find((s) => s.code === toCode);
  if (!from || !to) return 280;
  return Math.max(45, Math.abs(to.km - from.km) || 120);
}

export function calculateReservedFare({
  fromCode,
  toCode,
  train,
  travelClass,
  quota,
}) {
  const dist = getDistanceKm(fromCode, toCode);
  const cls = CLASS_INFO[travelClass] || CLASS_INFO.SL;
  const mult = train?.baseMultiplier || 1;
  let fare = Math.max(cls.minFare, Math.round(dist * cls.perKm * mult));

  if (quota === 'TQ') {
    fare += travelClass === 'SL' || travelClass === '2S' ? 175 : 350;
  } else if (quota === 'PT') {
    fare += travelClass === 'SL' || travelClass === '2S' ? 280 : 520;
  } else if (quota === 'SS') {
    fare = Math.round(fare * 0.9);
  }
  return Math.round(fare / 5) * 5;
}

export function calculateUtsFare({ fromCode, toCode, utsTrainType, utsJourneyType }) {
  const dist = getDistanceKm(fromCode, toCode);
  const rate =
    utsTrainType === 'ORDINARY'
      ? 0.25
      : utsTrainType === 'SUPERFAST'
      ? 0.42
      : 0.34;
  const sfCharge = utsTrainType === 'SUPERFAST' ? 15 : 0;
  const single = Math.max(10, Math.round((dist * rate + sfCharge) / 5) * 5);
  return utsJourneyType === 'RETURN' ? single * 2 : single;
}

export function calculateSeasonFare({ fromCode, toCode, seasonDuration, seasonClass }) {
  const dist = Math.min(160, getDistanceKm(fromCode, toCode));
  const baseMonthly = Math.max(185, Math.round((dist * 4.5) / 5) * 5);
  const classMult = seasonClass === 'FC' ? 3.2 : 1;
  const durMult = seasonDuration === 'QUARTERLY' ? 2.7 : 1;
  return Math.round((baseMonthly * classMult * durMult) / 5) * 5;
}
