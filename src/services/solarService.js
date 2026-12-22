import Papa from 'papaparse';

// User's exact Spreadsheet ID
const SPREADSHEET_IDS = [
  '1tNRnoSC2yC3ejFei0OsqDqz2w4rHcmbnRGLwnv9aRXc', // Primary user spreadsheet ID
  '1ki4BkbqIpI9ZczU3cTeRwgMfEW_ZF_L95ZrZe-W3bfg'
];

const wibFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const utcFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'UTC',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/**
 * Format a Date object to WIB string (YYYY-MM-DD HH:mm:ss)
 */
export function formatToWIB(dateObj) {
  if (!dateObj || isNaN(dateObj.getTime())) return '-';
  return wibFormatter.format(dateObj); // returns 'YYYY-MM-DD HH:mm:ss'
}

/**
 * Format a Date object to UTC string (YYYY-MM-DD HH:mm:ss)
 */
export function formatToUTC(dateObj) {
  if (!dateObj || isNaN(dateObj.getTime())) return '-';
  return utcFormatter.format(dateObj);
}

/**
 * Format energy value: if >= 1000 Wh, convert to kWh (e.g. 6680.79 Wh -> { value: "6.68", unit: "kWh" })
 * Otherwise keep as Wh (e.g. 841.50 Wh -> { value: "841.50", unit: "Wh" })
 */
export function formatEnergy(whValue) {
  const val = Number(whValue || 0);
  if (Math.abs(val) >= 1000) {
    const kwh = val / 1000;
    return {
      value: kwh.toFixed(2),
      unit: 'kWh',
      formatted: `${kwh.toFixed(2)} kWh`,
      rawKwh: kwh,
      isKwh: true,
    };
  }
  return {
    value: val.toFixed(2),
    unit: 'Wh',
    formatted: `${val.toFixed(2)} Wh`,
    rawWh: val,
    isKwh: false,
  };
}

/**
 * Parse any raw load_status string from database into standardized "PWM X%" or "OFF".
 * Handles formats like: "ON 49% PWM", "ON 49%", "49% PWM", "PWM 49%", "49%", "ON", "OFF"
 */
export function parseLoadStatus(rawStr) {
  if (!rawStr) return 'OFF';
  const str = String(rawStr).trim().toUpperCase();

  if (str === 'OFF' || str === '0' || str === '0%' || str === 'PWM 0%' || str === 'FALSE') {
    return 'OFF';
  }

  // Extract number if present (e.g. "ON 49% PWM", "49% PWM", "ON 49%", "PWM 49%", "49%")
  const match = str.match(/(\d+)/);
  if (match) {
    const pwmVal = parseInt(match[1], 10);
    return pwmVal > 0 ? `PWM ${pwmVal}%` : 'OFF';
  }

  // If no number found, but contains "ON"
  if (str.includes('ON')) {
    return 'PWM 100%';
  }

  return 'OFF';
}

/**
 * Generate monthly sheet options matching user's exact format: Log_YYYY_MM
 */
export function getAvailableSheetOptions() {
  const options = [
    { label: 'Sheet Otomatis (Bulan Ini)', value: 'AUTO' }
  ];

  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const projectMonths = [
    { year: 2026, month: 8 },
    { year: 2026, month: 9 },
    { year: 2026, month: 10 },
    { year: 2026, month: 11 },
    { year: 2026, month: 12 },
    { year: 2027, month: 1 },
    { year: 2027, month: 2 },
    { year: 2027, month: 3 },
    { year: 2027, month: 4 },
    { year: 2027, month: 5 },
    { year: 2027, month: 6 },
    { year: 2027, month: 7 },
    { year: 2027, month: 8 },
    { year: 2027, month: 9 },
  ];

  projectMonths.forEach(({ year, month }) => {
    const mm = String(month).padStart(2, '0');
    const value = `Log_${year}_${mm}`;
    const label = `${value} (${monthNames[month - 1]} ${year})`;
    options.push({ label, value });
  });

  return options;
}

/**
 * Fetch solar logs from Google Sheets matching exact Log_YYYY_MM tab format
 */
