/* เมนูหลัก (มือถือ) */
const menuButton = document.getElementById('menuButton');
const navLinks = document.getElementById('navLinks');

if (menuButton && navLinks) {
  menuButton.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });

  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
    });
  });
}

/* เมนูย่อย "ฝ่ายงาน" */
const dropdown = document.querySelector('.nav-dropdown');
const dropdownToggle = document.getElementById('departmentToggle');

if (dropdown && dropdownToggle) {
  const setDropdown = (open) => {
    dropdown.classList.toggle('is-open', open);
    dropdownToggle.setAttribute('aria-expanded', String(open));
  };

  dropdownToggle.addEventListener('click', (event) => {
    event.preventDefault();
    setDropdown(!dropdown.classList.contains('is-open'));
  });

  document.addEventListener('click', (event) => {
    if (!dropdown.contains(event.target)) setDropdown(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setDropdown(false);
  });

  dropdown.querySelectorAll('.nav-dropdown-menu a').forEach((link) => {
    link.addEventListener('click', () => setDropdown(false));
  });

  /* หน้าแยกฝ่ายงาน: executives.html?work=3 ให้แถบสีขึ้นที่งานที่ 3
     (หน้าแรกมีตัวไฮไลต์ตามหัวข้ออยู่แล้ว จึงทำเฉพาะหน้านี้) */
  const deptLinks = [...dropdown.querySelectorAll('.nav-dropdown-menu a[role="menuitem"]')];
  const currentWork = new URLSearchParams(window.location.search).get('work');

  if (currentWork) {
    const workLink = deptLinks.find((link) => (link.getAttribute('href') || '').endsWith('work=' + currentWork));

    if (workLink) {
      deptLinks.forEach((link) => {
        const active = link === workLink;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    }
  }
}

/* สไลด์แบนเนอร์หน้าแรก */
const hero = document.querySelector('.hero');
const heroDots = [...document.querySelectorAll('[data-slide-to]')];
let heroIndex = 0;

const goToSlide = (index) => {
  if (!hero || !heroDots.length) return;
  heroIndex = (index + heroDots.length) % heroDots.length;

  /* ภาพของสไลด์ที่เลือก (สไลด์แรกใช้ภาพพื้นหลังเดิมของส่วน hero) */
  const slideBg = heroDots[heroIndex].dataset.bg || '';
  if (slideBg) hero.style.setProperty('--hero-next-bg', 'url("' + slideBg + '")');
  hero.classList.toggle('is-second-slide', Boolean(slideBg));
  /* สไลด์ที่เป็นภาพแบนเนอร์สำเร็จรูป ไม่ต้องแสดงข้อความและเงาของ hero ทับ */
  hero.classList.toggle('is-banner-slide', Boolean(heroDots[heroIndex].dataset.banner));

  heroDots.forEach((dot, dotIndex) => {
    const active = dotIndex === heroIndex;
    dot.classList.toggle('is-active', active);
    dot.setAttribute('aria-current', active ? 'true' : 'false');
  });
};

const heroPrev = document.querySelector('[data-slide-prev]');
const heroNext = document.querySelector('[data-slide-next]');

if (heroPrev) heroPrev.addEventListener('click', () => goToSlide(heroIndex - 1));
if (heroNext) heroNext.addEventListener('click', () => goToSlide(heroIndex + 1));
heroDots.forEach((dot, index) => dot.addEventListener('click', () => goToSlide(index)));

/* แท็บกรองรายการประกาศ/เอกสาร */
const emptyMessage = (list, show) => {
  let note = list.querySelector('.notice-empty');

  if (!show) {
    if (note) note.hidden = true;
    return;
  }

  if (!note) {
    note = document.createElement('p');
    note.className = 'notice-empty';
    note.textContent = 'ไม่พบรายการในหมวดนี้';
    list.appendChild(note);
  }

  note.hidden = false;
};

document.querySelectorAll('.tabs').forEach((tabs) => {
  const list = tabs.parentElement.querySelector('.notice-list');

  tabs.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => {
      tabs.querySelectorAll('button').forEach((item) => item.classList.remove('selected'));
      button.classList.add('selected');

      if (!list) return;

      const filter = button.dataset.filter || 'all';
      let visible = 0;

      list.querySelectorAll('a[data-tab]').forEach((item) => {
        const tag = item.dataset.tab || '';
        const match = filter === 'all' || tag === filter || tag.indexOf(filter) === 0;
        item.hidden = !match;
        if (match) visible += 1;
      });

      emptyMessage(list, visible === 0);
    });
  });
});

