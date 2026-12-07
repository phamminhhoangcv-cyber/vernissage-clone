// Điểm vào: khởi động preloader, cuộn mượt, header, rồi từng section theo đúng thứ tự trang.
import { initLoader } from './loader.js';
import { initSmoothScroll } from './core/smooth-scroll.js';
import { initHeader } from './header.js';
import { setupSection } from './core/section.js';
import { initCurtain } from './core/curtain.js';
import { initHero } from './sections/hero.js';

/** Section có module riêng; còn lại dùng bộ khung chung */
const SECTION_INIT = {
  vnh: initHero,
};

function boot() {
  initLoader();
  initSmoothScroll();
  initHeader();
  initCurtain();
  document.querySelectorAll('section.vn, footer.vn').forEach((root) => {
    const key = [...root.classList].find((c) => /^vn[a-z]{1,3}$/.test(c));
    const init = SECTION_INIT[key];
    try {
      if (init) init(root);
      else setupSection(root);
    } catch (err) {
      // 1 section lỗi không được kéo sập cả trang; ghi lại để còn sửa
      console.error(`[vernissage] init ${key} failed`, err);
      setupSection(root);
    }
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
