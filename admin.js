/* เข้าสู่ระบบสำหรับเจ้าหน้าที่ และจัดการหน้าเว็บ 2 ช่องทาง
   1) ฟอร์มกรอกข้อมูล  2) แก้ไขแบบคลิกที่หน้าเว็บ
   ทั้งสองช่องทางเก็บข้อมูลใน localStorage คีย์เดียวกับ site-content.js */
(function () {
  'use strict';

  var USERNAME = 'staff';
  var PASSWORD = 'ppc2569';
  var ADMIN_KEY = 'ppc-admin-ok';
  var TEXT_KEY = 'ppc-site-text';
  var IMAGE_KEY = 'ppc-site-images';
  var LINK_KEY = 'ppc-site-links';
  var THEME_KEY = 'ppc-site-theme';
  var REV_KEY = 'ppc-site-rev';

  var loginView = document.getElementById('loginView');
  var editorView = document.getElementById('editorView');
  var loginForm = document.getElementById('loginForm');
  var loginError = document.getElementById('loginError');
  var editorFrame = document.getElementById('editorFrame');
  var formView = document.getElementById('formView');
  var formFrame = document.getElementById('formFrame');
  var execFrame = document.getElementById('execFrame');
  var newsFrame = document.getElementById('newsFrame');
  var awardsFrame = document.getElementById('awardsFrame');
  var contentForm = document.getElementById('contentForm');
  var formFields = document.getElementById('formFields');
  var formNav = document.getElementById('formNav');
  var toastBox = document.getElementById('adminToast');
  var modeTabs = document.querySelectorAll('.mode-tab');
  var pageTabsBox = document.getElementById('pageTabs');
  var pageTabs = document.querySelectorAll('.page-tab');

  var CLICK_PAGES = { index: '/index.html?edit=1', exec: '/executives.html?edit=1', news: '/news.html?edit=1', awards: '/achievements.html?edit=1' };
  var clickPage = 'index';

  var stagedImages = {};
  var fieldSeq = 0;
  var activeTopic = 'news-new';
  var formRev = null;
  var framesReady = { index: false, exec: false, news: false, awards: false };

  /* ---------- เครื่องมือพื้นฐาน ---------- */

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

  function getRev() {
    try {
      return window.localStorage.getItem(REV_KEY) || '0';
    } catch (error) {
      return '0';
    }
  }

  function bumpRev() {
    try {
      window.localStorage.setItem(REV_KEY, String(Date.now()));
    } catch (error) {
      /* ไม่เป็นไร */
    }
  }

  function escapeHtml(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* โฟลเดอร์เก็บรูป แยกตามประเภทรูปภาพ (อยู่ใต้ assets/) */
  var IMAGE_FOLDERS = {
    logo: 'โลโก้',
    banner: 'ภาพแบนเนอร์และพื้นหลัง',
    executives: 'รูปผู้บริหาร',
    personnel: 'รูปบุคลากรฝ่ายงาน',
    news: 'ภาพข่าวและรางวัล',
    popup: 'ภาพป็อปอัพ'
  };

  /* รูปที่เก็บไว้นอกเว็บ (URL หรือข้อมูลที่เพิ่งอัปโหลด) ไม่ได้อยู่ใน assets */
  function isExternal(src) {
    return /^(https?:|data:)/i.test(src || '');
  }

  /* คืนชื่อโฟลเดอร์ของรูปภาพตามเส้นทาง หรือตามลักษณะของรูป; คืน '' ถ้ารูปอยู่ภายนอก */
  function imageFolder(image) {
    var src = image ? image.getAttribute('src') || '' : '';
    if (isExternal(src)) return '';

    var match = src.match(/assets\/([^/]+)\//);
    if (match && IMAGE_FOLDERS[match[1]]) return 'assets/' + match[1];
    if (image && image.classList && image.classList.contains('exec-photo')) return 'assets/executives';
    return 'assets/news';
  }

  function folderNote(text, image) {
    var folder = imageFolder(image);
    if (folder) return text + ' · เก็บที่ ' + folder;
    return text + ' · รูปอยู่ภายนอกเว็บ ยังไม่ได้เก็บใน assets';
  }

  /* ภาพพื้นหลังที่หน้าเว็บใช้อยู่ตอนนี้ */
  function currentHeroBg(hero) {
    if (!hero) return '';
    var match = (hero.style.backgroundImage || '').match(/url\(["']?(.*?)["']?\)/);
    return match ? match[1] : '';
  }

  /* เส้นทางของ element ต้องตรงกับที่ site-content.js ใช้ */
  function elementPath(element) {
    var doc = element.ownerDocument;
    var parts = [];
    var node = element;

    while (node && node.nodeType === 1 && node !== doc.documentElement) {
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

  function queryIn(doc, path) {
    try {
      return doc.querySelector(path);
    } catch (error) {
      return null;
    }
  }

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

  function toast(message, isError) {
    toastBox.textContent = message;
    toastBox.classList.toggle('is-error', !!isError);
    toastBox.classList.add('is-visible');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(function () {
      toastBox.classList.remove('is-visible');
    }, 2800);
  }

  /* ---------- เข้าสู่ระบบ ---------- */

  function isLoggedIn() {
    try {
      return window.sessionStorage.getItem(ADMIN_KEY) === '1';
    } catch (error) {
      return false;
    }
  }

  function showEditor() {
    loginView.hidden = true;
    editorView.hidden = false;
    setMode('form');
    window.setTimeout(function () { centerNavTopic(false); }, 60);
  }

  function showLogin() {
    editorView.hidden = true;
    loginView.hidden = false;
    editorFrame.setAttribute('src', 'about:blank');
    formFrame.setAttribute('src', 'about:blank');
    execFrame.setAttribute('src', 'about:blank');
    newsFrame.setAttribute('src', 'about:blank');
    formFrame.dataset.loaded = '0';
    framesReady = { index: false, exec: false, news: false };
    formRev = null;
    document.getElementById('username').focus();
  }

  loginForm.addEventListener('submit', function (event) {
    event.preventDefault();

    var username = document.getElementById('username').value.trim();
    var password = document.getElementById('password').value;

    if (username.toLowerCase() === USERNAME && password === PASSWORD) {
      try {
        window.sessionStorage.setItem(ADMIN_KEY, '1');
      } catch (error) {
        /* ไม่เป็นไร */
      }

      loginError.hidden = true;
      loginForm.reset();
      showEditor();
      return;
    }

    loginError.hidden = false;
    document.getElementById('password').value = '';
    document.getElementById('password').focus();
  });

  document.getElementById('logoutBtn').addEventListener('click', function () {
    try {
      window.sessionStorage.removeItem(ADMIN_KEY);
    } catch (error) {
      /* ไม่เป็นไร */
    }

    showLogin();
  });

  /* ---------- สลับช่องทางการแก้ไข ---------- */

  function setMode(mode) {
    mode = mode === 'click' ? 'click' : 'form';

    Array.prototype.forEach.call(modeTabs, function (tab) {
      var active = tab.getAttribute('data-mode') === mode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    pageTabsBox.hidden = mode !== 'click';

    if (mode === 'form') {
      formView.hidden = false;
      editorFrame.hidden = true;

      /* ถ้ามีการบันทึกจากอีกช่องทาง ให้โหลดค่าใหม่ กันค่าค้างเก่า */
      loadFormFrame(formRev !== getRev());
      centerNavTopic(false);
      return;
    }

    formView.hidden = true;
    editorFrame.hidden = false;
    openClickPage(clickPage);
  }

  /* เปิดหน้าเว็บที่จะแก้แบบคลิก: หน้าแรก หรือ หน้าคณะผู้บริหาร */
  function openClickPage(page) {
    clickPage = CLICK_PAGES[page] ? page : 'index';

    Array.prototype.forEach.call(pageTabs, function (tab) {
      var active = tab.getAttribute('data-page') === clickPage;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    var src = CLICK_PAGES[clickPage];
    if (editorFrame.getAttribute('src') !== src) {
      editorFrame.setAttribute('src', src);
    }
  }

  Array.prototype.forEach.call(modeTabs, function (tab) {
    tab.addEventListener('click', function () {
      setMode(tab.getAttribute('data-mode'));
    });
  });

  Array.prototype.forEach.call(pageTabs, function (tab) {
    tab.addEventListener('click', function () {
      openClickPage(tab.getAttribute('data-page'));
    });
  });

  /* ---------- ฟอร์มกรอกข้อมูล ---------- */

  function loadFormFrame(reload) {
    if (formFrame.dataset.loaded === '1' && !reload) return;

    formFrame.dataset.loaded = '0';
    framesReady = { index: false, exec: false, news: false, awards: false };
    var suffix = '?form=1' + (reload ? '&v=' + Date.now() : '');
    formFrame.setAttribute('src', '/index.html' + suffix);
    execFrame.setAttribute('src', '/executives.html' + suffix);
    newsFrame.setAttribute('src', '/news.html' + suffix);
    awardsFrame.setAttribute('src', '/achievements.html' + suffix);
  }

  function maybeBuildForm() {
    if (!framesReady.index || !framesReady.exec || !framesReady.news || !framesReady.awards) return;
    buildForm();
  }

  formFrame.addEventListener('load', function () {
    var src = formFrame.getAttribute('src') || '';
    if (src.indexOf('/index.html') !== 0) return;

    formFrame.dataset.loaded = '1';
    framesReady.index = true;
    maybeBuildForm();
  });

  execFrame.addEventListener('load', function () {
    var src = execFrame.getAttribute('src') || '';
    if (src.indexOf('/executives.html') !== 0) return;

    framesReady.exec = true;
    maybeBuildForm();
  });

  newsFrame.addEventListener('load', function () {
    var src = newsFrame.getAttribute('src') || '';
    if (src.indexOf('/news.html') !== 0) return;

    framesReady.news = true;
    maybeBuildForm();
  });

  awardsFrame.addEventListener('load', function () {
    var src = awardsFrame.getAttribute('src') || '';
    if (src.indexOf('/achievements.html') !== 0) return;

    framesReady.awards = true;
    maybeBuildForm();
  });

  function readableText(element) {
    var clone = element.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll('br'), function (br) {
      br.replaceWith('\n');
    });
    return clone.textContent.replace(/[\t ]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* leaf = แก้เฉพาะข้อความใน element แต่ยังเก็บไอคอน (svg) ไว้ */
  function textRow(element, label, leaf) {
    var id = 'ppcF' + (fieldSeq += 1);
    var value = readableText(element);

    var row = document.createElement('div');
    row.className = 'field-row';

    var lab = document.createElement('label');
    lab.setAttribute('for', id);
    lab.textContent = label;

    var box = document.createElement('textarea');
    box.id = id;
    box.rows = value.length > 110 ? 3 : leaf ? 1 : 2;
    box.value = value;
    box.dataset.path = elementPath(element);
    box.dataset.orig = value;
    if (leaf) box.dataset.leaf = '1';

    row.appendChild(lab);
    row.appendChild(box);
    return row;
  }

  /* หา document ของ path: หน้าแรก หรือ หน้าคณะผู้บริหาร */
  function docFor(path, fallback) {
    if (path.indexOf('#executives') === 0 && execFrame.contentDocument) return execFrame.contentDocument;
    if (path.indexOf('#news-') === 0 && newsFrame.contentDocument) return newsFrame.contentDocument;
    if (path.indexOf('#award-') === 0 && awardsFrame.contentDocument) return awardsFrame.contentDocument;
    return fallback || (formFrame.contentDocument || document);
  }

  function imageRow(label, note, src, onPick) {
    var row = document.createElement('div');
    row.className = 'img-row';

    var thumb = document.createElement('img');
    thumb.className = 'thumb';
    thumb.alt = '';
    thumb.src = src || '';

    var info = document.createElement('div');
    info.className = 'info';
    var name = document.createElement('b');
    name.textContent = label;
    var status = document.createElement('span');
    status.textContent = note;
    info.appendChild(name);
    info.appendChild(status);

    var pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'btn btn-dark btn-xs';
    pick.textContent = 'เปลี่ยนรูป';

    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.hidden = true;

    pick.addEventListener('click', function () {
      input.value = '';
      input.click();
    });

    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (file) onPick(file, thumb, status);
    });

    row.appendChild(thumb);
    row.appendChild(info);
    row.appendChild(pick);
    row.appendChild(input);
    return row;
  }

  /* ---------- เมนูหัวข้อด้านซ้ายของฟอร์ม ---------- */

  function formNavItems() {
    var items = [];

    Array.prototype.forEach.call(contentForm.querySelectorAll('.form-group'), function (group, index) {
      if (!group.dataset.topic) group.dataset.topic = 'auto-' + index;

      var summary = group.querySelector('summary');
      var label = summary && summary.firstChild ? summary.firstChild.textContent : group.dataset.topic;
      items.push({ topic: group.dataset.topic, group: group, label: label.trim() });
    });

    return items;
  }

  function showTopic(topic, scroll) {
    var items = formNavItems();
    if (!items.length) return;

    var match = items.filter(function (item) { return item.topic === topic; });
    var current = match.length ? match[0] : items[0];
    activeTopic = current.topic;

    items.forEach(function (item) {
      var on = item.topic === activeTopic;
      item.group.classList.toggle('is-current', on);
      if (on) item.group.open = true;
    });

    Array.prototype.forEach.call(formNav.querySelectorAll('.form-nav-btn'), function (button) {
      var on = button.dataset.topic === activeTopic;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    if (scroll) formView.scrollTop = 0;
    centerNavTopic(true);
  }

  /* บนจอมือถือเมนูเป็นแถบแนวนอน: เลื่อนให้หัวข้อที่เลือกอยู่กลางจอ */
  function centerNavTopic(smooth) {
    if (!formNav) return;

    var active = formNav.querySelector('.form-nav-btn.is-active');
    var overflow = formNav.scrollWidth - formNav.clientWidth;
    if (!active || overflow <= 4) return;

    var navBox = formNav.getBoundingClientRect();
    var btnBox = active.getBoundingClientRect();
    var middle = (formNav.clientWidth - btnBox.width) / 2;
    var left = formNav.scrollLeft + (btnBox.left - navBox.left) - middle;

    left = Math.max(0, Math.min(left, overflow));
    if (Math.abs(left - formNav.scrollLeft) < 2) return;

    formNav.scrollTo({ left: left, behavior: smooth ? 'smooth' : 'auto' });
  }

  function buildFormNav() {
    if (!formNav) return;

    var items = formNavItems();
    formNav.innerHTML = '';

    var title = document.createElement('div');
    title.className = 'form-nav-title';
    title.textContent = 'หัวข้อที่แก้ไข (' + items.length + ')';
    formNav.appendChild(title);

    items.forEach(function (item, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'form-nav-btn';
      button.dataset.topic = item.topic;
      button.setAttribute('role', 'tab');

      var number = document.createElement('span');
      number.className = 'n';
      number.textContent = ('0' + (index + 1)).slice(-2);

      button.appendChild(number);
      button.appendChild(document.createTextNode(item.label));
      button.addEventListener('click', function () { showTopic(item.topic, true); });
      formNav.appendChild(button);
    });

    showTopic(activeTopic, false);
  }

  function addGroup(title, rows) {
    var details = document.createElement('details');
    details.className = 'form-group';
    details.open = true;

    var summary = document.createElement('summary');
    summary.appendChild(document.createTextNode(title));

    var count = document.createElement('span');
    count.className = 'count';
    count.textContent = rows.length + ' ช่อง';
    summary.appendChild(count);

    var body = document.createElement('div');
    body.className = 'fields';
    rows.forEach(function (row) {
      body.appendChild(row);
    });

    details.appendChild(summary);
    details.appendChild(body);
    formFields.appendChild(details);
  }

  function buildImageRows(doc) {
    var rows = [];

    Array.prototype.forEach.call(doc.querySelectorAll('main img'), function (image, index) {
      /* ข่าวที่เพิ่มเองจากหน้า admin แก้รูปได้ที่ช่อง "เพิ่มข่าวใหม่" */
      if (image.closest('[data-ppc-added]')) return;

      var path = elementPath(image);

      rows.push(imageRow(
        image.getAttribute('alt') || ('รูปภาพที่ ' + (index + 1)),
        folderNote('รูปภาพประกอบในหน้าเว็บ', image),
        image.getAttribute('src'),
        function (file, thumb, status) {
          compressImage(file, 1400, function (url) {
            thumb.src = url;
            stagedImages[path] = url;
            var target = queryIn(doc, path);
            if (target) target.setAttribute('src', url);
            status.textContent = 'เปลี่ยนรูปแล้ว — กด “บันทึกข้อมูล”';
          });
        }
      ));
    });

    return rows;
  }

  /* แถวข้อมูลของแต่ละข่าวใน news.html */
  function buildNewsRows(doc, word) {
    var rows = [];
    if (!doc) return rows;
    word = word || 'ข่าว';

    Array.prototype.forEach.call(doc.querySelectorAll('.news-detail'), function (article, index) {
      /* ข่าวที่เพิ่มเองจากหน้า admin แก้ได้ที่ช่อง "เพิ่มข่าวใหม่" */
      if (article.dataset.ppcAdded === '1') return;

      var number = article.dataset.news || String(index + 1);
      var prefix = word + 'ที่ ' + number + ': ';

      var title = article.querySelector('.news-title');
      if (title) rows.push(textRow(title, prefix + 'หัวเรื่อง'));

      var tag = article.querySelector('.news-meta .tag');
      if (tag) rows.push(textRow(tag, prefix + 'หมวดหมู่', true));

      var date = article.querySelector('.news-date');
      if (date) rows.push(textRow(date, prefix + 'วันที่เผยแพร่', true));

      var views = article.querySelector('.news-views');
      if (views) rows.push(textRow(views, prefix + 'จำนวนการดู'));

      Array.prototype.forEach.call(article.querySelectorAll('.news-body p'), function (paragraph, pIndex) {
        rows.push(textRow(paragraph, prefix + 'ย่อหน้าที่ ' + (pIndex + 1)));
      });

      var hero = article.querySelector('.news-hero img');
      if (hero) {
        var heroPath = elementPath(hero);
        rows.push(imageRow(
          prefix + 'ภาพหลัก',
          'ภาพใหญ่บนสุดของข่าว · เก็บที่ assets/news',
          hero.getAttribute('src'),
          function (file, thumb, status) {
            compressImage(file, 1600, function (url) {
              thumb.src = url;
              stagedImages[heroPath] = url;
              var target = queryIn(doc, heroPath);
              if (target) target.setAttribute('src', url);
              status.textContent = 'เปลี่ยนรูปแล้ว — กด “บันทึกข้อมูล”';
            });
          }
        ));
      }

      Array.prototype.forEach.call(article.querySelectorAll('.news-gallery img'), function (image, gIndex) {
        var path = elementPath(image);
        rows.push(imageRow(
          prefix + 'ภาพประกอบ ' + (gIndex + 1),
          'ภาพเล็กท้ายข่าว · เก็บที่ assets/news',
          image.getAttribute('src'),
          function (file, thumb, status) {
            compressImage(file, 900, function (url) {
              thumb.src = url;
              stagedImages[path] = url;
              var target = queryIn(doc, path);
              if (target) target.setAttribute('src', url);
              status.textContent = 'เปลี่ยนรูปแล้ว — กด “บันทึกข้อมูล”';
            });
          }
        ));
      });
    });

    return rows;
  }

  function buildThemeRows(doc, theme) {
    var hero = queryIn(doc, '#home.hero');
    var rows = [];

    var color = document.createElement('input');
    color.type = 'color';
    color.id = 'ppcPrimaryColor';
    color.value = theme.primary || '#168bd2';

    var code = document.createElement('span');
    code.className = 'code';
    code.textContent = color.value;

    color.addEventListener('input', function () {
      code.textContent = color.value;
      doc.documentElement.style.setProperty('--color-primary', color.value);
    });

    var colorWrap = document.createElement('div');
    colorWrap.className = 'color-row';
    colorWrap.appendChild(color);
    colorWrap.appendChild(code);

    var colorRow = document.createElement('div');
    colorRow.className = 'field-row';
    var colorLabel = document.createElement('label');
    colorLabel.setAttribute('for', 'ppcPrimaryColor');
    colorLabel.textContent = 'สีหลักของเว็บไซต์';
    colorRow.appendChild(colorLabel);
    colorRow.appendChild(colorWrap);
    rows.push(colorRow);

    var bgInput = document.createElement('input');
    bgInput.type = 'text';
    bgInput.id = 'ppcHeroBgUrl';
    bgInput.placeholder = 'https://... หรือปล่อยว่างเพื่อใช้ภาพเดิม';
    bgInput.value = theme.heroBg && theme.heroBg.indexOf('data:') !== 0 ? theme.heroBg : '';

    bgInput.addEventListener('change', function () {
      var url = bgInput.value.trim();
      if (hero) hero.style.backgroundImage = url ? 'url("' + url + '")' : '';
    });

    var bgRow = document.createElement('div');
    bgRow.className = 'field-row';
    var bgLabel = document.createElement('label');
    bgLabel.setAttribute('for', 'ppcHeroBgUrl');
    bgLabel.textContent = 'ภาพพื้นหลังหน้าแรก (URL)';
    bgRow.appendChild(bgLabel);
    bgRow.appendChild(bgInput);
    rows.push(bgRow);

    rows.push(imageRow(
      'อัปโหลดภาพพื้นหลังหน้าแรก',
      'แนะนำภาพแนวนอน ความกว้าง 1600 px ขึ้นไป · เก็บที่ assets/banner',
      theme.heroBg || currentHeroBg(hero),
      function (file, thumb, status) {
        compressImage(file, 1920, function (url) {
          thumb.src = url;
          theme.heroBg = url;
          bgInput.value = '';
          if (hero) hero.style.backgroundImage = 'url("' + url + '")';
          status.textContent = 'เปลี่ยนภาพแล้ว — กด “บันทึกข้อมูล”';
        });
      }
    ));

    return rows;
  }

  function buildExecRows(doc) {
    var rows = [];
    var cards = doc.querySelectorAll('#executives .exec-card');
    var many = cards.length > 1;

    var heading = queryIn(doc, '#executives h2');
    if (heading) rows.push(textRow(heading, 'หัวข้อหลักของหน้า'));

    Array.prototype.forEach.call(doc.querySelectorAll('#executives .exec-group-title'), function (node, index) {
      rows.push(textRow(node, index ? 'ชื่อฝ่ายงาน ' + index : 'ชื่อกลุ่มผู้บริหาร'));
    });

    Array.prototype.forEach.call(doc.querySelectorAll('#executives .exec-intro'), function (node, index) {
      rows.push(textRow(node, index ? 'คำอธิบายฝ่ายงาน ' + index : 'คำอธิบาย'));
    });

    Array.prototype.forEach.call(cards, function (card, index) {
      var prefix = many ? 'การ์ดที่ ' + (index + 1) + ': ' : '';

      var photo = card.querySelector('.exec-photo');
      if (photo) {
        var photoPath = elementPath(photo);
        rows.push(imageRow(
          prefix + 'รูปผู้บริหาร',
          'แนะนำรูปแนวตั้ง เห็นใบหน้าชัด หรือภาพพื้นหลังโปร่งใส · เก็บที่ ' + (imageFolder(photo) || 'assets/executives'),
          photo.getAttribute('src'),
          function (file, thumb, status) {
            compressImage(file, 1400, function (url) {
              thumb.src = url;
              stagedImages[photoPath] = url;
              var target = queryIn(doc, photoPath);
              if (target) target.setAttribute('src', url);
              status.textContent = 'เปลี่ยนรูปแล้ว — กด “บันทึกข้อมูล”';
            });
          }
        ));
      }

      var name = card.querySelector('.exec-name');
      if (name) rows.push(textRow(name, prefix + 'ชื่อ-นามสกุล'));

      var role = card.querySelector('.exec-role');
      if (role) rows.push(textRow(role, prefix + 'ตำแหน่ง'));

      var phone = card.querySelector('.exec-contact a[href^="tel:"]');
      if (phone) rows.push(textRow(phone, prefix + 'เบอร์โทร', true));

      var mail = card.querySelector('.exec-contact a[href^="mailto:"]');
      if (mail) rows.push(textRow(mail, prefix + 'อีเมล', true));
    });

    return rows;
  }

  function buildForm() {
    var doc = formFrame.contentDocument;
    var execDoc = execFrame.contentDocument;
    if (!doc || !doc.body) return;

    stagedImages = {};
    fieldSeq = 0;
    formRev = getRev();
    formFields.innerHTML = '';

    /* แบนเนอร์หน้าแรก */
    var heroRows = [];
    [
      ['#home h1 .ppc-hero-line', 'หัวข้อหลัก บรรทัดที่ 1'],
      ['#home h1 .text-orange-400', 'หัวข้อหลัก บรรทัดที่ 2'],
      ['#home h1 + p', 'คำอธิบายใต้หัวข้อ']
    ].forEach(function (pair) {
      var element = queryIn(doc, pair[0]);
      if (element && !element.children.length) heroRows.push(textRow(element, pair[1]));
    });
    if (heroRows.length) addGroup('แบนเนอร์หน้าแรก', heroRows);

    /* หน้าคณะผู้บริหาร (หน้าแยก) */
    if (execDoc && execDoc.body) {
      var execRows = buildExecRows(execDoc);
      if (execRows.length) addGroup('คณะผู้บริหาร', execRows);
    }

    /* หน้าข่าวสาร (news.html) */
    var newsDoc = newsFrame.contentDocument;
    if (newsDoc && newsDoc.body) {
      var newsRows = buildNewsRows(newsDoc, 'ข่าว');
      if (newsRows.length) addGroup('ข่าวสาร (news.html)', newsRows);
    }

    /* หน้าผลงานและความภูมิใจ (achievements.html) */
    var awardsDoc = awardsFrame.contentDocument;
    if (awardsDoc && awardsDoc.body) {
      var awardRows = buildNewsRows(awardsDoc, 'ผลงาน');
      if (awardRows.length) addGroup('ผลงานและความภูมิใจ (achievements.html)', awardRows);
    }

    /* ทุกส่วนที่เหลือของหน้าเว็บ */
    Array.prototype.forEach.call(doc.querySelectorAll('main > section'), function (section) {
      if (section.id === 'home') return;

      var heading = section.querySelector('h2, h1');
      var rows = [];

      Array.prototype.forEach.call(section.querySelectorAll('h2, h3'), function (node) {
        if (node.children.length) return;
        if (!node.textContent.trim()) return;

        rows.push(textRow(node, node.tagName === 'H3' ? 'ชื่อรายการ' : 'หัวข้อ'));

        var next = node.nextElementSibling;
        if (next && next.tagName === 'P' && !next.children.length && next.textContent.trim()) {
          rows.push(textRow(next, 'คำอธิบาย'));
        }
      });

      if (rows.length) addGroup(heading ? heading.textContent.trim() : 'ส่วนเนื้อหา', rows);
    });

    /* รูปภาพ สี และพื้นหลัง */
    var imageRows = buildImageRows(doc);
    if (imageRows.length) addGroup('รูปภาพในหน้าเว็บ', imageRows);
    addGroup('สีและพื้นหลังหน้าแรก', buildThemeRows(doc, readStore(THEME_KEY)));

    buildFormNav();
  }

  function saveForm() {
    var doc = formFrame.contentDocument;
    if (!doc || !doc.body) {
      toast('ยังโหลดข้อมูลหน้าเว็บไม่เสร็จ', true);
      return;
    }

    var text = readStore(TEXT_KEY);
    var links = readStore(LINK_KEY);
    var changed = 0;

    Array.prototype.forEach.call(contentForm.querySelectorAll('textarea[data-path]'), function (box) {
      if (box.value === box.dataset.orig) return;

      var path = box.dataset.path;
      var element = queryIn(docFor(path, doc), path);
      if (!element) return;

      if (box.dataset.leaf === '1') {
        /* เปลี่ยนเฉพาะข้อความ เก็บไอคอนเดิมไว้ */
        var newText = box.value.replace(/\r\n/g, '\n').replace(/\n/g, ' ').trim();
        var textNode = null;
        Array.prototype.forEach.call(element.childNodes, function (child) {
          if (child.nodeType === 3 && child.nodeValue.trim()) textNode = child;
        });

        if (textNode) textNode.nodeValue = newText;
        else element.appendChild(element.ownerDocument.createTextNode(newText));

        var href = element.getAttribute('href') || '';
        var scheme = href.match(/^(tel:|mailto:)/i);
        if (scheme) {
          var newHref = scheme[1] + newText.replace(/[\s()-]/g, '');
          element.setAttribute('href', newHref);
          links[path] = newHref;
        }

        text[path] = element.innerHTML;
        box.dataset.orig = box.value;
        changed += 1;

        var leafParent = element.parentElement;
        while (leafParent && leafParent !== doc.body) {
          var leafPath = elementPath(leafParent);
          if (text[leafPath] !== undefined) text[leafPath] = leafParent.innerHTML;
          leafParent = leafParent.parentElement;
        }
        return;
      }

      var html = box.value.replace(/\r\n/g, '\n').trim().split('\n').map(escapeHtml).join('<br>');
      element.innerHTML = html;
      text[path] = html;
      box.dataset.orig = box.value;
      changed += 1;

      /* อัปเดต snapshot ของ element แม่ที่เคยถูกบันทึกไว้ กันค่าขัดกัน */
      var parent = element.parentElement;
      while (parent && parent !== element.ownerDocument.body) {
        var parentPath = elementPath(parent);
        if (text[parentPath] !== undefined) text[parentPath] = parent.innerHTML;
        parent = parent.parentElement;
      }
    });

    var images = readStore(IMAGE_KEY);
    Object.keys(stagedImages).forEach(function (path) {
      images[path] = stagedImages[path];
    });

    var theme = readStore(THEME_KEY);
    var colorInput = document.getElementById('ppcPrimaryColor');
    var bgInput = document.getElementById('ppcHeroBgUrl');
    if (colorInput) theme.primary = colorInput.value;
    if (bgInput && bgInput.value.trim()) theme.heroBg = bgInput.value.trim();

    var ok = writeStore(TEXT_KEY, text);
    ok = writeStore(IMAGE_KEY, images) && ok;
    ok = writeStore(LINK_KEY, links) && ok;
    ok = writeStore(THEME_KEY, theme) && ok;

    if (!ok) {
      toast('บันทึกไม่สำเร็จ: พื้นที่เก็บข้อมูลเต็ม', true);
      return;
    }

    bumpRev();
    formRev = getRev();
    stagedImages = {};
    toast(changed ? 'บันทึกข้อมูลแล้ว ' + changed + ' ช่อง' : 'บันทึกข้อมูลแล้ว');
  }

  contentForm.addEventListener('submit', function (event) {
    event.preventDefault();
    saveForm();
  });

  document.getElementById('formResetBtn').addEventListener('click', function () {
    if (!window.confirm('ต้องการลบการแก้ไขทั้งหมดและกลับไปใช้เนื้อหาเดิมหรือไม่?')) return;

    try {
      window.localStorage.removeItem(TEXT_KEY);
      window.localStorage.removeItem(IMAGE_KEY);
      window.localStorage.removeItem(LINK_KEY);
      window.localStorage.removeItem(THEME_KEY);
    } catch (error) {
      /* ไม่เป็นไร */
    }

    bumpRev();
    loadFormFrame(true);
    toast('คืนค่าเดิมแล้ว');
  });

  /* ---------- เพิ่มและแก้ไขข่าวเอง (เก็บใน ppc-news) ---------- */

  var newsManager = document.getElementById('newsManager');
  var newsSlotsBox = document.getElementById('newsSlots');
  var newsListBox = document.getElementById('newsList');
  var newsListCount = document.getElementById('newsListCount');
  var newsCount = document.getElementById('newsCount');
  var newsStateText = document.getElementById('newsState');
  var newsSaveBtn = document.getElementById('newsSaveBtn');
  var newsClearBtn = document.getElementById('newsClearBtn');
  var newsInput = {
    title: document.getElementById('newsTitle'),
    tag: document.getElementById('newsTag'),
    date: document.getElementById('newsDate'),
    views: document.getElementById('newsViews'),
    excerpt: document.getElementById('newsExcerpt'),
    body: document.getElementById('newsBody')
  };

  var newsManagerTitle = document.getElementById('newsManagerTitle');
  var newsListTitle = document.getElementById('newsListTitle');
  var newsHint = document.getElementById('newsHint');
  var newsPublishNote = document.getElementById('newsPublishNote');
  var newsTabs = document.querySelectorAll('[data-collection-tab]');

  /* ชุดรายการที่กำลังเพิ่ม/แก้: news = ข่าวสาร, awards = ผลงานและความภูมิใจ */
  var collection = 'news';

  var newsEditing = null;
  var newsImages = { hero: '', gallery: ['', '', ''] };

  var NEWS_SLOTS = [
    { key: 'hero', label: 'ภาพหลัก', note: 'ภาพใหญ่บนสุดของข่าว · เก็บที่ assets/news', width: 1600 },
    { key: '0', label: 'ภาพประกอบ 1', note: 'ภาพเล็กท้ายข่าว · เก็บที่ assets/news', width: 900 },
    { key: '1', label: 'ภาพประกอบ 2', note: 'ภาพเล็กท้ายข่าว · เก็บที่ assets/news', width: 900 },
    { key: '2', label: 'ภาพประกอบ 3', note: 'ภาพเล็กท้ายข่าว · เก็บที่ assets/news', width: 900 }
  ];

  function readNews() {
    if (window.PPCNews) return window.PPCNews.read(collection);
    return [];
  }

  function writeNews(list) {
    if (window.PPCNews) return window.PPCNews.write(collection, list);
    return false;
  }

  function todayThai() {
    return window.PPCNews ? window.PPCNews.thaiDate() : '';
  }

  function newsIdFor(list) {
    if (window.PPCNews) return window.PPCNews.nextId(collection, list);
    return list.length + 5;
  }

  function collWord() {
    return collection === 'awards' ? 'ผลงาน' : 'ข่าว';
  }

  function collConf() {
    if (window.PPCNews) return window.PPCNews.conf(collection);
    return {
      file: collection === 'awards' ? 'awards.json' : 'news.json',
      page: collection === 'awards' ? 'achievements.html' : 'news.html'
    };
  }

  /* เปลี่ยนชื่อหัวข้อ ปุ่ม และข้อความตามชนิดรายการที่เลือก */
  function updateNewsLabels() {
    var word = collWord();
    var conf = collConf();

    if (newsManagerTitle) newsManagerTitle.textContent = 'เพิ่ม' + word + 'ใหม่';
    if (newsListTitle) newsListTitle.textContent = word + 'ที่เพิ่มเอง';

    if (newsHint) {
      newsHint.textContent = collection === 'awards'
        ? 'ผลงานที่เพิ่มที่นี่จะขึ้นในส่วน “ผลงานและความภูมิใจ” ของหน้าแรก และขึ้นในรายการ “ผลงานอื่นๆ ที่น่าสนใจ” ของหน้า achievements.html ทันที ไม่ต้องแก้ไฟล์เว็บ'
        : 'ข่าวที่เพิ่มที่นี่จะขึ้นบนหน้าแรก และขึ้นในรายการ “ข่าวอื่นๆ ที่น่าสนใจ” ของหน้า news.html ทันที ไม่ต้องแก้ไฟล์เว็บ';
    }

    if (newsPublishNote) {
      newsPublishNote.textContent = 'กด “ดาวน์โหลด ' + conf.file + '” แล้วอัปโหลดไฟล์ทับ ' + conf.file +
        ' เดิมบนเซิร์ฟเวอร์ (โฟลเดอร์เดียวกับ index.html)';
    }

    if (newsSaveBtn) newsSaveBtn.textContent = newsEditing === null ? 'เพิ่ม' + word : 'บันทึกการแก้ไข';
    if (newsStateText && newsEditing === null) newsStateText.textContent = 'โหมดเพิ่ม' + word + 'ใหม่';

    Array.prototype.forEach.call(newsTabs, function (tab) {
      var on = tab.getAttribute('data-collection-tab') === collection;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function setCollection(name) {
    if (name !== 'awards') name = 'news';
    if (name === collection) {
      updateNewsLabels();
      return;
    }

    collection = name;
    publishedCount = null;
    newsImages = { hero: '', gallery: ['', '', ''] };
    newsEditing = null;

    newsInput.title.value = '';
    newsInput.tag.value = '';
    newsInput.date.value = todayThai();
    newsInput.views.value = '';
    newsInput.excerpt.value = '';
    newsInput.body.value = '';

    updateNewsLabels();
    syncNewsSlots();
    renderNewsList();
    setNewsStatus();
    mergePublished();
  }

  function slotValue(key) {
    return key === 'hero' ? newsImages.hero : newsImages.gallery[Number(key)];
  }

  function buildNewsSlots() {
    newsSlotsBox.innerHTML = '';

    NEWS_SLOTS.forEach(function (slot) {
      var row = document.createElement('div');
      row.className = 'img-row';

      var thumb = document.createElement('img');
      thumb.className = 'thumb';
      thumb.alt = '';
      thumb.setAttribute('data-slot-thumb', slot.key);

      var info = document.createElement('div');
      info.className = 'info';
      var name = document.createElement('b');
      name.textContent = slot.label;
      var note = document.createElement('span');
      note.textContent = slot.note;
      info.appendChild(name);
      info.appendChild(note);

      var pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'btn btn-dark btn-xs';
      pick.textContent = 'เลือกภาพ';

      var clear = document.createElement('button');
      clear.type = 'button';
      clear.className = 'btn btn-light btn-xs';
      clear.textContent = 'ลบภาพ';
      clear.setAttribute('data-slot-clear', slot.key);

      var input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.hidden = true;

      pick.addEventListener('click', function () {
        input.value = '';
        input.click();
      });

      input.addEventListener('change', function () {
        var file = input.files && input.files[0];
        if (!file) return;

        compressImage(file, slot.width, function (url) {
          if (slot.key === 'hero') newsImages.hero = url;
          else newsImages.gallery[Number(slot.key)] = url;
          syncNewsSlots();
          toast('ใส่ภาพแล้ว — กด “เพิ่มข่าว” หรือ “บันทึกการแก้ไข”');
        });
      });

      clear.addEventListener('click', function () {
        if (slot.key === 'hero') newsImages.hero = '';
        else newsImages.gallery[Number(slot.key)] = '';
        syncNewsSlots();
      });

      row.appendChild(thumb);
      row.appendChild(info);
      row.appendChild(pick);
      row.appendChild(clear);
      row.appendChild(input);
      newsSlotsBox.appendChild(row);
    });

    syncNewsSlots();
  }

  function syncNewsSlots() {
    NEWS_SLOTS.forEach(function (slot) {
      var value = slotValue(slot.key);
      var thumb = newsSlotsBox.querySelector('[data-slot-thumb="' + slot.key + '"]');
      var clear = newsSlotsBox.querySelector('[data-slot-clear="' + slot.key + '"]');

      if (thumb) {
        if (value) {
          thumb.src = value;
          thumb.hidden = false;
        } else {
          thumb.removeAttribute('src');
          thumb.hidden = true;
        }
      }

      if (clear) clear.hidden = !value;
    });
  }

  function resetNewsForm() {
    newsEditing = null;
    newsImages = { hero: '', gallery: ['', '', ''] };

    newsInput.title.value = '';
    newsInput.tag.value = '';
    newsInput.date.value = todayThai();
    newsInput.views.value = '';
    newsInput.excerpt.value = '';
    newsInput.body.value = '';

    updateNewsLabels();
    syncNewsSlots();
  }

  function fillNewsForm(item) {
    newsEditing = Number(item.id);
    newsImages = { hero: item.hero || '', gallery: ['', '', ''] };
    (item.gallery || []).slice(0, 3).forEach(function (src, index) {
      newsImages.gallery[index] = src;
    });

    newsInput.title.value = item.title || '';
    newsInput.tag.value = item.tag || '';
    newsInput.date.value = item.date || todayThai();
    newsInput.views.value = item.views || '';
    newsInput.excerpt.value = item.excerpt || '';
    newsInput.body.value = (item.paragraphs || []).join('\n');

    newsStateText.textContent = 'กำลังแก้ไข' + collWord() + ': ' + (item.title || '');
    newsSaveBtn.textContent = 'บันทึกการแก้ไข';
    syncNewsSlots();

    if (newsManager) newsManager.open = true;
    if (newsManager) newsManager.scrollIntoView({ block: 'start', behavior: 'smooth' });
    newsInput.title.focus();
  }

  function saveNews() {
    var title = newsInput.title.value.trim();
    var word = collWord();
    if (!title) {
      toast('ใส่หัวเรื่อง' + word + 'ก่อน', true);
      newsInput.title.focus();
      return;
    }

    var list = readNews();
    var data = {
      tag: newsInput.tag.value.trim() || 'ข่าวสาร',
      date: newsInput.date.value.trim() || todayThai(),
      views: (newsInput.views.value.match(/\d+/) || ['0'])[0],
      title: title,
      excerpt: newsInput.excerpt.value.trim(),
      paragraphs: newsInput.body.value.replace(/\r\n/g, '\n').split(/\n+/).map(function (line) {
        return line.trim();
      }).filter(Boolean),
      hero: newsImages.hero,
      gallery: newsImages.gallery.filter(Boolean)
    };

    var message = '';

    if (newsEditing !== null) {
      list = list.map(function (item) {
        if (Number(item.id) !== newsEditing) return item;
        return { id: item.id, created: item.created, tag: data.tag, date: data.date, views: data.views, title: data.title, excerpt: data.excerpt, paragraphs: data.paragraphs, hero: data.hero, gallery: data.gallery };
      });
      message = 'บันทึกการแก้ไข' + word + 'แล้ว';
    } else {
      data.id = newsIdFor(list);
      data.created = Date.now();
      list.push(data);
      message = 'เพิ่ม' + word + 'แล้ว — หน้าแรกและหน้า ' + collConf().page + ' แสดงรายการนี้แล้ว';
    }

    if (!writeNews(list)) {
      toast('บันทึกไม่สำเร็จ: พื้นที่เก็บข้อมูลเต็ม ลองใช้รูปขนาดเล็กลง', true);
      return;
    }

    resetNewsForm();
    renderNewsList();
    setNewsStatus();
    reloadClickView();
    toast(message);
  }

  function deleteNews(id) {
    var item = readNews().filter(function (news) { return Number(news.id) === Number(id); })[0];
    if (!item) return;
    if (!window.confirm('ต้องการลบ' + collWord() + ' "' + (item.title || '') + '" หรือไม่?')) return;

    var list = readNews().filter(function (news) { return Number(news.id) !== Number(id); });
    if (!writeNews(list)) {
      toast('ลบไม่เร็จ: พื้นที่เก็บข้อมูลเต็ม', true);
      return;
    }

    if (newsEditing === Number(id)) resetNewsForm();
    renderNewsList();
    setNewsStatus();
    reloadClickView();
    toast('ลบ' + collWord() + 'แล้ว');
  }

  function renderNewsList() {
    var list = readNews();

    var word = collWord();
    newsListBox.innerHTML = '';
    newsListCount.textContent = list.length + ' ' + word;
    newsCount.textContent = list.length ? list.length + ' ' + word + 'ที่เพิ่มเอง' : 'ยังไม่มี' + word + 'ที่เพิ่มเอง';

    if (!list.length) {
      var empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'ยังไม่มี' + word + 'ที่เพิ่มเอง ' + word + ' 4 รายการเดิมยังแสดงตามปกติ';
      newsListBox.appendChild(empty);
      return;
    }

    list.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'news-item';

      var thumb = document.createElement('img');
      thumb.alt = '';
      thumb.src = item.hero || 'assets/news/news-placeholder.svg';

      var text = document.createElement('div');
      text.className = 'txt';
      var name = document.createElement('b');
      name.textContent = item.title || '(ไม่มีหัวข้อ)';
      var note = document.createElement('span');
      note.textContent = (item.tag || 'ข่าวสาร') + ' · ' + (item.date || '') + ' · เปิดที่ ' + collConf().page + '?id=' + item.id;
      text.appendChild(name);
      text.appendChild(note);

      var edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'btn btn-dark btn-xs';
      edit.textContent = 'แก้ไข';
      edit.addEventListener('click', function () { fillNewsForm(item); });

      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn btn-light btn-xs';
      remove.textContent = 'ลบ';
      remove.addEventListener('click', function () { deleteNews(item.id); });

      row.appendChild(thumb);
      row.appendChild(text);
      row.appendChild(edit);
      row.appendChild(remove);
      newsListBox.appendChild(row);
    });
  }

  var publishedCount = null;

  function setNewsStatus() {
    var state = document.getElementById('newsPublishState');
    if (!state) return;

    var local = readNews().length;
    var word = collWord();
    if (publishedCount === null) {
      state.textContent = 'ในเครื่องนี้มี ' + local + ' ' + word;
      return;
    }

    state.textContent = 'บนเซิร์ฟเวอร์ ' + publishedCount + ' ' + word + ' · ในเครื่องนี้ ' + local + ' ' + word;
  }

  /* ดึงข่าวที่เผยแพร่แล้วจาก news.json มารวมกับข่าวในเครื่องที่ยังไม่ได้อัปโหลด */
  function mergePublished() {
    if (!window.PPCNews || !window.PPCNews.fetchPublished) {
      setNewsStatus();
      return;
    }

    window.PPCNews.fetchPublished(collection).then(function (published) {
      publishedCount = published.length;

      var local = readNews();
      var publishedIds = published.map(function (item) { return Number(item.id); });
      var pending = local.filter(function (item) {
        return publishedIds.indexOf(Number(item.id)) === -1;
      });

      if (published.length || pending.length) {
        writeNews(published.concat(pending));
        renderNewsList();
      }

      setNewsStatus();
    });
  }

  /* ดาวน์โหลด news.json เพื่อนำไปอัปโหลดบนเซิร์ฟเวอร์ */
  function downloadNewsFile() {
    var list = readNews();
    var file = collConf().file;
    var blob = new Blob([JSON.stringify(list, null, 2) + '\n'], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');

    link.href = url;
    link.download = file;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    toast('ดาวน์โหลด ' + file + ' แล้ว — อัปโหลดทับไฟล์เดิมบนเซิร์ฟเวอร์');
  }

  function reloadClickView() {
    var src = editorFrame.getAttribute('src') || '';
    if (src.indexOf('/news.html') === 0) editorFrame.setAttribute('src', '/news.html?edit=1&v=' + Date.now());
    else if (src.indexOf('/achievements.html') === 0) editorFrame.setAttribute('src', '/achievements.html?edit=1&v=' + Date.now());
    else if (src.indexOf('/index.html') === 0) editorFrame.setAttribute('src', '/index.html?edit=1&v=' + Date.now());
  }

  if (newsSlotsBox) {
    Array.prototype.forEach.call(newsTabs, function (tab) {
      tab.addEventListener('click', function () { setCollection(tab.getAttribute('data-collection-tab')); });
    });

    buildNewsSlots();
    resetNewsForm();
    renderNewsList();
    updateNewsLabels();

    newsSaveBtn.addEventListener('click', saveNews);
    newsClearBtn.addEventListener('click', resetNewsForm);

    var newsPublishBtn = document.getElementById('newsPublishBtn');
    if (newsPublishBtn) newsPublishBtn.addEventListener('click', downloadNewsFile);

    mergePublished();
  }

  /* ---------- ประกาศและเอกสาร (PDF) ---------- */
  var docManager = document.getElementById('docManager');

  if (docManager && window.PPCDocs) {
    var docTitle = document.getElementById('docTitle');
    var docTagInput = document.getElementById('docTag');
    var docDateInput = document.getElementById('docDate');
    var docLinkInput = document.getElementById('docLink');
    var docFileInput = document.getElementById('docFileInput');
    var docFilePick = document.getElementById('docFilePick');
    var docFileClear = document.getElementById('docFileClear');
    var docFileState = document.getElementById('docFileState');
    var docStateText = document.getElementById('docState');
    var docSaveBtn = document.getElementById('docSaveBtn');
    var docClearBtn = document.getElementById('docClearBtn');
    var docPublishBtn = document.getElementById('docPublishBtn');
    var docPublishState = document.getElementById('docPublishState');
    var docListBox = document.getElementById('docList');
    var docListCount = document.getElementById('docListCount');
    var docCount = document.getElementById('docCount');
    var docTabs = document.querySelectorAll('[data-doc-group]');

    var DOC_GROUPS = window.PPCDocs.GROUPS;
    var DOC_MAX_SIZE = 3 * 1024 * 1024;
    var docGroupName = 'notices';
    var docEditing = null;
    var docFileData = '';
    var docPublishedCount = null;

    function docList() { return window.PPCDocs.read(docGroupName); }
    function docSaveList(list) { return window.PPCDocs.write(docGroupName, list); }
    function docToday() { return window.PPCDocs.thaiDate(); }

    function syncDocFile() {
      if (docFileData) {
        docFileState.textContent = 'เลือกไฟล์ PDF แล้ว (' + Math.max(1, Math.round(docFileData.length * 0.75 / 1024)) + ' KB)';
        docFileClear.hidden = false;
      } else {
        docFileState.textContent = 'ยังไม่ได้เลือกไฟล์';
        docFileClear.hidden = true;
      }
    }

    function updateDocTabs() {
      Array.prototype.forEach.call(docTabs, function (tab) {
        var on = tab.getAttribute('data-doc-group') === docGroupName;
        tab.classList.toggle('is-active', on);
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }

    function resetDocForm() {
      docEditing = null;
      docFileData = '';
      docTitle.value = '';
      docTagInput.value = '';
      docDateInput.value = docToday();
      docLinkInput.value = '';
      docStateText.textContent = 'โหมดเพิ่มรายการใหม่';
      docSaveBtn.textContent = 'เพิ่มรายการ';
      syncDocFile();
    }

    function fillDocForm(item) {
      docEditing = Number(item.id);
      docFileData = item.file && item.file.indexOf('data:') === 0 ? item.file : '';
      docTitle.value = item.title || '';
      docTagInput.value = item.tag || '';
      docDateInput.value = item.date || docToday();
      docLinkInput.value = item.file && item.file.indexOf('data:') !== 0 ? item.file : '';
      docStateText.textContent = 'กำลังแก้ไข: ' + (item.title || '');
      docSaveBtn.textContent = 'บันทึกการแก้ไข';
      syncDocFile();
      docManager.open = true;
      docManager.scrollIntoView({ block: 'start', behavior: 'smooth' });
      docTitle.focus();
    }

    function saveDoc() {
      var title = docTitle.value.trim();
      var link = docLinkInput.value.trim();

      if (!title) {
        toast('ใส่หัวเรื่องก่อน', true);
        docTitle.focus();
        return;
      }

      if (!docFileData && !link) {
        toast('เลือกไฟล์ PDF หรือใส่ลิงก์เอกสารก่อน', true);
        return;
      }

      var list = docList();
      var data = {
        tag: docTagInput.value.trim() || 'ประกาศ',
        date: docDateInput.value.trim() || docToday(),
        title: title,
        file: docFileData || link
      };
      var message = '';

      if (docEditing !== null) {
        list = list.map(function (item) {
          if (Number(item.id) !== docEditing) return item;
          return { id: item.id, tag: data.tag, date: data.date, title: data.title, file: data.file };
        });
        message = 'บันทึกการแก้ไขแล้ว';
      } else {
        data.id = window.PPCDocs.nextId(docGroupName);
        list.unshift(data);
        message = 'เพิ่มรายการแล้ว — หน้าแรกแสดงรายการนี้แล้ว';
      }

      if (!docSaveList(list)) {
        toast('บันทึกไม่สำเร็จ: พื้นที่เก็บข้อมูลเต็ม ลองใช้ไฟล์ PDF ที่เล็กกว่านี้', true);
        return;
      }

      resetDocForm();
      renderDocList();
      setDocStatus();
      reloadClickView();
      toast(message);
    }

    function deleteDoc(id) {
      var item = docList().filter(function (doc) { return Number(doc.id) === Number(id); })[0];
      if (!item) return;
      if (!window.confirm('ต้องการลบรายการ "' + (item.title || '') + '" หรือไม่?')) return;

      var list = docList().filter(function (doc) { return Number(doc.id) !== Number(id); });
      if (!docSaveList(list)) {
        toast('ลบไม่สำเร็จ: พื้นที่เก็บข้อมูลเต็ม', true);
        return;
      }

      if (docEditing === Number(id)) resetDocForm();
      renderDocList();
      setDocStatus();
      reloadClickView();
      toast('ลบรายการแล้ว');
    }

    function renderDocList() {
      var list = docList();
      docListBox.innerHTML = '';
      docListCount.textContent = list.length + ' รายการ';
      docCount.textContent = (window.PPCDocs.read('notices').length + window.PPCDocs.read('teaching').length) + ' รายการ';

      if (!list.length) {
        var empty = document.createElement('p');
        empty.className = 'empty';
        empty.textContent = 'ยังไม่มีรายการในชุดนี้';
        docListBox.appendChild(empty);
        return;
      }

      list.forEach(function (item) {
        var row = document.createElement('div');
        row.className = 'news-item';

        var text = document.createElement('div');
        text.className = 'txt';
        var name = document.createElement('b');
        name.textContent = item.title || '(ไม่มีหัวเรื่อง)';
        var note = document.createElement('span');
        note.textContent = (item.tag || '') + ' · ' + (item.date || '') + ' · ' +
          (item.file && item.file.indexOf('data:') === 0 ? 'ไฟล์ PDF ที่อัปโหลด' : 'ลิงก์เอกสาร');
        text.appendChild(name);
        text.appendChild(note);

        var edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'btn btn-dark btn-xs';
        edit.textContent = 'แก้ไข';
        edit.addEventListener('click', function () { fillDocForm(item); });

        var remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'btn btn-light btn-xs';
        remove.textContent = 'ลบ';
        remove.addEventListener('click', function () { deleteDoc(item.id); });

        row.appendChild(text);
        row.appendChild(edit);
        row.appendChild(remove);
        docListBox.appendChild(row);
      });
    }

    function setDocStatus() {
      var total = window.PPCDocs.read('notices').length + window.PPCDocs.read('teaching').length;
      docPublishState.textContent = docPublishedCount === null
        ? 'ในเครื่องนี้มี ' + total + ' รายการ'
        : 'บนเซิร์ฟเวอร์ ' + docPublishedCount + ' รายการ · ในเครื่องนี้ ' + total + ' รายการ';
    }

    function downloadDocFile() {
      var data = {
        notices: window.PPCDocs.read('notices'),
        teaching: window.PPCDocs.read('teaching')
      };
      var blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');

      link.href = url;
      link.download = window.PPCDocs.FILE;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      toast('ดาวน์โหลด ' + window.PPCDocs.FILE + ' แล้ว — อัปโหลดทับไฟล์เดิมบนเซิร์ฟเวอร์');
    }

    /* รวมรายการที่เผยแพร่แล้วจาก documents.json กับรายการในเครื่อง */
    function mergeDocPublished() {
      window.PPCDocs.fetchPublished().then(function (data) {
        if (!data) {
          setDocStatus();
          return;
        }

        var total = 0;

        ['notices', 'teaching'].forEach(function (group) {
          var published = Array.isArray(data[group]) ? data[group] : [];
          total += published.length;
          if (!published.length) return;

          var ids = published.map(function (item) { return Number(item.id); });
          var pending = window.PPCDocs.read(group).filter(function (item) {
            return ids.indexOf(Number(item.id)) === -1;
          });
          window.PPCDocs.write(group, published.concat(pending));
        });

        docPublishedCount = total;
        renderDocList();
        setDocStatus();
      });
    }

    Array.prototype.forEach.call(docTabs, function (tab) {
      tab.addEventListener('click', function () {
        docGroupName = tab.getAttribute('data-doc-group') === 'teaching' ? 'teaching' : 'notices';
        resetDocForm();
        renderDocList();
        setDocStatus();
        updateDocTabs();
      });
    });

    docFilePick.addEventListener('click', function () {
      docFileInput.value = '';
      docFileInput.click();
    });

    docFileInput.addEventListener('change', function () {
      var file = docFileInput.files && docFileInput.files[0];
      if (!file) return;

      if (file.size > DOC_MAX_SIZE) {
        toast('ไฟล์ใหญ่เกิน 3 MB ลองย่อไฟล์ก่อน', true);
        return;
      }

      var reader = new FileReader();

      reader.onload = function () {
        docFileData = String(reader.result || '');
        syncDocFile();
        toast('เลือกไฟล์ PDF แล้ว — กด “เพิ่มรายการ” หรือ “บันทึกการแก้ไข”');
      };

      reader.onerror = function () {
        toast('อ่านไฟล์ไม่สำเร็จ', true);
      };

      reader.readAsDataURL(file);
    });

    docFileClear.addEventListener('click', function () {
      docFileData = '';
      syncDocFile();
    });

    docSaveBtn.addEventListener('click', saveDoc);
    docClearBtn.addEventListener('click', resetDocForm);
    docPublishBtn.addEventListener('click', downloadDocFile);

    resetDocForm();
    renderDocList();
    updateDocTabs();
    setDocStatus();
    mergeDocPublished();
  }

  /* ---------- วิดีโอ YouTube ---------- */
  var videoManager = document.getElementById('videoManager');

  if (videoManager && window.PPCVideos) {
    var videoTitleInput = document.getElementById('videoTitle');
    var videoDateInput = document.getElementById('videoDate');
    var videoThumbInput = document.getElementById('videoThumb');
    var videoLinkInput = document.getElementById('videoLink');
    var videoStateText = document.getElementById('videoState');
    var videoSaveBtn = document.getElementById('videoSaveBtn');
    var videoClearBtn = document.getElementById('videoClearBtn');
    var videoPublishBtn = document.getElementById('videoPublishBtn');
    var videoPublishState = document.getElementById('videoPublishState');
    var videoListBox = document.getElementById('videoList');
    var videoListCount = document.getElementById('videoListCount');
    var videoCount = document.getElementById('videoCount');

    var videoEditing = null;
    var videoPublishedCount = null;

    function resetVideoForm() {
      videoEditing = null;
      videoTitleInput.value = '';
      videoDateInput.value = window.PPCVideos.thaiDate();
      videoThumbInput.value = '';
      videoLinkInput.value = '';
      videoStateText.textContent = 'โหมดเพิ่มวิดีโอใหม่';
      videoSaveBtn.textContent = 'เพิ่มวิดีโอ';
    }

    function fillVideoForm(item) {
      videoEditing = Number(item.id);
      videoTitleInput.value = item.title || '';
      videoDateInput.value = item.date || window.PPCVideos.thaiDate();
      videoThumbInput.value = item.thumb || '';
      videoLinkInput.value = item.url || '';
      videoStateText.textContent = 'กำลังแก้ไข: ' + (item.title || '');
      videoSaveBtn.textContent = 'บันทึกการแก้ไข';
      videoManager.open = true;
      videoManager.scrollIntoView({ block: 'start', behavior: 'smooth' });
      videoTitleInput.focus();
    }

    function saveVideo() {
      var title = videoTitleInput.value.trim();
      var url = videoLinkInput.value.trim();

      if (!title) {
        toast('ใส่หัวเรื่องวิดีโอก่อน', true);
        videoTitleInput.focus();
        return;
      }

      if (!url) {
        toast('ใส่ลิงก์ YouTube ก่อน', true);
        videoLinkInput.focus();
        return;
      }

      var list = window.PPCVideos.read();
      var data = {
        title: title,
        date: videoDateInput.value.trim() || window.PPCVideos.thaiDate(),
        url: url,
        thumb: videoThumbInput.value.trim()
      };
      var message = '';

      if (videoEditing !== null) {
        list = list.map(function (item) {
          if (Number(item.id) !== videoEditing) return item;
          return { id: item.id, title: data.title, date: data.date, url: data.url, thumb: data.thumb };
        });
        message = 'บันทึกการแก้ไขแล้ว';
      } else {
        data.id = window.PPCVideos.nextId();
        list.push(data);
        message = 'เพิ่มวิดีโอแล้ว — หน้าแรกแสดงรายการนี้แล้ว';
      }

      if (!window.PPCVideos.write(list)) {
        toast('บันทึกไม่สำเร็จ: พื้นที่เก็บข้อมูลเต็ม', true);
        return;
      }

      resetVideoForm();
      renderVideoList();
      setVideoStatus();
      reloadClickView();
      toast(message);
    }

    function deleteVideo(id) {
      var list = window.PPCVideos.read();
      var item = list.filter(function (video) { return Number(video.id) === Number(id); })[0];
      if (!item) return;
      if (!window.confirm('ต้องการลบวิดีโอ "' + (item.title || '') + '" หรือไม่?')) return;

      if (!window.PPCVideos.write(list.filter(function (video) { return Number(video.id) !== Number(id); }))) {
        toast('ลบไม่สำเร็จ: พื้นที่เก็บข้อมูลเต็ม', true);
        return;
      }

      if (videoEditing === Number(id)) resetVideoForm();
      renderVideoList();
      setVideoStatus();
      reloadClickView();
      toast('ลบวิดีโอแล้ว');
    }

    function renderVideoList() {
      var list = window.PPCVideos.read();
      videoListBox.innerHTML = '';
      videoListCount.textContent = list.length + ' รายการ';
      videoCount.textContent = list.length ? list.length + ' รายการ' : 'ยังไม่มีรายการ';

      if (!list.length) {
        var empty = document.createElement('p');
        empty.className = 'empty';
        empty.textContent = 'ยังไม่มีวิดีโอ — รายการที่เขียนไว้ในหน้าเว็บยังแสดงตามปกติ';
        videoListBox.appendChild(empty);
        return;
      }

      list.forEach(function (item, index) {
        var row = document.createElement('div');
        row.className = 'news-item';

        var text = document.createElement('div');
        text.className = 'txt';
        var name = document.createElement('b');
        name.textContent = (index === 0 ? '[วิดีโอหลัก] ' : '') + (item.title || '(ไม่มีหัวเรื่อง)');
        var note = document.createElement('span');
        note.textContent = (item.date || '') + ' · ' +
          (window.PPCVideos.youtubeId(item.url) ? 'ลิงก์วิดีโอ YouTube' : 'ลิงก์ช่อง YouTube');
        text.appendChild(name);
        text.appendChild(note);

        var edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'btn btn-dark btn-xs';
        edit.textContent = 'แก้ไข';
        edit.addEventListener('click', function () { fillVideoForm(item); });

        var remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'btn btn-light btn-xs';
        remove.textContent = 'ลบ';
        remove.addEventListener('click', function () { deleteVideo(item.id); });

        row.appendChild(text);
        row.appendChild(edit);
        row.appendChild(remove);
        videoListBox.appendChild(row);
      });
    }

    function setVideoStatus() {
      var local = window.PPCVideos.read().length;
      videoPublishState.textContent = videoPublishedCount === null
        ? 'ในเครื่องนี้มี ' + local + ' รายการ'
        : 'บนเซิร์ฟเวอร์ ' + videoPublishedCount + ' รายการ · ในเครื่องนี้ ' + local + ' รายการ';
    }

    function downloadVideoFile() {
      var blob = new Blob([JSON.stringify(window.PPCVideos.read(), null, 2) + '\n'], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');

      link.href = url;
      link.download = window.PPCVideos.FILE;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      toast('ดาวน์โหลด ' + window.PPCVideos.FILE + ' แล้ว — อัปโหลดทับไฟล์เดิมบนเซิร์ฟเวอร์');
    }

    /* รวมรายการที่เผยแพร่แล้วจาก videos.json กับรายการในเครื่อง */
    function mergeVideoPublished() {
      window.PPCVideos.fetchPublished().then(function (published) {
        if (!published) {
          setVideoStatus();
          return;
        }

        var ids = published.map(function (item) { return Number(item.id); });
        var pending = window.PPCVideos.read().filter(function (item) {
          return ids.indexOf(Number(item.id)) === -1;
        });

        window.PPCVideos.write(published.concat(pending));
        videoPublishedCount = published.length;
        renderVideoList();
        setVideoStatus();
      });
    }

    videoSaveBtn.addEventListener('click', saveVideo);
    videoClearBtn.addEventListener('click', resetVideoForm);
    videoPublishBtn.addEventListener('click', downloadVideoFile);

    resetVideoForm();
    renderVideoList();
    setVideoStatus();
    mergeVideoPublished();
  }

  buildFormNav();

  window.addEventListener('resize', function () { centerNavTopic(false); });

  if (isLoggedIn()) showEditor();
  else showLogin();
})();