export async function fetchSolarLogs(selectedSheet = 'AUTO') {
  let lastError = null;

  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const currentLogSheet = `Log_${yyyy}_${mm}`;

  const isSpecificSheet = selectedSheet && selectedSheet !== 'AUTO';
  let sheetCandidates = [];
  if (isSpecificSheet) {
    sheetCandidates = [selectedSheet];
  } else {
    sheetCandidates = [
      currentLogSheet,
      'Log_2026_11',
      'Log_2026_10',
      'Log_2026_09',
      'dummy_solar_data',
      'Sheet1'
    ];
  }

  for (const spreadsheetId of SPREADSHEET_IDS) {
    for (const sheetName of sheetCandidates) {
      // Determine expected YYYY-MM if sheetName is in Log_YYYY_MM format
      const sheetMatch = sheetName.match(/^Log_(\d{4})_(\d{2})$/i);
      const expectedYearMonth = sheetMatch ? `${sheetMatch[1]}-${sheetMatch[2]}` : null;

      // When requesting a specific sheet, ONLY query with &sheet= parameter.
      // Do NOT query root URLs without sheet parameter, because Google Sheets
      // will return the first tab (default) instead of the requested tab!
      const urls = isSpecificSheet
        ? [
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`,
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&tq=${encodeURIComponent('select *')}&sheet=${encodeURIComponent(sheetName)}`
        ]
        : [
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`,
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&sheet=${encodeURIComponent(sheetName)}`,
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv`,
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv`
        ];

      for (const url of urls) {
        try {
          const response = await fetch(url, { cache: 'no-cache' });
          if (!response.ok) continue;

          const csvText = await response.text();
          if (!csvText || csvText.trim().startsWith('<!DOCTYPE') || csvText.includes('<html')) {
            lastError = new Error("Spreadsheet is private. Please set sharing to 'Anyone with the link can view'.");
            continue;
          }

          const parsed = Papa.parse(csvText, {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: true,
          });

          if (parsed.data && parsed.data.length > 0) {
            const logs = parseAndCleanRows(parsed.data);
            if (logs.length > 0) {
              // Strict validation: if asking for Log_YYYY_MM, verify that returned data actually contains expectedYearMonth
              if (expectedYearMonth) {
                const hasMatchingDates = logs.some((l) => (l.wibDateStr || l.timestamp || '').includes(expectedYearMonth));
                if (!hasMatchingDates) {
                  // Google Sheets silently returned a different tab; reject this response
                  console.warn(`Sheet response for ${sheetName} did not match expected month ${expectedYearMonth}. Skipping false fallback.`);
                  continue;
                }
              }

              return {
                logs,
                activeSheetName: sheetName,
                isFallback: false,
                errorMessage: null,
              };
            }
          }
        } catch (err) {
          lastError = err;
        }
      }
    }
  }

  console.warn("Google Sheets fetch failed, activating fallback mock data:", lastError?.message);
  const mockLogs = generateMockLogs();
  return {
    logs: mockLogs,
    activeSheetName: selectedSheet === 'AUTO' ? currentLogSheet : selectedSheet,
    isFallback: true,
    errorMessage: lastError?.message || "Google Sheets access restricted or empty.",
  };
}

// In-memory cache for sheet fetch results to avoid re-fetching identical sheets
const sheetLogsCache = new Map();

/**
 * Fetch solar logs for one or multiple sheet names (e.g. ['Log_2026_10']).
 * Automatically combines records and sorts them chronologically.
 */
export async function fetchSolarLogsForSheets(sheetNames = [], forceRefresh = false) {
  if (!sheetNames || sheetNames.length === 0) return { logs: [], sheets: [] };

  const results = await Promise.all(
    sheetNames.map(async (sheetName) => {
      if (!forceRefresh && sheetLogsCache.has(sheetName)) {
        return sheetLogsCache.get(sheetName);
      }
      const res = await fetchSolarLogs(sheetName);
      if (res && res.logs && res.logs.length > 0 && !res.isFallback) {
        sheetLogsCache.set(sheetName, res);
      }
      return res;
    })
  );

  const combinedMap = new Map();
  const successfulSheets = [];

  results.forEach((res) => {
    if (res && res.logs && Array.isArray(res.logs) && !res.isFallback) {
      if (res.activeSheetName && !successfulSheets.includes(res.activeSheetName)) {
        successfulSheets.push(res.activeSheetName);
      }
      res.logs.forEach((item) => {
        const key = item.timestamp || (item.dateObj ? item.dateObj.toISOString() : '');
        if (key && !combinedMap.has(key)) {
          combinedMap.set(key, item);
        }
      });
    }
  });

  const combinedLogs = Array.from(combinedMap.values()).sort((a, b) => {
    const timeA = a.dateObj ? a.dateObj.getTime() : 0;
    const timeB = b.dateObj ? b.dateObj.getTime() : 0;
    return timeA - timeB;
  });

  return {
    logs: combinedLogs,
    sheets: successfulSheets,
  };
}

/**
 * Parse any raw timestamp string from database as UTC Date object.
 * Handles formats like:
 * - "2026-09-09 1:30"
 * - "2026-09-09 1:30:18"
 * - "2026-09-09T01:30:18Z"
 * - "2026/09/09 01:30:00"
 */
export function parseUtcTimestamp(str) {
  if (!str) return new Date(NaN);

  const cleanStr = String(str).trim();

  // If ISO standard with timezone marker
  if (cleanStr.endsWith('Z') || cleanStr.includes('+')) {
    const d = new Date(cleanStr);
    if (!isNaN(d.getTime())) return d;
  }

  // Split date and time: e.g. "2026-09-09 1:30" or "2026-09-09 01:30:18"
  const parts = cleanStr.split(/[\sT]+/);
  if (parts.length >= 1) {
    const datePart = parts[0];
    const timePart = parts[1] || '00:00:00';

    const dateSegments = datePart.split(/[-/]/).map(n => parseInt(n, 10));
    const timeSegments = timePart.split(':').map(n => parseInt(n, 10));

    if (dateSegments.length === 3 && dateSegments.every(n => !isNaN(n))) {
      let year, month, day;
      if (dateSegments[0] > 1000) {
        // YYYY-MM-DD
        [year, month, day] = dateSegments;
      } else {
        // DD-MM-YYYY or MM-DD-YYYY
        [day, month, year] = dateSegments;
      }

      const hour = timeSegments[0] || 0;
      const minute = timeSegments[1] || 0;
      const second = timeSegments[2] || 0;

      const utcTimeMs = Date.UTC(year, month - 1, day, hour, minute, second);
      const utcDate = new Date(utcTimeMs);
      if (!isNaN(utcDate.getTime())) return utcDate;
    }
  }

  // Fallback to standard Date constructor with ISO 'Z' appended
  const isoUtc = cleanStr.replace(' ', 'T') + 'Z';
  let fallbackDate = new Date(isoUtc);
  if (isNaN(fallbackDate.getTime())) {
    fallbackDate = new Date(cleanStr);
  }
  return fallbackDate;
}

