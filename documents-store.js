/* ประกาศและเอกสาร (PDF) ที่เจ้าหน้าที่เพิ่ม/แก้/ลบเองได้
   - ผู้เข้าชมทั่วไปอ่านรายการจาก documents.json บนเซิร์ฟเวอร์
   - โหมดแก้ไข (?edit=1, ?form=1) และหน้า admin อ่านจาก localStorage เพื่อดูตัวอย่างก่อนเผยแพร่
   - ไฟล์ PDF ที่อัปโหลดถูกเก็บเป็น data URL ในรายการ หรือใช้ลิงก์ภายนอกก็ได้ */
(function () {
  'use strict';

  var FILE = 'documents.json';
  var STORE_KEY = 'ppc-documents';
  var MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  var GROUPS = {
    notices: { label: 'ประกาศและข่าวสารวิชาการ', icon: '▤' },
    teaching: { label: 'ข้อมูลการจัดการเรียนการสอน', icon: '▧' }
  };

  var CATEGORY_URL = 'https://ppc.ac.th/category/%e0%b8%84%e0%b8%b3%e0%b8%aa%e0%b8%b1%e0%b9%88%e0%b8%87-%e0%b8%9b%e0%b8%a3%e0%b8%b0%e0%b8%81%e0%b8%b2%e0%b8%a8%e0%b8%88%e0%b8%b2%e0%b8%81%e0%b8%a7%e0%b8%b4%e0%b8%97%e0%b8%a2%e0%b8%b2%e0%b8%a5%e0%b8%b1/';

  /* รายการสำรอง: ใช้เมื่อโหลด documents.json ไม่สำเร็จ หน้าแรกจะไม่ว่าง */
  var FALLBACK = {
    notices: [
      { id: 1, tag: 'สมัครงาน', date: '26 พ.ย. 2569', title: 'รับสมัครบุคคลเพื่อสอบคัดเลือกเป็นลูกจ้างชั่วคราว', file: CATEGORY_URL },
      { id: 2, tag: 'ประกาศ', date: '26 พ.ย. 2569', title: 'แจ้งกำหนดการรับแบบแจ้งความประสงค์และลงทะเบียนภาคเรียน', file: CATEGORY_URL },
      { id: 3, tag: 'คำสั่ง', date: '16 พ.ย. 2569', title: 'แต่งตั้งคณะกรรมการดำเนินงานกิจกรรมของวิทยาลัย', file: CATEGORY_URL },
      { id: 4, tag: 'ประกาศ', date: '5 พ.ย. 2569', title: 'กำหนดการประกันอุบัติเหตุนักเรียน นักศึกษา ประจำปีการศึกษา', file: CATEGORY_URL }
    ],
    teaching: [
      { id: 1, tag: 'สรุปผลจัดซื้อจัดจ้าง', date: '24 พ.ย. 2569', title: 'ประกาศราคาซื้อครุภัณฑ์ห้องปฏิบัติการเรียนรู้กราฟิก', file: CATEGORY_URL },
      { id: 2, tag: 'ประกาศ', date: '16 พ.ย. 2569', title: 'ประกาศประชาพิจารณ์ร่างขอบเขตงานและเอกสารประกวดราคา', file: CATEGORY_URL },
      { id: 3, tag: 'สรุปผลจัดซื้อจัดจ้าง', date: '13 พ.ย. 2569', title: 'ประกาศเผยแพร่ราคากลางการจัดซื้อครุภัณฑ์ประจำปี', file: CATEGORY_URL },
      { id: 4, tag: 'ประกาศ', date: '22 ก.ย. 2569', title: 'ประกาศผู้ชนะการเสนอราคาจัดซื้อวัสดุเพื่อการเรียนการสอน', file: CATEGORY_URL }
    ]
  };

  function readAll() {
    try {
      var data = JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch (error) {
      return {};
    }
  }

  function writeAll(data) {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(data || {}));
      return true;
    } catch (error) {
      return false;
    }
  }

  function read(group) {
    var name = GROUPS[group] ? group : 'notices';
    var list = readAll()[name];
    return Array.isArray(list) ? list : [];
  }

  function write(group, list) {
    var name = GROUPS[group] ? group : 'notices';
    var data = readAll();
    data[name] = Array.isArray(list) ? list : [];
    return writeAll(data);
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
        return data && typeof data === 'object' ? data : null;
      })
      .catch(function () {
        return null;
      });
  }

  function nextId(group) {
    var max = 0;
    read(group).forEach(function (item) {
      if (Number(item.id) > max) max = Number(item.id);
    });
    return max + 1;
  }

  function thaiDate(date) {
    var d = date || new Date();
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + (d.getFullYear() + 543);
  }

  /* ไฟล์ PDF ที่เก็บเป็น data URL เปิดในแท็บใหม่ตรง ๆ ไม่ได้ ต้องแปลงเป็น blob ก่อน */
  function toBlobUrl(dataUrl) {
    var comma = dataUrl.indexOf(',');
    if (comma < 0) return '';

    var meta = dataUrl.slice(0, comma);
    var body = dataUrl.slice(comma + 1);
    var type = (meta.match(/data:([^;]+)/) || ['', 'application/octet-stream'])[1];
    var binary = /;base64/i.test(meta) ? window.atob(body) : window.decodeURIComponent(body);
    var bytes = new Uint8Array(binary.length);

    for (var i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }

    return URL.createObjectURL(new Blob([bytes], { type: type }));
  }

  function buildItem(item, group) {
    var link = document.createElement('a');
    link.href = item.file || '#';
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.setAttribute('data-tab', item.tag || '');
    link.setAttribute('data-doc-item', '1');
    link.setAttribute('data-ppc-added', '1');

    var icon = document.createElement('span');
    icon.className = 'file-icon';
    icon.textContent = GROUPS[group].icon;

    var box = document.createElement('span');
    var small = document.createElement('small');
    small.textContent = (item.tag || '') + ' · ' + (item.date || '');
    var strong = document.createElement('strong');
    strong.textContent = item.title || '';
    box.appendChild(small);
    box.appendChild(strong);

    var arrow = document.createElement('b');
    arrow.textContent = '↓';

    link.appendChild(icon);
    link.appendChild(box);
    link.appendChild(arrow);

    /* ไฟล์ที่อัปโหลด: ก่อนคลิกให้เปลี่ยนที่อยู่เป็น blob เพื่อให้เบราว์เซอร์เปิดเองในแท็บใหม่ */
    if (item.file && item.file.indexOf('data:') === 0) {
      var prepared = false;

      var prepare = function () {
        if (prepared) return;
        prepared = true;
        var url = toBlobUrl(item.file);
        if (url) link.href = url;
        else prepared = false;
      };

      link.addEventListener('pointerdown', prepare);
      link.addEventListener('focus', prepare);
      link.addEventListener('mouseenter', prepare);
    }

    return link;
  }

  function noticeNote(text) {
    var note = document.createElement('p');
    note.className = 'notice-note';
    note.setAttribute('data-doc-note', '1');
    note.textContent = text;
    return note;
  }

  function render(map, failed) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-doc-list]'), function (container) {
      var group = container.getAttribute('data-doc-list');
      if (!GROUPS[group]) group = 'notices';

      var list;
      if (failed) list = FALLBACK[group];
      else if (map && Array.isArray(map[group])) list = map[group];
      else list = read(group);

      Array.prototype.forEach.call(container.querySelectorAll('[data-doc-item], [data-doc-note]'), function (node) {
        node.remove();
      });

      if (failed) {
        container.appendChild(noticeNote('โหลดรายการล่าสุดไม่ได้ จึงแสดงรายการสำรอง ถ้าต้องการข้อมูลใหม่ โปรดลองอีกครั้งภายหลัง'));
      }

      list.forEach(function (item) {
        container.appendChild(buildItem(item, group));
      });

      if (!list.length) {
        container.appendChild(noticeNote('ยังไม่มีรายการในชุดนี้'));
      }
    });
  }

  function isPreview() {
    var params = new URLSearchParams(window.location.search);
    return params.get('edit') === '1' || params.get('form') === '1';
  }

  var ready;

  if (isPreview()) {
    render(null, false);
    ready = Promise.resolve();
  } else {
    ready = fetchPublished().then(function (data) {
      render(data, data === null);
    });
  }

  ready.then(function () {
    document.dispatchEvent(new CustomEvent('ppc-docs-rendered'));
  });

  window.PPCDocs = {
    FILE: FILE,
    GROUPS: GROUPS,
    readAll: readAll,
    writeAll: writeAll,
    read: read,
    write: write,
    fetchPublished: fetchPublished,
    nextId: nextId,
    thaiDate: thaiDate,
    render: render,
    ready: ready
  };
})();
