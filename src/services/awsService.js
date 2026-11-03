import * as XLSX from 'xlsx';
import Papa from 'papaparse';

/**
 * Format a Date object to YYYY-MM-DD string
 */
export function toDateStr(d) {
  if (!d || isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Format a Date object to HH:mm string
 */
export function toTimeStr(d) {
  if (!d || isNaN(d.getTime())) return '';
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${min}`;
}

/**
 * Parse date string from AWS format (e.g. "2026-10-01 00:00:00+00" or "2026-10-01 00:00:00")
 * Returns a valid Date object.
 */
export function parseAwsTimestamp(rawStr) {
  if (!rawStr) return new Date(NaN);
  const clean = String(rawStr).trim();

  // If already standard ISO with timezone e.g. "2026-10-01 00:00:00+00"
  if (clean.includes('+') || clean.endsWith('Z')) {
    const formatted = clean.replace(' ', 'T');
    const d = new Date(formatted);
    if (!isNaN(d.getTime())) return d;
  }

  // Fallback: parse as UTC or ISO
  const iso = clean.replace(' ', 'T') + 'Z';
  const d = new Date(iso);
  if (!isNaN(d.getTime())) return d;

  return new Date(clean);
}

/**
 * Parse an uploaded AWS Pyranometer file (Excel .xlsx / .xls or CSV .csv)
 *
 * @param {ArrayBuffer | string} fileData - Binary buffer or string
 * @param {string} fileName - Original uploaded file name
 * @returns {object} { records, metadata, error }
 */
export function parseAwsFile(fileData, fileName = '') {
  try {
    let rawRows = [];
    const isExcel = fileName.toLowerCase().endsWith('.xlsx') || fileName.toLowerCase().endsWith('.xls');

    if (isExcel) {
      const workbook = XLSX.read(fileData, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[firstSheetName];
      rawRows = XLSX.utils.sheet_to_json(sheet, { defval: null });
    } else {
      // CSV format
      const parsed = Papa.parse(fileData, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
      });
      rawRows = parsed.data || [];
    }

    if (!rawRows || rawRows.length === 0) {
      return { records: [], metadata: null, error: 'Berkas kosong atau tidak memiliki data.' };
    }

    // Inspect columns from first row
    const firstRow = rawRows[0] || {};
    const keyMap = {};
    Object.keys(firstRow).forEach((k) => {
      keyMap[k.trim().toLowerCase()] = k;
    });

    // Detect column keys flexibly
    const colTanggal =
      keyMap['tanggal'] ||
      keyMap['waktu'] ||
      keyMap['timestamp'] ||
      keyMap['datetime'] ||
      keyMap['time'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('tanggal') || k.toLowerCase().includes('waktu'));

    const colSrAvg =
      keyMap['sr_avg'] ||
      keyMap['sr'] ||
      keyMap['solar_radiation'] ||
      keyMap['radiasi'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('sr_avg') || k.toLowerCase().includes('solar'));

    const colSrMax =
      keyMap['sr_max'] ||
      keyMap['radiasi_max'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('sr_max'));

    const colTemp =
      keyMap['tt_air_avg'] ||
      keyMap['temp'] ||
      keyMap['suhu'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('tt_air_avg') || k.toLowerCase().includes('temp'));

    const colRh =
      keyMap['rh_avg'] ||
      keyMap['rh'] ||
      keyMap['kelembaban'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('rh_avg') || k.toLowerCase().includes('rh'));

    const colWs =
      keyMap['ws_avg'] ||
      keyMap['ws'] ||
      keyMap['kecepatan_angin'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('ws_avg'));

    const colStationName =
      keyMap['nama stasiun'] ||
      keyMap['nama_stasiun'] ||
      keyMap['station_name'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('nama stasiun') || k.toLowerCase().includes('stasiun'));

    const colStationId =
      keyMap['id stasiun'] ||
      keyMap['id_stasiun'] ||
      keyMap['station_id'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('id stasiun'));

    const colLat =
      keyMap['lattitude'] ||
      keyMap['latitude'] ||
      keyMap['lat'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('lat'));

    const colLon =
      keyMap['longitude'] ||
      keyMap['lon'] ||
      Object.keys(firstRow).find((k) => k.toLowerCase().includes('lon'));

    if (!colTanggal || !colSrAvg) {
      return {
        records: [],
        metadata: null,
        error: `Kolom wajib tidak ditemukan. Berkas harus memiliki kolom tanggal/waktu ('Tanggal') dan radiasi pyranometer ('sr_avg'). Ditemukan kolom: ${Object.keys(firstRow).join(', ')}`,
      };
    }

    // Extract station metadata
    const stationName = firstRow[colStationName] || 'AWS Pyranometer';
    const stationId = firstRow[colStationId] || 'AWS';
    const latitude = parseFloat(firstRow[colLat]) || null;
    const longitude = parseFloat(firstRow[colLon]) || null;

    const records = [];
    const monthsSet = new Set();

    rawRows.forEach((row, idx) => {
      if (!row || typeof row !== 'object') return;

      const rawT = row[colTanggal];
      if (!rawT) return;

      const rawSr = parseFloat(row[colSrAvg]);
      if (isNaN(rawSr)) return;

      const utcDate = parseAwsTimestamp(rawT);
      if (isNaN(utcDate.getTime())) return;

      // Calculate WIB Date (+7 hours from UTC)
      const wibDate = new Date(utcDate.getTime() + 7 * 3600 * 1000);

      const isoUtc = utcDate.toISOString();
      const isoWib = wibDate.toISOString();

      const utcDateStr = isoUtc.substring(0, 10);
      const utcTimeStr = isoUtc.substring(11, 16);
      const utcHour = parseInt(isoUtc.substring(11, 13), 10);

      const wibDateStr = isoWib.substring(0, 10);
      const wibTimeStr = isoWib.substring(11, 16);
      const wibHour = parseInt(isoWib.substring(11, 13), 10);

      // Snap 10-minute slot key (e.g. 09:40)
      const wibMin = parseInt(isoWib.substring(14, 16), 10);
      const wibMinRound = Math.round(wibMin / 10) * 10;
      const wibHourAdj = String(wibHour + Math.floor(wibMinRound / 60)).padStart(2, '0');
      const wibMinAdj = String(wibMinRound % 60).padStart(2, '0');
      const wibSlot10Key = `${wibDateStr} ${wibHourAdj}:${wibMinAdj}`;
      const wibHourKey = `${wibDateStr} ${isoWib.substring(11, 13)}:00`;

      // Snap 10-minute slot key for UTC (UTC Standar)
      const utcMin = parseInt(isoUtc.substring(14, 16), 10);
      const utcMinRound = Math.round(utcMin / 10) * 10;
      const utcHourAdj = String(utcHour + Math.floor(utcMinRound / 60)).padStart(2, '0');
      const utcMinAdj = String(utcMinRound % 60).padStart(2, '0');
      const utcSlot10Key = `${utcDateStr} ${utcHourAdj}:${utcMinAdj}`;
      const utcHourKey = `${utcDateStr} ${isoUtc.substring(11, 13)}:00`;

      // Track unique months for Google Sheets automatic fetching (e.g. '2026-10' -> 'Log_2026_10')
      monthsSet.add(wibDateStr.substring(0, 7));

      // Clamping unphysical radiation values (night < 0 clamped to 0, spikes capped at 1500 W/m²)
      const sr_avg = Math.max(0, Math.min(1500, rawSr));
      const sr_max = colSrMax && !isNaN(parseFloat(row[colSrMax])) ? Math.max(0, parseFloat(row[colSrMax])) : sr_avg;

      records.push({
        id: `AWS_${idx}`,
        utcDateObj: utcDate,
        wibDateObj: wibDate,
        utcDateStr,
        utcTimeStr,
        utcHour,
        wibDateStr,
        wibTimeStr,
        wibHour,
        wibSlot10Key,
        wibHourKey,
        utcSlot10Key,
        utcHourKey,
        sr_avg: parseFloat(sr_avg.toFixed(2)),
        sr_max: parseFloat(sr_max.toFixed(2)),
        temp: colTemp && !isNaN(parseFloat(row[colTemp])) ? parseFloat(parseFloat(row[colTemp]).toFixed(1)) : null,
        rh: colRh && !isNaN(parseFloat(row[colRh])) ? parseFloat(parseFloat(row[colRh]).toFixed(1)) : null,
        ws: colWs && !isNaN(parseFloat(row[colWs])) ? parseFloat(parseFloat(row[colWs]).toFixed(2)) : null,
      });
    });

    const months = Array.from(monthsSet).sort();
    const sheetNames = months.map((ym) => {
      const [y, m] = ym.split('-');
      return `Log_${y}_${m}`;
    });

    const monthLabels = {
      '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April',
      '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus',
      '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Desember',
    };

    const monthNamesStr = months
      .map((ym) => {
        const [y, m] = ym.split('-');
        return `${monthLabels[m] || m} ${y}`;
      })
      .join(', ');

    const firstDate = records[0]?.wibDateStr || '';
    const lastDate = records[records.length - 1]?.wibDateStr || '';
    const dateRangeStr = firstDate && lastDate ? `${firstDate} s/d ${lastDate}` : '';

    const metadata = {
      stationName,
      stationId,
      latitude,
      longitude,
      totalRows: records.length,
      months,
      sheetNames,
      monthNamesStr,
      dateRangeStr,
      fileName,
    };

    return { records, metadata, error: null };
  } catch (err) {
    console.error('Error parsing AWS file:', err);
    return { records: [], metadata: null, error: `Gagal memproses berkas AWS: ${err.message}` };
  }
}

/**
 * Helper to test if a date string matches a given filter (Harian, Mingguan range, Bulanan, or ALL)
 */
export function matchesAwsDateFilter(dateStr, filter) {
  if (!filter || filter === 'ALL') return true;
  if (!dateStr) return false;
  if (Array.isArray(filter)) return filter.includes(dateStr);
  if (filter instanceof Set) return filter.has(dateStr);
  if (typeof filter === 'function') return filter(dateStr);
  if (typeof filter === 'object' && filter !== null) {
    if (filter.dates && Array.isArray(filter.dates)) {
      return filter.dates.includes(dateStr);
    }
    const { startDate, endDate } = filter;
    if (startDate && dateStr < startDate) return false;
    if (endDate && dateStr > endDate) return false;
    return true;
  }
  if (typeof filter === 'string') {
    if (filter.length === 7 && filter.includes('-')) {
      return dateStr.startsWith(filter);
    }
    return dateStr === filter;
  }
  return true;
}

/**
 * Split a sorted list of unique date strings (YYYY-MM-DD) into structured weeks
 */
export function getAvailableWeeks(sortedDates = []) {
  if (!sortedDates || !sortedDates.length) return [];

  const monthGroups = {};
  sortedDates.forEach((d) => {
    const ym = d.substring(0, 7);
    if (!monthGroups[ym]) monthGroups[ym] = [];
    monthGroups[ym].push(d);
  });

  const MONTH_NAMES = {
    '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April',
    '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus',
    '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Desember',
  };

  const weeks = [];

  Object.entries(monthGroups).forEach(([ym, dates]) => {
    const [year, month] = ym.split('-');
    const monthName = MONTH_NAMES[month] || month;

    const weekDefs = [
      { startDay: 1, endDay: 7, weekNum: 1 },
      { startDay: 8, endDay: 14, weekNum: 2 },
      { startDay: 15, endDay: 21, weekNum: 3 },
      { startDay: 22, endDay: 28, weekNum: 4 },
      { startDay: 29, endDay: 31, weekNum: 5 },
    ];

    weekDefs.forEach(({ startDay, endDay, weekNum }) => {
      const weekDates = dates.filter((d) => {
        const day = parseInt(d.substring(8, 10), 10);
        return day >= startDay && day <= endDay;
      });

      if (weekDates.length > 0) {
        const startStr = weekDates[0];
        const endStr = weekDates[weekDates.length - 1];
        const startD = startStr.substring(8, 10);
        const endD = endStr.substring(8, 10);

        weeks.push({
          id: `${ym}-W${weekNum}`,
          key: `${ym}-W${weekNum}`,
          weekNum,
          monthStr: ym,
          year,
          monthName,
          label: `Minggu ${weekNum}: ${startD} - ${endD} ${monthName} ${year} (${weekDates.length} Hari)`,
          shortLabel: `Minggu ${weekNum} (${startD}-${endD} ${monthName.substring(0, 3)})`,
          startDate: startStr,
          endDate: endStr,
          dates: weekDates,
        });
      }
    });
  });

  return weeks;
}

/**
 * Extract unique months from sorted date strings (YYYY-MM-DD)
 */
export function getAvailableMonths(sortedDates = []) {
  if (!sortedDates || !sortedDates.length) return [];

  const monthMap = new Map();
  const MONTH_NAMES = {
    '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April',
    '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus',
    '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Desember',
  };

  sortedDates.forEach((d) => {
    const ym = d.substring(0, 7);
    if (!monthMap.has(ym)) monthMap.set(ym, []);
    monthMap.get(ym).push(d);
  });

  const months = [];
  monthMap.forEach((dates, ym) => {
    const [year, month] = ym.split('-');
    const monthName = MONTH_NAMES[month] || month;
    months.push({
      id: ym,
      monthStr: ym,
      label: `${monthName} ${year} (${dates.length} Hari)`,
      shortLabel: `${monthName} ${year}`,
      startDate: dates[0],
      endDate: dates[dates.length - 1],
      dates,
    });
  });

  return months;
}

/**
 * Helper to extract consistent date and time string from a sensor log record,
 * respecting the requested comparison timezone ('WIB' or 'UTC').
 */
export function getSensorTimestamp(log, timeZone = 'WIB') {
  if (timeZone === 'UTC') {
    // 1. If timestampUtc is present (e.g. '2026-10-30 02:40:00' or ISO)
    if (log.timestampUtc && String(log.timestampUtc).length >= 16) {
      const clean = String(log.timestampUtc).replace('T', ' ');
      return {
        dateStr: clean.substring(0, 10),
        timeStr: clean.substring(11, 16),
      };
    }

    // 2. If dateObj is valid UTC Date object
    if (log.dateObj && !isNaN(log.dateObj.getTime())) {
      const iso = log.dateObj.toISOString();
      return {
        dateStr: iso.substring(0, 10),
        timeStr: iso.substring(11, 16),
      };
    }

    // 3. Fallback: Parse WIB timestamp and subtract 7 hours
    const wibStr = log.timestamp || (log.wibDateStr && log.wibTimeStr ? `${log.wibDateStr} ${log.wibTimeStr}` : '');
    if (wibStr && wibStr.length >= 16) {
      const parsedWib = new Date(wibStr.replace(' ', 'T') + '+07:00');
      if (!isNaN(parsedWib.getTime())) {
        const iso = parsedWib.toISOString();
        return {
          dateStr: iso.substring(0, 10),
          timeStr: iso.substring(11, 16),
        };
      }
    }

    return { dateStr: '', timeStr: '' };
  } else {
    // WIB (Default)
    const dateStr = log.wibDateStr || (log.timestamp ? log.timestamp.substring(0, 10) : '');
    const timeStr = log.wibTimeStr || (log.timestamp && log.timestamp.length >= 16 ? log.timestamp.substring(11, 16) : '');
    return { dateStr, timeStr };
  }
}

/**
 * Resample & align sensor logs with AWS Pyranometer records.
 *
 * @param {Array} sensorLogs - Solar panel logs from Google Sheets / sensor
 * @param {Array} awsRecords - Parsed AWS Pyranometer records
 * @param {object} options
 * @param {'10min' | 'hourly'} options.resolution - '10min' (slot 10 menit presisi) or 'hourly' (resampling per jam)
 * @param {boolean} options.daylightOnly - Filter only daylight hours (06:00 - 18:00 WIB)
 * @param {string} options.timeZone - 'WIB' or 'UTC'
 * @param {string | object | Array} options.dateFilter - Specific 'YYYY-MM-DD', 'YYYY-MM', range object, or 'ALL'
 * @returns {Array} Aligned comparison records
 */
export function alignAwsData(sensorLogs = [], awsRecords = [], options = {}) {
  const {
    resolution = '10min',
    daylightOnly = false,
    timeZone = 'WIB',
    dateFilter = 'ALL',
    panelScale = 1, // 1: 50 Wp (0.25 m² asli), 4: ekivalen 1 m² (0.25 m² * 4)
  } = options;

  const scale = Number(panelScale) === 4 ? 4 : 1;

  if (!sensorLogs.length || !awsRecords.length) return [];

  // Group panel sensor data by matching key in the target timezone (WIB or UTC)
  const sensorMap = new Map();
  const sensorDateSet = new Set();

  sensorLogs.forEach((log) => {
    const { dateStr, timeStr } = getSensorTimestamp(log, timeZone);
    if (!dateStr || !timeStr) return;
    sensorDateSet.add(dateStr);

    let key = '';
    if (resolution === '10min') {
      // Snap minute to nearest 10 (00, 10, 20, 30, 40, 50)
      const hh = parseInt(timeStr.substring(0, 2), 10);
      const mm = parseInt(timeStr.substring(3, 5), 10);
      const mmRound = Math.round(mm / 10) * 10;
      const hhAdj = String(hh + Math.floor(mmRound / 60)).padStart(2, '0');
      const mmAdj = String(mmRound % 60).padStart(2, '0');
      key = `${dateStr} ${hhAdj}:${mmAdj}`;
    } else {
      // Hourly slot: 'YYYY-MM-DD HH:00'
      const hh = timeStr.substring(0, 2);
      key = `${dateStr} ${hh}:00`;
    }

    if (!sensorMap.has(key)) {
      sensorMap.set(key, {
        p_pv: [],
        p_bat: [],
        v_pv: [],
        v_bat: [],
        lux: [],
        pv_normalized: [],
        dump_load_pwm: [],
      });
    }

    const bucket = sensorMap.get(key);
    if (log.p_pv !== undefined) bucket.p_pv.push(log.p_pv);
    if (log.p_bat !== undefined) bucket.p_bat.push(log.p_bat);
    if (log.v_pv !== undefined) bucket.v_pv.push(log.v_pv);
    if (log.v_bat !== undefined) bucket.v_bat.push(log.v_bat);
    if (log.lux_val !== undefined) bucket.lux.push(log.lux_val);
    if (log.pv_normalized !== undefined) bucket.pv_normalized.push(log.pv_normalized);

    let pwm = log.dump_load_pwm;
    if (pwm === undefined && log.load_status) {
      const match = String(log.load_status).match(/(\d+)/);
      if (match) pwm = parseInt(match[1], 10);
      else if (String(log.load_status).toUpperCase().includes('ON')) pwm = 100;
      else pwm = 0;
    }
    if (pwm !== undefined && !isNaN(pwm)) bucket.dump_load_pwm.push(pwm);
  });

  // Group or iterate AWS records
  const aligned = [];

  if (resolution === '10min') {
    // 10-Minute interval comparison
    awsRecords.forEach((aws) => {
      const dateStr = timeZone === 'WIB' ? aws.wibDateStr : aws.utcDateStr;
      const hourNum = timeZone === 'WIB' ? aws.wibHour : aws.utcHour;
      const matchKey = timeZone === 'WIB' ? aws.wibSlot10Key : aws.utcSlot10Key;

      // Date filter (supports Harian, Mingguan range, Bulanan, or ALL)
      if (!matchesAwsDateFilter(dateStr, dateFilter)) return;

      // Daylight filter (06:00 - 18:00 WIB)
      if (daylightOnly) {
        if (timeZone === 'WIB') {
          if (hourNum < 6 || hourNum > 18) return;
        } else {
          if (hourNum > 11 && hourNum < 23) return;
        }
      }

      const sBucket = sensorMap.get(matchKey);
      let wattPv = 0;
      let wattBat = 0;
      let vPv = 0;
      let vBat = 0;
      let lux = 0;
      let pvNorm = 0;
      let dumpPwm = 0;

      if (sBucket && sBucket.p_pv.length > 0) {
        const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
        wattPv = avg(sBucket.p_pv);
        wattBat = avg(sBucket.p_bat);
        vPv = avg(sBucket.v_pv);
        vBat = avg(sBucket.v_bat);
        lux = sBucket.lux.length > 0 ? avg(sBucket.lux) : 0;
        pvNorm = sBucket.pv_normalized.length > 0 ? avg(sBucket.pv_normalized) : 0;
        dumpPwm = sBucket.dump_load_pwm.length > 0 ? avg(sBucket.dump_load_pwm) : 0;
      } else {
        if (daylightOnly) return; // Skip daylight hours without sensor reading
        if (!sensorDateSet.has(dateStr)) return; // Skip days outside panel recording period

        // At night in 24h mode, generation is physically 0
        wattPv = 0;
        wattBat = 0;
        vPv = 0;
        vBat = 0;
        lux = 0;
        pvNorm = 0;
        dumpPwm = 0;
      }

      const rawPv = parseFloat(wattPv.toFixed(2));
      const scaledPv = parseFloat((rawPv * scale).toFixed(2));
      const pv1m2 = parseFloat((rawPv * 4.0).toFixed(2));
      const eff = aws.sr_avg > 25 ? parseFloat(((pv1m2 / aws.sr_avg) * 100).toFixed(1)) : null;

      aligned.push({
        key: matchKey,
        timeKey: matchKey,
        displayTime: timeZone === 'WIB' ? `${aws.wibDateStr.substring(5)} ${aws.wibTimeStr}` : `${aws.utcDateStr.substring(5)} ${aws.utcTimeStr}`,
        wibTimestamp: `${aws.wibDateStr} ${aws.wibTimeStr}`,
        utcTimestamp: `${aws.utcDateStr} ${aws.utcTimeStr}`,
        dateStr,
        hour: hourNum,
        aws_sr: aws.sr_avg,
        aws_sr_max: aws.sr_max,
        temp_air: aws.temp,
        rh_air: aws.rh,
        watt_pv: scaledPv,
        watt_pv_raw: rawPv,
        watt_pv_1m2: pv1m2,
        panel_scale: scale,
        efficiency_pct: eff,
        watt_bat: parseFloat(wattBat.toFixed(2)),
        v_pv: parseFloat(vPv.toFixed(2)),
        v_bat: parseFloat(vBat.toFixed(2)),
        lux: parseFloat(lux.toFixed(1)),
        pv_norm: parseFloat(pvNorm.toFixed(1)),
        dump_pwm: parseFloat(dumpPwm.toFixed(0)),
      });
    });
  } else {
    // Hourly Resampling comparison
    const awsHourlyMap = new Map();
    awsRecords.forEach((aws) => {
      const matchKey = timeZone === 'WIB' ? aws.wibHourKey : (aws.utcHourKey || `${aws.utcDateStr} ${String(aws.utcHour).padStart(2, '0')}:00`);
      const dateStr = timeZone === 'WIB' ? aws.wibDateStr : aws.utcDateStr;
      const hourNum = timeZone === 'WIB' ? aws.wibHour : aws.utcHour;

      if (!awsHourlyMap.has(matchKey)) {
        awsHourlyMap.set(matchKey, {
          sr: [],
          sr_max: [],
          temp: [],
          rh: [],
          dateStr,
          hourNum,
          wibTimestamp: `${aws.wibDateStr} ${String(aws.wibHour).padStart(2, '0')}:00`,
          utcTimestamp: `${aws.utcDateStr} ${String(aws.utcHour).padStart(2, '0')}:00`,
        });
      }
      const b = awsHourlyMap.get(matchKey);
      b.sr.push(aws.sr_avg);
      b.sr_max.push(aws.sr_max);
      if (aws.temp !== null) b.temp.push(aws.temp);
      if (aws.rh !== null) b.rh.push(aws.rh);
    });

    awsHourlyMap.forEach((awsHour, hourKey) => {
      const { dateStr, hourNum, sr, sr_max, temp, rh } = awsHour;

      // Date filter (supports Harian, Mingguan range, Bulanan, or ALL)
      if (!matchesAwsDateFilter(dateStr, dateFilter)) return;

      if (daylightOnly) {
        if (timeZone === 'WIB') {
          if (hourNum < 6 || hourNum > 18) return;
        } else {
          if (hourNum > 11 && hourNum < 23) return;
        }
      }

      const sBucket = sensorMap.get(hourKey);
      let wattPv = 0;
      let wattBat = 0;
      let vPv = 0;
      let vBat = 0;
      let lux = 0;
      let pvNorm = 0;
      let dumpPwm = 0;

      if (sBucket && sBucket.p_pv.length > 0) {
        const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
        wattPv = avg(sBucket.p_pv);
        wattBat = avg(sBucket.p_bat);
        vPv = avg(sBucket.v_pv);
        vBat = avg(sBucket.v_bat);
        lux = sBucket.lux.length > 0 ? avg(sBucket.lux) : 0;
        pvNorm = sBucket.pv_normalized.length > 0 ? avg(sBucket.pv_normalized) : 0;
        dumpPwm = sBucket.dump_load_pwm.length > 0 ? avg(sBucket.dump_load_pwm) : 0;
      } else {
        if (daylightOnly) return;
        if (!sensorDateSet.has(dateStr)) return;
        wattPv = 0;
        wattBat = 0;
        vPv = 0;
        vBat = 0;
        lux = 0;
        pvNorm = 0;
        dumpPwm = 0;
      }

      const avgSr = sr.reduce((a, b) => a + b, 0) / sr.length;
      const maxSr = Math.max(...sr_max);
      const avgTemp = temp.length > 0 ? temp.reduce((a, b) => a + b, 0) / temp.length : null;
      const avgRh = rh.length > 0 ? rh.reduce((a, b) => a + b, 0) / rh.length : null;

      const rawPv = parseFloat(wattPv.toFixed(2));
      const scaledPv = parseFloat((rawPv * scale).toFixed(2));
      const pv1m2 = parseFloat((rawPv * 4.0).toFixed(2));
      const eff = avgSr > 25 ? parseFloat(((pv1m2 / avgSr) * 100).toFixed(1)) : null;

      aligned.push({
        key: hourKey,
        timeKey: hourKey,
        displayTime: hourKey.substring(5),
        wibTimestamp: awsHour.wibTimestamp,
        utcTimestamp: awsHour.utcTimestamp,
        dateStr,
        hour: hourNum,
        aws_sr: parseFloat(avgSr.toFixed(2)),
        aws_sr_max: parseFloat(maxSr.toFixed(2)),
        temp_air: avgTemp !== null ? parseFloat(avgTemp.toFixed(1)) : null,
        rh_air: avgRh !== null ? parseFloat(avgRh.toFixed(1)) : null,
        watt_pv: scaledPv,
        watt_pv_raw: rawPv,
        watt_pv_1m2: pv1m2,
        panel_scale: scale,
        efficiency_pct: eff,
        watt_bat: parseFloat(wattBat.toFixed(2)),
        v_pv: parseFloat(vPv.toFixed(2)),
        v_bat: parseFloat(vBat.toFixed(2)),
        lux: parseFloat(lux.toFixed(1)),
        pv_norm: parseFloat(pvNorm.toFixed(1)),
        dump_pwm: parseFloat(dumpPwm.toFixed(0)),
      });
    });
  }

  // Sort chronologically
  aligned.sort((a, b) => a.key.localeCompare(b.key));

  // Compute normalized curves (0 - 100%) for visual shape alignment
  if (aligned.length > 0) {
    const maxAws = Math.max(...aligned.map((d) => d.aws_sr), 1);
    const maxPv = Math.max(...aligned.map((d) => d.watt_pv), 1);
    const maxBat = Math.max(...aligned.map((d) => d.watt_bat), 1);
    const maxLux = Math.max(...aligned.map((d) => d.lux), 1);

    aligned.forEach((item) => {
      item.norm_aws = parseFloat(((item.aws_sr / maxAws) * 100).toFixed(1));
      item.norm_pv = parseFloat(((item.watt_pv / maxPv) * 100).toFixed(1));
      item.norm_bat = parseFloat(((item.watt_bat / maxBat) * 100).toFixed(1));
      item.norm_lux = parseFloat(((item.lux / maxLux) * 100).toFixed(1));
      item.norm_dump = item.dump_pwm !== undefined && item.dump_pwm !== null ? item.dump_pwm : 0;
    });
  }

  return aligned;
}

/**
 * Calculate Pearson Correlation Coefficient (r) between two arrays
 */
export function calculatePearsonR(xArr, yArr) {
  if (!xArr || !yArr || xArr.length < 2 || xArr.length !== yArr.length) return 0;
  const n = xArr.length;
  const meanX = xArr.reduce((a, b) => a + b, 0) / n;
  const meanY = yArr.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let denX = 0;
  let denY = 0;

  for (let i = 0; i < n; i++) {
    const dx = xArr[i] - meanX;
    const dy = yArr[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  if (denX === 0 || denY === 0) return 0;
  return num / Math.sqrt(denX * denY);
}

/**
 * Calculate linear regression line (y = mx + c)
 */
export function calculateLinearRegression(xArr, yArr) {
  if (!xArr || !yArr || xArr.length < 2 || xArr.length !== yArr.length) {
    return { m: 0, c: 0 };
  }
  const n = xArr.length;
  const meanX = xArr.reduce((a, b) => a + b, 0) / n;
  const meanY = yArr.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let den = 0;

  for (let i = 0; i < n; i++) {
    num += (xArr[i] - meanX) * (yArr[i] - meanY);
    den += (xArr[i] - meanX) * (xArr[i] - meanX);
  }

  const m = den !== 0 ? num / den : 0;
  const c = meanY - m * meanX;
  return { m, c };
}

/**
 * Qualitative label for Pearson correlation r value
 */
export function getCorrelationStrength(r) {
  const absR = Math.abs(r);
  if (absR >= 0.85) return { label: 'Sangat Kuat', color: 'text-emerald-600', badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (absR >= 0.70) return { label: 'Kuat', color: 'text-blue-600', badgeBg: 'bg-blue-50 text-blue-700 border-blue-200' };
  if (absR >= 0.50) return { label: 'Sedang', color: 'text-amber-600', badgeBg: 'bg-amber-50 text-amber-700 border-amber-200' };
  if (absR >= 0.30) return { label: 'Rendah', color: 'text-orange-600', badgeBg: 'bg-orange-50 text-orange-700 border-orange-200' };
  return { label: 'Sangat Lemah / Tidak Berkorelasi', color: 'text-slate-500', badgeBg: 'bg-slate-50 text-slate-600 border-slate-200' };
}

/**
 * Calculate statistical correlation report for AWS comparison
 */
export function calculateAwsCorrelationStats(alignedData = []) {
  if (!alignedData || alignedData.length < 2) {
    return {
      count: 0,
      r_pv: 0,
      r2_pv: 0,
      r_bat: 0,
      r2_bat: 0,
      r_lux: 0,
      r2_lux: 0,
      r_dump: 0,
      r2_dump: 0,
      r_lux_pv: 0,
      reg_pv: { m: 0, c: 0 },
      reg_bat: { m: 0, c: 0 },
      reg_lux: { m: 0, c: 0 },
      reg_dump: { m: 0, c: 0 },
      peak_aws: 0,
      peak_pv: 0,
      peak_bat: 0,
      peak_lux: 0,
      peak_dump: 0,
      mean_aws: 0,
      mean_pv: 0,
      mean_bat: 0,
      mean_lux: 0,
      mean_dump: 0,
      mean_efficiency: 0,
      max_efficiency: 0,
    };
  }

  const awsVals = alignedData.map((d) => d.aws_sr);
  const pvVals = alignedData.map((d) => d.watt_pv);
  const batVals = alignedData.map((d) => d.watt_bat);
  const luxVals = alignedData.map((d) => d.lux);
  const dumpVals = alignedData.map((d) => d.dump_pwm || 0);

  const r_pv = calculatePearsonR(awsVals, pvVals);
  const r_bat = calculatePearsonR(awsVals, batVals);
  const r_lux = calculatePearsonR(awsVals, luxVals);
  const r_dump = calculatePearsonR(awsVals, dumpVals);
  const r_lux_pv = calculatePearsonR(luxVals, pvVals);

  const reg_pv = calculateLinearRegression(awsVals, pvVals);
  const reg_bat = calculateLinearRegression(awsVals, batVals);
  const reg_lux = calculateLinearRegression(awsVals, luxVals);
  const reg_dump = calculateLinearRegression(awsVals, dumpVals);

  const peak_aws = Math.max(...awsVals, 0);
  const peak_pv = Math.max(...pvVals, 0);
  const peak_bat = Math.max(...batVals, 0);
  const peak_lux = Math.max(...luxVals, 0);
  const peak_dump = Math.max(...dumpVals, 0);

  const mean = (arr) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

  const validEfficiencies = alignedData
    .filter((d) => d.efficiency_pct !== null && d.efficiency_pct !== undefined && d.efficiency_pct > 0 && d.efficiency_pct <= 40)
    .map((d) => d.efficiency_pct);
  const mean_efficiency = validEfficiencies.length > 0 ? parseFloat(mean(validEfficiencies).toFixed(1)) : 0;
  const max_efficiency = validEfficiencies.length > 0 ? parseFloat(Math.max(...validEfficiencies).toFixed(1)) : 0;

  return {
    count: alignedData.length,
    r_pv: parseFloat(r_pv.toFixed(4)),
    r2_pv: parseFloat((r_pv * r_pv * 100).toFixed(2)),
    r_bat: parseFloat(r_bat.toFixed(4)),
    r2_bat: parseFloat((r_bat * r_bat * 100).toFixed(2)),
    r_lux: parseFloat(r_lux.toFixed(4)),
    r2_lux: parseFloat((r_lux * r_lux * 100).toFixed(2)),
    r_dump: parseFloat(r_dump.toFixed(4)),
    r2_dump: parseFloat((r_dump * r_dump * 100).toFixed(2)),
    r_lux_pv: parseFloat(r_lux_pv.toFixed(4)),
    reg_pv,
    reg_bat,
    reg_lux,
    reg_dump,
    peak_aws: parseFloat(peak_aws.toFixed(1)),
    peak_pv: parseFloat(peak_pv.toFixed(2)),
    peak_bat: parseFloat(peak_bat.toFixed(2)),
    peak_lux: parseFloat(peak_lux.toFixed(1)),
    peak_dump: parseFloat(peak_dump.toFixed(0)),
    mean_aws: parseFloat(mean(awsVals).toFixed(1)),
    mean_pv: parseFloat(mean(pvVals).toFixed(2)),
    mean_bat: parseFloat(mean(batVals).toFixed(2)),
    mean_lux: parseFloat(mean(luxVals).toFixed(1)),
    mean_dump: parseFloat(mean(dumpVals).toFixed(1)),
    mean_efficiency,
    max_efficiency,
  };
}