/* แท็บภาคเรียนของปฏิทินการศึกษา */
document.querySelectorAll('.term-tabs').forEach((group) => {
  const card = group.closest('.schedule-card');
  const calendar = card && card.querySelector('.calendar-list');
  const buttons = [...group.querySelectorAll('button')];

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      buttons.forEach((item) => item.classList.remove('on'));
      button.classList.add('on');

      if (!calendar) return;

      /* มีข้อมูลปฏิทินเฉพาะภาคเรียนปัจจุบัน (2/2569) */
      const empty = index === 0;
      calendar.classList.toggle('is-term-empty', empty);

      let note = calendar.querySelector('.calendar-empty');

      if (!empty) {
        if (note) note.hidden = true;
        return;
      }

      if (!note) {
        note = document.createElement('p');
        note.className = 'calendar-empty';
        note.textContent = 'ยังไม่มีข้อมูลปฏิทินของภาคเรียนนี้';
        calendar.appendChild(note);
      }

      note.hidden = false;
    });
  });
});

/* ปุ่มเล่นวิดีโอ */
const videoModal = document.getElementById('videoModal');
const videoFrame = document.getElementById('videoModalFrame');
const videoTitle = document.getElementById('videoModalTitle');

const closeVideo = () => {
  if (!videoModal) return;
  videoModal.classList.remove('is-open');
  videoModal.setAttribute('aria-hidden', 'true');
  videoFrame.innerHTML = '';
};

const openVideo = (videoId, title) => {
  if (!videoModal) return;

  videoTitle.textContent = title || '';
  videoFrame.innerHTML = videoId
    ? '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) + '?autoplay=1&rel=0" title="' + (title || 'วิดีโอประชาสัมพันธ์') + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>'
    : '<p class="video-modal-note">ยังไม่ได้เชื่อมวิดีโอกับหน้านี้<br><a href="https://www.youtube.com/channel/UCLnTlJPaufvQdI-1Ijg3uIw" target="_blank" rel="noreferrer">เปิดช่อง YouTube ของวิทยาลัย ↗</a></p>';

  videoModal.classList.add('is-open');
  videoModal.setAttribute('aria-hidden', 'false');
  videoModal.querySelector('.video-modal-close').focus();
};

/* ปุ่มเล่นวิดีโอ ผูกที่ document เพื่อให้ปุ่มที่สร้างใหม่จาก videos-store.js ใช้ได้ด้วย */
window.PPCVideo = { open: openVideo };

document.addEventListener('click', (event) => {
  const button = event.target.closest('.play-button');
  if (!button) return;

  const holder = button.closest('[data-video-main]');
  const url = (holder && holder.dataset.videoUrl) || '';
  const title = (holder && holder.dataset.videoTitle) || button.getAttribute('aria-label') || '';
  const id = (String(url).match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/) || [])[1] || '';

  openVideo(id, title);
});

if (videoModal) {
  videoModal.querySelectorAll('[data-video-close]').forEach((element) => {
    element.addEventListener('click', closeVideo);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && videoModal.classList.contains('is-open')) closeVideo();
  });
}

/* ไฮไลต์สีเมนูตามหัวข้อที่กด/หัวข้อที่กำลังดูอยู่ */
const navMainLinks = navLinks
  ? [...navLinks.querySelectorAll('a[href^="#"]')].filter((link) => !link.classList.contains('rounded-xl'))
  : [];
const departmentLinks = [...document.querySelectorAll('#departmentMenu a[href^="#"]')];

const clearNavActive = () => {
  navMainLinks.forEach((link) => link.classList.remove('active'));
  departmentLinks.forEach((link) => link.classList.remove('is-active'));
  if (dropdownToggle) dropdownToggle.classList.remove('is-active');
};

