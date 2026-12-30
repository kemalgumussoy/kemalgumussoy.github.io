/* ============================================================
   TEKNOFEST Barkod & Stok Yönetim Sistemi
   Tamamen tarayıcıda çalışır — localStorage tabanlı.
   ============================================================ */

(() => {
  "use strict";

  const STORE_KEY = "teknofest_stok_v1";
  const HIST_KEY  = "teknofest_hareket_v1";

  /* ---------- Veri katmanı ---------- */
  let products = load(STORE_KEY, []);   // {barcode, name, category, price, stock, min}
  let history  = load(HIST_KEY, []);    // {ts, barcode, name, type:'in'|'out', qty}

  function load(key, fallback){
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  }
  function saveProducts(){ localStorage.setItem(STORE_KEY, JSON.stringify(products)); }
  function saveHistory(){ localStorage.setItem(HIST_KEY, JSON.stringify(history)); }

  function findProduct(barcode){
    return products.find(p => String(p.barcode) === String(barcode));
  }

  /* ---------- Yardımcılar ---------- */
  const $  = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const money = n => "₺" + Number(n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
  const esc = s => String(s??"").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function fmtTime(ts){
    const d = new Date(ts);
    return d.toLocaleString("tr-TR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});
  }
  function toast(msg, kind=""){
    const t = $("#toast");
    t.textContent = msg;
    t.className = "toast show " + kind;
    clearTimeout(toast._t);
    toast._t = setTimeout(()=> t.className = "toast " + kind, 2200);
  }

  /* ---------- Sekme geçişi ---------- */
  $$(".tab").forEach(tab => tab.addEventListener("click", () => {
    $$(".tab").forEach(t => t.classList.remove("active"));
    $$(".view").forEach(v => v.classList.remove("active"));
    tab.classList.add("active");
    $("#view-" + tab.dataset.view).classList.add("active");
    if (tab.dataset.view === "scan") focusScan();
    if (tab.dataset.view === "reports") renderReports();
    if (tab.dataset.view === "labels") fillLabelSelect();
  }));

  /* ============================================================
     BARKOD OKUMA + STOK GİRİŞ/ÇIKIŞ
     ============================================================ */
  let scanMode = "in"; // 'in' | 'out'
  const scanInput = $("#scanInput");

  function focusScan(){ setTimeout(()=> scanInput.focus(), 50); }

  $("#modeIn").addEventListener("click", ()=> setMode("in"));
  $("#modeOut").addEventListener("click", ()=> setMode("out"));
  function setMode(m){
    scanMode = m;
    $("#modeIn").classList.toggle("active", m==="in");
    $("#modeOut").classList.toggle("active", m==="out");
    focusScan();
  }

  // Miktar stepper
  $("#qtyPlus").addEventListener("click", ()=>{ const q=$("#scanQty"); q.value=Math.max(1,(+q.value||0)+1); });
  $("#qtyMinus").addEventListener("click", ()=>{ const q=$("#scanQty"); q.value=Math.max(1,(+q.value||0)-1); });

  // USB okuyucu = klavye + Enter. Enter'a basınca işle.
  scanInput.addEventListener("keydown", e => {
    if (e.key === "Enter"){
      e.preventDefault();
      const code = scanInput.value.trim();
      if (code) processScan(code);
      scanInput.value = "";
      focusScan();
    }
  });

  function processScan(barcode){
    const qty = Math.max(1, parseInt($("#scanQty").value) || 1);
    const p = findProduct(barcode);

    if (!p){
      setFeedback(`Barkod bulunamadı: ${barcode}. Önce ürünü ekleyin.`, "err");
      toast("Ürün bulunamadı", "err");
      // Hızlı ekleme için modalı barkod dolu aç
      openProductModal(null, barcode);
      return;
    }

    if (scanMode === "out" && p.stock < qty){
      setFeedback(`Yetersiz stok! "${p.name}" mevcut: ${p.stock}, istenen: ${qty}.`, "err");
      toast("Yetersiz stok", "err");
      return;
    }

    p.stock += (scanMode === "in" ? qty : -qty);
    saveProducts();

    history.unshift({ ts: Date.now(), barcode: p.barcode, name: p.name, type: scanMode, qty });
    if (history.length > 2000) history.length = 2000;
    saveHistory();

    const label = scanMode === "in" ? "Giriş" : "Çıkış";
    setFeedback(`✓ ${label}: ${p.name} — ${qty} adet. Kalan stok: ${p.stock}`, "ok");
    toast(`${label} kaydedildi`, "ok");
    renderLastItem(p, scanMode, qty);
    renderMovements();

    if (p.stock <= p.min) toast(`⚠ "${p.name}" düşük stokta (${p.stock})`, "err");
  }

  function setFeedback(msg, kind){
    const f = $("#scanFeedback");
    f.textContent = msg;
    f.className = "scan-feedback " + kind;
  }

  function renderLastItem(p, type, qty){
    const el = $("#lastItem");
    el.classList.remove("empty");
    el.innerHTML = `
      <span class="li-name">${esc(p.name)}</span>
      <span class="li-tag ${type}">${type==="in"?"⬆ Giriş":"⬇ Çıkış"} ${qty} adet</span><br>
      Barkod: ${esc(p.barcode)}<br>
      Güncel stok: <strong>${p.stock}</strong> &nbsp;•&nbsp; Fiyat: ${money(p.price)}
    `;
  }

  function renderMovements(){
    const tb = $("#movementTable tbody");
    const rows = history.slice(0, 15).map(h => {
      const p = findProduct(h.barcode);
      return `<tr>
        <td>${fmtTime(h.ts)}</td>
        <td>${esc(h.name)}</td>
        <td>${esc(h.barcode)}</td>
        <td><span class="pill ${h.type}">${h.type==="in"?"Giriş":"Çıkış"}</span></td>
        <td class="num">${h.type==="in"?"+":"−"}${h.qty}</td>
        <td class="num">${p ? p.stock : "—"}</td>
      </tr>`;
    }).join("");
    tb.innerHTML = rows || `<tr><td colspan="6" class="empty-state">Hareket yok.</td></tr>`;
  }

  /* ============================================================
     ÜRÜN YÖNETİMİ
     ============================================================ */
  function renderProducts(filter=""){
    const q = filter.trim().toLowerCase();
    const list = products.filter(p =>
      !q || p.name.toLowerCase().includes(q) ||
      String(p.barcode).toLowerCase().includes(q) ||
      String(p.category||"").toLowerCase().includes(q)
    );
    const tb = $("#productTable tbody");
    tb.innerHTML = list.map(p => {
      const low = p.stock <= p.min;
      return `<tr>
        <td>${esc(p.barcode)}</td>
        <td>${esc(p.name)}</td>
        <td>${esc(p.category||"—")}</td>
        <td class="num">${money(p.price)}</td>
        <td class="num ${low?"stock-low":""}">${p.stock}${low?" ⚠":""}</td>
        <td class="num">${p.min}</td>
        <td>
          <div class="row-actions">
            <button class="btn small" data-edit="${esc(p.barcode)}">Düzenle</button>
            <button class="btn small danger" data-del="${esc(p.barcode)}">Sil</button>
          </div>
        </td>
      </tr>`;
    }).join("");
    $("#productEmpty").style.display = list.length ? "none" : "block";
    $("#productEmpty").textContent = products.length
      ? "Aramaya uygun ürün bulunamadı."
      : 'Henüz ürün yok. "Yeni Ürün" ile ekleyin veya bir dosya içe aktarın.';
    refreshCatList();
  }

  // Düzenle / Sil (event delegation)
  $("#productTable").addEventListener("click", e => {
    const edit = e.target.dataset.edit;
    const del  = e.target.dataset.del;
    if (edit){
      const p = findProduct(edit);
      if (p) openProductModal(p);
    } else if (del){
      const p = findProduct(del);
      if (p && confirm(`"${p.name}" ürünü silinsin mi?`)){
        products = products.filter(x => String(x.barcode) !== String(del));
        saveProducts();
        renderProducts($("#productSearch").value);
        toast("Ürün silindi");
      }
    }
  });

  $("#productSearch").addEventListener("input", e => renderProducts(e.target.value));

  /* ---------- Modal ---------- */
  const modal = $("#productModal");
  $("#addProductBtn").addEventListener("click", () => openProductModal());
  $("#cancelModalBtn").addEventListener("click", closeModal);
  modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });

  function openProductModal(product=null, prefillBarcode=""){
    $("#modalTitle").textContent = product ? "Ürünü Düzenle" : "Yeni Ürün";
    $("#pOriginalBarcode").value = product ? product.barcode : "";
    $("#pBarcode").value  = product ? product.barcode : prefillBarcode;
    $("#pName").value     = product ? product.name : "";
    $("#pCategory").value = product ? (product.category||"") : "";
    $("#pPrice").value    = product ? product.price : 0;
    $("#pStock").value    = product ? product.stock : 0;
    $("#pMin").value      = product ? product.min : 5;
    refreshCatList();
    modal.classList.add("open");
    setTimeout(()=> (product ? $("#pName") : $("#pBarcode")).focus(), 60);
  }
  function closeModal(){ modal.classList.remove("open"); focusScan(); }

  $("#genBarcodeBtn").addEventListener("click", () => {
    $("#pBarcode").value = generateBarcode();
  });

  $("#productForm").addEventListener("submit", e => {
    e.preventDefault();
    const original = $("#pOriginalBarcode").value;
    const barcode  = $("#pBarcode").value.trim();
    const name     = $("#pName").value.trim();
    if (!barcode || !name) return;

    // Barkod çakışma kontrolü (başka bir üründe varsa)
    const clash = products.find(p => String(p.barcode)===String(barcode) && String(p.barcode)!==String(original));
    if (clash){ toast("Bu barkod başka üründe kullanılıyor", "err"); return; }

    const data = {
      barcode,
      name,
      category: $("#pCategory").value.trim(),
      price: parseFloat($("#pPrice").value) || 0,
      stock: parseInt($("#pStock").value) || 0,
      min:   parseInt($("#pMin").value) || 0,
    };

    if (original){
      const idx = products.findIndex(p => String(p.barcode)===String(original));
      if (idx >= 0) products[idx] = data;
    } else {
      products.push(data);
    }
    saveProducts();
    renderProducts($("#productSearch").value);
    closeModal();
    toast(original ? "Ürün güncellendi" : "Ürün eklendi", "ok");
  });

  function refreshCatList(){
    const cats = [...new Set(products.map(p=>p.category).filter(Boolean))];
    $("#catList").innerHTML = cats.map(c=>`<option value="${esc(c)}">`).join("");
  }

  /* ---------- Barkod üretme (EAN-13 benzeri 13 hane, geçerli kontrol hanesi) ---------- */
  function generateBarcode(){
    let base = "";
    for (let i=0;i<12;i++) base += Math.floor(Math.random()*10);
    return base + ean13CheckDigit(base);
  }
  function ean13CheckDigit(d12){
    let sum = 0;
    for (let i=0;i<12;i++) sum += (+d12[i]) * (i%2===0 ? 1 : 3);
    return String((10 - (sum % 10)) % 10);
  }

  /* ============================================================
     İÇE / DIŞA AKTARIM (JSON + CSV)
     ============================================================ */
  $("#exportJsonBtn").addEventListener("click", () => {
    downloadFile("teknofest-stok.json", JSON.stringify(products, null, 2), "application/json");
    toast("JSON indirildi", "ok");
  });

  $("#exportCsvBtn").addEventListener("click", () => {
    const head = ["barcode","name","category","price","stock","min"];
    const lines = [head.join(",")].concat(
      products.map(p => head.map(k => csvCell(p[k])).join(","))
    );
    downloadFile("teknofest-stok.csv", "\uFEFF"+lines.join("\n"), "text/csv");
    toast("CSV indirildi", "ok");
  });

  $("#importFile").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const text = ev.target.result;
        let incoming = file.name.toLowerCase().endsWith(".csv")
          ? parseCSV(text) : JSON.parse(text);
        if (!Array.isArray(incoming)) throw new Error("Geçersiz biçim");
        incoming = incoming.map(normalizeProduct).filter(p => p.barcode && p.name);
        if (!confirm(`${incoming.length} ürün içe aktarılacak. Aynı barkodlar güncellenecek. Devam?`)) return;
        incoming.forEach(np => {
          const idx = products.findIndex(p => String(p.barcode)===String(np.barcode));
          if (idx >= 0) products[idx] = np; else products.push(np);
        });
        saveProducts();
        renderProducts();
        toast(`${incoming.length} ürün içe aktarıldı`, "ok");
      } catch(err){
        toast("İçe aktarma hatası: " + err.message, "err");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  function normalizeProduct(o){
    return {
      barcode: String(o.barcode ?? o.Barkod ?? o.BARCODE ?? "").trim(),
      name:    String(o.name ?? o.Ad ?? o.ad ?? "").trim(),
      category:String(o.category ?? o.Kategori ?? o.kategori ?? "").trim(),
      price:   parseFloat(o.price ?? o.Fiyat ?? o.fiyat ?? 0) || 0,
      stock:   parseInt(o.stock ?? o.Stok ?? o.stok ?? 0) || 0,
      min:     parseInt(o.min ?? o.Min ?? o.minStok ?? 5) || 0,
    };
  }

  function csvCell(v){
    const s = String(v??"");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s;
  }
  function parseCSV(text){
    const rows = [];
    const lines = text.replace(/\uFEFF/g,"").split(/\r?\n/).filter(l=>l.length);
    if (!lines.length) return rows;
    const headers = splitCSVLine(lines[0]).map(h=>h.trim());
    for (let i=1;i<lines.length;i++){
      const cells = splitCSVLine(lines[i]);
      const obj = {};
      headers.forEach((h,idx)=> obj[h] = cells[idx]);
      rows.push(obj);
    }
    return rows;
  }
  function splitCSVLine(line){
    const out=[]; let cur=""; let q=false;
    for (let i=0;i<line.length;i++){
      const c=line[i];
      if (q){
        if (c==='"' && line[i+1]==='"'){cur+='"';i++;}
        else if (c==='"') q=false;
        else cur+=c;
      } else {
        if (c==='"') q=true;
        else if (c===',') {out.push(cur);cur="";}
        else cur+=c;
      }
    }
    out.push(cur);
    return out;
  }

  function downloadFile(name, content, mime){
    const blob = new Blob([content], {type:mime});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(()=> URL.revokeObjectURL(url), 1000);
  }

  /* ============================================================
     ETİKET YAZDIRMA
     ============================================================ */
  function fillLabelSelect(){
    const sel = $("#labelProduct");
    sel.innerHTML = `<option value="">— Ürün seç —</option>` +
      products.map(p=>`<option value="${esc(p.barcode)}">${esc(p.name)} (${esc(p.barcode)})</option>`).join("");
  }

  $("#addLabelBtn").addEventListener("click", () => {
    const barcode = $("#labelProduct").value;
    const count = Math.max(1, parseInt($("#labelCount").value)||1);
    const p = findProduct(barcode);
    if (!p){ toast("Önce ürün seçin", "err"); return; }
    for (let i=0;i<count;i++) addLabel(p);
  });
  $("#clearLabelsBtn").addEventListener("click", () => { $("#labelSheet").innerHTML=""; });
  $("#printLabelsBtn").addEventListener("click", () => {
    if (!$("#labelSheet").children.length){ toast("Yazdırılacak etiket yok", "err"); return; }
    window.print();
  });

  function addLabel(p){
    const wrap = document.createElement("div");
    wrap.className = "label";
    wrap.innerHTML = `
      <div class="lbl-name">${esc(p.name)}</div>
      <svg></svg>`;
    $("#labelSheet").appendChild(wrap);
    // Tanex TW-2021 (63.5 x 38.1 mm) etikete sığacak kompakt barkod
    const opts = { width: 1.4, height: 40, fontSize: 12, margin: 2, textMargin: 1 };
    try {
      JsBarcode(wrap.querySelector("svg"), String(p.barcode),
        Object.assign({ format: isEAN13(p.barcode) ? "EAN13" : "CODE128" }, opts));
    } catch {
      JsBarcode(wrap.querySelector("svg"), String(p.barcode),
        Object.assign({ format: "CODE128" }, opts));
    }
  }
  function isEAN13(b){ return /^\d{13}$/.test(String(b)); }

  /* ============================================================
     RAPORLAR
     ============================================================ */
  function renderReports(){
    const totalUnits = products.reduce((s,p)=>s+p.stock,0);
    const totalValue = products.reduce((s,p)=>s+p.stock*p.price,0);
    const low = products.filter(p=>p.stock<=p.min);

    $("#statProducts").textContent = products.length;
    $("#statUnits").textContent = totalUnits.toLocaleString("tr-TR");
    $("#statValue").textContent = money(totalValue);
    $("#statLow").textContent = low.length;

    $("#lowStockTable tbody").innerHTML = low.map(p=>`
      <tr><td>${esc(p.name)}</td><td>${esc(p.barcode)}</td>
      <td class="num stock-low">${p.stock}</td><td class="num">${p.min}</td></tr>`).join("");
    $("#lowStockEmpty").style.display = low.length ? "none" : "block";

    $("#historyTable tbody").innerHTML = history.slice(0,300).map(h=>`
      <tr><td>${fmtTime(h.ts)}</td><td>${esc(h.name)}</td><td>${esc(h.barcode)}</td>
      <td><span class="pill ${h.type}">${h.type==="in"?"Giriş":"Çıkış"}</span></td>
      <td class="num">${h.type==="in"?"+":"−"}${h.qty}</td></tr>`).join("")
      || `<tr><td colspan="5" class="empty-state">Hareket geçmişi boş.</td></tr>`;
  }

  $("#clearHistoryBtn").addEventListener("click", () => {
    if (confirm("Tüm hareket geçmişi silinsin mi? (Stok adetleri değişmez.)")){
      history = [];
      saveHistory();
      renderReports();
      renderMovements();
      toast("Geçmiş temizlendi");
    }
  });

  /* ============================================================
     GÖMÜLÜ PRESET — TEKNOFEST malzeme listesi
     Hangi cihazda açılırsa açılsın bu ürünler hazır gelir.
     PRESET_VERSION artırılırsa ürünler yeniden yüklenir.
     ============================================================ */
  const PRESET_VERSION = 1;
  const PRESET_KEY = "teknofest_preset_ver";

  const PRESET_PRODUCTS = [
    {barcode:"9494409751976", name:"MOTOR",              category:"Mekanik",   price:0, stock:4, min:1},
    {barcode:"2783676258637", name:"ESC",                category:"Elektronik",price:0, stock:4, min:1},
    {barcode:"9721463967211", name:"KUTULAR",            category:"Malzeme",   price:0, stock:2, min:1},
    {barcode:"9443165683366", name:"KONTROL SİSTEMLERİ", category:"Elektronik",price:0, stock:1, min:1},
    {barcode:"0161252777352", name:"RPİ 4B",             category:"Elektronik",price:0, stock:1, min:1},
    {barcode:"5349599618490", name:"LEHİM STANDI",       category:"Ekipman",   price:0, stock:1, min:1},
    {barcode:"6400454933673", name:"HAVYA",              category:"Ekipman",   price:0, stock:1, min:1},
    {barcode:"1100791114913", name:"SİGMA PROFİL",       category:"Mekanik",   price:0, stock:2, min:1},
    {barcode:"2641925128639", name:"POLİKARBON",         category:"Malzeme",   price:0, stock:1, min:1},
    {barcode:"1464741608700", name:"ŞASE",               category:"Mekanik",   price:0, stock:1, min:1},
    {barcode:"7174426016457", name:"AKÜ",                category:"Elektronik",price:0, stock:1, min:1},
  ];

  // Preset'i yükle: ilk açılışta (boşsa) ya da yeni bir preset sürümü geldiğinde.
  // Mevcut ürünler korunur; preset ürünleri barkoda göre eklenir/güncellenir.
  function applyPreset(){
    const seenVer = parseInt(localStorage.getItem(PRESET_KEY)) || 0;
    const firstRun = products.length === 0;
    if (!firstRun && seenVer >= PRESET_VERSION) return;  // zaten güncel

    PRESET_PRODUCTS.forEach(pp => {
      const idx = products.findIndex(p => String(p.barcode) === String(pp.barcode));
      if (idx >= 0){
        // Var olan ürünün adı/kategorisini preset'e eşitle, stoğu KORU
        products[idx].name = pp.name;
        products[idx].category = pp.category;
        if (products[idx].min == null) products[idx].min = pp.min;
      } else {
        products.push({...pp});
      }
    });
    localStorage.setItem(PRESET_KEY, String(PRESET_VERSION));
    saveProducts();
  }

  /* ---------- Başlat ---------- */
  applyPreset();
  renderProducts();
  renderMovements();
  fillLabelSelect();
  focusScan();

})();