/**
 * Parse raw rows (treating database timestamps as UTC) and convert to WIB
 */
function parseAndCleanRows(rawRows) {
  const validLogs = [];
  let lastValidEspTemp = 35.0;
  let lastValidHeap = 300000;

  rawRows.forEach((row) => {
    if (!row || typeof row !== 'object') return;

    const cleanRow = {};
    Object.keys(row).forEach(k => {
      if (k) cleanRow[k.trim().toLowerCase()] = row[k];
    });

    const rawTimestampStr = String(cleanRow.timestamp || cleanRow['time stamp'] || '').trim();
    if (!rawTimestampStr || rawTimestampStr === 'null' || rawTimestampStr === 'undefined') return;

    // Parse strictly as UTC date
    const dateObj = parseUtcTimestamp(rawTimestampStr);

    const isValidDate = !isNaN(dateObj.getTime());
    const wibTimestamp = isValidDate ? formatToWIB(dateObj) : rawTimestampStr;
    const utcTimestamp = isValidDate ? formatToUTC(dateObj) : rawTimestampStr;

    const v_pv = parseFloat(cleanRow.v_pv || 0);
    const i_pv = parseFloat(cleanRow.i_pv || 0);
    const p_pv = parseFloat(cleanRow.p_pv || (v_pv * i_pv));

    // Support WH_DAILY (ESP32 format) or wh_pv_daily
    const wh_pv_daily = parseFloat(cleanRow.wh_daily ?? cleanRow.wh_pv_daily ?? 0);

    const v_bat = parseFloat(cleanRow.v_bat || 0);
    const i_bat = parseFloat(cleanRow.i_bat || 0);
    const p_bat = parseFloat(cleanRow.p_bat || (v_bat * i_bat));

    const pv_normalized = parseFloat(cleanRow.pv_normalized ?? cleanRow['pv normalized'] ?? cleanRow.pv_norm ?? cleanRow.scc_eff ?? 0);
    const scc_eff = pv_normalized;
    const uptime_sec = parseInt(cleanRow.uptime_sec || 0, 10);

    // Fallback for esp_temp when cell in Google Sheets is empty string ""
    let rawTemp = cleanRow.esp_temp ?? cleanRow.temp ?? cleanRow.temperature;
    let parsedTemp = parseFloat(rawTemp);
    if (!isNaN(parsedTemp) && parsedTemp > 0) {
      lastValidEspTemp = parsedTemp;
    }
    const esp_temp = (!isNaN(parsedTemp) && parsedTemp > 0) ? parsedTemp : lastValidEspTemp;

    // Fallback for free_heap when empty
    let rawHeap = cleanRow.free_heap ?? cleanRow.heap;
    let parsedHeap = parseFloat(rawHeap);
    if (!isNaN(parsedHeap) && parsedHeap > 0) {
      lastValidHeap = parsedHeap;
    }
    const free_heap = (!isNaN(parsedHeap) && parsedHeap > 0) ? parsedHeap : lastValidHeap;

    const wifi_rssi = cleanRow.wifi_rssi !== undefined && cleanRow.wifi_rssi !== null && cleanRow.wifi_rssi !== ''
      ? parseInt(cleanRow.wifi_rssi, 10)
      : -65;

    // Support DUMP_LOAD_PWM (ESP32 integer/string) or load_status
    const rawLoad = cleanRow.dump_load_pwm ?? cleanRow.load_status ?? cleanRow.dummy_load ?? cleanRow.dummy_load_pwm;
    const load_status = parseLoadStatus(rawLoad);
    const matchLoadPwm = String(rawLoad || '').match(/(\d+)/);
    const dump_load_pwm = typeof rawLoad === 'number'
      ? rawLoad
      : (matchLoadPwm ? parseInt(matchLoadPwm[1], 10) : (String(rawLoad || '').toUpperCase().includes('ON') ? 100 : 0));

    const sd_status = String(cleanRow.sd_status || 'OK').toUpperCase();

    // Support LUX (ESP32 format) or lux_val
    let luxRaw = cleanRow.lux ?? cleanRow.lux_val ?? cleanRow.cahaya ?? cleanRow.lux_sensor;
    if (luxRaw === undefined || luxRaw === null || luxRaw === '') {
      const foundKey = Object.keys(cleanRow).find(k => k.includes('lux') || k.includes('cahaya'));
      if (foundKey) luxRaw = cleanRow[foundKey];
    }
    const lux_val = parseFloat(luxRaw || 0);

    // Support SUNSHINE_JAM (ESP32 format) or sunshine_hours_daily
    let sunshineRaw = cleanRow.sunshine_jam ?? cleanRow.sunshine_hours_daily ?? cleanRow.sunshine_duration ?? cleanRow.sunshine_hours ?? cleanRow.lama_penyinaran ?? cleanRow.sunshine;
    if (sunshineRaw === undefined || sunshineRaw === null || sunshineRaw === '') {
      const foundKey = Object.keys(cleanRow).find(k => k.includes('sunshine') || k.includes('penyinaran'));
      if (foundKey) sunshineRaw = cleanRow[foundKey];
    }
    const sunshine_hours_daily = parseFloat(sunshineRaw || 0);

    const wibDateStr = wibTimestamp.length >= 10 ? wibTimestamp.substring(0, 10) : '';
    const wibTimeStr = wibTimestamp.length >= 16 ? wibTimestamp.substring(11, 16) : wibTimestamp;
    const wibShortDateStr = wibTimestamp.length >= 16
      ? `${wibTimestamp.substring(8, 10)}/${wibTimestamp.substring(5, 7)} ${wibTimestamp.substring(11, 16)}`
      : wibTimestamp;

    validLogs.push({
      timestamp: wibTimestamp,       // Format Display WIB (UTC+7)
      timestampUtc: utcTimestamp,    // Format Display UTC
      rawTimestamp: rawTimestampStr,
      dateObj: isValidDate ? dateObj : new Date(),
      wibDateStr,
      wibTimeStr,
      wibShortDateStr,
      v_pv,
      i_pv,
      p_pv: parseFloat(p_pv.toFixed(2)),
      wh_pv_daily: parseFloat(wh_pv_daily.toFixed(2)),
      v_bat,
      i_bat,
      p_bat: parseFloat(p_bat.toFixed(2)),
      pv_normalized: parseFloat(pv_normalized.toFixed(1)),
      scc_eff: parseFloat(scc_eff.toFixed(1)),
      load_status,
      dump_load_pwm,
      uptime_sec,
      esp_temp: parseFloat(esp_temp.toFixed(1)),
      free_heap,
      wifi_rssi,
      sd_status,
      lux_val: parseFloat(lux_val.toFixed(1)),
      sunshine_hours_daily: parseFloat(sunshine_hours_daily.toFixed(2)),
    });
  });

  return validLogs;
}