const highlightNav = (hash) => {
  if (!hash) return;
  clearNavActive();

  const menuLink = departmentLinks.find((link) => link.getAttribute('href') === hash);
  if (menuLink) {
    menuLink.classList.add('is-active');
    if (dropdownToggle) dropdownToggle.classList.add('is-active');
    return;
  }

  const mainLink = navMainLinks.find((link) => link.getAttribute('href') === hash);
  if (mainLink) mainLink.classList.add('active');
};

[...navMainLinks, ...departmentLinks].forEach((link) => {
  link.addEventListener('click', () => highlightNav(link.getAttribute('href')));
});

/* เมนูเปลี่ยนสีตามหัวข้อที่เลื่อนผ่าน */
const navTargets = [...navMainLinks, ...departmentLinks]
  .filter((link) => (link.getAttribute('href') || '').startsWith('#'))
  .map((link) => ({ hash: link.getAttribute('href'), element: document.querySelector(link.getAttribute('href')) }))
  .filter((item) => item.element)
  .sort((a, b) => a.element.getBoundingClientRect().top - b.element.getBoundingClientRect().top);

let navSpyPending = false;

const syncNavWithScroll = () => {
  navSpyPending = false;
  if (!navTargets.length) return;

  const marker = window.scrollY + 180;
  let current = navTargets[0];

  navTargets.forEach((item) => {
    if (item.element.getBoundingClientRect().top + window.scrollY <= marker) current = item;
  });

  highlightNav(current.hash);
};

window.addEventListener('scroll', () => {
  if (navSpyPending) return;
  navSpyPending = true;
  window.requestAnimationFrame(syncNavWithScroll);
}, { passive: true });

syncNavWithScroll();

/* เลื่อนสไลด์แบนเนอร์อัตโนมัติ */
const HERO_DELAY = 6000;
let heroTimer = null;

const stopHeroAuto = () => {
  if (heroTimer) {
    window.clearInterval(heroTimer);
    heroTimer = null;
  }
};

const startHeroAuto = () => {
  stopHeroAuto();
  if (!hero || heroDots.length < 2) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.hidden) return;
  heroTimer = window.setInterval(() => goToSlide(heroIndex + 1), HERO_DELAY);
};

if (hero && heroDots.length > 1) {
  /* กดลูกศร/จุดเองแล้วเริ่มนับเวลาใหม่ และหยุดเมื่อสลับแท็บ */
  [heroPrev, heroNext, ...heroDots].forEach((control) => {
    if (control) control.addEventListener('click', startHeroAuto);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopHeroAuto();
    else startHeroAuto();
  });

  startHeroAuto();
}

/* แถวสไลด์แนวนอน (ข่าวสาร และผลงาน): ลูกศร + เลื่อนอัตโนมัติ */
const NEWS_DELAY = 5000;

document.querySelectorAll('[data-news-track]').forEach((track) => {
  const group = track.parentElement;
  const prev = group && group.querySelector('[data-news-prev]');
  const next = group && group.querySelector('[data-news-next]');
  if (!prev && !next) return;

  let timer = null;

  const stepWidth = () => {
    const card = track.querySelector('.news-card');
    if (!card) return Math.round(track.clientWidth * 0.8);
    const gap = parseFloat(window.getComputedStyle(track).columnGap) || 0;
    return Math.round(card.getBoundingClientRect().width + gap);
  };

  const maxScroll = () => track.scrollWidth - track.clientWidth - 2;

  const syncButtons = () => {
    if (prev) prev.disabled = track.scrollLeft <= 2;
    if (next) next.disabled = track.scrollLeft >= maxScroll();
  };

  const stop = () => {
    if (timer) {
      window.clearInterval(timer);
      timer = null;
    }
  };

  const start = () => {
    stop();
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.hidden) return;
    timer = window.setInterval(() => {
      if (maxScroll() <= 2) return;
      if (track.scrollLeft >= maxScroll()) track.scrollTo({ left: 0, behavior: 'smooth' });
      else track.scrollBy({ left: stepWidth(), behavior: 'smooth' });
    }, NEWS_DELAY);
  };

  const goStep = (direction) => {
    track.scrollBy({ left: direction * stepWidth(), behavior: 'smooth' });
    start();
  };

  if (prev) prev.addEventListener('click', () => goStep(-1));
  if (next) next.addEventListener('click', () => goStep(1));

  track.addEventListener('scroll', syncButtons, { passive: true });
  window.addEventListener('resize', syncButtons);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else start();
  });

  syncButtons();
  start();
});

