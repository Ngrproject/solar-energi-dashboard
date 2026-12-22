import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Sun,
  Zap,
  Battery,
  Sparkles,
  BarChart3,
  RefreshCw,
  Compass,
  Clock,
  Layers,
  Table as TableIcon,
  TrendingUp,
  Calendar,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Gauge,
} from 'lucide-react';
import {
  parseAwsFile,
  alignAwsData,
  calculateAwsCorrelationStats,
  getCorrelationStrength,
  getAvailableWeeks,
  getAvailableMonths,
  getSensorTimestamp,
} from '../services/awsService';
import { fetchSolarLogsForSheets } from '../services/solarService';
import AwsComparisonChart from './AwsComparisonChart';
import AwsCorrelationScatterCharts from './AwsCorrelationScatterCharts';
import AwsComparisonTable from './AwsComparisonTable';

export default function AwsComparisonPage({
  logs = [],
  activeSheet = 'AUTO',
}) {
  // AWS File State
  const [awsFileData, setAwsFileData] = useState(null);
  const [awsFileName, setAwsFileName] = useState('');
  const [awsMetadata, setAwsMetadata] = useState(null);
  const [awsRecords, setAwsRecords] = useState([]);
  const [uploadError, setUploadError] = useState(null);
  const [isLoadingSample, setIsLoadingSample] = useState(false);

  // Settings
  const [resolution, setResolution] = useState('10min'); // '10min' (slot 10 menit presisi) | 'hourly'
  const [daylightOnly, setDaylightOnly] = useState(false); // Default: 24 Jam Penuh sesuai permintaan pengguna
  const [timeZone, setTimeZone] = useState('WIB'); // 'WIB' or 'UTC'
  const [period, setPeriod] = useState('harian'); // 'harian' (Per Hari) | 'mingguan' (Per Minggu) | 'bulanan' (Per Bulan)
  const [selectedDate, setSelectedDate] = useState('2026-10-06');
  const [selectedWeekId, setSelectedWeekId] = useState('');
  const [selectedMonthId, setSelectedMonthId] = useState('ALL');
  const [panelScale, setPanelScale] = useState(1); // 1: 50 Wp (0.25 m² asli) | 4: ekivalen 1 m² (dikali 4)
  const [viewTab, setViewTab] = useState('chart'); // 'chart' | 'scatter' | 'table'

  // Auto-sync sensor logs from Google Sheets
  const [autoSensorLogs, setAutoSensorLogs] = useState([]);
  const [autoSensorSheetNames, setAutoSensorSheetNames] = useState([]);
  const [isAutoFetchingSensor, setIsAutoFetchingSensor] = useState(false);
  const [sensorFetchError, setSensorFetchError] = useState(null);
  const [selectedSensorSheet, setSelectedSensorSheet] = useState('AUTO_AWS');

  // File input ref
  const fileInputRef = useRef(null);

  // Effective sheet names to fetch based on AWS file metadata
  const effectiveSheetNames = useMemo(() => {
    if (selectedSensorSheet === 'AUTO_AWS') {
      return awsMetadata && awsMetadata.sheetNames && awsMetadata.sheetNames.length > 0
        ? awsMetadata.sheetNames
        : [];
    }
    if (selectedSensorSheet === 'GLOBAL') {
      return [];
    }
    return [selectedSensorSheet];
  }, [selectedSensorSheet, awsMetadata]);

  // Automatically fetch Google Sheets data matching the AWS month
  useEffect(() => {
    if (selectedSensorSheet === 'GLOBAL') {
      setAutoSensorLogs([]);
      setAutoSensorSheetNames([]);
      setIsAutoFetchingSensor(false);
      return;
    }

    if (!effectiveSheetNames.length) {
      setAutoSensorLogs([]);
      setAutoSensorSheetNames([]);
      setIsAutoFetchingSensor(false);
      return;
    }

    let isMounted = true;
    setIsAutoFetchingSensor(true);
    setSensorFetchError(null);

    fetchSolarLogsForSheets(effectiveSheetNames)
      .then((res) => {
        if (!isMounted) return;
        if (res && res.logs && res.logs.length > 0) {
          setAutoSensorLogs(res.logs);
          setAutoSensorSheetNames(res.sheets && res.sheets.length > 0 ? res.sheets : effectiveSheetNames);
        } else {
          setAutoSensorLogs([]);
          setSensorFetchError(`Tidak ditemukan rekaman sensor pada sheet ${effectiveSheetNames.join(', ')}.`);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Failed to auto-fetch sensor logs for AWS period:', err);
        setSensorFetchError(`Gagal mengambil data sensor untuk sheet ${effectiveSheetNames.join(', ')}.`);
      })
      .finally(() => {
        if (isMounted) setIsAutoFetchingSensor(false);
      });

    return () => {
      isMounted = false;
    };
  }, [effectiveSheetNames.join(','), selectedSensorSheet]);

  // Determine active sensor logs
  const activeSensorLogs = useMemo(() => {
    if (selectedSensorSheet === 'GLOBAL') {
      return logs;
    }
    if (autoSensorLogs && autoSensorLogs.length > 0) {
      return autoSensorLogs;
    }
    return logs;
  }, [selectedSensorSheet, autoSensorLogs, logs]);

  // Handle file upload
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setAwsFileName(file.name);

    const isExcel = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls');
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const bufferOrString = evt.target?.result;
        const result = parseAwsFile(bufferOrString, file.name);

        if (result.error) {
          setUploadError(result.error);
          return;
        }

        setAwsFileData(bufferOrString);
        setAwsRecords(result.records);
        setAwsMetadata(result.metadata);
      } catch (err) {
        console.error('File parsing error:', err);
        setUploadError(`Gagal membaca berkas: ${err.message}`);
      }
    };

    reader.onerror = () => {
      setUploadError('Gagal membaca berkas dari disk.');
    };

    if (isExcel) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  };

  // Load sample AWS file directly from /5_6289397078577652653.xlsx
  const handleLoadSampleFile = async () => {
    setIsLoadingSample(true);
    setUploadError(null);
    try {
      const response = await fetch('/5_6289397078577652653.xlsx');
      if (!response.ok) throw new Error('Berkas sampel tidak dapat diakses.');
      const arrayBuffer = await response.arrayBuffer();
      const result = parseAwsFile(arrayBuffer, '5_6289397078577652653.xlsx');
      if (result.error) {
        setUploadError(result.error);
        return;
      }
      setAwsFileData(arrayBuffer);
      setAwsFileName('5_6289397078577652653.xlsx (Sampel AWS Digi Stamet Cilacap)');
      setAwsRecords(result.records);
      setAwsMetadata(result.metadata);
    } catch (err) {
      console.error('Failed to load sample AWS file:', err);
      setUploadError(`Gagal memuat berkas sampel: ${err.message}`);
    } finally {
      setIsLoadingSample(false);
    }
  };

  // Auto-load sample AWS Pyranometer file on mount so data is immediately visible
  useEffect(() => {
    handleLoadSampleFile();
  }, []);

  const handleResetFile = () => {
    setAwsFileData(null);
    setAwsFileName('');
    setAwsMetadata(null);
    setAwsRecords([]);
    setUploadError(null);
  };

  // Manual refresh of sensor data
  const handleManualRefreshSensorData = () => {
    if (selectedSensorSheet === 'GLOBAL') return;
    setIsAutoFetchingSensor(true);
    setSensorFetchError(null);
    fetchSolarLogsForSheets(effectiveSheetNames, true)
      .then((res) => {
        if (res && res.logs && res.logs.length > 0) {
          setAutoSensorLogs(res.logs);
          setAutoSensorSheetNames(res.sheets && res.sheets.length > 0 ? res.sheets : effectiveSheetNames);
        } else {
          setSensorFetchError(`Tidak ada data ditemukan pada sheet ${effectiveSheetNames.join(', ')}.`);
        }
      })
      .catch((err) => {
        setSensorFetchError('Gagal menyegarkan data sensor.');
      })
      .finally(() => {
        setIsAutoFetchingSensor(false);
      });
  };

  // Available unique dates for filter dropdown (sorted YYYY-MM-DD)
  const availableDates = useMemo(() => {
    const dates = new Set();
    awsRecords.forEach((r) => {
      const d = timeZone === 'WIB' ? r.wibDateStr : r.utcDateStr;
      if (d) dates.add(d);
    });
    return Array.from(dates).sort();
  }, [awsRecords, timeZone]);

  // Available structured weeks (Minggu 1, Minggu 2, ...)
  const availableWeeks = useMemo(() => {
    return getAvailableWeeks(availableDates);
  }, [availableDates]);

  // Available structured months
  const availableMonths = useMemo(() => {
    return getAvailableMonths(availableDates);
  }, [availableDates]);

  // Auto-sync default date / week / month when data is loaded
  useEffect(() => {
    if (!availableDates.length) return;

    // 1. For Harian: pick selectedDate if valid, or find first date with sensor logs, or availableDates[0]
    if (!availableDates.includes(selectedDate) || selectedDate === 'ALL') {
      const panelDates = new Set(
        activeSensorLogs.map((l) => getSensorTimestamp(l, timeZone).dateStr).filter(Boolean)
      );
      const firstMatch = availableDates.find((d) => panelDates.has(d));
      setSelectedDate(firstMatch || (availableDates.includes('2026-10-06') ? '2026-10-06' : availableDates[0]));
    }

    // 2. For Mingguan: pick week containing selectedDate or first week
    if (availableWeeks.length > 0) {
      if (!selectedWeekId || !availableWeeks.some((w) => w.id === selectedWeekId)) {
        const foundWeek = availableWeeks.find((w) => w.dates.includes(selectedDate));
        setSelectedWeekId(foundWeek ? foundWeek.id : availableWeeks[0].id);
      }
    }

    // 3. For Bulanan: default to 'ALL' or month of selectedDate
    if (availableMonths.length > 0 && selectedMonthId !== 'ALL') {
      if (!availableMonths.some((m) => m.id === selectedMonthId)) {
        setSelectedMonthId('ALL');
      }
    }
  }, [availableDates, availableWeeks, availableMonths, activeSensorLogs]);

  // Effective date filter & period label
  const { effectiveDateFilter, periodLabel } = useMemo(() => {
    if (period === 'harian') {
      if (selectedDate === 'ALL') {
        return {
          effectiveDateFilter: 'ALL',
          periodLabel: `Semua Hari (${availableDates.length} Hari)`,
        };
      }
      return {
        effectiveDateFilter: selectedDate,
        periodLabel: `Harian: ${selectedDate}`,
      };
    }

    if (period === 'mingguan') {
      if (selectedWeekId === 'ALL_WEEKS' || !selectedWeekId) {
        return {
          effectiveDateFilter: 'ALL',
          periodLabel: 'Semua Minggu (Rentang Penuh)',
        };
      }
      const activeWeek = availableWeeks.find((w) => w.id === selectedWeekId) || availableWeeks[0];
      if (activeWeek) {
        return {
          effectiveDateFilter: {
            startDate: activeWeek.startDate,
            endDate: activeWeek.endDate,
            dates: activeWeek.dates,
          },
          periodLabel: activeWeek.shortLabel || activeWeek.label,
        };
      }
      return { effectiveDateFilter: 'ALL', periodLabel: 'Semua Minggu' };
    }

    if (period === 'bulanan') {
      if (selectedMonthId === 'ALL' || !selectedMonthId) {
        return {
          effectiveDateFilter: 'ALL',
          periodLabel: `Semua Bulan (${availableDates.length} Hari)`,
        };
      }
      const activeMonth = availableMonths.find((m) => m.id === selectedMonthId);
      return {
        effectiveDateFilter: selectedMonthId,
        periodLabel: activeMonth ? activeMonth.shortLabel : `Bulan ${selectedMonthId}`,
      };
    }

    return { effectiveDateFilter: 'ALL', periodLabel: 'Semua Data' };
  }, [period, selectedDate, selectedWeekId, selectedMonthId, availableDates, availableWeeks, availableMonths]);

  // Align AWS Pyranometer and panel sensor data based on period & panel scale
  const alignedData = useMemo(() => {
    return alignAwsData(activeSensorLogs, awsRecords, {
      resolution,
      daylightOnly,
      timeZone,
      dateFilter: effectiveDateFilter,
      panelScale,
    });
  }, [activeSensorLogs, awsRecords, resolution, daylightOnly, timeZone, effectiveDateFilter, panelScale]);

  // Calculate correlation statistics
  const stats = useMemo(() => {
    return calculateAwsCorrelationStats(alignedData);
  }, [alignedData]);

  // Navigation handlers
  const currentDayIdx = availableDates.indexOf(selectedDate);
  const canPrevDay = currentDayIdx > 0;
  const canNextDay = currentDayIdx >= 0 && currentDayIdx < availableDates.length - 1;
  const handlePrevDay = () => {
    if (canPrevDay) setSelectedDate(availableDates[currentDayIdx - 1]);
  };
  const handleNextDay = () => {
    if (canNextDay) setSelectedDate(availableDates[currentDayIdx + 1]);
  };

  const currentWeekIdx = availableWeeks.findIndex((w) => w.id === selectedWeekId);
  const canPrevWeek = currentWeekIdx > 0;
  const canNextWeek = currentWeekIdx >= 0 && currentWeekIdx < availableWeeks.length - 1;
  const handlePrevWeek = () => {
    if (canPrevWeek) setSelectedWeekId(availableWeeks[currentWeekIdx - 1].id);
  };
  const handleNextWeek = () => {
    if (canNextWeek) setSelectedWeekId(availableWeeks[currentWeekIdx + 1].id);
  };

  const currentMonthIdx = availableMonths.findIndex((m) => m.id === selectedMonthId);
  const canPrevMonth = currentMonthIdx > 0;
  const canNextMonth = currentMonthIdx >= 0 && currentMonthIdx < availableMonths.length - 1;
  const handlePrevMonth = () => {
    if (canPrevMonth) setSelectedMonthId(availableMonths[currentMonthIdx - 1].id);
  };
  const handleNextMonth = () => {
    if (canNextMonth) setSelectedMonthId(availableMonths[currentMonthIdx + 1].id);
  };

  const strengthPv = getCorrelationStrength(stats.r_pv);
  const strengthBat = getCorrelationStrength(stats.r_bat);
  const strengthLux = getCorrelationStrength(stats.r_lux);
  const strengthDump = getCorrelationStrength(stats.r_dump);

  return (
    <div className="space-y-6">
      {/* PAGE HEADER BANNER */}
      <div className="bg-gradient-to-r from-amber-700 via-orange-800 to-slate-900 text-white rounded-3xl p-6 sm:p-7 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-amber-400/20 via-transparent to-transparent pointer-events-none"></div>

        <div className="relative z-10 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-amber-200 border border-white/15 backdrop-blur-xs">
                <Sun className="w-3.5 h-3.5 text-amber-300" />
                Pyranometer AWS BMKG
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/10 text-white/80">
                Satuan: W/m²
              </span>
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black tracking-tight mb-2">
            Komparasi Pyranometer AWS
          </h2>
          <p className="text-sm text-amber-100/85 leading-relaxed max-w-3xl">
            Validasi dan perbandingan radiasi matahari permukaan stasiun AWS terhadap kinerja daya panel surya, pengisian baterai, dan pelepasan beban dummy load.
          </p>
        </div>
      </div>

      {/* SECTION 1: UPLOAD CARD & TIME/CONVERSION CONFIG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* CARD 1: UPLOAD AWS FILE (.XLSX / .CSV) */}
        <div className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-slate-800 font-extrabold text-sm sm:text-base">
                <span className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60 shadow-2xs">
                  <FileSpreadsheet className="w-4 h-4" />
                </span>
                <span>1. Unggah Berkas Pyranometer AWS (.xlsx / .csv)</span>
              </div>
              {awsRecords.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {awsRecords.length.toLocaleString('id-ID')} Data AWS
                </span>
              )}
            </div>

            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              Mendukung format ekspor AWS BMKG (kolom <code className="text-amber-700 bg-amber-50 px-1 rounded font-mono">Tanggal</code>, <code className="text-amber-700 bg-amber-50 px-1 rounded font-mono">sr_avg</code>, <code className="text-slate-700 bg-slate-100 px-1 rounded font-mono">sr_max</code>, <code className="text-slate-700 bg-slate-100 px-1 rounded font-mono">tt_air_avg</code>).
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />

            {/* DRAG & DROP / UPLOAD BOX */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-amber-200/80 hover:border-amber-400 bg-amber-50/20 hover:bg-amber-50/50 rounded-2xl p-6 text-center cursor-pointer transition-all group"
            >
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs border border-amber-100 group-hover:scale-105 transition-transform">
                <UploadCloud className="w-6 h-6 text-amber-600" />
              </div>
              <div className="text-xs font-bold text-slate-800 group-hover:text-amber-700 transition-colors">
                Klik untuk Memilih File Excel/CSV atau Drag & Drop di sini
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Format berkas: Excel (.xlsx, .xls) atau CSV
              </div>
            </div>

            {/* SAMPLE FILE & UPLOAD ACTIONS */}
            <div className="flex items-center justify-between gap-2 mt-2.5">
              <button
                onClick={handleLoadSampleFile}
                disabled={isLoadingSample}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100/80 px-3 py-1.5 rounded-xl border border-amber-200 transition-colors cursor-pointer"
                title="Muat berkas stasiun AWS Cilacap (5_6289397078577652653.xlsx)"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSample ? 'animate-spin' : ''}`} />
                <span>Muat Data Sampel AWS</span>
              </button>

              {awsRecords.length > 0 && (
                <button
                  onClick={handleResetFile}
                  className="text-xs font-bold text-rose-600 hover:text-rose-800 transition-colors cursor-pointer"
                >
                  Reset / Hapus
                </button>
              )}
            </div>

            {/* UPLOAD ERROR NOTICE */}
            {uploadError && (
              <div className="mt-3 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* FILE METADATA SUMMARY */}
            {awsMetadata && (
              <div className="mt-4 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span className="truncate">{awsFileName}</span>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="text-blue-600 hover:underline font-semibold text-[11px] cursor-pointer"
                    >
                      Ganti File
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      onClick={handleResetFile}
                      className="text-rose-600 hover:underline font-semibold text-[11px] cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-1 border-t border-slate-200/60">
                  <div>
                    <span className="text-slate-400">Stasiun: </span>
                    <strong className="text-slate-700">{awsMetadata.stationName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">ID / Koordinat: </span>
                    <strong className="text-slate-700">
                      {awsMetadata.stationId} ({awsMetadata.latitude}, {awsMetadata.longitude})
                    </strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400">Rentang Waktu: </span>
                    <strong className="text-slate-700 font-mono">{awsMetadata.dateRangeStr}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CARD 2: CONVERSION & RESOLUTION SETTINGS */}
        <div className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-slate-800 font-extrabold text-sm sm:text-base">
                <span className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-200/60 shadow-2xs">
                  <Clock className="w-4 h-4" />
                </span>
                <span>2. Penyelarasan Waktu & Resolusi Data</span>
              </div>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* RESOLUTION SELECTOR: 10-MIN VS HOURLY */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">
                  Resolusi Penyelarasan Waktu:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setResolution('10min')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${resolution === '10min'
                      ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                  >
                    <div className="text-[12px] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                      Resolusi 10 Menit
                    </div>
                    <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                      Interval pengukuran 10 menit
                    </div>
                  </button>

                  <button
                    onClick={() => setResolution('hourly')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${resolution === 'hourly'
                      ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                  >
                    <div className="text-[12px] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                      Rata-rata 1 Jam (Hourly)
                    </div>
                    <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                      Agregasi rata-rata per jam
                    </div>
                  </button>
                </div>
              </div>

              {/* TIMEZONE SELECTOR */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Zona Waktu Komparasi:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setTimeZone('WIB')}
                    className={`py-2 px-3 rounded-xl border font-bold transition-all cursor-pointer ${timeZone === 'WIB'
                      ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                  >
                    WIB (UTC+7)
                  </button>
                  <button
                    onClick={() => setTimeZone('UTC')}
                    className={`py-2 px-3 rounded-xl border font-bold transition-all cursor-pointer ${timeZone === 'UTC'
                      ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                  >
                    UTC Standar
                  </button>
                </div>
              </div>

              {/* DAYLIGHT FILTER SWITCH */}
              <div className="flex items-center justify-between pt-1">
                <div>
                  <span className="font-semibold text-slate-700">Filter Jam Penyinaran:</span>
                  <div className="text-[10px] text-slate-500 font-medium">
                    {daylightOnly ? 'Jam Siang (06:00 - 18:00 WIB)' : '24 Jam Penuh'}
                  </div>
                </div>
                <button
                  onClick={() => setDaylightOnly(!daylightOnly)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${daylightOnly ? 'bg-blue-600 justify-end' : 'bg-slate-300 justify-start'
                    }`}
                  title={daylightOnly ? "Beralih ke mode 24 jam penuh" : "Beralih ke hanya jam penyinaran siang"}
                >
                  <span className="bg-white w-4 h-4 rounded-full shadow-md block"></span>
                </button>
              </div>

              {/* PANEL AREA MULTIPLIER / SCALING (0.25 m² vs 1.0 m²) */}
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                    <Maximize2 className="w-3.5 h-3.5 text-blue-600" />
                    Skala Luas Panel:
                  </span>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                    {panelScale === 4 ? '1 m² (200 Wp)' : '50 Wp (0.25 m²)'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setPanelScale(1)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${panelScale === 1
                      ? 'bg-blue-50 border-blue-300 text-blue-900 font-bold shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                  >
                    <div className="text-[11px] font-bold flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${panelScale === 1 ? 'bg-blue-600' : 'bg-slate-300'}`}></span>
                      50 Wp (0.25 m²)
                    </div>
                    <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                      Daya aktual panel fisik
                    </div>
                  </button>

                  <button
                    onClick={() => setPanelScale(4)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${panelScale === 4
                      ? 'bg-blue-600 border-blue-600 text-white font-bold shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                  >
                    <div className={`text-[11px] font-bold flex items-center gap-1.5 ${panelScale === 4 ? 'text-white' : 'text-slate-800'}`}>
                      <span className={`w-2 h-2 rounded-full ${panelScale === 4 ? 'bg-emerald-300' : 'bg-slate-300'}`}></span>
                      Ekivalen 1 m² (200 Wp)
                    </div>
                    <div className={`text-[10px] font-normal mt-0.5 ${panelScale === 4 ? 'text-blue-100' : 'text-slate-500'}`}>
                      Normalisasi luas standar (×4)
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SENSOR SHEET SELECTION BAR */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-700 font-bold flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-blue-600" />
                Sheet Sensor Darat:
              </span>
              <button
                onClick={handleManualRefreshSensorData}
                disabled={isAutoFetchingSensor}
                className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 transition-colors cursor-pointer"
                title="Segarkan data dari Google Sheets sekarang"
              >
                <RefreshCw className={`w-3 h-3 ${isAutoFetchingSensor ? 'animate-spin' : ''}`} />
                Segarkan Sheet
              </button>
            </div>

            <div className="relative">
              <select
                value={selectedSensorSheet}
                onChange={(e) => setSelectedSensorSheet(e.target.value)}
                className="w-full text-xs font-semibold bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer transition-colors"
              >
                <option value="AUTO_AWS">
                  Otomatis: Sesuai Berkas AWS ({effectiveSheetNames.join(', ') || 'Log_2026_10'})
                  Otomatis: Sesuai Berkas AWS ({effectiveSheetNames.join(', ') || 'Menunggu Berkas AWS'})
                </option>
                <option value="Log_2026_10">Log_2026_10 (Oktober 2026 — 2.122 Logs)</option>
                <option value="Log_2026_11">Log_2026_11 (November 2026 — 132 Logs)</option>
                <option value="Log_2026_09">Log_2026_09 (September 2026)</option>
                <option value="GLOBAL">Gunakan Sheet Live Dashboard ({activeSheet})</option>
              </select>
            </div>

            {/* Live Synchronized Status Badge */}
            <div className="flex items-center justify-between text-[11px] bg-slate-50/90 p-2.5 rounded-xl border border-slate-200/80">
              <div className="flex items-center gap-1.5 truncate">
                {isAutoFetchingSensor ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />
                    <span className="text-blue-700 font-bold truncate">
                      Mengunduh {effectiveSheetNames.join(', ')}...
                    </span>
                  </>
                ) : autoSensorLogs.length > 0 ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="text-emerald-800 font-bold truncate">
                      Tersinkron: {activeSensorLogs.length.toLocaleString('id-ID')} data sensor ({autoSensorSheetNames.join(', ') || 'Log_2026_10'})
                    </span>
                  </>
                ) : (
                  <span className="text-slate-600 font-medium truncate">
                    Dashboard Aktif ({activeSensorLogs.length} logs)
                  </span>
                )}
              </div>

              {stats.count > 0 ? (
                <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-md shrink-0 ml-2 border border-emerald-200">
                  {stats.count.toLocaleString('id-ID')} Titik Cocok
                </span>
              ) : (
                <span className="text-[10px] font-bold text-amber-700 bg-amber-100/70 px-2 py-0.5 rounded-md shrink-0 ml-2 border border-amber-200">
                  0 Titik Cocok
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* CONDITIONAL RENDER: EMPTY STATE VS COMPARISON VIEW */}
      {awsRecords.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 sm:p-12 border-2 border-dashed border-slate-200 shadow-xs text-center">
          <div className="max-w-2xl mx-auto">
            <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-amber-100 shadow-inner">
              <Sun className="w-8 h-8 text-amber-500" />
            </div>

            <h3 className="text-xl font-black text-slate-800 tracking-tight mb-2">
              Belum Ada Berkas AWS Pyranometer yang Dimuat
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              Silakan unggah berkas Excel atau CSV data pyranometer stasiun AWS BMKG (misalnya{' '}
              <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-semibold">
                5_6289397078577652653.xlsx
              </span>
              ) pada panel di atas. Stempel waktu akan otomatis diselaraskan secara presisi dengan data panel surya Anda.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                Pilih Berkas AWS Pyranometer (.xlsx / .csv)
              </button>

              <button
                onClick={handleLoadSampleFile}
                disabled={isLoadingSample}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm border border-slate-200 transition-all cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 text-amber-600 ${isLoadingSample ? 'animate-spin' : ''}`} />
                <span>Gunakan Berkas Sampel AWS (Cilacap)</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* SYNCHRONIZATION BANNER */}
          {autoSensorLogs.length > 0 && stats.count > 0 && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-200/90 text-emerald-950 text-xs flex flex-wrap items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Data Tersinkronisasi Otomatis:</strong> Data sensor panel darat Google Sheets{' '}
                  <strong className="font-mono text-emerald-950 bg-white px-1.5 py-0.5 rounded border border-emerald-200">
                    {autoSensorSheetNames.join(', ')}
                  </strong>{' '}
                  ({activeSensorLogs.length.toLocaleString('id-ID')} logs) otomatis dipasangkan dengan berkas{' '}
                  <strong>{awsMetadata?.stationName}</strong> ({awsMetadata?.dateRangeStr}).
                </span>
              </div>
              <span className="text-[11px] font-extrabold text-emerald-700 bg-white px-2.5 py-1 rounded-full border border-emerald-200">
                {stats.count.toLocaleString('id-ID')} Titik Selaras ({resolution === '10min' ? 'Interval 10 Menit' : 'Hourly'})
              </span>
            </div>
          )}

          {/* SECTION 2: STATISTICAL METRIC CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {/* Card 1: AWS vs Daya PV */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden group hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-2">
                <span className="p-2.5 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100">
                  <Zap className="w-5 h-5 text-blue-600" />
                </span>
                <div className="flex items-center gap-1.5">
                  {panelScale === 4 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-800 border border-blue-200">
                      1 m² (×4)
                    </span>
                  )}
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${strengthPv.badgeBg}`}>
                    {strengthPv.label}
                  </span>
                </div>
              </div>
              <div className="text-xs text-slate-500 font-medium">
                Korelasi AWS vs Daya PV {panelScale === 4 ? '(1 m² eq)' : '(50 Wp)'}
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                r = {stats.r_pv}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
                <span>R² (Determinasi):</span>
                <strong className="text-slate-700 font-mono">{stats.r2_pv}%</strong>
              </div>
            </div>

            {/* Card 2: AWS vs Daya Baterai */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden group hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-2">
                <span className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                  <Battery className="w-5 h-5 text-emerald-600" />
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${strengthBat.badgeBg}`}>
                  {strengthBat.label}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-medium">Korelasi AWS vs Baterai</div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                r = {stats.r_bat}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
                <span>R² (Determinasi):</span>
                <strong className="text-slate-700 font-mono">{stats.r2_bat}%</strong>
              </div>
            </div>

            {/* Card 3: AWS vs Dummy Load */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden group hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-2">
                <span className="p-2.5 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100">
                  <Gauge className="w-5 h-5 text-rose-600" />
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${strengthDump.badgeBg}`}>
                  {strengthDump.label}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-medium">Korelasi AWS vs Dummy Load</div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                r = {stats.r_dump}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
                <span>R² (Determinasi):</span>
                <strong className="text-slate-700 font-mono">{stats.r2_dump}%</strong>
              </div>
            </div>

            {/* Card 4: AWS vs Sensor Lux */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden group hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-2">
                <span className="p-2.5 rounded-2xl bg-purple-50 text-purple-600 border border-purple-100">
                  <Sun className="w-5 h-5 text-purple-600" />
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${strengthLux.badgeBg}`}>
                  {strengthLux.label}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-medium">Korelasi AWS vs Sensor Lux</div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                r = {stats.r_lux}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
                <span>R² (Determinasi):</span>
                <strong className="text-slate-700 font-mono">{stats.r2_lux}%</strong>
              </div>
            </div>

            {/* Card 5: Puncak & Titik Cocok */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden group hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700">Puncak & Titik Cocok</span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">
                  {stats.count.toLocaleString('id-ID')} Titik
                </span>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Puncak AWS:</span>
                  <strong className="font-mono text-amber-600">{stats.peak_aws} W/m²</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Puncak Daya PV:</span>
                  <strong className="font-mono text-blue-700">
                    {stats.peak_pv} W {panelScale === 4 ? '(1 m² eq)' : ''}
                  </strong>
                </div>
                {stats.mean_efficiency > 0 && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <span className="text-slate-400">Rerata Efisiensi (η):</span>
                    <strong className="font-mono text-emerald-700">{stats.mean_efficiency}%</strong>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Puncak Dummy Load:</span>
                  <strong className="font-mono text-rose-600">{stats.peak_dump}% PWM</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Puncak Lux:</span>
                  <strong className="font-mono text-purple-700">{stats.peak_lux.toLocaleString('id-ID')} lx</strong>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100">
                  <span>Rerata Radiasi:</span>
                  <strong className="font-mono text-slate-600">{stats.mean_aws} W/m²</strong>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 3: VIEW TAB SWITCHER & PERIOD FILTERS (HARIAN, MINGGUAN, BULANAN) */}
          <div className="bg-white rounded-3xl p-3 sm:p-4 border border-slate-200/80 shadow-xs flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
            {/* VIEW MODE TABS: KURVA, SCATTER, TABEL */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0">
              <button
                onClick={() => setViewTab('chart')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${viewTab === 'chart'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Kurva Waktu Komparasi</span>
              </button>

              <button
                onClick={() => setViewTab('scatter')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${viewTab === 'scatter'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Diagram Pencar (Scatter)</span>
              </button>

              <button
                onClick={() => setViewTab('table')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${viewTab === 'table'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Tabel Evaluasi</span>
              </button>
            </div>

            {/* PERIOD FILTER CONTROLS: HARIAN, MINGGUAN, BULANAN & PANEL SCALE */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2 xl:pt-0 border-t xl:border-t-0 border-slate-100">
              {/* Quick Panel Scale Toggle (0.25 m² vs 1 m² / ×4) */}
              <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs font-semibold text-slate-600 shrink-0">
                <button
                  onClick={() => setPanelScale(1)}
                  className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${panelScale === 1
                    ? 'bg-white text-blue-700 shadow-xs font-extrabold'
                    : 'hover:text-slate-900'
                    }`}
                  title="Panel Asli 50 Wp (Luas 0.25 m²)"
                >
                  <span>50 Wp (0.25 m²)</span>
                </button>
                <button
                  onClick={() => setPanelScale(4)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${panelScale === 4
                    ? 'bg-blue-600 text-white shadow-xs font-extrabold'
                    : 'hover:text-slate-900'
                    }`}
                  title="Ekivalen 1 m²: Data Daya PV dikali 4 (Setara skala W/m²)"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>1 m² (×4)</span>
                </button>
              </div>

              {/* Period Mode Selector Tabs */}
              <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs font-semibold text-slate-600 shrink-0">
                <button
                  onClick={() => setPeriod('harian')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${period === 'harian'
                    ? 'bg-white text-blue-600 shadow-xs font-extrabold'
                    : 'hover:text-slate-900'
                    }`}
                  title="Filter per hari dengan detail interval 10 menit"
                >
                  <Calendar className="w-3.5 h-3.5 text-blue-600" />
                  <span>Harian</span>
                </button>

                <button
                  onClick={() => setPeriod('mingguan')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${period === 'mingguan'
                    ? 'bg-teal-600 text-white shadow-xs font-extrabold'
                    : 'hover:text-slate-900'
                    }`}
                  title="Filter per minggu (rentang 7 hari)"
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>Mingguan</span>
                </button>

                <button
                  onClick={() => setPeriod('bulanan')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${period === 'bulanan'
                    ? 'bg-purple-600 text-white shadow-xs font-extrabold'
                    : 'hover:text-slate-900'
                    }`}
                  title="Filter per bulan penuh"
                >
                  <CalendarRange className="w-3.5 h-3.5" />
                  <span>Bulanan</span>
                </button>
              </div>

              {/* Dynamic Date / Week / Month Picker with Navigation Buttons */}
              <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-2xl border border-slate-200/90 shadow-2xs">
                {/* HARIAN MODE CONTROLS */}
                {period === 'harian' && (
                  <>
                    <button
                      onClick={handlePrevDay}
                      disabled={!canPrevDay}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${canPrevDay
                        ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-blue-600'
                        : 'bg-slate-100 border-transparent text-slate-300 cursor-not-allowed'
                        }`}
                      title="Hari Sebelumnya"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>

                    <select
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="bg-transparent border-0 text-xs font-bold text-slate-800 focus:outline-none focus:ring-0 cursor-pointer pr-1 py-1"
                    >
                      <option value="ALL">Semua Tanggal ({availableDates.length} Hari)</option>
                      {availableDates.map((dateStr) => {
                        const dObj = new Date(`${dateStr}T12:00:00`);
                        const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
                        const dayName = isNaN(dObj.getTime()) ? '' : days[dObj.getDay()];
                        return (
                          <option key={dateStr} value={dateStr}>
                            {dateStr} {dayName ? `(${dayName})` : ''}
                          </option>
                        );
                      })}
                    </select>

                    <button
                      onClick={handleNextDay}
                      disabled={!canNextDay}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${canNextDay
                        ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-blue-600'
                        : 'bg-slate-100 border-transparent text-slate-300 cursor-not-allowed'
                        }`}
                      title="Hari Berikutnya"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                {/* MINGGUAN MODE CONTROLS */}
                {period === 'mingguan' && (
                  <>
                    <button
                      onClick={handlePrevWeek}
                      disabled={!canPrevWeek}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${canPrevWeek
                        ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-teal-600'
                        : 'bg-slate-100 border-transparent text-slate-300 cursor-not-allowed'
                        }`}
                      title="Minggu Sebelumnya"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>

                    <select
                      value={selectedWeekId}
                      onChange={(e) => setSelectedWeekId(e.target.value)}
                      className="bg-transparent border-0 text-xs font-bold text-slate-800 focus:outline-none focus:ring-0 cursor-pointer pr-1 py-1 max-w-[250px]"
                    >
                      <option value="ALL_WEEKS">Semua Minggu (Rentang Penuh)</option>
                      {availableWeeks.map((week) => (
                        <option key={week.id} value={week.id}>
                          {week.label}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={handleNextWeek}
                      disabled={!canNextWeek}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${canNextWeek
                        ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-teal-600'
                        : 'bg-slate-100 border-transparent text-slate-300 cursor-not-allowed'
                        }`}
                      title="Minggu Berikutnya"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                {/* BULANAN MODE CONTROLS */}
                {period === 'bulanan' && (
                  <>
                    {availableMonths.length > 1 && (
                      <button
                        onClick={handlePrevMonth}
                        disabled={!canPrevMonth}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${canPrevMonth
                          ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-purple-600'
                          : 'bg-slate-100 border-transparent text-slate-300 cursor-not-allowed'
                          }`}
                        title="Bulan Sebelumnya"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <select
                      value={selectedMonthId}
                      onChange={(e) => setSelectedMonthId(e.target.value)}
                      className="bg-transparent border-0 text-xs font-bold text-slate-800 focus:outline-none focus:ring-0 cursor-pointer pr-1 py-1"
                    >
                      <option value="ALL">Semua Bulan ({availableDates.length} Hari Lengkap)</option>
                      {availableMonths.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>

                    {availableMonths.length > 1 && (
                      <button
                        onClick={handleNextMonth}
                        disabled={!canNextMonth}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${canNextMonth
                          ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-purple-600'
                          : 'bg-slate-100 border-transparent text-slate-300 cursor-not-allowed'
                          }`}
                        title="Bulan Berikutnya"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </>
                )}

                {/* Points count badge */}
                <span className="text-[10px] font-extrabold text-blue-700 bg-blue-100/70 px-2 py-0.5 rounded-lg ml-1 whitespace-nowrap">
                  {alignedData.length.toLocaleString('id-ID')} titik
                </span>
              </div>
            </div>
          </div>

          {/* SECTION 4: ACTIVE VIEW CONTENT */}
          {viewTab === 'chart' && (
            <AwsComparisonChart
              alignedData={alignedData}
              resolution={resolution}
              stationName={awsMetadata?.stationName || 'AWS Digi Stamet Cilacap'}
              timeZone={timeZone}
              period={period}
              periodLabel={periodLabel}
              panelScale={panelScale}
              onTogglePanelScale={setPanelScale}
            />
          )}

          {viewTab === 'scatter' && (
            <AwsCorrelationScatterCharts
              alignedData={alignedData}
              stats={stats}
              panelScale={panelScale}
            />
          )}

          {viewTab === 'table' && (
            <AwsComparisonTable
              alignedData={alignedData}
              stationName={awsMetadata?.stationName || 'AWS Digi Stamet Cilacap'}
              panelScale={panelScale}
              timeZone={timeZone}
            />
          )}
        </>
      )}
    </div>
  );
}