/**
 * Generate 30 days of realistic time-series mock logs in UTC (Daytime Only: 06:00 to 18:00 WIB)
 */
export function generateMockLogs() {
  const logs = [];
  const now = new Date();

  // Start from August 1, 2026 00:00:00 WIB (UTC ms: 2026-07-31 17:00:00)
  const startTime = new Date(Date.UTC(2026, 7, 1, 0, 0, 0) - 7 * 3600 * 1000);
  let uptimeCounter = 518400;
  let whAccumulator = 0.0;
  let sunshineAccumulator = 0.0;
  let lastWibDay = -1;

  const stepMinutes = 10;
  const totalSteps = Math.floor((now.getTime() - startTime.getTime()) / (stepMinutes * 60 * 1000));

  for (let i = 0; i <= totalSteps; i++) {
    const timestampUtc = new Date(startTime.getTime() + i * stepMinutes * 60 * 1000);

    // Check hour in WIB timezone
    const wibFormatted = formatToWIB(timestampUtc);
    const hourWib = parseInt(wibFormatted.substring(11, 13), 10);
    const minWib = parseInt(wibFormatted.substring(14, 16), 10);
    const dayWib = parseInt(wibFormatted.substring(8, 10), 10);

    // Reset daily accumulator at start of a new day
    if (lastWibDay !== -1 && dayWib !== lastWibDay) {
      whAccumulator = 0.0;
      sunshineAccumulator = 0.0;
    }
    lastWibDay = dayWib;

    // ONLY generate logs during daytime (sunrise 06:00 WIB to sunset 18:00 WIB)
    // Nighttime (18:01 to 05:59 WIB) is completely skipped
    if (hourWib >= 6 && hourWib <= 18) {
      const sunFactor = Math.max(0, Math.sin(((hourWib - 6 + minWib / 60) / 12) * Math.PI));
      const noise = 0.90 + Math.random() * 0.20;

      const v_pv = parseFloat((16.5 + 3.0 * sunFactor * noise).toFixed(2));
      const i_pv = parseFloat((5.2 * sunFactor * noise).toFixed(2));
      const p_pv = parseFloat((v_pv * i_pv).toFixed(2));
      const pv_normalized = parseFloat(((p_pv / 50.0) * 100).toFixed(1));

      // Light Intensity (Lux) based on sun position & noise (Peak ~85,000 Lux)
      const lux_val = parseFloat((sunFactor * noise * 85000 + Math.random() * 500).toFixed(1));

      whAccumulator += p_pv * (stepMinutes / 60);
      if (p_pv > 5 || lux_val > 10000) {
        sunshineAccumulator += stepMinutes / 60;
      }

      const v_bat = parseFloat((12.6 + 1.8 * sunFactor * noise).toFixed(2));
      const scc_eff = parseFloat((92.0 + 6.0 * sunFactor).toFixed(1));
      const p_bat = parseFloat((p_pv * (scc_eff / 100)).toFixed(2));
      const i_bat = v_bat > 0 ? parseFloat((p_bat / v_bat).toFixed(2)) : 0;

      let load_status = 'OFF';
      let dump_load_pwm = 0;
      if (p_pv > 35) {
        dump_load_pwm = Math.min(100, Math.max(15, Math.round(((p_pv - 35) / 55) * 85 + 15)));
        load_status = `PWM ${dump_load_pwm}%`;
      } else if (p_pv > 15) {
        dump_load_pwm = Math.min(45, Math.max(10, Math.round(((p_pv - 15) / 20) * 35 + 10)));
        load_status = `PWM ${dump_load_pwm}%`;
      }

      uptimeCounter += stepMinutes * 60;
      const esp_temp = parseFloat((31.5 + (p_pv > 10 ? p_pv / 7 : 0) + (Math.random() * 1.5 - 0.75)).toFixed(1));
      const free_heap = Math.floor(212000 + Math.random() * 14000);
      const wifi_rssi = -64 + Math.floor(Math.random() * 6 - 3);

      const wibDateStr = wibFormatted.length >= 10 ? wibFormatted.substring(0, 10) : '';
      const wibTimeStr = wibFormatted.length >= 16 ? wibFormatted.substring(11, 16) : wibFormatted;
      const wibShortDateStr = wibFormatted.length >= 16
        ? `${wibFormatted.substring(8, 10)}/${wibFormatted.substring(5, 7)} ${wibFormatted.substring(11, 16)}`
        : wibFormatted;

      logs.push({
        timestamp: wibFormatted,
        timestampUtc: formatToUTC(timestampUtc),
        rawTimestamp: formatToUTC(timestampUtc),
        dateObj: timestampUtc,
        wibDateStr,
        wibTimeStr,
        wibShortDateStr,
        v_pv,
        i_pv,
        p_pv,
        wh_pv_daily: parseFloat(whAccumulator.toFixed(2)),
        v_bat,
        i_bat,
        p_bat,
        pv_normalized,
        scc_eff,
        load_status,
        dump_load_pwm,
        uptime_sec: uptimeCounter,
        esp_temp,
        free_heap,
        wifi_rssi,
        sd_status: 'OK',
        lux_val,
        sunshine_hours_daily: parseFloat(sunshineAccumulator.toFixed(2)),
      });
    }
  }

  return logs;
}

