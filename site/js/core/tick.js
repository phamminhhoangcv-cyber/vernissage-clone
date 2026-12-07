// Vòng rAF dùng chung, chia 3 pha giống __vnTick của bản gốc:
//   pre  -> việc chạy đầu frame (vd. Lenis.raf)
//   read -> chỉ ĐỌC layout (getBoundingClientRect...)
//   write-> chỉ GHI style
// Tách đọc/ghi để không gây layout thrashing khi hàng chục section cùng cập nhật mỗi frame.

const pre = new Set();
const reads = new Set();
const writes = new Set();
let rafId = 0;

function frame(time) {
  pre.forEach((fn) => fn(time));
  reads.forEach((fn) => fn(time));
  writes.forEach((fn) => fn(time));
  rafId = requestAnimationFrame(frame);
}

/**
 * Đăng ký vào vòng frame chung.
 * @param {(t:number)=>void} write  chạy cuối frame (ghi style)
 * @param {(t:number)=>void} [read] chạy trước write (đọc layout)
 * @param {(t:number)=>void} [before] chạy đầu frame
 * @returns {() => void} hàm huỷ đăng ký
 */
export function onTick(write, read, before) {
  if (!rafId) rafId = requestAnimationFrame(frame);
  writes.add(write);
  if (read) reads.add(read);
  if (before) pre.add(before);
  return () => {
    writes.delete(write);
    if (read) reads.delete(read);
    if (before) pre.delete(before);
  };
}
