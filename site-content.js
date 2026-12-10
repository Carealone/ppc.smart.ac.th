/* ระบบจัดการเนื้อหาหน้าเว็บสำหรับเจ้าหน้าที่
   ข้อมูลที่แก้ไขจะถูกเก็บไว้ในเบราว์เซอร์ (localStorage) ของเครื่องที่ใช้งาน */
(function () {
  'use strict';

  var TEXT_KEY = 'ppc-site-text';
  var IMAGE_KEY = 'ppc-site-images';
  var LINK_KEY = 'ppc-site-links';
  var THEME_KEY = 'ppc-site-theme';
  var ADMIN_KEY = 'ppc-admin-ok';

  var params = new URLSearchParams(window.location.search);
  var isEdit = params.get('edit') === '1';

  /* ข้อความเดิมของหน้าเว็บ ก่อนใส่ค่าที่เคยบันทึกไว้ (ใช้ตอนกด "คืนค่าช่องนี้") */
  var pageDefaults = {};
  var DEFAULT_SELECTOR = 'h1,h2,h3,h4,h5,p,a,span,small,strong,b,time,li,blockquote,figcaption,label,td,th';

  function snapshotDefaults() {
    Array.prototype.forEach.call(document.querySelectorAll(DEFAULT_SELECTOR), function (node) {
      var path = elementPath(node);
      if (path && pageDefaults[path] === undefined) pageDefaults[path] = node.innerHTML;
    });
  }

  function readStore(key) {
    try {
      return JSON.parse(window.localStorage.getItem(key) || '{}') || {};
    } catch (error) {
      return {};
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function query(path) {
    try {
      return document.querySelector(path);
    } catch (error) {
      return null;
    }
  }

  function elementPath(element) {
    if (!element || element.nodeType !== 1) return '';
    var parts = [];
    var node = element;

    while (node && node.nodeType === 1 && node !== document.documentElement) {
      if (node.id) {
        parts.unshift('#' + (window.CSS && CSS.escape ? CSS.escape(node.id) : node.id));
        break;
      }

      var index = 1;
      var sibling = node;
      while ((sibling = sibling.previousElementSibling)) {
        if (sibling.tagName === node.tagName) index += 1;
      }

      parts.unshift(node.tagName.toLowerCase() + ':nth-of-type(' + index + ')');
      node = node.parentElement;
    }

    return parts.join(' > ');
  }

  /* ---------- แสดงเนื้อหาที่เคยบันทึกไว้ ---------- */

  function applyContent() {
    var text = readStore(TEXT_KEY);

    /* ใส่ element แม่ก่อน element ลูก เพื่อให้ค่าที่ลึกที่สุดชนะ */
    Object.keys(text)
      .sort(function (a, b) {
        return (a.match(/>/g) || []).length - (b.match(/>/g) || []).length;
      })
      .forEach(function (path) {
        var element = query(path);
        if (element) {
          pageDefaults[path] = element.innerHTML;
          element.innerHTML = text[path];
        }
      });

    var images = readStore(IMAGE_KEY);
    Object.keys(images).forEach(function (path) {
      var image = query(path);
      if (image && image.tagName === 'IMG') image.setAttribute('src', images[path]);
    });

    /* ที่อยู่ลิงก์โทร/อีเมล ที่แก้ไขไว้ */
    var links = readStore(LINK_KEY);
    Object.keys(links).forEach(function (path) {
      var link = query(path);
      if (link && link.getAttribute('href') !== links[path]) link.setAttribute('href', links[path]);
    });
  }

  function applyTheme() {
    var theme = readStore(THEME_KEY);

    if (theme.primary) {
      document.documentElement.style.setProperty('--color-primary', theme.primary);
    }

    if (theme.heroBg) {
      var hero = query('#home.hero') || query('.hero');
      if (hero) hero.style.backgroundImage = 'url("' + theme.heroBg + '")';
    }
  }

  snapshotDefaults();
  applyContent();
  applyTheme();

  if (!isEdit) return;

  /* ---------- โหมดแก้ไข (เฉพาะเจ้าหน้าที่ที่เข้าสู่ระบบแล้ว) ---------- */

  var allowed = false;
  try {
    allowed = window.sessionStorage.getItem(ADMIN_KEY) === '1';
  } catch (error) {
    allowed = false;
  }

  if (!allowed) {
    window.location.replace('/admin.html');
    return;
  }

  /* ปิดป็อปอัพต้อนรับในโหมดแก้ไข เพื่อไม่ให้บังหน้าเว็บ */
  try {
    window.localStorage.setItem('ppc-welcome-seen', '1');
  } catch (error) {
    /* ไม่เป็นไร */
  }

  var theme = readStore(THEME_KEY);
  var images = readStore(IMAGE_KEY);
  var pendingImage = null;

  function compressImage(file, maxWidth, callback) {
    var reader = new FileReader();

    reader.onload = function () {
      var image = new Image();

      image.onload = function () {
        var scale = Math.min(1, maxWidth / image.width);
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

        try {
          callback(canvas.toDataURL('image/webp', 0.9));
        } catch (error) {
          callback(canvas.toDataURL('image/jpeg', 0.85));
        }
      };

      image.src = reader.result;
    };

    reader.readAsDataURL(file);
  }

  function toast(message) {
    var box = document.getElementById('ppcEditorToast');
    if (!box) return;
    box.textContent = message;
    box.classList.add('is-visible');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(function () {
      box.classList.remove('is-visible');
    }, 2600);
  }

  function startEditor() {
    document.body.classList.add('ppc-edit-mode');

    var style = document.createElement('style');
    style.textContent = [
      'body.ppc-edit-mode{padding-bottom:200px}',
      '@media (min-width:900px){body.ppc-edit-mode{padding-bottom:130px}}',
      'body.ppc-edit-mode [contenteditable="true"]{border-radius:4px;transition:outline-color .15s}',
      'body.ppc-edit-mode [contenteditable="true"]:hover{outline:1px dashed #f59e0b;outline-offset:2px;cursor:text}',
      'body.ppc-edit-mode [contenteditable="true"]:focus{outline:2px solid #f59e0b;outline-offset:2px;background:rgba(255,255,255,.55)}',
      'body.ppc-edit-mode img{cursor:pointer;outline:2px dashed rgba(245,158,11,.8);outline-offset:-4px}',
      'body.ppc-edit-mode img:hover{outline-color:#f59e0b;outline-width:3px}',
      'body.ppc-edit-mode .hero-arrow,body.ppc-edit-mode .hero-dot,body.ppc-edit-mode .play-button,body.ppc-edit-mode .news-nav{pointer-events:none;opacity:.55}',
      '#ppcEditorBar [hidden]{display:none !important}',
      '#ppcEditorBar{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;flex-direction:column;gap:8px;padding:10px 14px;background:#0f172a;color:#fff;font:14px/1.4 system-ui,"Noto Sans Thai",sans-serif;box-shadow:0 -6px 24px rgba(0,0,0,.25);max-height:70vh;overflow:auto}',
      '#ppcEditorBar .ppc-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      '#ppcEditorBar .ppc-row-main{border-bottom:1px solid rgba(255,255,255,.12);padding-bottom:8px}',
      '#ppcEditorBar .ppc-group{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:3px 8px;border-radius:9px;background:rgba(255,255,255,.06)}',
      '#ppcEditorBar .ppc-tool{background:#1e293b;color:#e2e8f0;min-width:36px;justify-content:center;font-weight:700}',
      '#ppcEditorBar .ppc-tool:hover{background:#334155;color:#fff}',
      '#ppcEditorBar .ppc-tool.is-on{background:#f59e0b;color:#111}',
      '#ppcEditorBar .ppc-wide{font-weight:600}',
      '#ppcEditorBar .ppc-only-small{display:none}',
      '#ppcEditorBar .ppc-note{flex:1 1 240px;min-width:200px;color:#cbd5e1;font-size:12.5px}',
      '#ppcEditorBar .ppc-status{font-size:12px;font-weight:700;color:#93c5fd;padding:5px 10px;border-radius:999px;background:rgba(147,197,253,.14)}',
      '#ppcEditorBar.is-collapsed .ppc-row-tools{display:none}',
      '#ppcEditorBar .ppc-status.is-dirty{color:#fbbf24;background:rgba(245,158,11,.16)}',
      '#ppcEditorBar label{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#e2e8f0}',
      '#ppcEditorBar input[type="text"]{width:210px;max-width:44vw;border:1px solid #475569;background:#1e293b;color:#fff;border-radius:8px;padding:6px 8px;font-size:12.5px}',
      '#ppcEditorBar input[type="color"]{width:34px;height:28px;border:0;background:transparent;padding:0;cursor:pointer}',
      '#ppcEditorBar button,#ppcEditorBar a.ppc-btn{border:0;border-radius:8px;padding:8px 14px;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}',
      '#ppcEditorBar .ppc-save{background:#f59e0b;color:#111}',
      '#ppcEditorBar .ppc-save:hover{background:#fbbf24}',
      '#ppcEditorBar .ppc-reset{background:#334155;color:#fff}',
      '#ppcEditorBar .ppc-exit{background:#e2e8f0;color:#0f172a}',
      '#ppcEditorToast{position:fixed;left:50%;bottom:110px;transform:translate(-50%,10px);z-index:2147483001;background:#16a34a;color:#fff;padding:10px 18px;border-radius:10px;font:14px system-ui,"Noto Sans Thai",sans-serif;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;box-shadow:0 8px 26px rgba(0,0,0,.25)}',
      '#ppcEditorToast.is-visible{opacity:1;transform:translate(-50%,0)}',
      '#ppcEditorToast.is-error{background:#dc2626}',
      '@media (max-width:520px){' +
        '#ppcEditorBar{padding:8px 10px;gap:6px}' +
        '#ppcEditorBar .ppc-note{display:none}' +
        '#ppcEditorBar .ppc-row{gap:6px}' +
        '#ppcEditorBar .ppc-group{padding:2px 6px;gap:4px}' +
        '#ppcEditorBar button,#ppcEditorBar a.ppc-btn{padding:7px 10px;font-size:12px}' +
        '#ppcEditorBar .ppc-tool{min-width:32px}' +
        '#ppcEditorBar .ppc-status{font-size:11px;padding:4px 8px}' +
        '#ppcEditorBar label{font-size:11.5px}' +
        '#ppcEditorBar input[type="text"]{width:140px;max-width:36vw}' +
        '#ppcEditorBar .ppc-only-small{display:inline-flex}' +
        '#ppcEditorBar .ppc-group[data-open="0"]{display:none}' +
      '}'
    ].join('\n');
    document.head.appendChild(style);

    var bar = document.createElement('div');
    bar.id = 'ppcEditorBar';
    bar.innerHTML =
      '<div class="ppc-row ppc-row-main">' +
        '<span class="ppc-note">โหมดแก้ไข: คลิกข้อความเพื่อพิมพ์แก้ · เลือกข้อความแล้วใช้เครื่องมือ · คลิกภาพเพื่อเปลี่ยนภาพ · กด “บันทึก” เพื่อเก็บ</span>' +
        '<span class="ppc-status" id="ppcStatus">ยังไม่มีการแก้ไข</span>' +
        '<button type="button" class="ppc-reset" id="ppcToolsToggle" aria-expanded="true">ซ่อนเครื่องมือ</button>' +
        '<button type="button" class="ppc-save" id="ppcSaveBtn">บันทึก</button>' +
        '<button type="button" class="ppc-reset" id="ppcResetBtn">คืนค่าทั้งหมด</button>' +
        '<a class="ppc-btn ppc-exit" href="/admin.html">กลับหน้าผู้ดูแล</a>' +
      '</div>' +
      '<div class="ppc-row ppc-row-tools">' +
        '<div class="ppc-group">' +
          '<button type="button" class="ppc-tool" data-tool="bold" title="ตัวหนา (Ctrl+B)">B</button>' +
          '<button type="button" class="ppc-tool" data-tool="italic" title="ตัวเอียง (Ctrl+I)"><i>I</i></button>' +
          '<button type="button" class="ppc-tool" data-tool="underline" title="ขีดเส้นใต้ (Ctrl+U)"><u>U</u></button>' +
        '</div>' +
        '<div class="ppc-group">' +
          '<button type="button" class="ppc-tool ppc-wide" data-tool="link">แทรกลิงก์</button>' +
          '<button type="button" class="ppc-tool ppc-wide" data-tool="unlink">ยกเลิกลิงก์</button>' +
          '<button type="button" class="ppc-tool ppc-wide" data-tool="removeFormat">ล้างรูปแบบ</button>' +
        '</div>' +
        '<div class="ppc-group">' +
          '<button type="button" class="ppc-tool" data-tool="undo" title="ย้อนกลับ (Ctrl+Z)">↶</button>' +
          '<button type="button" class="ppc-tool" data-tool="redo" title="ทำซ้ำ (Ctrl+Y)">↷</button>' +
          '<button type="button" class="ppc-tool ppc-wide" data-tool="restore">คืนค่าข่องนี้</button>' +
        '</div>' +
        '<div class="ppc-group" id="ppcThemeGroup" data-open="0">' +
          '<label>สีหลัก <input type="color" id="ppcColorInput"></label>' +
          '<label>ภาพพื้นหลัง <input type="text" id="ppcHeroBgInput" placeholder="URL ภาพ"></label>' +
          '<button type="button" class="ppc-reset" id="ppcHeroPick">อัปโหลดภาพพื้นหลัง</button>' +
        '</div>' +
        '<button type="button" class="ppc-tool ppc-wide ppc-only-small" id="ppcThemeToggle" aria-expanded="false">สี/พื้นหลัง</button>' +
      '</div>' +
      '<input type="file" id="ppcImageInput" accept="image/*" hidden>' +
      '<input type="file" id="ppcHeroInput" accept="image/*" hidden>';
    document.body.appendChild(bar);

    /* ดันเนื้อหาให้ไม่ถูกแถบเครื่องมือทับ (ระยะเผื่อตามความสูงจริงของแถบ) */
    function syncBarSpace() {
      var height = bar.getBoundingClientRect().height;
      document.body.style.paddingBottom = Math.ceil(height + 28) + 'px';
    }

    if (window.ResizeObserver) {
      new ResizeObserver(syncBarSpace).observe(bar);
    } else {
      window.addEventListener('resize', syncBarSpace);
    }

    window.setTimeout(syncBarSpace, 30);

    /* บนจอมือถือซ่อนกล่องสี/พื้นหลังไว้ก่อน กดปุ่ม "สี/พื้นหลัง" เพื่อเปิด */
    var themeGroup = document.getElementById('ppcThemeGroup');
    var themeToggle = document.getElementById('ppcThemeToggle');
    var smallScreen = window.matchMedia ? window.matchMedia('(max-width: 520px)') : null;

    function syncThemeGroup() {
      if (!themeGroup) return;

      if (!smallScreen || !smallScreen.matches) {
        themeGroup.style.display = '';
        return;
      }

      themeGroup.style.display = themeGroup.getAttribute('data-open') === '1' ? 'flex' : 'none';
    }

    if (themeToggle) {
      themeToggle.addEventListener('click', function () {
        var open = themeGroup.getAttribute('data-open') === '1';
        themeGroup.setAttribute('data-open', open ? '0' : '1');
        themeToggle.setAttribute('aria-expanded', open ? 'false' : 'true');
        themeToggle.classList.toggle('is-on', !open);
        syncThemeGroup();
        syncBarSpace();
      });
    }

    if (smallScreen && smallScreen.addEventListener) smallScreen.addEventListener('change', syncThemeGroup);
    syncThemeGroup();

    /* ย่อ/ขยายแถบเครื่องมือ (จอมือถือช่วยให้เห็นเนื้อหาได้มากขึ้น) */
    var toolsToggle = document.getElementById('ppcToolsToggle');
    if (toolsToggle) {
      toolsToggle.addEventListener('click', function () {
        var collapsed = bar.classList.toggle('is-collapsed');
        toolsToggle.textContent = collapsed ? 'แสดงเครื่องมือ' : 'ซ่อนเครื่องมือ';
        toolsToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        syncBarSpace();
      });
    }

    var toastBox = document.createElement('div');
    toastBox.id = 'ppcEditorToast';
    document.body.appendChild(toastBox);

    /* ข้อความทุกส่วนของหน้าเว็บ */
    var textSelector = 'h1,h2,h3,h4,h5,p,a,span,small,strong,b,time,li,blockquote,figcaption,label,td,th';

    /* ไอคอน svg ในลิงก์โทร/อีเมล: ล็อกไอคอนไว้ ไม่ให้ถูกลบตอนพิมพ์ */
    Array.prototype.forEach.call(document.querySelectorAll('svg'), function (svg) {
      svg.setAttribute('contenteditable', 'false');
    });

    Array.prototype.forEach.call(document.querySelectorAll(textSelector), function (node) {
      if (node.closest('#ppcEditorBar')) return;
      if (node.closest('svg')) return;
      if (node.closest('.video-modal')) return;
      if (node.closest('.welcome-popup-backdrop')) return;
      /* รายการ "ข่าวอื่นๆ" และเส้นทางหน้า สร้างจากข้อมูลข่าว ไม่ต้องแก้ตรงนี้ */
      if (node.closest('.side-card')) return;
      if (node.closest('.news-crumb')) return;
      /* ข่าวที่เพิ่มเอง แก้ที่ช่อง "เพิ่มข่าวใหม่" ในหน้า admin */
      if (node.closest('[data-ppc-added]')) return;
      node.setAttribute('contenteditable', 'true');
      node.setAttribute('spellcheck', 'false');
    });

    /* ---------- เครื่องมือแก้ไข ---------- */

    var statusBox = document.getElementById('ppcStatus');
    var originals = new Map();
    var resetPaths = {};
    var lastEditable = null;
    var extraChanges = 0;

    Array.prototype.forEach.call(document.querySelectorAll('[contenteditable="true"]'), function (node) {
      originals.set(node, node.innerHTML);
    });

    function isEditable(node) {
      return !!(node && node.nodeType === 1 && node.getAttribute && node.getAttribute('contenteditable') === 'true');
    }

    function activeEditable() {
      if (isEditable(document.activeElement)) return document.activeElement;
      return lastEditable && document.body.contains(lastEditable) ? lastEditable : null;
    }

    function changedCount() {
      var count = extraChanges;
      originals.forEach(function (html, node) {
        if (document.body.contains(node) && node.innerHTML !== html) count += 1;
      });
      return count;
    }

    function updateStatus() {
      if (!statusBox) return;
      var count = changedCount();
      statusBox.textContent = count ? 'ยังไม่บันทึก ' + count + ' จุด' : 'ยังไม่มีการแก้ไข';
      statusBox.classList.toggle('is-dirty', count > 0);
    }

    function updateToolStates() {
      Array.prototype.forEach.call(bar.querySelectorAll('[data-tool]'), function (button) {
        var tool = button.getAttribute('data-tool');
        if (tool !== 'bold' && tool !== 'italic' && tool !== 'underline') return;

        var on = false;
        if (activeEditable()) {
          try { on = document.queryCommandState(tool); } catch (error) { on = false; }
        }
        button.classList.toggle('is-on', !!on);
      });
    }

    document.addEventListener('focusin', function (event) {
      if (isEditable(event.target)) lastEditable = event.target;
    });

    document.addEventListener('input', updateStatus);
    document.addEventListener('selectionchange', updateToolStates);

    function runCommand(name, value) {
      var node = activeEditable();
      if (!node) {
        toast('คลิกข้อความที่ต้องการแก้ก่อน');
        return;
      }

      node.focus();
      try { document.execCommand('styleWithCSS', false, false); } catch (error) { /* ไม่เป็นไร */ }
      document.execCommand(name, false, value || null);
      updateStatus();
      updateToolStates();
    }

    function applyLink() {
      var node = activeEditable();
      if (!node) {
        toast('คลิกข้อความที่ต้องการใส่ลิงก์ก่อน');
        return;
      }

      var selection = window.getSelection ? window.getSelection() : null;
      if (!selection || selection.isCollapsed) {
        toast('เลือกข้อความที่จะทำเป็นลิงก์ก่อน');
        return;
      }

      var url = window.prompt('ใส่ที่อยู่ลิงก์ เช่น https://ppc.ac.th/ หรือ index.html#news', 'https://');
      if (!url) return;

      url = url.trim();
      if (!/^(https?:\/\/|tel:|mailto:|\/|#|[a-z0-9-]+\.html|\?)/i.test(url)) {
        toast('ที่อยู่ลิงก์ไม่ถูกต้อง');
        return;
      }

      runCommand('createLink', url);
      toast('ใส่ลิงก์แล้ว — กด “บันทึก” เพื่อเก็บ');
    }

    function restoreElement() {
      var node = activeEditable();
      if (!node) {
        toast('คลิกข้อความที่ต้องการคืนค่าก่อน');
        return;
      }

      var path = elementPath(node);
      var original = originals.get(node);

      if (pageDefaults[path] !== undefined) {
        /* คืนข้อความเดิมของหน้าเว็บ และลบค่านี้ออกจากที่เก็บตอนบันทึก */
        node.innerHTML = pageDefaults[path];
        resetPaths[path] = true;
        toast('คืนข้อความเดิมของช่องนี้แล้ว — กด “บันทึก” เพื่อเก็บ');
      } else if (original !== undefined) {
        node.innerHTML = original;
        toast('คืนข้อความช่องนี้แล้ว — กด “บันทึก” เพื่อเก็บ');
      } else {
        toast('ช่องนี้ไม่มีข้อมูลเดิม');
        return;
      }

      updateStatus();
    }

    Array.prototype.forEach.call(bar.querySelectorAll('[data-tool]'), function (button) {
      /* กดปุ่มแล้วไม่ให้ selection หาย */
      button.addEventListener('mousedown', function (event) { event.preventDefault(); });

      button.addEventListener('click', function () {
        var tool = button.getAttribute('data-tool');

        if (tool === 'link') applyLink();
        else if (tool === 'restore') restoreElement();
        else runCommand(tool);
      });
    });

    /* Ctrl+S บันทึกด่วน */
    document.addEventListener('keydown', function (event) {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key !== 's' && event.key !== 'S') return;
      event.preventDefault();
      document.getElementById('ppcSaveBtn').click();
    });

    updateStatus();

    /* ป้องกันการเปลี่ยนหน้าเมื่อคลิกข้อความหรือภาพในโหมดแก้ไข */
    document.addEventListener('click', function (event) {
      if (event.target.closest('#ppcEditorBar')) return;
      var link = event.target.closest('a');
      if (link) event.preventDefault();
    }, true);

    /* เปลี่ยนภาพเมื่อคลิก */
    var imageInput = document.getElementById('ppcImageInput');

    Array.prototype.forEach.call(document.querySelectorAll('img'), function (image) {
      if (image.closest('#ppcEditorBar')) return;
      if (image.closest('.side-card')) return;
      if (image.closest('[data-ppc-added]')) return;

      image.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        pendingImage = image;
        imageInput.value = '';
        imageInput.click();
      });
    });

    imageInput.addEventListener('change', function () {
      var file = imageInput.files && imageInput.files[0];
      if (!file || !pendingImage) return;

      compressImage(file, 1400, function (dataUrl) {
        pendingImage.setAttribute('src', dataUrl);
        images[elementPath(pendingImage)] = dataUrl;
        extraChanges += 1;
        updateStatus();
        toast('เปลี่ยนภาพแล้ว — กด “บันทึก” เพื่อเก็บ');
      });
    });

    /* สีหลัก */
    var colorInput = document.getElementById('ppcColorInput');
    colorInput.value = theme.primary || '#168bd2';

    colorInput.addEventListener('input', function () {
      theme.primary = colorInput.value;
      document.documentElement.style.setProperty('--color-primary', theme.primary);
      extraChanges = 1;
      updateStatus();
    });

    /* ภาพพื้นหลังหน้าแรก */
    var heroBgInput = document.getElementById('ppcHeroBgInput');
    var heroInput = document.getElementById('ppcHeroInput');
    var hero = query('#home.hero') || query('.hero');

    /* หน้าที่ไม่มีแบนเนอร์ (เช่น หน้าคณะผู้บริหาร) ไม่ต้องแสดงช่องภาพพื้นหลัง */
    if (!hero) {
      var bgLabel = heroBgInput.closest('label');
      if (bgLabel) bgLabel.hidden = true;
      document.getElementById('ppcHeroPick').hidden = true;
    }

    heroBgInput.value = theme.heroBg && theme.heroBg.indexOf('data:') !== 0 ? theme.heroBg : '';

    heroBgInput.addEventListener('change', function () {
      var url = heroBgInput.value.trim();
      theme.heroBg = url;
      if (hero) hero.style.backgroundImage = url ? 'url("' + url + '")' : '';
      extraChanges = 1;
      updateStatus();
    });

    document.getElementById('ppcHeroPick').addEventListener('click', function () {
      heroInput.value = '';
      heroInput.click();
    });

    heroInput.addEventListener('change', function () {
      var file = heroInput.files && heroInput.files[0];
      if (!file) return;

      compressImage(file, 1920, function (dataUrl) {
        theme.heroBg = dataUrl;
        if (hero) hero.style.backgroundImage = 'url("' + dataUrl + '")';
        heroBgInput.value = '';
        extraChanges = 1;
        updateStatus();
        toast('เปลี่ยนภาพพื้นหลังแล้ว — กด “บันทึก” เพื่อเก็บ');
      });
    });

    /* บันทึก */
    function cleanHtml(node) {
      var clone = node.cloneNode(true);

      Array.prototype.forEach.call(clone.querySelectorAll('[contenteditable], [spellcheck]'), function (child) {
        child.removeAttribute('contenteditable');
        child.removeAttribute('spellcheck');
      });

      return clone.innerHTML;
    }

    document.getElementById('ppcSaveBtn').addEventListener('click', function () {
      var text = readStore(TEXT_KEY);
      var links = readStore(LINK_KEY);

      /* บันทึกเฉพาะช่องที่แก้ในรอบนี้ ไม่เขียนทุกช่อง (กันข้อมูลในเครื่องโต) */
      var savedCount = 0;
      Array.prototype.forEach.call(document.querySelectorAll('[contenteditable="true"]'), function (node) {
        if (node.closest('#ppcEditorBar')) return;

        var path = elementPath(node);
        var snapshot = originals.get(node);
        if (snapshot === undefined) return;

        if (resetPaths[path]) {
          delete text[path];
          savedCount += 1;
        } else if (node.innerHTML !== snapshot) {
          text[path] = cleanHtml(node);
          savedCount += 1;
        }
      });

      /* อัปเดตที่อยู่ลิงก์โทร/อีเมลตามข้อความที่แก้ */
      Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (link) {
        var scheme = (link.getAttribute('href') || '').match(/^(tel:|mailto:)/i);
        if (!scheme) return;

        var value = link.textContent.replace(/\s+/g, ' ').trim();
        if (!value) return;

        var href = '';
        if (scheme[1].toLowerCase() === 'tel:') {
          var phone = value.replace(/[^\d+]/g, '');
          if (phone) href = 'tel:' + phone;
        } else {
          var mail = value.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
          if (mail) href = 'mailto:' + mail[0];
        }

        if (!href || href === link.getAttribute('href')) return;

        link.setAttribute('href', href);
        links[elementPath(link)] = href;
      });

      var ok = writeStore(TEXT_KEY, text);
      ok = writeStore(IMAGE_KEY, images) && ok;
      ok = writeStore(LINK_KEY, links) && ok;
      ok = writeStore(THEME_KEY, theme) && ok;

      if (ok && (savedCount || Object.keys(images).length || Object.keys(theme).length)) {
        try {
          window.localStorage.setItem('ppc-site-rev', String(Date.now()));
        } catch (error) {
          /* ไม่เป็นไร */
        }

        /* เริ่มนับการแก้ไขรอบใหม่ */
        originals.forEach(function (html, node) {
          if (document.body.contains(node)) originals.set(node, node.innerHTML);
        });
        extraChanges = 0;
        resetPaths = {};
        updateStatus();

        toast(savedCount ? 'บันทึกแล้ว ' + savedCount + ' ช่อง' : 'ไม่มีข้อความที่เปลี่ยน');
      } else toast('บันทึกไม่สำเร็จ: พื้นที่เก็บข้อมูลเต็ม');
    });

    /* คืนค่าเดิม */
    document.getElementById('ppcResetBtn').addEventListener('click', function () {
      if (!window.confirm('ต้องการลบการแก้ไขทั้งหมดและกลับไปใช้เนื้อหาเดิมหรือไม่?')) return;

      try {
        window.localStorage.removeItem(TEXT_KEY);
        window.localStorage.removeItem(IMAGE_KEY);
        window.localStorage.removeItem(LINK_KEY);
        window.localStorage.removeItem(THEME_KEY);
        window.localStorage.setItem('ppc-site-rev', String(Date.now()));
      } catch (error) {
        /* ไม่เป็นไร */
      }

      window.location.reload();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startEditor);
  } else {
    startEditor();
  }
})();
