import React, { useState, useEffect, useRef, useMemo } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle, BellRing, Layers, LayoutDashboard, Database, Satellite, Sun } from 'lucide-react';
import { fetchSolarLogs, calculateDiagnostics, getAvailableSheetOptions, getAvailableDates, getLatestDate } from './services/solarService';
import logoImg from './assets/logo.png';
import RealTimeClock from './components/RealTimeClock';
import DiagnosticPanel from './components/DiagnosticPanel';
import SummaryCards from './components/SummaryCards';
import PowerEChart from './components/PowerEChart';
import VoltageEChart from './components/VoltageEChart';
import DailyWhEChart from './components/DailyWhEChart';
import SunshineEChart from './components/SunshineEChart';
import DeltaWh10mChart from './components/DeltaWh10mChart';
import LuxComparisonChart from './components/LuxComparisonChart';
import PanelEstimationChart from './components/PanelEstimationChart';
import DataTable from './components/DataTable';
import Era5ComparisonPage from './components/Era5ComparisonPage';
import AwsComparisonPage from './components/AwsComparisonPage';
import ErrorBoundary from './components/ErrorBoundary';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' (Page 1), 'data' (Page 2), 'era5' (Page 3), or 'aws' (Page 4)
  const [logs, setLogs] = useState([]);
  const [activeSheet, setActiveSheet] = useState('AUTO');
  const [selectedSheet, setSelectedSheet] = useState('AUTO');
  const [isFallback, setIsFallback] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [newDataNotice, setNewDataNotice] = useState(false);

  // Selected date for daily inspection (Mode Harian)
  const [selectedDailyDate, setSelectedDailyDate] = useState('');

  // Date range filters for Data Energi (Page 2)
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const prevLastTimestamp = useRef(null);
  const sheetOptions = useMemo(() => getAvailableSheetOptions(), []);

  // Compute available dates and min/max for daily inspection
  const availableDates = useMemo(() => getAvailableDates(logs), [logs]);
  const latestDateStr = useMemo(() => getLatestDate(logs), [logs]);
  const minDate = availableDates[0] || '';
  const maxDate = availableDates[availableDates.length - 1] || '';

  // Synchronize daily date to latest date when logs are loaded or sheet changes
  useEffect(() => {
    if (latestDateStr) {
      if (!selectedDailyDate || !availableDates.includes(selectedDailyDate)) {
        setSelectedDailyDate(latestDateStr);
      }
    }
  }, [latestDateStr, availableDates]);

  const loadData = async (isSilent = false, sheetToFetch = selectedSheet) => {
    if (!isSilent) setLoading(true);
    const result = await fetchSolarLogs(sheetToFetch);

    if (result.logs.length > 0) {
      const latestTs = result.logs[result.logs.length - 1].timestamp;
      if (prevLastTimestamp.current && prevLastTimestamp.current !== latestTs) {
        setNewDataNotice(true);
        setTimeout(() => setNewDataNotice(false), 4000);
      }
      prevLastTimestamp.current = latestTs;
    }

    setLogs(result.logs);
    setActiveSheet(result.activeSheetName || 'Default');
    setIsFallback(result.isFallback);
    setErrorMessage(result.errorMessage);
    if (!isSilent) setLoading(false);
  };

  useEffect(() => {
    loadData(false, selectedSheet);
  }, [selectedSheet]);

  useEffect(() => {
    // Only auto-refresh in live Dashboard mode; pause during ERA5 comparison inspection to avoid resetting zoom/timeline
    if (!autoRefresh || activeTab === 'era5') return;
    const interval = setInterval(() => {
      loadData(true, selectedSheet);
    }, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh, selectedSheet, activeTab]);

  const latestRecord = useMemo(() => (logs.length > 0 ? logs[logs.length - 1] : null), [logs]);
  const diagnostics = useMemo(() => calculateDiagnostics(latestRecord), [latestRecord]);

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 relative">

      {/* NEW DATA TOAST NOTIFICATION */}
      {newDataNotice && (
        <div className="fixed bottom-6 right-6 z-50 bg-blue-600 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 animate-bounce">
          <BellRing className="w-5 h-5 text-amber-300" />
          <div>
            <div className="text-xs font-bold">Data Baru Terdeteksi!</div>
            <div className="text-[11px] opacity-90">Dashboard telah diperbarui otomatis.</div>
          </div>
        </div>
      )}

      {/* HEADER BAR */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between pb-6 border-b border-slate-200 gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-1 bg-white rounded-2xl border border-slate-200 shadow-sm flex items-center justify-center">
            <img src={logoImg} alt="Logo" className="w-10 h-10 object-contain rounded-xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Solar Energy Monitoring System
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Real-Time Data Logging & Cloud Analytics</p>
          </div>
        </div>

        {/* Header Action Controls & Real-Time Clocks Widget */}
        <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">

          {/* REAL-TIME WIB & UTC CLOCKS WIDGET */}
          <RealTimeClock />

          {/* Sheet / Month Selector Dropdown */}
          <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm text-xs font-semibold text-slate-700">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>Sheet:</span>
            <select
              value={selectedSheet}
              onChange={(e) => setSelectedSheet(e.target.value)}
              className="bg-transparent text-xs text-blue-700 font-bold focus:outline-none cursor-pointer"
            >
              {sheetOptions.map((opt, idx) => (
                <option key={idx} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Connection Mode Badge */}
          {isFallback ? (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold" title={errorMessage || 'Using Fallback Local Data'}>
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Mock Data Active</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold" title={`Sheet Aktif: ${activeSheet}`}>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Sheets Live ({activeSheet})</span>
            </div>
          )}

          {/* Manual Refresh Button */}
          <button
            onClick={() => loadData(false, selectedSheet)}
            disabled={loading}
            className="p-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-600 transition-colors border border-slate-200 shadow-sm disabled:opacity-50"
            title="Refresh Sekarang"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </header>

      {/* PAGE NAVIGATION TABS BAR (STICKY HEADER) */}
      <div className="sticky top-0 z-40 bg-slate-100/90 backdrop-blur-md py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-slate-200/80 mb-6 transition-all">
        <nav className="flex items-center gap-1.5 bg-slate-200/70 p-1.5 rounded-2xl max-w-3xl shadow-inner border border-slate-200/80 overflow-x-auto">
          <button
            onClick={() => {
              setActiveTab('dashboard');
              setSelectedSheet('AUTO');
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl text-xs font-bold transition-all duration-200 whitespace-nowrap cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-white text-blue-600 shadow-md shadow-slate-200/80 scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <LayoutDashboard className={`w-4 h-4 ${activeTab === 'dashboard' ? 'text-blue-600' : 'text-slate-400'}`} />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab('data')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl text-xs font-bold transition-all duration-200 whitespace-nowrap cursor-pointer ${
              activeTab === 'data'
                ? 'bg-white text-blue-600 shadow-md shadow-slate-200/80 scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <Database className={`w-4 h-4 ${activeTab === 'data' ? 'text-blue-600' : 'text-slate-400'}`} />
            <span>Data Energi</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                activeTab === 'data' ? 'bg-blue-100 text-blue-700' : 'bg-slate-300/80 text-slate-700'
              }`}
            >
              {logs.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('era5')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl text-xs font-bold transition-all duration-200 whitespace-nowrap cursor-pointer ${
              activeTab === 'era5'
                ? 'bg-white text-blue-600 shadow-md shadow-slate-200/80 scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <Satellite className={`w-4 h-4 ${activeTab === 'era5' ? 'text-blue-600' : 'text-slate-400'}`} />
            <span>Komparasi ERA5</span>
          </button>

          <button
            onClick={() => setActiveTab('aws')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl text-xs font-bold transition-all duration-200 whitespace-nowrap cursor-pointer ${
              activeTab === 'aws'
                ? 'bg-white text-amber-600 shadow-md shadow-slate-200/80 scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <Sun className={`w-4 h-4 ${activeTab === 'aws' ? 'text-amber-500' : 'text-slate-400'}`} />
            <span>Komparasi AWS</span>
          </button>
        </nav>
      </div>

      {/* TAB CONTENT RENDERER */}
      {activeTab === 'dashboard' ? (
        /* PAGE 1: DASHBOARD VIEW */
        <main className="space-y-6">
          {/* SYSTEM DIAGNOSTIC & HEALTH PANEL */}
          <DiagnosticPanel diagnostics={diagnostics} />

          {/* REAL-TIME METRIC CARDS */}
          <SummaryCards
            latestRecord={latestRecord}
            logs={logs}
            selectedDate={selectedDailyDate}
            onDateChange={setSelectedDailyDate}
          />

          {/* INTERACTIVE ECHARTS SECTION */}
          <section className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <PowerEChart
              logs={logs}
              selectedDate={selectedDailyDate}
              onDateChange={setSelectedDailyDate}
              minDate={minDate}
              maxDate={maxDate}
            />
            <VoltageEChart
              logs={logs}
              selectedDate={selectedDailyDate}
              onDateChange={setSelectedDailyDate}
              minDate={minDate}
              maxDate={maxDate}
            />
            <SunshineEChart
              logs={logs}
              selectedDate={selectedDailyDate}
              onDateChange={setSelectedDailyDate}
              minDate={minDate}
              maxDate={maxDate}
            />
            <DeltaWh10mChart
              logs={logs}
              selectedDate={selectedDailyDate}
              onDateChange={setSelectedDailyDate}
              minDate={minDate}
              maxDate={maxDate}
            />
            <LuxComparisonChart
              logs={logs}
              selectedDate={selectedDailyDate}
              onDateChange={setSelectedDailyDate}
              minDate={minDate}
              maxDate={maxDate}
            />
            <PanelEstimationChart
              logs={logs}
              selectedDate={selectedDailyDate}
              onDateChange={setSelectedDailyDate}
              minDate={minDate}
              maxDate={maxDate}
            />
            <DailyWhEChart
              logs={logs}
              selectedDate={selectedDailyDate}
              onDateChange={setSelectedDailyDate}
              minDate={minDate}
              maxDate={maxDate}
            />
          </section>
        </main>
      ) : activeTab === 'data' ? (
        /* PAGE 2: DATA ENERGI VIEW */
        <main>
          <DataTable
            logs={logs}
            dateFrom={dateFrom}
            setDateFrom={setDateFrom}
            dateTo={dateTo}
            setDateTo={setDateTo}
          />
        </main>
      ) : activeTab === 'era5' ? (
        /* PAGE 3: KOMPARASI ERA5 SATELLITE VIEW */
        <main>
          <ErrorBoundary>
            <Era5ComparisonPage
              logs={logs}
              selectedGlobalDate={selectedDailyDate}
              activeSheet={activeSheet}
              onNavigateToAws={() => setActiveTab('aws')}
            />
          </ErrorBoundary>
        </main>
      ) : (
        /* PAGE 4: KOMPARASI AWS PYRANOMETER VIEW */
        <main>
          <ErrorBoundary>
            <AwsComparisonPage
              logs={logs}
              activeSheet={activeSheet}
              onNavigateToEra5={() => setActiveTab('era5')}
            />
          </ErrorBoundary>
        </main>
      )}

      {/* FOOTER */}
      <footer className="mt-12 text-center text-xs text-slate-400 border-t border-slate-200 pt-6">
        <p className="font-medium text-slate-500 tracking-wide">
          Build by : <span className="font-bold text-blue-600">NGR Media</span> — Supported by <span className="font-semibold text-slate-700">Universitas Putra Bangsa</span>
        </p>
      </footer>

    </div>
  );
}