/**
 * Format uptime seconds into: X Hari, Y Jam, Z Mnt
 */
export function formatUptime(uptimeSec) {
  const days = Math.floor(uptimeSec / 86400);
  const hours = Math.floor((uptimeSec % 86400) / 3600);
  const minutes = Math.floor((uptimeSec % 3600) / 60);

  return `${days} Hari, ${hours} Jam, ${minutes} Mnt`;
}

/**
 * Parse SD card status string (e.g. "3715 MB", "OK", "FAIL") into storage bar metrics
 * Default installed capacity is 4 GB (4096 MB)
 */
export function parseSdStorageInfo(rawStatus, defaultTotalGb = 4) {
  const statusStr = String(rawStatus || 'OK').trim().toUpperCase();
  const isError = statusStr.includes('FAIL') || statusStr.includes('ERROR');

  if (isError) {
    return {
      raw: statusStr,
      isError: true,
      hasNumericSpace: false,
      freeMb: 0,
      totalMb: defaultTotalGb * 1024,
      totalGb: defaultTotalGb,
      usedMb: defaultTotalGb * 1024,
      usedPercent: 100,
      freeLabel: 'SD Card Error / Gagal',
      detailTooltip: `Status kartu SD: ${statusStr}`,
    };
  }

  const match = statusStr.match(/([\d.]+)\s*(MB|GB|KB)?/i);
  if (match && !isNaN(parseFloat(match[1]))) {
    const numVal = parseFloat(match[1]);
    const unit = (match[2] || 'MB').toUpperCase();

    let freeMb = numVal;
    if (unit === 'GB') freeMb = numVal * 1024;
    else if (unit === 'KB') freeMb = numVal / 1024;

    // Default 4 GB (4096 MB); auto-scale nominal size only if free space exceeds 4 GB
    let totalGb = defaultTotalGb;
    if (freeMb > 32768) totalGb = 64;
    else if (freeMb > 16384) totalGb = 32;
    else if (freeMb > 8192) totalGb = 16;
    else if (freeMb > 4096) totalGb = 8;

    const totalMb = totalGb * 1024;
    const clampedFreeMb = Math.min(totalMb, Math.max(0, freeMb));
    const usedMb = Math.max(0, totalMb - clampedFreeMb);
    const usedPercent = parseFloat(((usedMb / totalMb) * 100).toFixed(1));

    const freeLabel =
      clampedFreeMb >= 1024
        ? `${(clampedFreeMb / 1024).toFixed(2)} GB free of ${totalGb} GB`
        : `${Math.round(clampedFreeMb)} MB free of ${totalGb} GB`;

    return {
      raw: statusStr,
      isError: false,
      hasNumericSpace: true,
      freeMb: Math.round(clampedFreeMb),
      totalMb,
      totalGb,
      usedMb: Math.round(usedMb),
      usedPercent,
      freeLabel,
      detailTooltip: `Terpakai: ${Math.round(usedMb)} MB (${usedPercent}%) • Tersisa: ${Math.round(clampedFreeMb)} MB dari ${totalMb} MB (${totalGb} GB)`,
    };
  }

  return {
    raw: statusStr,
    isError: false,
    hasNumericSpace: false,
    freeMb: defaultTotalGb * 1024,
    totalMb: defaultTotalGb * 1024,
    totalGb: defaultTotalGb,
    usedMb: 0,
    usedPercent: 0,
    freeLabel: `${defaultTotalGb} GB Ready`,
    detailTooltip: `Status kartu SD: ${statusStr} (Kapasitas ${defaultTotalGb} GB)`,
  };
}

/**
 * Calculate System Diagnostics
 */
