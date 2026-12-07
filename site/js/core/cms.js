// Đọc dữ liệu CMS mà Framer render sẵn trong DOM dưới dạng <span data-vn-row="..." data-f1=...>
// (chép hàm U()/Ie() gốc: gộp trùng theo slug, sắp theo n1).

/** @returns {Record<string,string>[]} */
export function readRows(collection) {
  const seen = new Set();
  const rows = [];
  document.querySelectorAll(`[data-vn-row="${collection}"]`).forEach((el) => {
    const row = {};
    for (const a of el.attributes) if (a.name.startsWith('data-')) row[a.name.slice(5)] = a.value;
    const key = row.slug || JSON.stringify(row);
    if (seen.has(key)) return;
    seen.add(key);
    rows.push(row);
  });
  return rows.sort((a, b) => (parseFloat(a.n1) || 0) - (parseFloat(b.n1) || 0));
}

const stemExt = (path) => {
  const clean = String(path || '').split('?')[0];
  const dot = clean.lastIndexOf('.');
  return dot < 0 ? [clean, ''] : [clean.slice(0, dot), clean.slice(dot)];
};

/** Ảnh cỡ scale-down (512/1024/2048) đã được build tải sẵn: stem-w{n}.ext */
export function imgAt(path, width) {
  const [stem, ext] = stemExt(path);
  const w = width <= 512 ? 512 : width <= 1024 ? 1024 : 2048;
  return `${stem}-w${w}${ext}`;
}

export function srcSet(path) {
  return [512, 1024, 2048].map((w) => `${imgAt(path, w)} ${w}w`).join(', ');
}

export const statusKind = (status) => {
  const s = String(status || '').toLowerCase();
  return s.startsWith('sold') ? 'sold' : s.startsWith('res') ? 'res' : 'av';
};

/** Map bản ghi artworks -> object dễ dùng (chép Cn gốc) */
export function toArtwork(r) {
  const img = (r.img || '').split('?')[0];
  return {
    slug: r.slug || '',
    title: r.f1 || '',
    artist: r.f2 || '',
    year: r.f3 || '',
    medium: r.f4 || '',
    size: r.f5 || '',
    price: r.f6 || '',
    status: (r.f7 || '').trim(),
    show: r.f8 || '',
    room: r.f10 || '',
    kind: r.f11 || '',
    img,
    imgW: (w) => imgAt(img, w),
  };
}
