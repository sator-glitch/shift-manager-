// ===========================================================================
// 店舗ごとのブランドカラー（サロンの看板の色）
//   アプリ全部でこの色を使う。タイムカードアプリとも同じ値にしてある。
// ===========================================================================
export const BRAND_COLORS = {
  '本店': '#FFFFFF',        // 南青山 NORA HAIR SALON
  'Journey': '#C0DADA',     // 表参道
  'SHIBUYA': '#458C87',
  'CYNDY': '#FFFF74',       // NORA CYNDY color salon（渋谷）
  'GINZA': '#848E99',
  'GINZA U': '#DE8151',
  'KICHIJOJI': '#E6D9C3',   // 看板に色がないのでベージュ
  'KAMAKURA': '#E9D399',
  'UMEDA': '#CFD5DE',
};
export const FALLBACK_COLOR = '#D8D2C6';

// 看板が白の店舗は、点だけだと見えないので枠線を足す用
export const needsBorder = hex => {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return false;
  const r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
  return (0.299*r + 0.587*g + 0.114*b) > 225;
};

// 背景色に対して読みやすい文字色
export const textOn = hex => {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return '#2E2A24';
  const r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
  return (0.299*r + 0.587*g + 0.114*b) > 150 ? '#2E2A24' : '#FFFFFF';
};

export const brandColor = name => BRAND_COLORS[name] || null;
