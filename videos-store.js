/* วิดีโอ YouTube ที่เจ้าหน้าที่เพิ่ม/แก้/ลบเองได้
   - ผู้เข้าชมทั่วไปอ่านรายการจาก videos.json บนเซิร์ฟเวอร์
   - โหมดแก้ไข (?edit=1, ?form=1) และหน้า admin อ่านจาก localStorage เพื่อดูตัวอย่างก่อนเผยแพร่
   - รายการแรกแสดงเป็นวิดีโอหลัก รายการที่เหลือแสดงเป็นรายการด้านข้าง
   - ใส่ลิงก์วิดีโอ YouTube ได้เลย ไม่ต้องกรอกรหัสวิดีโอ */
(function () {
  'use strict';

  var FILE = 'videos.json';
  var STORE_KEY = 'ppc-videos';
  var CHANNEL = 'https://www.youtube.com/channel/UCLnTlJPaufvQdI-1Ijg3uIw';
  var PLACEHOLDER = 'assets/news/news-placeholder.svg';
  var MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  function read() {
    try {
      var list = JSON.parse(window.localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function write(list) {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(list || []));
      return true;
    } catch (error) {
      return false;
    }
  }

  /* รายการที่เผยแพร่บนเซิร์ฟเวอร์ · คืนค่า null เมื่อโหลดไม่สำเร็จ */
  function fetchPublished() {
    if (!window.fetch) return Promise.resolve(null);

    return window.fetch(FILE + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) return null;
        return response.json().catch(function () { return null; });
      })
      .then(function (data) {
        return Array.isArray(data) ? data : null;
      })
      .catch(function () {
        return null;
      });
  }

  function thaiDate(date) {
    var d = date || new Date();
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + (d.getFullYear() + 543);
  }

  function nextId() {
    var max = 0;
    read().forEach(function (item) {
      if (Number(item.id) > max) max = Number(item.id);
    });
    return max + 1;
  }

  /* ดึงรหัสวิดีโอจากลิงก์ YouTube รูปแบบต่าง ๆ */
  function youtubeId(url) {
    var match = String(url || '').match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/);
    return match ? match[1] : '';
  }

  function thumbOf(item) {
    if (item.thumb) return item.thumb;
    var id = youtubeId(item.url);
    return id ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : PLACEHOLDER;
  }

  function openVideo(url, title) {
    var id = youtubeId(url);
    if (id && window.PPCVideo) window.PPCVideo.open(id, title);
    else window.open(url || CHANNEL, '_blank', 'noopener');
  }

  function renderMain(box, item) {
    box.innerHTML = '';
    box.setAttribute('data-video-url', item.url || '');
    box.setAttribute('data-video-title', item.title || '');

    var image = document.createElement('img');
    image.src = thumbOf(item);
    image.alt = item.title || '';
    image.loading = 'lazy';

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'play-button';
    button.textContent = '▶';
    button.setAttribute('aria-label', 'เล่นวิดีโอ ' + (item.title || ''));

    var title = document.createElement('div');
    title.className = 'video-title';
    title.textContent = item.title || '';

    box.appendChild(image);
    box.appendChild(button);
    box.appendChild(title);
  }

  function buildRow(item) {
    var link = document.createElement('a');
    link.href = item.url || CHANNEL;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.setAttribute('data-ppc-added', '1');
    link.setAttribute('data-video-url', item.url || '');

    var image = document.createElement('img');
    image.src = thumbOf(item);
    image.alt = '';
    image.loading = 'lazy';

    var box = document.createElement('span');
    var strong = document.createElement('strong');
    strong.textContent = item.title || '';
    var small = document.createElement('small');
    small.textContent = item.date || '';
    box.appendChild(strong);
    box.appendChild(small);

    link.appendChild(image);
    link.appendChild(box);

    /* ลิงก์ที่เป็นวิดีโอ: เปิดในหน้าต่างวิดีโอ ไม่ต้องออกจากหน้า */
    if (youtubeId(item.url)) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        openVideo(item.url, item.title);
      });
    }

    return link;
  }

  /* วาดวิดีโอหลักพร้อมรายการด้านข้าง แทนรายการที่เขียนไว้ในหน้าเว็บ */
  function render(list) {
    var mainBox = document.querySelector('[data-video-main]');
    var listBox = document.querySelector('[data-video-list]');
    if (!mainBox || !listBox) return;

    mainBox.innerHTML = '';
    listBox.innerHTML = '';
    mainBox.hidden = !list.length;

    if (!list.length) {
      var note = document.createElement('p');
      note.className = 'video-note';
      note.textContent = 'ยังไม่มีวิดีโอ — กด “ดูวิดีโอทั้งหมดบน YouTube” ด้านล่างเพื่อไปที่ช่องของวิทยาลัย';
      listBox.appendChild(note);
      return;
    }

    renderMain(mainBox, list[0]);

    list.slice(1).forEach(function (item) {
      listBox.appendChild(buildRow(item));
    });
  }

  function isPreview() {
    var params = new URLSearchParams(window.location.search);
    return params.get('edit') === '1' || params.get('form') === '1';
  }

  var ready;

  if (isPreview()) {
    render(read());
    ready = Promise.resolve();
  } else {
    ready = fetchPublished().then(function (data) {
      /* โหลดไม่สำเร็จ: คงรายการวิดีโอที่เขียนไว้ในหน้าเว็บไว้ ไม่ทำให้ช่องว่าง */
      if (data) render(data);
    });
  }

  ready.then(function () {
    document.dispatchEvent(new CustomEvent('ppc-videos-rendered'));
  });

  window.PPCVideos = {
    FILE: FILE,
    read: read,
    write: write,
    fetchPublished: fetchPublished,
    nextId: nextId,
    thaiDate: thaiDate,
    youtubeId: youtubeId,
    render: render,
    ready: ready
  };
})();