export function calculateDiagnostics(latestRecord) {
  if (!latestRecord) {
    return {
      isOnline: false,
      statusLabel: 'OFFLINE',
      statusType: 'offline',
      statusDescription: 'Tidak Ada Data',
      uptimeFormatted: '0 Hari, 0 Jam, 0 Mnt',
      espTemp: 0,
      tempStatus: 'NORMAL',
      freeHeapKb: 0,
      wifiRssi: -90,
      wifiQuality: 'Weak',
      sdStatus: 'ERROR',
      sdStorage: parseSdStorageInfo('ERROR'),
      lastSeenWib: '-',
      lastSeenUtc: '-',
    };
  }

  const now = new Date();

  // Determine current WIB hour
  const wibNowStr = formatToWIB(now);
  const hourWibNow = parseInt(wibNowStr.substring(11, 13), 10);
  const isDaytimeNow = hourWibNow >= 6 && hourWibNow < 18;

  const diffMinutes = Math.abs((now.getTime() - latestRecord.dateObj.getTime()) / (1000 * 60));

  const latestWibStr = latestRecord.timestamp || formatToWIB(latestRecord.dateObj);
  const latestHourWib = latestWibStr.length >= 13 ? parseInt(latestWibStr.substring(11, 13), 10) : 12;
  const isLatestRecordNight = latestHourWib >= 18 || latestHourWib < 6;

  let isOnline = false;
  let statusLabel = 'OFFLINE';
  let statusType = 'offline'; // 'online' | 'standby' | 'offline'
  let statusDescription = 'Terputus';

  if (!isDaytimeNow || isLatestRecordNight) {
    // Nighttime (18:00 - 05:59 WIB) or end of solar generation:
    // Device intentionally sleeps / standby when solar panel is inactive
    isOnline = false;
    statusLabel = 'STANDBY (SLEEP)';
    statusType = 'standby';
    statusDescription = 'Non-Aktif (Malam Hari)';
  } else {
    // Daytime (06:00 - 18:00 WIB): Solar panel active
    // User requirement: Strict 30-minute timeout threshold
    if (diffMinutes <= 30) {
      isOnline = true;
      statusLabel = 'ONLINE';
      statusType = 'online';
      statusDescription = 'Aktif Transmisi';
    } else {
      isOnline = false;
      statusLabel = 'OFFLINE';
      statusType = 'offline';
      statusDescription = 'Gangguan Transmisi Siang';
    }
  }

  const espTemp = latestRecord.esp_temp || 0;
  const tempStatus = espTemp > 50 ? 'HIGH' : espTemp > 40 ? 'WARM' : 'NORMAL';

  const rssi = latestRecord.wifi_rssi || -90;
  let wifiQuality = 'Weak';
  if (rssi >= -60) wifiQuality = 'Excellent';
  else if (rssi >= -75) wifiQuality = 'Good';
  else if (rssi >= -85) wifiQuality = 'Fair';

  const sdStatusRaw = latestRecord.sd_status || 'MOUNTED';

  return {
    isOnline,
    statusLabel,
    statusType,
    statusDescription,
    uptimeFormatted: formatUptime(latestRecord.uptime_sec || 0),
    espTemp,
    tempStatus,
    freeHeapKb: (latestRecord.free_heap / 1024).toFixed(1),
    wifiRssi: rssi,
    wifiQuality,
    sdStatus: sdStatusRaw,
    sdStorage: parseSdStorageInfo(sdStatusRaw, 4),
    lastSeenWib: latestRecord.timestamp || '-',
    lastSeenUtc: latestRecord.timestampUtc || '-',
  };
}

/**
 * Calculate Energy Accumulation per period in WIB Timezone
 * Supports targetDate (YYYY-MM-DD) for historical daily inspection
 */
export function calculateEnergyPeriods(logs, targetDate = null) {
  if (!logs || logs.length === 0) {
    return {
      harianWh: 0,
      mingguanWh: 0,
      bulananWh: 0,
      activeDateStr: '',
      dailyChart: { labels: [], values: [] },
      weeklyChart: { labels: [], values: [] },
      monthlyChart: { labels: [], values: [] },
    };
  }

  const sorted = [...logs].sort((a, b) => a.dateObj - b.dateObj);
  const latestDateObj = sorted[sorted.length - 1].dateObj;
  const latestWibDateStr = formatToWIB(latestDateObj).substring(0, 10);
  const activeDateStr = targetDate || latestWibDateStr;

  // Filter logs for selected day WIB (since 00:00 WIB)
  const targetDayLogs = sorted.filter(item => {
    const wibStr = item.wibDateStr || (item.dateObj ? formatToWIB(item.dateObj).substring(0, 10) : '');
    return wibStr === activeDateStr;
  });

  const harianWh = targetDayLogs.length > 0
    ? Math.max(...targetDayLogs.map(item => Number(item.wh_pv_daily || 0)))
    : (targetDate ? 0 : Number(sorted[sorted.length - 1].wh_pv_daily || 0));

  const dailyMap = {};
  sorted.forEach(item => {
    const dateStr = item.wibDateStr || (item.dateObj ? formatToWIB(item.dateObj).substring(0, 10) : '');
    const val = Number(item.wh_pv_daily || 0);
    if (!dailyMap[dateStr] || val > dailyMap[dateStr]) {
      dailyMap[dateStr] = val;
    }
  });

  const weeklyMap = {};
  Object.keys(dailyMap).forEach(dateStr => {
    const date = new Date(dateStr);
    const weekNum = getWeekNumber(date);
    const key = `Minggu ${weekNum[1]} (${date.getFullYear()})`;
    weeklyMap[key] = (weeklyMap[key] || 0) + dailyMap[dateStr];
  });

  const monthlyMap = {};
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  Object.keys(dailyMap).forEach(dateStr => {
    const date = new Date(dateStr);
    const key = `${monthNames[date.getMonth()]} ${date.getFullYear()}`;
    monthlyMap[key] = (monthlyMap[key] || 0) + dailyMap[dateStr];
  });

  const mingguanWh = Object.values(weeklyMap).length > 0
    ? Object.values(weeklyMap)[Object.values(weeklyMap).length - 1]
    : harianWh;

  const bulananWh = Object.values(monthlyMap).length > 0
    ? Object.values(monthlyMap)[Object.values(monthlyMap).length - 1]
    : harianWh;

  return {
    harianWh: parseFloat(harianWh.toFixed(2)),
    mingguanWh: parseFloat(mingguanWh.toFixed(2)),
    bulananWh: parseFloat(bulananWh.toFixed(2)),
    activeDateStr,
    dailyChart: { labels: Object.keys(dailyMap), values: Object.values(dailyMap).map(v => parseFloat(v.toFixed(2))) },
    weeklyChart: { labels: Object.keys(weeklyMap), values: Object.values(weeklyMap).map(v => parseFloat(v.toFixed(2))) },
    monthlyChart: { labels: Object.keys(monthlyMap), values: Object.values(monthlyMap).map(v => parseFloat(v.toFixed(2))) },
  };
}

