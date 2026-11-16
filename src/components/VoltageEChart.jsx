import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import { Calendar } from 'lucide-react';
import { filterLogsByPeriod } from '../services/solarService';

function VoltageEChart({ logs = [], selectedDate, onDateChange, minDate, maxDate }) {
  const [period, setPeriod] = useState('harian'); // 'harian' | 'mingguan' | 'bulanan'
  const [metric, setMetric] = useState('tegangan'); // 'tegangan' | 'arus' | 'dummy' | 'semua'
  const [localDate, setLocalDate] = useState('');

  const effectiveDate = localDate || selectedDate;

  const handleDateChange = (val) => {
    setLocalDate(val);
    if (onDateChange) onDateChange(val);
  };

  const filteredLogs = useMemo(() => filterLogsByPeriod(logs, period, effectiveDate), [logs, period, effectiveDate]);

  const option = useMemo(() => {
    const labels = filteredLogs.map(item => (
      period === 'harian' 
        ? (item.wibTimeStr || (item.timestamp && item.timestamp.length >= 16 ? item.timestamp.substring(11, 16) : item.timestamp || ''))
        : (item.wibShortDateStr || item.timestamp || '')
    ));

    const vPvData = filteredLogs.map(item => item.v_pv || 0);
    const vBatData = filteredLogs.map(item => item.v_bat || 0);
    const iPvData = filteredLogs.map(item => item.i_pv || 0);
    const iBatData = filteredLogs.map(item => item.i_bat || 0);
    const dumpData = filteredLogs.map((item) => {
      if (item.dump_load_pwm !== undefined && item.dump_load_pwm !== null && !isNaN(item.dump_load_pwm)) {
        return Number(item.dump_load_pwm);
      }
      if (item.load_status) {
        const match = String(item.load_status).match(/(\d+)/);
        if (match) return parseInt(match[1], 10);
        if (String(item.load_status).toUpperCase().includes('ON')) return 100;
      }
      return 0;
    });

    let legendData = [];
    let yAxisConfig = [];
    let seriesConfig = [];

    if (metric === 'tegangan') {
      legendData = ['Tegangan PV (V_PV)', 'Tegangan Baterai (V_BAT)'];
      yAxisConfig = {
        type: 'value',
        name: 'Tegangan (Volt)',
        nameTextStyle: { color: '#94a3b8' },
        scale: true,
        min: (value) => {
          if (value.min === Infinity || isNaN(value.min)) return 0;
          const range = value.max - value.min;
          const pad = Math.max(0.4, range * 0.15);
          const targetMin = value.min - pad;
          return Math.max(0, Math.floor(targetMin * 2) / 2);
        },
        max: (value) => {
          if (value.max === -Infinity || isNaN(value.max)) return 15;
          const range = value.max - value.min;
          const pad = Math.max(0.4, range * 0.15);
          const targetMax = value.max + pad;
          return Math.ceil(targetMax * 2) / 2;
        },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        axisLabel: { color: '#64748b', fontFamily: 'JetBrains Mono' }
      };
      seriesConfig = [
        {
          name: 'Tegangan PV (V_PV)',
          type: 'line',
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2.5, color: '#2563eb' },
          itemStyle: { color: '#2563eb' },
          valueFormatter: (value) => `${value} V`,
          data: vPvData
        },
        {
          name: 'Tegangan Baterai (V_BAT)',
          type: 'line',
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2.5, color: '#f59e0b' },
          itemStyle: { color: '#f59e0b' },
          valueFormatter: (value) => `${value} V`,
          data: vBatData
        }
      ];
    } else if (metric === 'arus') {
      legendData = ['Arus PV (I_PV)', 'Arus Baterai (I_BAT)'];
      yAxisConfig = {
        type: 'value',
        name: 'Arus (Ampere)',
        nameTextStyle: { color: '#94a3b8' },
        scale: true,
        min: (value) => {
          if (value.min === Infinity || isNaN(value.min)) return 0;
          const range = value.max - value.min;
          const pad = Math.max(0.1, range * 0.15);
          const targetMin = value.min - pad;
          return Math.max(0, Math.floor(targetMin * 10) / 10);
        },
        max: (value) => {
          if (value.max === -Infinity || isNaN(value.max)) return 5;
          const range = value.max - value.min;
          const pad = Math.max(0.1, range * 0.15);
          const targetMax = value.max + pad;
          return Math.ceil(targetMax * 10) / 10;
        },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        axisLabel: { color: '#64748b', fontFamily: 'JetBrains Mono' }
      };
      seriesConfig = [
        {
          name: 'Arus PV (I_PV)',
          type: 'line',
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2.5, color: '#06b6d4' },
          itemStyle: { color: '#06b6d4' },
          valueFormatter: (value) => `${value} A`,
          data: iPvData
        },
        {
          name: 'Arus Baterai (I_BAT)',
          type: 'line',
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2.5, color: '#10b981' },
          itemStyle: { color: '#10b981' },
          valueFormatter: (value) => `${value} A`,
          data: iBatData
        }
      ];
    } else if (metric === 'dummy') {
      legendData = ['Tegangan PV (V_PV)', 'Tegangan Baterai (V_BAT)', 'Dummy Load (PWM %)'];
      yAxisConfig = [
        {
          type: 'value',
          name: 'Tegangan (Volt)',
          nameTextStyle: { color: '#94a3b8' },
          scale: true,
          min: (value) => {
            if (value.min === Infinity || isNaN(value.min)) return 0;
            const range = value.max - value.min;
            const pad = Math.max(0.4, range * 0.15);
            const targetMin = value.min - pad;
            return Math.max(0, Math.floor(targetMin * 2) / 2);
          },
          max: (value) => {
            if (value.max === -Infinity || isNaN(value.max)) return 15;
            const range = value.max - value.min;
            const pad = Math.max(0.4, range * 0.15);
            const targetMax = value.max + pad;
            return Math.ceil(targetMax * 2) / 2;
          },
          splitLine: { lineStyle: { color: '#f1f5f9' } },
          axisLabel: { color: '#64748b', fontFamily: 'JetBrains Mono' }
        },
        {
          type: 'value',
          name: 'Dummy Load (%)',
          nameTextStyle: { color: '#e11d48', fontWeight: 600 },
          min: 0,
          max: 100,
          interval: 20,
          splitLine: { show: false },
          axisLabel: {
            color: '#e11d48',
            fontFamily: 'JetBrains Mono',
            formatter: '{value}%'
          }
        }
      ];
      seriesConfig = [
        {
          name: 'Tegangan PV (V_PV)',
          type: 'line',
          yAxisIndex: 0,
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2.5, color: '#2563eb' },
          itemStyle: { color: '#2563eb' },
          valueFormatter: (value) => `${value} V`,
          data: vPvData
        },
        {
          name: 'Tegangan Baterai (V_BAT)',
          type: 'line',
          yAxisIndex: 0,
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2.5, color: '#f59e0b' },
          itemStyle: { color: '#f59e0b' },
          valueFormatter: (value) => `${value} V`,
          data: vBatData
        },
        {
          name: 'Dummy Load (PWM %)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2.5, color: '#e11d48' },
          itemStyle: { color: '#e11d48' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(225, 29, 72, 0.28)' },
              { offset: 1, color: 'rgba(225, 29, 72, 0.02)' }
            ])
          },
          valueFormatter: (value) => `${value}% PWM`,
          data: dumpData
        }
      ];
    } else {
      // 'semua' (Triple Axis: Tegangan, Arus & Dummy Load)
      legendData = ['Tegangan PV (V_PV)', 'Tegangan Baterai (V_BAT)', 'Arus PV (I_PV)', 'Arus Baterai (I_BAT)', 'Dummy Load (PWM %)'];
      yAxisConfig = [
        {
          type: 'value',
          name: 'Tegangan (V)',
          nameTextStyle: { color: '#94a3b8' },
          scale: true,
          min: (value) => {
            if (value.min === Infinity || isNaN(value.min)) return 0;
            const range = value.max - value.min;
            const pad = Math.max(0.4, range * 0.15);
            const targetMin = value.min - pad;
            return Math.max(0, Math.floor(targetMin * 2) / 2);
          },
          max: (value) => {
            if (value.max === -Infinity || isNaN(value.max)) return 15;
            const range = value.max - value.min;
            const pad = Math.max(0.4, range * 0.15);
            const targetMax = value.max + pad;
            return Math.ceil(targetMax * 2) / 2;
          },
          splitLine: { lineStyle: { color: '#f1f5f9' } },
          axisLabel: { color: '#64748b', fontFamily: 'JetBrains Mono' }
        },
        {
          type: 'value',
          name: 'Arus (A)',
          nameTextStyle: { color: '#94a3b8' },
          scale: true,
          min: (value) => {
            if (value.min === Infinity || isNaN(value.min)) return 0;
            const range = value.max - value.min;
            const pad = Math.max(0.1, range * 0.15);
            const targetMin = value.min - pad;
            return Math.max(0, Math.floor(targetMin * 10) / 10);
          },
          max: (value) => {
            if (value.max === -Infinity || isNaN(value.max)) return 5;
            const range = value.max - value.min;
            const pad = Math.max(0.1, range * 0.15);
            const targetMax = value.max + pad;
            return Math.ceil((value.max + pad) * 10) / 10;
          },
          splitLine: { show: false },
          axisLabel: { color: '#64748b', fontFamily: 'JetBrains Mono' }
        },
        {
          type: 'value',
          name: 'Load (%)',
          nameTextStyle: { color: '#e11d48', fontSize: 10 },
          position: 'right',
          offset: 42,
          min: 0,
          max: 100,
          interval: 50,
          splitLine: { show: false },
          axisLabel: {
            color: '#e11d48',
            fontFamily: 'JetBrains Mono',
            fontSize: 10,
            formatter: '{value}%'
          }
        }
      ];
      seriesConfig = [
        {
          name: 'Tegangan PV (V_PV)',
          type: 'line',
          yAxisIndex: 0,
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2.5, color: '#2563eb' },
          itemStyle: { color: '#2563eb' },
          valueFormatter: (value) => `${value} V`,
          data: vPvData
        },
        {
          name: 'Tegangan Baterai (V_BAT)',
          type: 'line',
          yAxisIndex: 0,
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2.5, color: '#f59e0b' },
          itemStyle: { color: '#f59e0b' },
          valueFormatter: (value) => `${value} V`,
          data: vBatData
        },
        {
          name: 'Arus PV (I_PV)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2, color: '#06b6d4', type: 'dashed' },
          itemStyle: { color: '#06b6d4' },
          valueFormatter: (value) => `${value} A`,
          data: iPvData
        },
        {
          name: 'Arus Baterai (I_BAT)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2, color: '#10b981', type: 'dashed' },
          itemStyle: { color: '#10b981' },
          valueFormatter: (value) => `${value} A`,
          data: iBatData
        },
        {
          name: 'Dummy Load (PWM %)',
          type: 'line',
          yAxisIndex: 2,
          smooth: true,
          showSymbol: false,
          sampling: 'lttb',
          lineStyle: { width: 2, color: '#e11d48' },
          itemStyle: { color: '#e11d48' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(225, 29, 72, 0.20)' },
              { offset: 1, color: 'rgba(225, 29, 72, 0.01)' }
            ])
          },
          valueFormatter: (value) => `${value}% PWM`,
          data: dumpData
        }
      ];
    }

    return {
      backgroundColor: 'transparent',
      animationDuration: 300,
      animationDurationUpdate: 300,
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        textStyle: { color: '#1e293b', fontFamily: 'Inter' },
        axisPointer: { type: 'cross', label: { backgroundColor: metric === 'dummy' ? '#e11d48' : metric === 'arus' ? '#06b6d4' : metric === 'semua' ? '#6366f1' : '#2563eb' } }
      },
      legend: {
        data: legendData,
        textStyle: { color: '#64748b', fontFamily: 'Inter' },
        top: 0,
        right: 10
      },
      grid: {
        left: '3%',
        right: metric === 'semua' ? '8%' : '4%',
        bottom: '3%',
        top: '16%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: labels,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: { color: '#64748b', fontFamily: 'JetBrains Mono' }
      },
      yAxis: yAxisConfig,
      series: seriesConfig
    };
  }, [filteredLogs, period, metric]);

  return (
    <div className="white-card rounded-2xl p-6">
      <div className="flex flex-col gap-2.5 mb-3">
        {/* Baris 1: Judul Grafik & Pemilih Periode */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
            {metric === 'tegangan' 
              ? 'Kurva Tegangan Solar vs Baterai' 
              : metric === 'arus' 
              ? 'Kurva Arus Solar vs Baterai' 
              : metric === 'dummy'
              ? 'Kurva Tegangan & Dummy Load'
              : 'Kurva Tegangan, Arus & Dummy Load'}
          </h2>

          {/* Period Selector Tabs */}
          <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 shrink-0">
            <button
              onClick={() => setPeriod('harian')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${period === 'harian' ? 'bg-white text-blue-600 shadow-sm font-bold' : 'hover:text-slate-900'}`}
            >
              Harian
            </button>
            <button
              onClick={() => setPeriod('mingguan')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${period === 'mingguan' ? 'bg-teal-600 text-white shadow-sm font-bold' : 'hover:text-slate-900'}`}
            >
              Mingguan
            </button>
            <button
              onClick={() => setPeriod('bulanan')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${period === 'bulanan' ? 'bg-purple-600 text-white shadow-sm font-bold' : 'hover:text-slate-900'}`}
            >
              Bulanan
            </button>
          </div>
        </div>

        {/* Baris 2: Pemilih Tanggal (Harian) & Pemilih Metrik (Tegangan / Arus / Load / Semua) */}
        <div className={`flex flex-wrap items-center ${period === 'harian' ? 'justify-between' : 'justify-end'} gap-2`}>
          {period === 'harian' && (
            <div className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100/90 border border-slate-200 px-2.5 py-1 rounded-xl text-xs shadow-sm transition-all">
              <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <input
                type="date"
                value={effectiveDate || ''}
                min={minDate}
                max={maxDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="bg-transparent text-xs text-slate-800 font-bold focus:outline-none cursor-pointer"
                title="Pilih tanggal hari kemarin untuk melihat kurva detail 10 menit"
              />
            </div>
          )}

          {/* Metric Selector Tabs */}
          <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">
            <button
              onClick={() => setMetric('tegangan')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${metric === 'tegangan' ? 'bg-blue-600 text-white shadow-sm font-bold' : 'hover:text-slate-900'}`}
              title="Tampilkan Tegangan (Volt)"
            >
              Tegangan (V)
            </button>
            <button
              onClick={() => setMetric('arus')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${metric === 'arus' ? 'bg-cyan-600 text-white shadow-sm font-bold' : 'hover:text-slate-900'}`}
              title="Tampilkan Arus (Ampere)"
            >
              Arus (A)
            </button>
            <button
              onClick={() => setMetric('dummy')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${metric === 'dummy' ? 'bg-rose-600 text-white shadow-sm font-bold' : 'hover:text-slate-900'}`}
              title="Tampilkan Dummy Load (PWM %)"
            >
              Load
            </button>
            <button
              onClick={() => setMetric('semua')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${metric === 'semua' ? 'bg-indigo-600 text-white shadow-sm font-bold' : 'hover:text-slate-900'}`}
              title="Tampilkan Semua Parameter (V, A & Dummy Load)"
            >
              Semua
            </button>
          </div>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <div className="h-[340px] w-full flex flex-col items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200 p-4 text-center">
          <Calendar className="w-8 h-8 text-slate-300 mb-2" />
          <p className="text-xs font-bold text-slate-600">Tidak ada data tegangan/arus pada tanggal {effectiveDate}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Silakan pilih tanggal lain yang memiliki rekaman data.</p>
        </div>
      ) : (
        <div className="h-[340px] w-full">
          <ReactECharts option={option} style={{ height: '100%', width: '100%' }} notMerge={true} lazyUpdate={true} />
        </div>
      )}
    </div>
  );
}

export default React.memo(VoltageEChart);
