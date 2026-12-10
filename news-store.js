/* รายการที่เจ้าหน้าที่เพิ่มเองจากหน้า admin.html
   ใช้ได้ 2 ชุด: ข่าวสารฝ่ายวิชาการ (news) และผลงานและความภูมิใจ (awards)

   - ผู้เข้าชมทั่วไปอ่านจากไฟล์ JSON บนเซิร์ฟเวอร์ (news.json / awards.json) เก็บถาวร ใครเปิดเว็บก็เห็น
   - โหมดแก้ไข (?edit=1) และโหมดฟอร์ม (?form=1) ของหน้า admin อ่านจาก localStorage เพื่อดูตัวอย่างก่อนเผยแพร่
   - รายการ 4 รายการแรกของแต่ละชุดยังอยู่ในไฟล์ HTML ตามเดิม */
(function () {
  'use strict';

  var COLLECTIONS = {
    news: { key: 'ppc-news', file: 'news.json', page: 'news.html', base: 4, tag: 'ข่าวสาร', idPrefix: 'news-' },
    awards: { key: 'ppc-awards', file: 'awards.json', page: 'achievements.html', base: 4, tag: 'รางวัล', idPrefix: 'award-' }
  };
  var MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  function conf(name) {
    return COLLECTIONS[name] || COLLECTIONS.news;
  }

  /* ชื่อชุดของหน้านี้: ประกาศไว้ที่ <body data-collection="awards"> */
  function pageCollection() {
    var name = document.body ? document.body.getAttribute('data-collection') : '';
    return COLLECTIONS[name] ? name : 'news';
  }

  function read(name) {
    if (typeof name !== 'string') name = 'news';

    try {
      var list = JSON.parse(window.localStorage.getItem(conf(name).key) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function write(name, list) {
    if (typeof name !== 'string') {
      list = name;
      name = 'news';
    }

    try {
      window.localStorage.setItem(conf(name).key, JSON.stringify(list));
      return true;
    } catch (error) {
      return false;
    }
  }

  /* อ่านรายการที่เผยแพร่บนเซิร์ฟเวอร์ */
  function fetchPublished(name) {
    if (typeof name !== 'string') name = 'news';
    if (!window.fetch) return Promise.resolve([]);

    return window.fetch(conf(name).file + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (response) {
        return response.ok ? response.json() : [];
      })
      .then(function (data) {
        return Array.isArray(data) ? data : [];
      })
      .catch(function () {
        return [];
      });
  }

  function thaiDate(date) {
    var d = date || new Date();
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + (d.getFullYear() + 543);
  }

  function nextId(name, list) {
    if (typeof name !== 'string') {
      list = name;
      name = 'news';
    }

    var max = conf(name).base;
    (list || []).forEach(function (item) {
      if (Number(item.id) > max) max = Number(item.id);
    });
    return max + 1;
  }

  function heroOf(item) {
    return item.hero || 'assets/news/news-placeholder.svg';
  }

  function gap(item) {
    if (item.excerpt) return item.excerpt;
    if (item.paragraphs && item.paragraphs.length) return item.paragraphs[0];
    return '';
  }

  function detailLink(name, id) {
    return conf(name).page + '?id=' + id;
  }

  /* การ์ดในหน้าแรก */
  function buildCard(item, name) {
    var article = document.createElement('article');
    article.className = 'news-card';
    article.setAttribute('data-ppc-added', '1');
    article.setAttribute('data-news-id', String(item.id));

    var link = document.createElement('a');
    link.className = 'news-thumb';
    link.href = detailLink(name, item.id);

    var image = document.createElement('img');
    image.src = heroOf(item);
    image.alt = item.title || '';
    image.loading = 'lazy';
    link.appendChild(image);

    var box = document.createElement('div');
    box.className = 'p-4';

    var tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = item.tag || conf(name).tag;

    var heading = document.createElement('h3');
    var titleLink = document.createElement('a');
    titleLink.href = detailLink(name, item.id);
    titleLink.textContent = item.title || '';
    heading.appendChild(titleLink);

    var text = document.createElement('p');
    text.textContent = gap(item);

    var meta = document.createElement('div');
    meta.className = 'meta';
    meta.appendChild(document.createTextNode('▢ ' + (item.date || '')));
    var views = document.createElement('span');
    views.textContent = '◉ ' + (item.views || '0');
    meta.appendChild(views);

    box.appendChild(tag);
    box.appendChild(heading);
    box.appendChild(text);
    box.appendChild(meta);

    article.appendChild(link);
    article.appendChild(box);
    return article;
  }

  /* หน้ารายละเอียด */
  function buildArticle(item, name) {
    var article = document.createElement('article');
    article.className = 'news-detail';
    article.id = conf(name).idPrefix + item.id;
    article.setAttribute('data-news', String(item.id));
    article.setAttribute('data-ppc-added', '1');

    var figure = document.createElement('figure');
    figure.className = 'news-hero';
    var hero = document.createElement('img');
    hero.src = heroOf(item);
    hero.alt = item.title || '';
    figure.appendChild(hero);

    var rule = document.createElement('hr');
    rule.className = 'news-rule';

    var meta = document.createElement('div');
    meta.className = 'news-meta';
    var tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = item.tag || conf(name).tag;
    var date = document.createElement('span');
    date.className = 'news-date';
    date.textContent = '▢ ' + (item.date || '');
    var views = document.createElement('span');
    views.className = 'news-views';
    views.textContent = '◉ ' + (item.views || '0') + ' ครั้ง';
    meta.appendChild(tag);
    meta.appendChild(date);
    meta.appendChild(views);

    var title = document.createElement('h1');
    title.className = 'news-title';
    title.textContent = item.title || '';

    var body = document.createElement('div');
    body.className = 'news-body';
    (item.paragraphs || []).forEach(function (paragraph) {
      var p = document.createElement('p');
      p.textContent = paragraph;
      body.appendChild(p);
    });

    article.appendChild(figure);
    article.appendChild(rule);
    article.appendChild(meta);
    article.appendChild(title);
    article.appendChild(body);

    if (item.gallery && item.gallery.length) {
      var gallery = document.createElement('div');
      gallery.className = 'news-gallery';
      item.gallery.forEach(function (src) {
        var image = document.createElement('img');
        image.src = src;
        image.alt = item.title || '';
        image.loading = 'lazy';
        gallery.appendChild(image);
      });
      article.appendChild(gallery);
    }

    return article;
  }

  function clearOld(container) {
    Array.prototype.forEach.call(container.querySelectorAll('[data-ppc-added]'), function (node) {
      node.remove();
    });
  }

  function renderAll(map) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-news-track]'), function (track) {
      var name = COLLECTIONS[track.getAttribute('data-collection')] ? track.getAttribute('data-collection') : 'news';
      var list = map ? (map[name] || []) : read(name);

      clearOld(track);
      list.forEach(function (item) {
        track.appendChild(buildCard(item, name));
      });
    });

    var main = document.querySelector('.news-main');
    if (main) {
      var name = pageCollection();
      var list = map ? (map[name] || []) : read(name);

      clearOld(main);
      list.forEach(function (item) {
        main.appendChild(buildArticle(item, name));
      });
    }
  }

  function isPreview() {
    var params = new URLSearchParams(window.location.search);
    return params.get('edit') === '1' || params.get('form') === '1';
  }

  /* ชุดข้อมูลที่หน้านี้ต้องใช้: ทุกแถวการ์ด + หน้าปัจจุบัน */
  function neededCollections() {
    var names = [];

    Array.prototype.forEach.call(document.querySelectorAll('[data-news-track]'), function (track) {
      var name = track.getAttribute('data-collection');
      if (COLLECTIONS[name] && names.indexOf(name) === -1) names.push(name);
    });

    if (document.querySelector('.news-main')) {
      var page = pageCollection();
      if (names.indexOf(page) === -1) names.push(page);
    }

    return names;
  }

  var ready;

  if (isPreview()) {
    renderAll(null);
    ready = Promise.resolve();
  } else {
    var names = neededCollections();

    ready = Promise.all(names.map(fetchPublished)).then(function (lists) {
      var map = {};
      names.forEach(function (name, index) { map[name] = lists[index]; });
      renderAll(map);
    });
  }

  /* บอกหน้าอื่นว่าวาดรายการเสร็จแล้ว (หน้า news.html และ achievements.html ใช้สร้างรายการด้านข้าง) */
  ready.then(function () {
    document.dispatchEvent(new CustomEvent('ppc-news-rendered'));
    window.dispatchEvent(new Event('resize'));
  });

  window.PPCNews = {
    COLLECTIONS: COLLECTIONS,
    conf: conf,
    read: read,
    write: write,
    fetchPublished: fetchPublished,
    nextId: nextId,
    thaiDate: thaiDate,
    ready: ready
  };
})();