/**
 * Calculate 10-minute Wh energy change and comparison against daily total Wh
 */
export function calculate10MinWhStats(logs, targetDate = null) {
  if (!logs || logs.length === 0) {
    return {
      wh10mChange: 0,
      wh10mChangeFormatted: '+0.00 Wh',
      whBelowDaily: 0,
      whBelowDailyFormatted: '0.00 Wh',
      percentageOfDaily: '0.0%'
    };
  }

  const sorted = [...logs].sort((a, b) => a.dateObj - b.dateObj);
  let relevantLogs = sorted;

  if (targetDate) {
    const filtered = sorted.filter(item => {
      const itemDateStr = item.wibDateStr || (item.dateObj ? formatToWIB(item.dateObj).substring(0, 10) : '');
      return itemDateStr === targetDate;
    });
    if (filtered.length > 0) {
      relevantLogs = filtered;
    }
  }

  const latestRecord = relevantLogs[relevantLogs.length - 1];
  const latestWh = Number(latestRecord.wh_pv_daily || 0);

  // Find record ~10 minutes ago
  const latestTimeMs = latestRecord.dateObj.getTime();
  const tenMinAgoMs = latestTimeMs - 10 * 60 * 1000;

  let prevRecord = null;
  for (let i = relevantLogs.length - 2; i >= 0; i--) {
    if (relevantLogs[i].dateObj.getTime() <= tenMinAgoMs + 2 * 60 * 1000) {
      prevRecord = relevantLogs[i];
      break;
    }
  }

  if (!prevRecord && relevantLogs.length >= 2) {
    prevRecord = relevantLogs[relevantLogs.length - 2];
  }

  const prevWh = prevRecord ? Number(prevRecord.wh_pv_daily || 0) : 0;
  let wh10mChange = latestWh - prevWh;
  if (wh10mChange < 0 || isNaN(wh10mChange)) {
    // Estimate from current power if log reset or gap occurred
    wh10mChange = (Number(latestRecord.p_pv || 0) * 10) / 60;
  }

  const whBelowDaily = Math.max(0, latestWh - wh10mChange);
  const percentageOfDaily = latestWh > 0 ? ((wh10mChange / latestWh) * 100).toFixed(1) + '%' : '0%';

  return {
    wh10mChange: parseFloat(wh10mChange.toFixed(2)),
    wh10mChangeFormatted: `${wh10mChange >= 0 ? '+' : ''}${wh10mChange.toFixed(2)} Wh`,
    whBelowDaily: parseFloat(whBelowDaily.toFixed(2)),
    whBelowDailyFormatted: `-${whBelowDaily.toFixed(2)} Wh`,
    percentageOfDaily
  };
}

function getWeekNumber(d) {
  d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return [d.getUTCFullYear(), weekNo];
}

/**
 * Filter logs based on period selection ('harian' | 'mingguan' | 'bulanan')
 * In 'harian' mode: supports targetDate ('YYYY-MM-DD') for viewing specific past days in 10-minute detail
 */
export function filterLogsByPeriod(logs, period = 'harian', targetDate = null) {
  if (!logs || logs.length === 0) return [];

  const sorted = [...logs].sort((a, b) => a.dateObj - b.dateObj);
  const latestRecord = sorted[sorted.length - 1];
  const latestDate = latestRecord.dateObj;
  const latestWibDateStr = latestRecord.wibDateStr || (latestDate ? formatToWIB(latestDate).substring(0, 10) : '');

  if (period === 'harian') {
    const activeDate = targetDate || latestWibDateStr;
    const targetDayLogs = sorted.filter(item => {
      const itemDateStr = item.wibDateStr || (item.dateObj ? formatToWIB(item.dateObj).substring(0, 10) : '');
      return itemDateStr === activeDate;
    });

    if (targetDayLogs.length > 0) {
      return targetDayLogs;
    }

    // If specific target date was requested and has no data, return empty so chart shows "No data for this date"
    if (targetDate) {
      return [];
    }

    // Fallback to last 24h if latest day has fewer than 2 records and no specific date was picked
    const cutoff24h = new Date(latestDate.getTime() - 24 * 60 * 60 * 1000);
    return sorted.filter(item => item.dateObj >= cutoff24h);
  }

  if (period === 'mingguan') {
    // Show last 7 days of data relative to targetDate (if given) or latestDate
    let refDate = latestDate;
    if (targetDate) {
      const parsed = new Date(targetDate + 'T23:59:59');
      if (!isNaN(parsed.getTime())) refDate = parsed;
    }
    const cutoff7d = new Date(refDate.getTime() - 7 * 24 * 60 * 60 * 1000);
    const filtered = sorted.filter(item => item.dateObj >= cutoff7d && item.dateObj <= refDate);
    if (filtered.length > 150) {
      const step = Math.ceil(filtered.length / 150);
      return filtered.filter((_, idx) => idx % step === 0 || idx === filtered.length - 1);
    }
    return filtered;
  }

  if (period === 'bulanan') {
    // Show full month timeline
    if (sorted.length > 250) {
      const step = Math.ceil(sorted.length / 250);
      return sorted.filter((_, idx) => idx % step === 0 || idx === sorted.length - 1);
    }
    return sorted;
  }

  return sorted;
}

