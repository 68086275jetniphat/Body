/* ==========================================================================
   Body Scent — script.js (shared across all pages)
   --------------------------------------------------------------------------
   Each feature runs only if its elements exist on the current page,
   so this one file can be included on every page.

   1. product.html  →  #filter-bar, #product-list
   2. order.html    →  #orderForm, #customerName, #contact, #items, #total, #note
   3. admin.html    →  #ordersTable tbody
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     Config
     ------------------------------------------------------------------------ */
  var PRODUCTS_URL = "products.json";
  var ORDER_PAGE = "order.html";
  var THANKYOU_PAGE = "thankyou.html";

  var APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbyJAUgzF4pWnXRk9KfaPQLGfgnazIXERN8P85P_9vEEaSv1wStmdSyfleFh4F-uEUxf/exec";

  var SHEET_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTGLldWFXCdJ9IgORYoN74b9HJHx4hYGvMU6PzRfeYLbn7zZxtp8MrfMAfkboQH_NKp09VV7PmM8ZKM/pub?gid=1872748526&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  var TYPE_LABELS = {
    spray: "น้ำหอมฉีดตัว",
    rollon: "โรลออน"
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function validMood(value) {
    return MOODS.some(function (m) {
      return m.key === value;
    });
  }

  function moodLabel(key) {
    var found = MOODS.filter(function (m) {
      return m.key === key;
    })[0];
    return found ? found.label : key;
  }

  function formatPrice(n) {
    return Number(n).toLocaleString("th-TH") + " บาท";
  }

  function buildOrderUrl(product) {
    // encodeURIComponent keeps Thai text and spaces safe inside the URL
    return (
      ORDER_PAGE +
      "?item=" + encodeURIComponent(product.name) +
      "&price=" + encodeURIComponent(product.price)
    );
  }

  /* ========================================================================
     1. PRODUCT PAGE — cards + mood filter
     ======================================================================== */
  function initProductPage() {
    var list = $("product-list");
    var filterBar = $("filter-bar");
    if (!list) return;

    var products = [];
    var currentMood = "all";

    function createCard(p) {
      var card = el("article", "product-card");
      card.setAttribute("data-mood", p.mood);

      // Image
      var thumb = el("div", "thumb");
      var img = document.createElement("img");
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      img.addEventListener("error", function () {
        img.style.visibility = "hidden"; // keep the cream placeholder box
      });
      thumb.appendChild(img);

      // Mood dot + mood / type label
      var meta = el("div", "meta");
      meta.appendChild(el("span", "mood-dot"));
      meta.appendChild(
        el("span", null, moodLabel(p.mood) + " · " + (TYPE_LABELS[p.type] || p.type))
      );

      // Name, size (roll-on has none), price
      var title = el("h3", null, p.name);
      var size = p.size ? el("p", "desc", "ขนาด " + p.size) : null;
      var price = el("div", "price", formatPrice(p.price));

      // Order button
      var btn = el("a", "btn btn-block", "สั่งซื้อ");
      btn.href = buildOrderUrl(p);

      card.appendChild(thumb);
      card.appendChild(meta);
      card.appendChild(title);
      if (size) card.appendChild(size);
      card.appendChild(price);
      card.appendChild(btn);
      return card;
    }

    function render() {
      list.innerHTML = "";

      var shown = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      if (shown.length === 0) {
        list.appendChild(el("p", "text-center", "ยังไม่มีสินค้าในหมวดนี้"));
        return;
      }

      var frag = document.createDocumentFragment();
      shown.forEach(function (p) {
        frag.appendChild(createCard(p));
      });
      list.appendChild(frag);
    }

    function updateFilterButtons() {
      if (!filterBar) return;
      var buttons = filterBar.querySelectorAll(".filter-btn");
      Array.prototype.forEach.call(buttons, function (b) {
        var active = b.getAttribute("data-mood") === currentMood;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    // Keep ?mood=xxx in the address bar so the filtered page can be shared
    function syncUrl() {
      if (!window.history || !window.history.replaceState) return;
      var url = new URL(window.location.href);
      if (currentMood === "all") {
        url.searchParams.delete("mood");
      } else {
        url.searchParams.set("mood", currentMood);
      }
      window.history.replaceState(null, "", url.toString());
    }

    function setMood(mood) {
      currentMood = validMood(mood) ? mood : "all";
      updateFilterButtons();
      render();
      syncUrl();
    }

    function buildFilters() {
      if (!filterBar) return;
      filterBar.classList.add("filters");
      filterBar.innerHTML = "";
      MOODS.forEach(function (m) {
        var b = el("button", "filter-btn", m.label);
        b.type = "button";
        b.setAttribute("data-mood", m.key);
        b.addEventListener("click", function () {
          setMood(m.key);
        });
        filterBar.appendChild(b);
      });
    }

    list.appendChild(el("p", "text-center", "กำลังโหลดสินค้า..."));

    fetch(PRODUCTS_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = Array.isArray(data) ? data : [];
        buildFilters();

        // Auto-filter from ?mood=xxx on page load
        var params = new URLSearchParams(window.location.search);
        setMood((params.get("mood") || "").toLowerCase());
      })
      .catch(function (err) {
        console.error("Could not load products:", err);
        list.innerHTML = "";
        list.appendChild(
          el("p", "text-center", "ไม่สามารถโหลดข้อมูลสินค้าได้ กรุณาลองใหม่อีกครั้ง")
        );
      });
  }

  /* ========================================================================
     2. ORDER PAGE — prefill from URL + submit to Apps Script
     ======================================================================== */
  function initOrderPage() {
    var form = $("orderForm");
    if (!form) return;

    // ---- Prefill #items and #total from ?item=...&price=... ----
    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");

    var itemsField = $("items");
    var totalField = $("total");

    if (itemsField && item) itemsField.value = item;
    if (totalField && price) totalField.value = price;

    // ---- Submit ----
    var submitting = false; // guards against double-click = duplicate orders

    form.addEventListener("submit", function (e) {
      e.preventDefault(); // runs only after the browser's required-field checks pass
      if (submitting) return;
      submitting = true;

      var payload = {
        customerName: $("customerName").value,
        contact: $("contact").value,
        items: $("items").value,
        total: $("total").value,
        note: $("note").value
      };

      fetch(APPS_SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(() => {
          window.location.href = THANKYOU_PAGE;
        })
        .catch(error => {
          console.error(error);
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
        })
        .finally(function () {
          submitting = false;
        });
    });
  }

  /* ========================================================================
     3. ADMIN PAGE — orders table from published Google Sheet (CSV)
     ======================================================================== */

  // Hand-written CSV parser (no external library).
  // Handles: quoted fields, commas inside quotes, "" as an escaped quote,
  // line breaks inside quoted fields, CRLF / LF line endings, and a BOM.
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // strip BOM

    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    for (var i = 0; i < text.length; i++) {
      var ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"'; // escaped quote
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++; // CRLF
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }

    // last field / row (file may not end with a newline)
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows;
  }

  function initAdminPage() {
    var tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    var COLS = 6; // วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ

    function showMessage(text) {
      tbody.innerHTML = "";
      var tr = document.createElement("tr");
      var td = el("td", null, text);
      td.colSpan = COLS;
      td.style.textAlign = "center";
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    function formatTotal(value) {
      var n = Number(String(value).replace(/,/g, ""));
      return value !== "" && !isNaN(n) ? n.toLocaleString("th-TH") : value;
    }

    showMessage("กำลังโหลดข้อมูล...");

    fetch(SHEET_CSV_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);
        rows.shift(); // first row = header

        // drop completely empty rows
        rows = rows.filter(function (r) {
          return r.some(function (cell) {
            return cell.trim() !== "";
          });
        });

        // Rows are appended to the sheet in time order, so reversing
        // puts the newest order first (no date parsing needed).
        rows.reverse();

        if (rows.length === 0) {
          showMessage("ยังไม่มีรายการสั่งซื้อ");
          return;
        }

        var frag = document.createDocumentFragment();
        rows.forEach(function (r) {
          var tr = document.createElement("tr");
          for (var c = 0; c < COLS; c++) {
            var value = r[c] !== undefined ? r[c] : "";
            tr.appendChild(el("td", null, c === 4 ? formatTotal(value) : value));
          }
          frag.appendChild(tr);
        });

        tbody.innerHTML = "";
        tbody.appendChild(frag);
      })
      .catch(function (err) {
        console.error("Could not load orders:", err);
        showMessage("ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง");
      });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function init() {
    initProductPage();
    initOrderPage();
    initAdminPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
