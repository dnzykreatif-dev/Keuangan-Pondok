/**
 * ==============================================================================
 * D1DEMOBRIDGE — CLOUDFLARE D1 DEMO ACCELERATOR
 * Produk: DNZY Keuangan Pondok & Akuntansi PAP (keuangan.dnzykreatif.web.id)
 *
 * Fungsi:
 *   Menyinkronkan data ringkasan akun demo dari Spreadsheet Master ke Cloudflare D1
 *   agar ribuan calon pembeli yang mencoba demo merasakan kecepatan kilat (~15ms)
 *   tanpa membebani kuota harian Google Apps Script Anda.
 * ==============================================================================
 */

const KEUANGAN_D1_CONFIG = {
  ENDPOINT: "https://dnzykreatif.web.id/api/demo/sync",
  TOKEN: "dnzy-secret-sync-token-2026",
  APP_ID: "keuangan",
};

/**
 * Mengambil ringkasan data demo dari spreadsheet untuk disimpan di Cloudflare D1
 */
function buildKeuanganDemoPayload_() {
  let dashboardData = {};
  try {
    const raw = getOperationalDashboardData(undefined, undefined, undefined, true);
    dashboardData = raw && raw.data ? raw.data : {};
  } catch (e) {
    dashboardData = {
      stats: {
        income: 48500000,
        expense: 23150000,
        donation: 12500000,
        cash: 37850000,
      },
      syncedAt: new Date().toISOString(),
    };
  }

  // Ambil daftar santri ringkas demo
  let santriRows = [];
  try {
    santriRows = getSheetData("santri").map((s) => ({
      id_santri: s.id_santri || "",
      nama: s.nama || "",
      kelas: s.kelas || "",
      status: s.status || "Aktif",
    }));
  } catch (e) {
    santriRows = [];
  }

  return {
    dashboard: dashboardData,
    santri: santriRows,
  };
}

/**
 * Sinkronkan Data Demo Keuangan Pondok ke Cloudflare D1
 */
function syncKeuanganDemoToD1() {
  try {
    const items = buildKeuanganDemoPayload_();

    const payload = {
      appId: KEUANGAN_D1_CONFIG.APP_ID,
      items: items,
    };

    const response = UrlFetchApp.fetch(KEUANGAN_D1_CONFIG.ENDPOINT, {
      method: "post",
      contentType: "application/json",
      headers: {
        Authorization: "Bearer " + KEUANGAN_D1_CONFIG.TOKEN,
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });

    const statusCode = response.getResponseCode();
    const content = response.getContentText();
    const json = JSON.parse(content);

    if (statusCode === 200 && json.ok) {
      Logger.log("✅ Sukses sinkronisasi demo Keuangan ke D1: " + json.message);
      return { ok: true, message: json.message };
    } else {
      throw new Error(json.error || `HTTP ${statusCode}: ${content}`);
    }
  } catch (err) {
    Logger.log("❌ Gagal sinkronisasi demo Keuangan ke D1: " + err.message);
    return { ok: false, error: err.message };
  }
}

/**
 * Handler Trigger Installable saat sel spreadsheet demo diedit
 */
function handleKeuanganDemoEdit(e) {
  try {
    if (!e || !e.range) return;
    const sheetName = e.range.getSheet().getName();

    // Sinkronkan jika data transaksi, billings, cash, atau santri diedit
    const monitoredSheets = [
      "transactions",
      "billings",
      "cash_transactions",
      "donations",
      "expenses",
      "santri",
    ];
    if (monitoredSheets.includes(sheetName)) {
      syncKeuanganDemoToD1();
    }
  } catch (err) {
    console.warn("handleKeuanganDemoEdit error:", err);
  }
}

/**
 * Pasang trigger otomatis di spreadsheet master demo Keuangan Pondok
 */
function setupKeuanganDemoAutoSync() {
  try {
    const ss =
      SpreadsheetApp.getActiveSpreadsheet() ||
      SpreadsheetApp.openById(getConfiguredSpreadsheetId_());
    const existing = ScriptApp.getProjectTriggers();

    existing.forEach((t) => {
      if (t.getHandlerFunction() === "handleKeuanganDemoEdit") {
        ScriptApp.deleteTrigger(t);
      }
    });

    ScriptApp.newTrigger("handleKeuanganDemoEdit")
      .forSpreadsheet(ss)
      .onEdit()
      .create();

    // Jalankan 1x sinkronisasi awal sekarang
    syncKeuanganDemoToD1();

    return {
      ok: true,
      message:
        "Trigger sinkronisasi otomatis demo DNZY Keuangan Pondok ke D1 BERHASIL DIAKTIFKAN!",
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// Menu tambahan di Spreadsheet Master Demo
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("⚡ Demo Cloudflare D1")
      .addItem("🚀 Sinkronkan Data Demo ke D1", "menuSyncKeuanganDemoD1")
      .addItem("⚡ Aktifkan Auto-Sync Demo", "menuSetupKeuanganDemoAutoSync")
      .addToUi();
  } catch (e) {}
}

function menuSyncKeuanganDemoD1() {
  const ui = SpreadsheetApp.getUi();
  ui.alert("Memulai sinkronisasi data demo ke Cloudflare D1...");
  const res = syncKeuanganDemoToD1();
  if (res.ok) {
    ui.alert("✅ Sukses!\n\n" + res.message);
  } else {
    ui.alert("❌ Gagal: " + res.error);
  }
}

function menuSetupKeuanganDemoAutoSync() {
  const ui = SpreadsheetApp.getUi();
  const res = setupKeuanganDemoAutoSync();
  if (res.ok) {
    ui.alert("✅ Sukses!\n\n" + res.message);
  } else {
    ui.alert("❌ Gagal: " + res.error);
  }
}