/**
 * Calculate Sunshine Duration per period in WIB Timezone
 * Supports targetDate (YYYY-MM-DD) for historical daily inspection
 */
export function calculateSunshinePeriods(logs, targetDate = null) {
  if (!logs || logs.length === 0) {
    return {
      harianHours: 0,
      mingguanHours: 0,
      bulananHours: 0,
      activeDateStr: '',
      dailyChart: { labels: [], values: [] },
      weeklyChart: { labels: [], values: [] },
      monthlyChart: { labels: [], values: [] },
    };
  }

  const sorted = [...logs].sort((a, b) => a.dateObj - b.dateObj);
  const latestDateObj = sorted[sorted.length - 1].dateObj;
  const latestWibDateStr = formatToWIB(latestDateObj).substring(0, 10);
  const activeDateStr = targetDate || latestWibDateStr;

  // Filter logs for selected day WIB (since 00:00 WIB)
  const targetDayLogs = sorted.filter(item => {
    const wibStr = item.wibDateStr || (item.dateObj ? formatToWIB(item.dateObj).substring(0, 10) : '');
    return wibStr === activeDateStr;
  });

  const harianHours = targetDayLogs.length > 0
    ? Math.max(...targetDayLogs.map(item => Number(item.sunshine_hours_daily || 0)))
    : (targetDate ? 0 : Number(sorted[sorted.length - 1].sunshine_hours_daily || 0));

  const dailyMap = {};
  sorted.forEach(item => {
    const dateStr = item.wibDateStr || (item.dateObj ? formatToWIB(item.dateObj).substring(0, 10) : '');
    const val = Number(item.sunshine_hours_daily || 0);
    if (!dailyMap[dateStr] || val > dailyMap[dateStr]) {
      dailyMap[dateStr] = val;
    }
  });

  const weeklyMap = {};
  Object.keys(dailyMap).forEach(dateStr => {
    const date = new Date(dateStr);
    const weekNum = getWeekNumber(date);
    const key = `Minggu ${weekNum[1]} (${date.getFullYear()})`;
    weeklyMap[key] = (weeklyMap[key] || 0) + dailyMap[dateStr];
  });

  const monthlyMap = {};
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  Object.keys(dailyMap).forEach(dateStr => {
    const date = new Date(dateStr);
    const key = `${monthNames[date.getMonth()]} ${date.getFullYear()}`;
    monthlyMap[key] = (monthlyMap[key] || 0) + dailyMap[dateStr];
  });

  const mingguanHours = Object.values(weeklyMap).length > 0
    ? Object.values(weeklyMap)[Object.values(weeklyMap).length - 1]
    : harianHours;

  const bulananHours = Object.values(monthlyMap).length > 0
    ? Object.values(monthlyMap)[Object.values(monthlyMap).length - 1]
    : harianHours;

  return {
    harianHours: parseFloat(harianHours.toFixed(2)),
    mingguanHours: parseFloat(mingguanHours.toFixed(2)),
    bulananHours: parseFloat(bulananHours.toFixed(2)),
    activeDateStr,
    dailyChart: { labels: Object.keys(dailyMap), values: Object.values(dailyMap).map(v => parseFloat(v.toFixed(2))) },
    weeklyChart: { labels: Object.keys(weeklyMap), values: Object.values(weeklyMap).map(v => parseFloat(v.toFixed(2))) },
    monthlyChart: { labels: Object.keys(monthlyMap), values: Object.values(monthlyMap).map(v => parseFloat(v.toFixed(2))) },
  };
}

/**
 * Extract all unique dates available in logs (YYYY-MM-DD), sorted chronologically
 */
export function getAvailableDates(logs) {
  if (!logs || logs.length === 0) return [];
  const dateSet = new Set();
  logs.forEach(item => {
    const dStr = item.wibDateStr || (item.dateObj ? formatToWIB(item.dateObj).substring(0, 10) : '');
    if (dStr && dStr.length === 10) dateSet.add(dStr);
  });
  return Array.from(dateSet).sort();
}

/**
 * Get latest date available in logs (YYYY-MM-DD)
 */
export function getLatestDate(logs) {
  if (!logs || logs.length === 0) return '';
  const sorted = [...logs].sort((a, b) => a.dateObj - b.dateObj);
  const last = sorted[sorted.length - 1];
  return last.wibDateStr || (last.dateObj ? formatToWIB(last.dateObj).substring(0, 10) : '');
}

/**
 * Format YYYY-MM-DD string to friendly Indonesian date, e.g. "19 Oktober 2026"
 */
export function formatIndonesianDate(dateStr) {
  if (!dateStr) return '-';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return dateStr;
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const day = parseInt(parts[2], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const year = parts[0];
  return `${day} ${monthNames[monthIdx] || parts[1]} ${year}`;
}



