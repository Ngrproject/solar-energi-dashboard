import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Sun,
  Zap,
  Battery,
  Gauge,
  Maximize2,
  Calendar,
  CalendarDays,
  Table as TableIcon,
  TrendingUp,
  BarChart3,
  RefreshCw,
  Clock,
  Satellite,
  Compass,
  ChevronLeft,
  ChevronRight,
  Layers,
  Globe,
  Download,
  Terminal,
  Wifi,
  WifiOff,
  Server,
  Loader2,
} from 'lucide-react';
import Papa from 'papaparse';
import {
  parseEra5Csv,
  alignHourlyData,
  calculateCorrelationStats,
  getCorrelationStrength,
  getAvailableWeeks,
  getAvailableMonths,
  checkGeeServerStatus,
  fetchEra5FromGee,
  triggerGeeSync,
  fetchGeeSyncState,
  DEFAULT_GEE_API_URL,
} from '../services/era5Service';
import { fetchSolarLogsForSheets } from '../services/solarService';
import Era5ComparisonChart from './Era5ComparisonChart';
import Era5CorrelationScatterCharts from './Era5CorrelationScatterCharts';
import Era5ComparisonTable from './Era5ComparisonTable';

export default function Era5ComparisonPage({
  logs = [],
  activeSheet = 'AUTO',
  onNavigateToAws,
}) {
  // ERA5 File State
  const [era5CsvText, setEra5CsvText] = useState('');
  const [era5FileName, setEra5FileName] = useState('');
  const [uploadError, setUploadError] = useState(null);

    // Auto-synchronized sensor logs matching the date range of the uploaded ERA5 CSV
    const [autoSensorLogs, setAutoSensorLogs] = useState([]);
    const [autoSensorSheetNames, setAutoSensorSheetNames] = useState([]);
    const [isAutoFetchingSensor, setIsAutoFetchingSensor] = useState(false);
    const [sensorFetchError, setSensorFetchError] = useState(null);
    const [selectedSensorSheet, setSelectedSensorSheet] = useState('AUTO_ERA5');

    // Conversion & Settings
    const [deaccumulate, setDeaccumulate] = useState(true);
    const [timeZone, setTimeZone] = useState('WIB'); // 'WIB' or 'UTC'
    const [daylightOnly, setDaylightOnly] = useState(true); // true = 06:00 - 18:00 WIB
    const [viewTab, setViewTab] = useState('chart'); // 'chart' | 'scatter' | 'table'

    // Period filter state: 'harian' | 'mingguan' | 'bulanan' | 'semua'
    const [period, setPeriod] = useState('harian');
    const [selectedDay, setSelectedDay] = useState('');
    const [selectedWeekId, setSelectedWeekId] = useState('');
    const [selectedMonthId, setSelectedMonthId] = useState('');
    const [panelScale, setPanelScale] = useState(1); // 1 = 50 Wp (0.25 m²), 4 = 1 m² (×4)
    const [timeShiftHour, setTimeShiftHour] = useState(-1); // -1: Geser 1 jam ke kiri (Awal Interval [T-1, T] sinkron fisik) | 0: Asli GEE (Akhir Interval)

    // Custom Sensor CSV Option
    const [useCustomSensor, setUseCustomSensor] = useState(false);
    const [customSensorLogs, setCustomSensorLogs] = useState([]);
    const [customSensorFileName, setCustomSensorFileName] = useState('');

    // Data Source Mode: 'gee' (Live Google Earth Engine API) | 'upload' (Manual CSV file)
    const [sourceMode, setSourceMode] = useState('gee');

    // GEE Server Bridge State
    const [geeServer, setGeeServer] = useState({
      checked: false,
      online: false,
      checking: false,
      project: '',
      clientEmail: '',
      error: null,
      syncState: null,
    });
    const [geeStartDate, setGeeStartDate] = useState('2026-10-01');
    const [geeEndDate, setGeeEndDate] = useState('latest');
    const [isFetchingGee, setIsFetchingGee] = useState(false);
    const [isManualSyncing, setIsManualSyncing] = useState(false);
    const [geeFetchError, setGeeFetchError] = useState(null);
    const [geeSuccessInfo, setGeeSuccessInfo] = useState(null);

    const fileInputRef = useRef(null);

    // Check GEE Bridge Server Status
    const checkServer = async () => {
      setGeeServer((prev) => ({ ...prev, checking: true }));
      const status = await checkGeeServerStatus();
      setGeeServer({
        checked: true,
        online: status.online,
        checking: false,
        project: status.project || '',
        clientEmail: status.clientEmail || '',
        error: status.error || null,
        syncState: status.syncState || null,
      });
      return status;
    };

    // Manual Instant Sync Trigger from GEE
    const handleManualSync = async () => {
      setIsManualSyncing(true);
      setGeeFetchError(null);
      try {
        const syncRes = await triggerGeeSync();
        if (syncRes && syncRes.syncState) {
          setGeeServer((prev) => ({
            ...prev,
            syncState: syncRes.syncState,
          }));
        }
        // Fetch new data directly
        const result = await fetchEra5FromGee({
          startDate: geeStartDate || '2026-10-01',
          endDate: 'latest',
          lat: -7.7187090,
          lon: 109.0146142,
        });
        if (result && result.records && result.records.length > 0) {
          const fileName = `GEE_ERA5Land_Cilacap_${result.startDate}_sd_${result.endDate}.csv`;
          setEra5FileName(fileName);
          setEra5CsvText(result.csvText);
          setGeeSuccessInfo({
            count: result.count,
            startDate: result.startDate,
            endDate: result.endDate,
            latestWib: result.latestWib,
          });
        }
      } catch (err) {
        setGeeFetchError(err.message || 'Gagal menyinkronkan data dari Google Earth Engine.');
      } finally {
        setIsManualSyncing(false);
      }
    };

    // Auto-load ERA5 data immediately on mount so charts appear automatically
    useEffect(() => {
      let isMounted = true;

      const autoLoadEra5 = async () => {
        // Step 1: Check GEE Server Status
        const status = await checkServer();
        if (!isMounted) return;

        // Step 2: If GEE Server is running, pull live from Earth Engine up to latest
        if (status && status.online) {
          setIsFetchingGee(true);
          try {
            const result = await fetchEra5FromGee({
              startDate: '2026-10-01',
              endDate: 'latest',
              lat: -7.7187090,
              lon: 109.0146142,
            });
            if (isMounted && result && result.records && result.records.length > 0) {
              setEra5FileName(`GEE_ERA5Land_Cilacap_Realtime_${result.startDate}_sd_${result.endDate}.csv`);
              setEra5CsvText(result.csvText);
              setGeeSuccessInfo({
                count: result.count,
                startDate: result.startDate,
                endDate: result.endDate,
                latestWib: result.latestWib,
              });
              setIsFetchingGee(false);
              return;
            }
          } catch (err) {
            console.warn('Initial live GEE fetch warning, trying cached fallback:', err);
          } finally {
            if (isMounted) setIsFetchingGee(false);
          }
        }

        // Step 3: Fast fallback to cached ERA5 data (try latest first, then october)
        try {
          let resp = await fetch('/era5_cilacap_latest.csv');
          if (!resp.ok) {
            resp = await fetch('/era5_cilacap_october.csv');
          }
          if (resp.ok) {
            const text = await resp.text();
            if (isMounted && text && text.trim().length > 100) {
              const lines = text.trim().split('\n');
              const count = lines.length > 1 ? lines.length - 1 : 0;
              setEra5FileName('GEE_ERA5Land_Cilacap_Realtime.csv (Otomatis Earth Engine)');
              setEra5CsvText(text);
              setGeeSuccessInfo({
                count,
                startDate: '2026-10-01',
                endDate: '2026-11-11',
              });
            }
          }
        } catch (err) {
          console.error('Failed to load initial ERA5 cache:', err);
        }
      };

      autoLoadEra5();

      // Periodic check for new data from GEE every 60 seconds
      const pollInterval = setInterval(async () => {
        if (!isMounted) return;
        try {
          const s = await checkGeeServerStatus();
          if (s.online && s.syncState) {
            setGeeServer((prev) => ({
              ...prev,
              online: true,
              syncState: s.syncState,
            }));
            // If new data arrived beyond current loaded data
            if (
              s.syncState.latestAvailableWib &&
              geeSuccessInfo?.latestWib &&
              s.syncState.latestAvailableWib > geeSuccessInfo.latestWib
            ) {
              console.log('[AUTO-REFRESH] Data baru ERA5 masuk di GEE, memperbarui rekaman...');
              const result = await fetchEra5FromGee({
                startDate: '2026-10-01',
                endDate: 'latest',
                lat: -7.7187090,
                lon: 109.0146142,
              });
              if (isMounted && result && result.records && result.records.length > 0) {
                setEra5FileName(`GEE_ERA5Land_Cilacap_Realtime_${result.startDate}_sd_${result.endDate}.csv`);
                setEra5CsvText(result.csvText);
                setGeeSuccessInfo({
                  count: result.count,
                  startDate: result.startDate,
                  endDate: result.endDate,
                  latestWib: result.latestWib,
                });
              }
            }
          }
        } catch {
          // ignore background poll errors
        }
      }, 60000);

      return () => {
        isMounted = false;
        clearInterval(pollInterval);
      };
    }, []);

    // Fetch ERA5 Directly from Google Earth Engine
    const handleFetchGee = async () => {
      if (!geeStartDate || !geeEndDate) {
        setGeeFetchError('Silakan pilih rentang tanggal awal dan akhir.');
        return;
      }
      setIsFetchingGee(true);
      setGeeFetchError(null);
      setGeeSuccessInfo(null);
      setUploadError(null);

      try {
        const result = await fetchEra5FromGee({
          startDate: geeStartDate,
          endDate: geeEndDate || 'latest',
          lat: -7.7187090,
          lon: 109.0146142,
        });

        if (!result.records || result.records.length === 0) {
          setGeeFetchError(`Tidak ada data satelit ERA5 ditemukan untuk rentang ${geeStartDate} s/d ${geeEndDate}.`);
          return;
        }

        const fileName = `GEE_ERA5Land_Cilacap_${result.startDate}_sd_${result.endDate}.csv`;
        setEra5FileName(fileName);
        setEra5CsvText(result.csvText);
        setGeeSuccessInfo({
          count: result.count,
          startDate: result.startDate,
          endDate: result.endDate,
          latestWib: result.latestWib,
        });
      } catch (err) {
        setGeeFetchError(err.message || 'Gagal mengambil data dari Google Earth Engine.');
      } finally {
        setIsFetchingGee(false);
      }
    };

    // Download generated/loaded ERA5 CSV
    const handleDownloadCsv = () => {
      if (!era5CsvText) return;
      const blob = new Blob([era5CsvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', era5FileName || 'ERA5Land_Cilacap_GEE.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    // Timezone handler
    const handleTimeZoneChange = (newTz) => {
      setTimeZone(newTz);
    };

    // Detect whether uploaded CSV is already preprocessed hourly
    const isPreprocessedHourly = useMemo(() => {
      if (!era5CsvText) return false;
      const lower = era5CsvText.substring(0, 600).toLowerCase();
      return lower.includes('irradiansi_rata2') || lower.includes('per_jam');
    }, [era5CsvText]);

    // Parse ERA5 CSV
    const era5Records = useMemo(() => {
      if (!era5CsvText) return [];
      return parseEra5Csv(era5CsvText, { deaccumulate });
    }, [era5CsvText, deaccumulate]);

    // Extract all unique year-month strings from era5Records
    const era5MonthsInfo = useMemo(() => {
      if (!era5Records || era5Records.length === 0) {
        return { months: [], sheetNames: [], dateRangeStr: '', monthNamesStr: '' };
      }
      const monthsSet = new Set();
      era5Records.forEach((r) => {
        const d = timeZone === 'WIB' ? r.wibDateStr : r.utcDateStr;
        if (d && d.length >= 7) {
          monthsSet.add(d.substring(0, 7));
        }
      });

      const months = Array.from(monthsSet).sort();
      const sheetNames = months.map((ym) => {
        const [y, m] = ym.split('-');
        return `Log_${y}_${m}`;
      });

      const monthLabels = {
        '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April',
        '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus',
        '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Desember'
      };
      const monthNamesStr = months.map((ym) => {
        const [y, m] = ym.split('-');
        return `${monthLabels[m] || m} ${y}`;
      }).join(', ');

      const firstDate = era5Records[0]?.wibDateStr || '';
      const lastDate = era5Records[era5Records.length - 1]?.wibDateStr || '';
      const dateRangeStr = firstDate && lastDate ? `${firstDate} s/d ${lastDate}` : '';

      return { months, sheetNames, dateRangeStr, monthNamesStr };
    }, [era5Records, timeZone]);

    // Extract available unique dates from era5Records
    const availableDates = useMemo(() => {
      const dates = new Set();
      era5Records.forEach((r) => {
        const d = timeZone === 'WIB' ? r.wibDateStr : r.utcDateStr;
        if (d) dates.add(d);
      });
      return Array.from(dates).sort();
    }, [era5Records, timeZone]);

    const availableWeeks = useMemo(() => {
      return getAvailableWeeks(availableDates);
    }, [availableDates]);

    const availableMonths = useMemo(() => {
      return getAvailableMonths(availableDates);
    }, [availableDates]);

    // Synchronize initial period selections
    useEffect(() => {
      if (availableDates.length > 0) {
        if (!selectedDay || !availableDates.includes(selectedDay)) {
          const oct6 = availableDates.find((d) => d === '2026-10-06');
          setSelectedDay(oct6 || availableDates[0]);
        }
      }
    }, [availableDates]);

    useEffect(() => {
      if (availableWeeks.length > 0) {
        if (!selectedWeekId || !availableWeeks.some((w) => w.id === selectedWeekId)) {
          setSelectedWeekId(availableWeeks[0].id);
        }
      }
    }, [availableWeeks]);

    useEffect(() => {
      if (availableMonths.length > 0) {
        if (!selectedMonthId || !availableMonths.some((m) => m.id === selectedMonthId)) {
          setSelectedMonthId(availableMonths[0].id);
        }
      }
    }, [availableMonths]);

  // Effective sheet names to fetch
  const effectiveSheetNames = useMemo(() => {
    if (selectedSensorSheet === 'AUTO_ERA5') {
      return era5MonthsInfo.sheetNames.length > 0 ? era5MonthsInfo.sheetNames : [];
    }
    if (selectedSensorSheet === 'GLOBAL') {
      return [];
    }
    return [selectedSensorSheet];
  }, [selectedSensorSheet, era5MonthsInfo.sheetNames]);

  // Automatically fetch sensor data for the period of uploaded ERA5 CSV
  useEffect(() => {
    if (selectedSensorSheet === 'GLOBAL' || !effectiveSheetNames.length) {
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
          console.error('Failed to auto-fetch sensor logs for ERA5 period:', err);
          setSensorFetchError(`Gagal mengambil data sensor untuk sheet ${effectiveSheetNames.join(', ')}.`);
        })
        .finally(() => {
          if (isMounted) setIsAutoFetchingSensor(false);
        });

      return () => {
        isMounted = false;
      };
    }, [effectiveSheetNames.join(','), selectedSensorSheet]);

    // Active sensor logs
    const activeSensorLogs = useMemo(() => {
      if (useCustomSensor && customSensorLogs.length > 0) {
        return customSensorLogs;
      }
      if (selectedSensorSheet === 'GLOBAL') {
        return logs;
      }
      if (autoSensorLogs && autoSensorLogs.length > 0) {
        return autoSensorLogs;
      }
      return logs;
    }, [useCustomSensor, customSensorLogs, selectedSensorSheet, autoSensorLogs, logs]);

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
        .catch(() => {
          setSensorFetchError('Gagal menyegarkan data sensor.');
        })
        .finally(() => {
          setIsAutoFetchingSensor(false);
        });
    };

    // Handle ERA5 File Upload
    const handleEra5FileUpload = (event) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setUploadError(null);
      setEra5FileName(file.name);

      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result;
        if (typeof content === 'string') {
          const lower = content.toLowerCase();
          if (
            !lower.includes('radiasi') &&
            !lower.includes('j_m2') &&
            !lower.includes('irradiansi') &&
            !lower.includes('ssrd')
          ) {
            setUploadError('Peringatan: Berkas CSV tidak terdeteksi memiliki kolom radiasi (radiasi_J_m2, irradiansi_rata2_W_m2, atau ssrd).');
          }
          setEra5CsvText(content);
        }
      };
      reader.onerror = () => {
        setUploadError('Gagal membaca berkas CSV.');
      };
      reader.readAsText(file);
    };

    const handleResetFile = () => {
      setEra5CsvText('');
      setEra5FileName('');
      setUploadError(null);
      setGeeSuccessInfo(null);
      setGeeFetchError(null);
      setAutoSensorLogs([]);
      setAutoSensorSheetNames([]);
      setSensorFetchError(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };

    // Active filter payload passed to alignHourlyData
    const activeDateFilter = useMemo(() => {
      if (period === 'harian') {
        return selectedDay || 'ALL';
      }
      if (period === 'mingguan') {
        const activeWeek = availableWeeks.find((w) => w.id === selectedWeekId);
        return activeWeek ? activeWeek : 'ALL';
      }
      if (period === 'bulanan') {
        return selectedMonthId || 'ALL';
      }
      return 'ALL';
    }, [period, selectedDay, selectedWeekId, selectedMonthId, availableWeeks]);

    // Human-readable period label
    const periodLabel = useMemo(() => {
      if (period === 'harian') {
        return selectedDay ? `Harian: ${selectedDay}` : 'Semua Hari';
      }
      if (period === 'mingguan') {
        const activeWeek = availableWeeks.find((w) => w.id === selectedWeekId);
        return activeWeek ? activeWeek.label : 'Mingguan';
      }
      if (period === 'bulanan') {
        const activeMonth = availableMonths.find((m) => m.id === selectedMonthId);
        return activeMonth ? `Bulan ${activeMonth.label}` : 'Bulanan';
      }
      return `Semua Data (${availableDates.length} Hari)`;
    }, [period, selectedDay, selectedWeekId, selectedMonthId, availableWeeks, availableMonths, availableDates]);

    // Align sensor data with ERA5 hourly timestamps
    const alignedData = useMemo(() => {
      return alignHourlyData(activeSensorLogs, era5Records, {
        timeZone,
        daylightOnly,
        dateFilter: activeDateFilter,
        panelScale,
        timeShiftHour,
      });
    }, [activeSensorLogs, era5Records, timeZone, daylightOnly, activeDateFilter, panelScale, timeShiftHour]);

    // Calculate correlation statistics
    const stats = useMemo(() => {
      return calculateCorrelationStats(alignedData);
    }, [alignedData]);

    // Navigation handlers
    const currentDayIdx = availableDates.indexOf(selectedDay);
    const canPrevDay = currentDayIdx > 0;
    const canNextDay = currentDayIdx >= 0 && currentDayIdx < availableDates.length - 1;
    const handlePrevDay = () => {
      if (canPrevDay) setSelectedDay(availableDates[currentDayIdx - 1]);
    };
    const handleNextDay = () => {
      if (canNextDay) setSelectedDay(availableDates[currentDayIdx + 1]);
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
    const strengthDump = getCorrelationStrength(stats.r_dump);
    const strengthLux = getCorrelationStrength(stats.r_lux);

    return (
      <div className="space-y-6">
        {/* PAGE HEADER BANNER */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-7 shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-400/20 via-transparent to-transparent pointer-events-none"></div>

          <div className="relative z-10 max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-blue-200 border border-white/15 backdrop-blur-xs">
                  <Satellite className="w-3.5 h-3.5 text-blue-300" />
                  Satelit ERA5 ECMWF
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/10 text-white/80">
                  Satuan: W/m²
                </span>
              </div>
              {onNavigateToAws && (
                <button
                  type="button"
                  onClick={onNavigateToAws}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/20 transition-colors cursor-pointer"
                >
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                  <span>Buka Komparasi AWS Pyranometer →</span>
                </button>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-black tracking-tight mb-2">
              Komparasi Satelit ERA5
            </h2>
            <p className="text-sm text-blue-100/85 leading-relaxed max-w-3xl">
              Validasi dan perbandingan radiasi matahari permukaan satelit ERA5 ECMWF terhadap kinerja daya panel surya, pengisian baterai, dan pelepasan beban dummy load.
            </p>
          </div>
        </div>

        {/* SECTION 1: UPLOAD CARD & TIME/CONVERSION CONFIG */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* CARD 1: ERA5 SATELLITE DATA SOURCE (GEE LIVE / MANUAL CSV) */}
          <div className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              {/* Card Header & Badge */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-slate-800 font-extrabold text-sm sm:text-base">
                  <span className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-200/60 shadow-2xs">
                    {sourceMode === 'gee' ? <Globe className="w-4 h-4" /> : <UploadCloud className="w-4 h-4" />}
                  </span>
                  <span>1. Sumber Data Satelit ERA5</span>
                </div>
                {era5Records.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {era5Records.length.toLocaleString('id-ID')} Data ERA5
                  </span>
                )}
              </div>

              {/* Mode Switcher Tabs */}
              <div className="flex items-center p-1 bg-slate-100/90 rounded-2xl mb-4 border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setSourceMode('gee')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                    sourceMode === 'gee'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Tarik Otomatis GEE</span>
                  {geeServer.online && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5"></span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('upload')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                    sourceMode === 'upload'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Unggah File CSV</span>
                </button>
              </div>

              {/* TAB 1: GOOGLE EARTH ENGINE (LIVE API) */}
              {sourceMode === 'gee' && (
                <div className="space-y-3.5">
                  {/* GEE Server Status Pill */}
                  {geeServer.checking ? (
                    <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      <span>Memeriksa server bridge Google Earth Engine...</span>
                    </div>
                  ) : geeServer.online ? (
                    <div className="p-3 rounded-2xl bg-emerald-50/90 border border-emerald-200/90 text-emerald-900 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                          <div>
                            <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                              <span>Google Earth Engine Terhubung</span>
                              <span className="text-[10px] bg-emerald-200/80 text-emerald-900 px-1.5 py-0.2 rounded font-semibold">Live Real-time</span>
                            </div>
                            <div className="text-[11px] text-emerald-800/80 font-mono">
                              Project: {geeServer.project || 'rich-experience-462701-f1'} (Stamet BMKG Cilacap)
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={checkServer}
                          title="Segarkan status server"
                          className="p-1.5 rounded-xl text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Realtime Sync Status Details */}
                      <div className="p-2.5 rounded-xl bg-white/80 border border-emerald-200/70 text-[11px] space-y-1.5">
                        <div className="flex items-center justify-between text-slate-700">
                          <span className="text-slate-500 font-medium">Data Satelit Terbaru di GEE:</span>
                          <strong className="font-mono text-emerald-800 font-bold">
                            {geeServer.syncState?.latestAvailableWib || '2026-11-11 06:00:00 WIB'}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between text-slate-700">
                          <span className="text-slate-500 font-medium">Terakhir Disinkronkan:</span>
                          <span className="font-mono text-slate-600">
                            {geeServer.syncState?.lastSyncTime || 'Otomatis'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-700">
                          <span className="text-slate-500 font-medium">Pemeriksaan Otomatis:</span>
                          <span className="text-emerald-700 font-semibold flex items-center gap-1">
                            <Clock className="w-3 h-3 text-emerald-600" /> Tiap 15 Menit di Background
                          </span>
                        </div>
                      </div>

                      {/* Button Sinkronkan Sekarang */}
                      <button
                        type="button"
                        onClick={handleManualSync}
                        disabled={isManualSyncing || isFetchingGee}
                        className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        {isManualSyncing ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Menyinkronkan Data Terbaru dari GEE...</span>
                          </>
                        ) : (
                          <>
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Sinkronkan Data Terbaru GEE Sekarang</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 rounded-2xl bg-amber-50/90 border border-amber-200/90 text-amber-900 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-bold text-amber-900">
                          <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>Server GEE Lokal Belum Aktif</span>
                        </div>
                        <button
                          onClick={checkServer}
                          disabled={geeServer.checking}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] transition-colors cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${geeServer.checking ? 'animate-spin' : ''}`} />
                          <span>Cek Ulang</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-amber-800/90 leading-relaxed">
                        Jalankan perintah ini di terminal untuk mengaktifkan koneksi ke Earth Engine:
                      </p>
                      <div className="bg-slate-900 text-emerald-400 p-2 rounded-xl text-xs font-mono select-all flex items-center justify-between">
                        <span>python server_gee.py</span>
                      </div>
                    </div>
                  )}

                  {/* Date Range Selection & Quick Presets */}
                  <div className="bg-slate-50/80 rounded-2xl p-3 border border-slate-200/70 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700">Pilih Periode Pengambilan:</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setGeeStartDate('2026-10-01');
                            setGeeEndDate('latest');
                          }}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                            geeStartDate === '2026-10-01' && (geeEndDate === 'latest' || geeEndDate === '')
                              ? 'bg-blue-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Semua (Okt-Nov)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setGeeStartDate('2026-11-01');
                            setGeeEndDate('latest');
                          }}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                            geeStartDate === '2026-11-01'
                              ? 'bg-blue-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Nov 2026
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setGeeStartDate('2026-10-01');
                            setGeeEndDate('2026-10-31');
                          }}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                            geeStartDate === '2026-10-01' && geeEndDate === '2026-10-31'
                              ? 'bg-blue-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Okt 2026
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                          Tanggal Mulai
                        </label>
                        <input
                          type="date"
                          value={geeStartDate}
                          onChange={(e) => setGeeStartDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                          Tanggal Selesai
                        </label>
                        <input
                          type="date"
                          value={geeEndDate}
                          onChange={(e) => setGeeEndDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Trigger Button */}
                  <button
                    type="button"
                    onClick={handleFetchGee}
                    disabled={isFetchingGee || !geeServer.online}
                    className={`w-full py-2.5 px-4 rounded-2xl text-xs font-bold transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
                      isFetchingGee || !geeServer.online
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white hover:shadow-md'
                    }`}
                  >
                    {isFetchingGee ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        <span>Mengambil Data ERA5 dari Satelit Google Earth Engine...</span>
                      </>
                    ) : (
                      <>
                        <Satellite className="w-4 h-4" />
                        <span>Tarik Data ERA5 dari Google Earth Engine</span>
                      </>
                    )}
                  </button>

                  {/* Feedback Errors */}
                  {geeFetchError && (
                    <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{geeFetchError}</span>
                    </div>
                  )}

                  {/* Satellite Latency & Auto-sync Note */}
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px] text-slate-500 leading-relaxed flex items-start gap-2">
                    <Satellite className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-700">Otomasi Real-time GEE:</strong> Satelit ERA5-Land ECMWF merilis citra dengan jeda resmi ~5-6 hari. Citra terbaru saat ini tersedia sampai <strong>{geeServer.syncState?.latestAvailableWib || '11 November 2026 06:00 WIB'}</strong>. Server lokal otomatis mengecek GEE setiap 15 menit dan menarik data baru begitu tersedia.
                    </div>
                  </div>

                  {/* Loaded Data Info Pill from GEE */}
                  {era5FileName && era5Records.length > 0 && (
                    <div className="p-3 rounded-2xl bg-blue-50/80 border border-blue-200 text-xs flex items-center justify-between">
                      <div className="flex items-center gap-2 truncate">
                        <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                        <div className="truncate">
                          <span className="font-bold text-slate-800 block truncate">{era5FileName}</span>
                          <span className="text-[11px] text-blue-700">
                            {era5Records.length.toLocaleString('id-ID')} jam rekaman satelit siap diselaraskan
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <button
                          type="button"
                          onClick={handleDownloadCsv}
                          title="Simpan file CSV ke komputer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-blue-200 text-blue-700 hover:bg-blue-100 font-semibold text-[11px] transition-colors cursor-pointer shadow-2xs"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Unduh CSV</span>
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={handleResetFile}
                          className="text-rose-600 hover:underline font-semibold text-[11px] cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: MANUAL CSV UPLOAD */}
              {sourceMode === 'upload' && (
                <div>
                  <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                    Mendukung format Google Earth Engine / ECMWF (kolom <code className="text-blue-700 bg-blue-50 px-1 rounded font-mono">radiasi_J_m2</code>, <code className="text-blue-700 bg-blue-50 px-1 rounded font-mono">irradiansi_rata2_W_m2</code>, <code className="text-slate-700 bg-slate-100 px-1 rounded font-mono">waktu</code>).
                  </p>

                  {/* Drop / Browse Area */}
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/60 hover:bg-blue-50/40 rounded-2xl p-6 text-center cursor-pointer transition-all duration-200 group"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv"
                      onChange={handleEra5FileUpload}
                      className="hidden"
                    />
                    <UploadCloud className="w-8 h-8 text-slate-400 group-hover:text-blue-600 mx-auto transition-colors" />
                    <div className="mt-2 text-xs font-bold text-slate-700 group-hover:text-blue-600">
                      Klik untuk Memilih File CSV atau Drag & Drop di sini
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      Contoh: ERA5Land_Radiasi_Cilacap_2026-10-01_sampai_2026-10-28.csv
                    </div>
                  </div>

                  {/* Upload Feedback */}
                  {uploadError && (
                    <div className="mt-3 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {/* Loaded File Info Pill */}
                  {era5FileName && (
                    <div className="mt-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs flex items-center justify-between">
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <span className="font-semibold text-slate-800 truncate">{era5FileName}</span>
                      </div>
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
                  )}
                </div>
              )}
            </div>

            {/* Bottom Summary Bar */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <div>
                {availableDates.length > 0 ? (
                  <span>
                    Rentang: <strong className="text-slate-700 font-mono">{availableDates[0]}</strong> s/d{' '}
                    <strong className="text-slate-700 font-mono">{availableDates[availableDates.length - 1]}</strong>
                  </span>
                ) : (
                  <span className="italic text-slate-400">
                    {sourceMode === 'gee' ? 'Pilih rentang tanggal & klik Tarik Data ERA5' : 'Silakan unggah berkas CSV ERA5'}
                  </span>
                )}
              </div>
              {era5FileName && (
                <button
                  onClick={handleResetFile}
                  className="text-xs font-bold text-rose-600 hover:text-rose-800 transition-colors cursor-pointer"
                >
                  Reset / Hapus
                </button>
              )}
            </div>
          </div>

          {/* CARD 2: CONVERSION & RESOLUTION SETTINGS */}
          <div className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-slate-800 font-extrabold text-sm sm:text-base">
                  <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 shadow-2xs">
                    <Clock className="w-4 h-4" />
                  </span>
                  <span>2. Penyelarasan Waktu & Resolusi Data</span>
                </div>
                <span className="text-[11px] font-medium text-slate-400">Satuan W/m² Terintegrasi</span>
              </div>

              <div className="space-y-3.5 text-xs">
                {/* CONVERSION METHOD */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-semibold text-slate-700">Metode Konversi:</label>
                    {isPreprocessedHourly && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        Fluks Per Jam Terdeteksi
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setDeaccumulate(true)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${deaccumulate
                        ? 'bg-blue-50 border-blue-300 text-blue-900 font-bold shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                      <div className="text-[12px] flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                        De-akumulasi Δ
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                        Fisika ECMWF (0-1000 W/m²)
                      </div>
                    </button>

                    <button
                      onClick={() => setDeaccumulate(false)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${!deaccumulate
                        ? 'bg-blue-50 border-blue-300 text-blue-900 font-bold shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                      <div className="text-[12px] flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                        Bagi Langsung
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                        J/m² ÷ 3600 detik
                      </div>
                    </button>
                  </div>
                </div>

                {/* TIMEZONE SELECTOR */}
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Zona Waktu Komparasi:</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleTimeZoneChange('WIB')}
                      className={`py-2 px-3 rounded-xl border font-bold transition-all cursor-pointer ${timeZone === 'WIB'
                        ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                      WIB (UTC+7)
                    </button>
                    <button
                      onClick={() => handleTimeZoneChange('UTC')}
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
                    title={daylightOnly ? "Beralih ke mode 24 jam penuh" : "Beralih ke hanya jam siang"}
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

                {/* TIME SHIFT / INTERVAL ALIGNMENT TOGGLE */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-indigo-600" />
                      Sinkronisasi Interval Waktu Satelit:
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      timeShiftHour === -1
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        : 'text-amber-700 bg-amber-50 border-amber-200'
                    }`}>
                      {timeShiftHour === -1 ? 'Geser 1 Jam Kiri (Sinkron Fisik)' : 'Asli GEE (Akhir Jam)'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTimeShiftHour(-1)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        timeShiftHour === -1
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-[11px] flex items-center gap-1.5 font-bold">
                        <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                        Awal Interval (Rekomendasi)
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                        Geser 1 Jam Kiri [T-1, T] ➔ Selaras Jam Sensor
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTimeShiftHour(0)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        timeShiftHour === 0
                          ? 'bg-blue-50 border-blue-300 text-blue-900 font-bold shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-[11px] flex items-center gap-1.5 font-bold">
                        <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                        Akhir Interval (Asli GEE)
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                        Label Waktu Asli ECMWF [T]
                      </div>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1.5 leading-relaxed">
                    💡 Satelit ERA5 melabeli radiasi di <strong>akhir interval [T-1, T]</strong>, sedangkan sensor lapangan mencatat di <strong>awal jam [T, T+1]</strong>. Pilihan Awal Interval menggeser kurva ERA5 1 jam ke kiri sehingga puncak siang dan matahari tenggelam sejajar presisi.
                  </p>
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
                  <option value="AUTO_ERA5">
                    Otomatis: Sesuai Berkas ERA5 ({effectiveSheetNames.join(', ') || 'Log_2026_10'})
                    Otomatis: Sesuai Berkas ERA5 ({era5MonthsInfo.sheetNames.join(', ') || 'Menunggu Berkas CSV'})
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
                  ) : useCustomSensor ? (
                    <span className="text-purple-700 font-bold truncate">
                      CSV Kustom: {customSensorFileName} ({customSensorLogs.length} logs)
                    </span>
                  ) : (
                    <span className="text-slate-600 font-medium truncate">
                      Dashboard Aktif ({activeSensorLogs.length} logs)
                    </span>
                  )}
                </div>

                {stats.count > 0 ? (
                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-md shrink-0 ml-2 border border-emerald-200">
                    {stats.count.toLocaleString('id-ID')} Jam Cocok
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-100/70 px-2 py-0.5 rounded-md shrink-0 ml-2 border border-amber-200">
                    0 Jam Cocok
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* CONDITIONAL RENDER: EMPTY STATE VS COMPARISON VIEW */}
        {era5Records.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 border-2 border-dashed border-slate-200 shadow-xs text-center">
            <div className="max-w-2xl mx-auto">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-blue-100 shadow-inner">
                {isFetchingGee ? (
                  <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                ) : (
                  <Satellite className="w-8 h-8 text-blue-600" />
                )}
              </div>

              <h3 className="text-xl font-black text-slate-800 tracking-tight mb-2">
                {isFetchingGee
                  ? 'Sedang Mengambil Data dari Google Earth Engine...'
                  : 'Belum Ada Data Satelit ERA5 yang Dimuat'}
              </h3>
              <p className="text-sm text-slate-500 leading-relaxed mb-6">
                {isFetchingGee
                  ? 'Sedang menghubungi satelit ECMWF melalui Earth Engine API dan menyelaraskan dengan stasiun BMKG Cilacap...'
                  : 'Tarik data radiasi satelit ERA5 secara langsung dari Google Earth Engine atau unggah berkas CSV secara manual.'}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={handleFetchGee}
                  disabled={isFetchingGee}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-50"
                >
                  {isFetchingGee ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <Globe className="w-4 h-4" />
                  )}
                  <span>Tarik Otomatis dari Earth Engine</span>
                </button>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm border border-slate-200 transition-all cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>Atau Unggah CSV Manual</span>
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
                    <strong>Data Tersinkronisasi Otomatis:</strong> Data sensor darat Google Sheets{' '}
                    <strong className="font-mono text-emerald-950 bg-white px-1.5 py-0.5 rounded border border-emerald-200">
                      {autoSensorSheetNames.join(', ')}
                    </strong>{' '}
                    ({activeSensorLogs.length.toLocaleString('id-ID')} logs) otomatis dipasangkan dengan berkas ERA5.
                  </span>
                </div>
                <span className="text-[11px] font-extrabold text-emerald-700 bg-white px-2.5 py-1 rounded-full border border-emerald-200">
                  {stats.count.toLocaleString('id-ID')} Jam Selaras ({daylightOnly ? 'Siang 06-18' : '24 Jam Penuh'})
                </span>
              </div>
            )}

            {/* SECTION 2: STATISTICAL METRIC CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {/* Card 1: ERA5 vs Daya PV */}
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
                  Korelasi ERA5 vs Daya PV {panelScale === 4 ? '(1 m² eq)' : '(50 Wp)'}
                </div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                  r = {stats.r_pv}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
                  <span>R² (Determinasi):</span>
                  <strong className="text-slate-700 font-mono">{stats.r2_pv}%</strong>
                </div>
              </div>

              {/* Card 2: ERA5 vs Daya Baterai */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden group hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-2">
                  <span className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                    <Battery className="w-5 h-5 text-emerald-600" />
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${strengthBat.badgeBg}`}>
                    {strengthBat.label}
                  </span>
                </div>
                <div className="text-xs text-slate-500 font-medium">Korelasi ERA5 vs Baterai</div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                  r = {stats.r_bat}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
                  <span>R² (Determinasi):</span>
                  <strong className="text-slate-700 font-mono">{stats.r2_bat}%</strong>
                </div>
              </div>

              {/* Card 3: ERA5 vs Dummy Load */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden group hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-2">
                  <span className="p-2.5 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100">
                    <Gauge className="w-5 h-5 text-rose-600" />
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${strengthDump.badgeBg}`}>
                    {strengthDump.label}
                  </span>
                </div>
                <div className="text-xs text-slate-500 font-medium">Korelasi ERA5 vs Dummy Load</div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                  r = {stats.r_dump}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
                  <span>R² (Determinasi):</span>
                  <strong className="text-slate-700 font-mono">{stats.r2_dump}%</strong>
                </div>
              </div>

              {/* Card 4: ERA5 vs Sensor Lux */}
              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs relative overflow-hidden group hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-2">
                  <span className="p-2.5 rounded-2xl bg-purple-50 text-purple-600 border border-purple-100">
                    <Sun className="w-5 h-5 text-purple-600" />
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${strengthLux.badgeBg}`}>
                    {strengthLux.label}
                  </span>
                </div>
                <div className="text-xs text-slate-500 font-medium">Korelasi ERA5 vs Sensor Lux</div>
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
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 text-blue-800">
                    {stats.count.toLocaleString('id-ID')} Jam
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Puncak ERA5:</span>
                    <strong className="font-mono text-orange-600">{stats.peak_era5.toFixed(1)} W/m²</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Puncak Daya PV:</span>
                    <strong className="font-mono text-blue-700">
                      {stats.peak_pv.toFixed(1)} W {panelScale === 4 ? '(1 m² eq)' : ''}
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
                    <strong className="font-mono text-slate-600">{stats.mean_era5.toFixed(1)} W/m²</strong>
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
                    title="Filter per hari dengan detail interval 1 jam"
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
                    <Layers className="w-3.5 h-3.5" />
                    <span>Bulanan</span>
                  </button>

                  <button
                    onClick={() => setPeriod('semua')}
                    className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${period === 'semua'
                      ? 'bg-slate-800 text-white shadow-xs font-extrabold'
                      : 'hover:text-slate-900'
                      }`}
                    title="Tampilkan seluruh data tanpa batasan tanggal"
                  >
                    <span>Semua</span>
                  </button>
                </div>

                {/* Period Date Navigator (< and > with Dropdown) */}
                {period === 'harian' && availableDates.length > 0 && (
                  <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-2xl p-0.5 shrink-0">
                    <button
                      onClick={handlePrevDay}
                      disabled={!canPrevDay}
                      className="p-1.5 rounded-xl hover:bg-white text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent transition-all cursor-pointer"
                      title="Hari sebelumnya"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <select
                      value={selectedDay}
                      onChange={(e) => setSelectedDay(e.target.value)}
                      className="text-xs font-bold bg-transparent text-slate-800 px-2 py-1 focus:outline-none cursor-pointer"
                    >
                      {availableDates.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={handleNextDay}
                      disabled={!canNextDay}
                      className="p-1.5 rounded-xl hover:bg-white text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent transition-all cursor-pointer"
                      title="Hari berikutnya"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {period === 'mingguan' && availableWeeks.length > 0 && (
                  <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-2xl p-0.5 shrink-0">
                    <button
                      onClick={handlePrevWeek}
                      disabled={!canPrevWeek}
                      className="p-1.5 rounded-xl hover:bg-white text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent transition-all cursor-pointer"
                      title="Minggu sebelumnya"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <select
                      value={selectedWeekId}
                      onChange={(e) => setSelectedWeekId(e.target.value)}
                      className="text-xs font-bold bg-transparent text-teal-800 px-2 py-1 focus:outline-none cursor-pointer max-w-[200px] truncate"
                    >
                      {availableWeeks.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.shortLabel}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={handleNextWeek}
                      disabled={!canNextWeek}
                      className="p-1.5 rounded-xl hover:bg-white text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent transition-all cursor-pointer"
                      title="Minggu berikutnya"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {period === 'bulanan' && availableMonths.length > 0 && (
                  <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-2xl p-0.5 shrink-0">
                    <button
                      onClick={handlePrevMonth}
                      disabled={!canPrevMonth}
                      className="p-1.5 rounded-xl hover:bg-white text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent transition-all cursor-pointer"
                      title="Bulan sebelumnya"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <select
                      value={selectedMonthId}
                      onChange={(e) => setSelectedMonthId(e.target.value)}
                      className="text-xs font-bold bg-transparent text-purple-800 px-2 py-1 focus:outline-none cursor-pointer"
                    >
                      {availableMonths.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.shortLabel}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={handleNextMonth}
                      disabled={!canNextMonth}
                      className="p-1.5 rounded-xl hover:bg-white text-slate-600 disabled:opacity-30 disabled:hover:bg-transparent transition-all cursor-pointer"
                      title="Bulan berikutnya"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* ACTIVE VIEW TAB CONTENT */}
            {viewTab === 'chart' && (
              <Era5ComparisonChart
                alignedData={alignedData}
                timeZone={timeZone}
                panelScale={panelScale}
                periodLabel={periodLabel}
              />
            )}

            {viewTab === 'scatter' && (
              <Era5CorrelationScatterCharts alignedData={alignedData} stats={stats} />
            )}

            {viewTab === 'table' && (
              <Era5ComparisonTable
                alignedData={alignedData}
                timeZone={timeZone}
                selectedDate={selectedDay || 'ALL'}
                onDateChange={setSelectedDay}
                availableDates={availableDates}
              />
            )}
          </>
        )}
      </div>
    );
  }