/* ป็อปอัพต้อนรับ: เปิดด้วย JS เท่านั้น (ถ้าสคริปต์มีปัญหาก็ไม่บังหน้าเว็บ) และแสดงครั้งเดียวต่อผู้ใช้ */
const welcomePopup = document.getElementById('welcomePopup');
const WELCOME_KEY = 'ppc-welcome-seen';

if (welcomePopup) {
  let welcomeSeen = true;

  try {
    welcomeSeen = window.localStorage.getItem(WELCOME_KEY) === '1';
  } catch (error) {
    welcomeSeen = true; /* อ่าน storage ไม่ได้: ไม่เปิดป็อปอัพเพื่อไม่ให้ค้างหน้าจอ */
  }

  const closeWelcome = () => {
    welcomePopup.classList.remove('is-open');
    document.body.style.overflow = '';

    try {
      window.localStorage.setItem(WELCOME_KEY, '1');
    } catch (error) {
      /* โหมดส่วนตัว/ปิด storage: ปิดป็อปอัพได้ตามปกติ */
    }
  };

  if (!welcomeSeen) {
    welcomePopup.classList.add('is-open');
    document.body.style.overflow = 'hidden';

    welcomePopup.querySelectorAll('[data-welcome-close]').forEach((element) => {
      element.addEventListener('click', closeWelcome);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && welcomePopup.classList.contains('is-open')) closeWelcome();
    });

    const welcomeClose = welcomePopup.querySelector('.welcome-popup-close');
    if (welcomeClose) welcomeClose.focus({ preventScroll: true });
  }
}

/* executives.htmlแสดงเพียงผู้บริหาร 1 คน; executives.html?work=3 แสดงเฉพาะบุคลากรของงานที่ 3 */
const pageParams = new URLSearchParams(window.location.search);
const workParam = pageParams.get('work');
const adminView = pageParams.get('edit') === '1' || pageParams.get('form') === '1';
const workBlocks = [...document.querySelectorAll('#executives .exec-work')];
const workGroups = workBlocks.filter((block) => !block.classList.contains('exec-work-lead'));

if (workBlocks.length && !adminView) {
  const chosenWork = workParam ? document.getElementById('work-' + workParam) : null;

  if (chosenWork) {
    workBlocks.forEach((block) => {
      block.hidden = block !== chosenWork;
    });

    document.body.classList.add('ppc-single-work');

    const workTitle = chosenWork.querySelector('.exec-group-title');
    const bannerTitle = document.querySelector('.exec-banner h2');

    if (workTitle) {
      if (bannerTitle) bannerTitle.textContent = workTitle.textContent.trim();
      document.title = workTitle.textContent.trim() + ' - ฝ่ายวิชาการ วิทยาลัยสารพัดช่างพิษณุโลก';
    }
  } else {
    /* หน้าคณะผู้บริหาร: เหลือแค่ผู้บริหาร 1 คน */
    workGroups.forEach((block) => {
      block.hidden = true;
    });
  }
}

/* ลิงก์ที่เปิดมาพร้อม #หัวข้อ (เช่น executives.html#work-1)
   ต้องเลื่อนซ้ำหลังภาพและฟอนต์โหลดเสร็จ เพราะตำแหน่งหัวข้อขยับได้ */
const hashTarget = (() => {
  if (!window.location.hash) return null;
  try {
    return document.querySelector(window.location.hash);
  } catch (error) {
    return null;
  }
})();

if (hashTarget) {
  const alignHashTarget = () => hashTarget.scrollIntoView({ behavior: 'auto', block: 'start' });

  if (document.readyState === 'complete') alignHashTarget();
  else window.addEventListener('load', alignHashTarget);

  window.setTimeout(alignHashTarget, 700);
}
