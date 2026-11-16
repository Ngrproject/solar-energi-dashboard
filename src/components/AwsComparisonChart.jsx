import React, { useMemo, useState, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import {
  LineChart,
  Layers,
  Sun,
  Scale,
  Sparkles,
  Zap,
  Battery,
  Maximize2,
  Gauge,
} from 'lucide-react';

export default function AwsComparisonChart({
  alignedData = [],
  resolution = '10min',
  stationName = 'AWS Digi Stamet Cilacap',
  timeZone = 'WIB',
  period = 'harian',
  periodLabel = '',
  panelScale = 1,
  onTogglePanelScale,
}) {
  // Metric visibility selector
  const [selectedParams, setSelectedParams] = useState({
    aws: true,
    p_pv: true,
    p_bat: false,
    lux: false,
    dump: false,
  });

  // Scale mode: 'separate' (Dual independent axes) | 'normalized' (0-100%) | 'shared' (single axis)
  const [scaleMode, setScaleMode] = useState('separate');

  // Zoom preservation ref with smart default per period and point count
  const defaultZoomEnd = alignedData.length <= 160 ? 100 : alignedData.length <= 1100 ? 50 : 25;
  const zoomRangeRef = useRef({ start: 0, end: defaultZoomEnd });
  const prevDataKey = useRef(`${period}-${alignedData.length}`);

  if (prevDataKey.current !== `${period}-${alignedData.length}`) {
    prevDataKey.current = `${period}-${alignedData.length}`;
    zoomRangeRef.current = { start: 0, end: defaultZoomEnd };
  }

  const onEvents = useMemo(
    () => ({
      datazoom: (evt) => {
        const batch = evt.batch?.[0] || evt;
        if (batch.start !== undefined && batch.end !== undefined) {
          zoomRangeRef.current = {
            start: Math.round(batch.start),
            end: Math.round(batch.end),
          };
        }
      },
    }),
    []
  );

  const toggleMetric = (key) => {
    setSelectedParams((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      const activeCount = Object.values(next).filter(Boolean).length;
      if (activeCount === 0) return prev;
      return next;
    });
  };

  const applyPreset = (preset) => {
    if (preset === 'pv') {
      setSelectedParams({ aws: true, p_pv: true, p_bat: false, lux: false, dump: false });
    } else if (preset === 'battery') {
      setSelectedParams({ aws: true, p_pv: false, p_bat: true, lux: false, dump: false });
    } else if (preset === 'lux') {
      setSelectedParams({ aws: true, p_pv: false, p_bat: false, lux: true, dump: false });
    } else if (preset === 'dump') {
      setSelectedParams({ aws: true, p_pv: false, p_bat: false, lux: false, dump: true });
    } else if (preset === 'all') {
      setSelectedParams({ aws: true, p_pv: true, p_bat: true, lux: true, dump: true });
    }
  };

  // Build ECharts option
  const option = useMemo(() => {
    if (!alignedData || alignedData.length === 0) return {};

    const timeLabels = alignedData.map((d) => d.displayTime);

    // Determine Y-Axes based on scaleMode and active metrics
    let yAxisConfig = [];
    let powerAxisIndex = 0;
    let awsAxisIndex = 0;
    let luxAxisIndex = 0;
    let dumpAxisIndex = 0;

    const hasPower = selectedParams.p_pv || selectedParams.p_bat;
    const hasAws = selectedParams.aws;
    const hasLux = selectedParams.lux;
    const hasDump = selectedParams.dump;

    if (scaleMode === 'normalized') {
      // 0 - 100% Normalized scale
      yAxisConfig = [
        {
          type: 'value',
          name: 'Normalisasi (%)',
          min: 0,
          max: 100,
          axisLabel: { formatter: '{value}%' },
          splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        },
      ];
      powerAxisIndex = 0;
      awsAxisIndex = 0;
      luxAxisIndex = 0;
    } else if (scaleMode === 'shared') {
      // Shared single axis
      yAxisConfig = [
        {
          type: 'value',
          name: 'Nilai Terpadu (W / W/m²)',
          axisLabel: { formatter: '{value}' },
          splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        },
      ];
      powerAxisIndex = 0;
      awsAxisIndex = 0;
      luxAxisIndex = 0;
    } else {
      // 'separate' mode: Independent multi-axis
      let axisIdx = 0;
      let leftAxisAssigned = false;

      // 1. LEFT AXIS:
      // Priority 1: Power (Daya PV / Baterai) if active
      if (hasPower) {
        const isScaled1m2 = panelScale === 4;
        yAxisConfig.push({
          type: 'value',
          name: isScaled1m2 ? 'Daya PV 1 m² (W · W/m² eq)' : 'Daya Listrik (Watt)',
          position: 'left',
          min: 0,
          axisLine: { show: true, lineStyle: { color: '#2563eb' } },
          axisLabel: {
            formatter: isScaled1m2 ? '{value} W' : '{value} W',
            color: '#1e40af',
            fontWeight: 'bold',
          },
          splitLine: { lineStyle: { color: '#f8fafc', type: 'dashed' } },
        });
        powerAxisIndex = axisIdx;
        axisIdx++;
        leftAxisAssigned = true;
      } else if (hasDump) {
        // Priority 2: Place Dummy Load on the LEFT axis when Power is not selected (e.g. AWS vs Dummy Load)
        yAxisConfig.push({
          type: 'value',
          name: 'Dummy Load (%)',
          position: 'left',
          min: 0,
          max: 100,
          axisLine: { show: true, lineStyle: { color: '#e11d48' } },
          axisLabel: {
            formatter: '{value}%',
            color: '#e11d48',
            fontWeight: 'bold',
          },
          splitLine: { lineStyle: { color: '#f8fafc', type: 'dashed' } },
        });
        dumpAxisIndex = axisIdx;
        axisIdx++;
        leftAxisAssigned = true;
      } else if (hasLux) {
        // Priority 3: Place Lux on the LEFT axis when neither Power nor Dummy Load is selected (e.g. AWS vs Lux)
        yAxisConfig.push({
          type: 'value',
          name: 'Intensitas Cahaya (Lux)',
          position: 'left',
          min: 0,
          axisLine: { show: true, lineStyle: { color: '#8b5cf6' } },
          axisLabel: {
            formatter: (v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v),
            color: '#7c3aed',
            fontWeight: 'bold',
          },
          splitLine: { lineStyle: { color: '#f8fafc', type: 'dashed' } },
        });
        luxAxisIndex = axisIdx;
        axisIdx++;
        leftAxisAssigned = true;
      }

      // 2. RIGHT AXIS: AWS Pyranometer always on the right (offset 0)
      if (hasAws) {
        yAxisConfig.push({
          type: 'value',
          name: 'Radiasi Pyranometer (W/m²)',
          position: 'right',
          min: 0,
          max: 1200,
          axisLine: { show: true, lineStyle: { color: '#f59e0b' } },
          axisLabel: { formatter: '{value}', color: '#d97706', fontWeight: 'bold' },
          splitLine: { show: !leftAxisAssigned, lineStyle: { color: '#f8fafc', type: 'dashed' } },
        });
        awsAxisIndex = axisIdx;
        axisIdx++;
      }

      // 3. SECONDARY RIGHT AXIS: Lux if not already assigned to left
      let currentRightOffset = hasAws ? 70 : 0;

      if (hasLux && (!leftAxisAssigned || hasPower || hasDump)) {
        if (luxAxisIndex === 0 && !hasPower && !hasDump) {
          // Already on left
        } else {
          yAxisConfig.push({
            type: 'value',
            name: 'Intensitas Cahaya (Lux)',
            position: 'right',
            offset: currentRightOffset,
            min: 0,
            axisLine: { show: true, lineStyle: { color: '#8b5cf6' } },
            axisLabel: {
              formatter: (v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v),
              color: '#7c3aed',
            },
            splitLine: { show: false },
          });
          luxAxisIndex = axisIdx;
          axisIdx++;
          currentRightOffset += 65;
        }
      }

      // 4. SECONDARY RIGHT AXIS: Dump if not already assigned to left (i.e. when Power is active)
      if (hasDump && hasPower) {
        yAxisConfig.push({
          type: 'value',
          name: 'Dummy Load (%)',
          position: 'right',
          offset: currentRightOffset,
          min: 0,
          max: 100,
          axisLine: { show: true, lineStyle: { color: '#e11d48' } },
          axisLabel: {
            formatter: '{value}%',
            color: '#e11d48',
            fontWeight: 'bold',
          },
          splitLine: { show: false },
        });
        dumpAxisIndex = axisIdx;
        axisIdx++;
        currentRightOffset += 65;
      }

      if (yAxisConfig.length === 0) {
        yAxisConfig = [{ type: 'value' }];
      }
    }

    // Build series
    const seriesList = [];
    const isNorm = scaleMode === 'normalized';

    if (selectedParams.aws) {
      seriesList.push({
        name: isNorm ? 'Radiasi Pyranometer (%)' : 'Radiasi Pyranometer AWS (W/m²)',
        type: 'line',
        yAxisIndex: awsAxisIndex,
        smooth: true,
        showSymbol: false,
        sampling: 'lttb',
        lineStyle: { width: 3, color: '#f59e0b' },
        itemStyle: { color: '#f59e0b' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(245, 158, 11, 0.25)' },
            { offset: 1, color: 'rgba(245, 158, 11, 0.00)' },
          ]),
        },
        data: alignedData.map((d) => (isNorm ? d.norm_aws : d.aws_sr)),
      });
    }

    if (selectedParams.p_pv) {
      const pvLabel = isNorm
        ? 'Daya PV (%)'
        : panelScale === 4
          ? 'Daya Panel Surya (1 m² / ×4)'
          : 'Daya Panel Surya (Watt PV)';

      seriesList.push({
        name: pvLabel,
        type: 'line',
        yAxisIndex: powerAxisIndex,
        smooth: true,
        showSymbol: false,
        sampling: 'lttb',
        lineStyle: { width: 2.8, color: '#2563eb' },
        itemStyle: { color: '#2563eb' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(37, 99, 235, 0.20)' },
            { offset: 1, color: 'rgba(37, 99, 235, 0.00)' },
          ]),
        },
        data: alignedData.map((d) => (isNorm ? d.norm_pv : d.watt_pv)),
      });
    }

    if (selectedParams.p_bat) {
      seriesList.push({
        name: isNorm ? 'Daya Baterai (%)' : 'Daya Baterai (Watt BAT)',
        type: 'line',
        yAxisIndex: powerAxisIndex,
        smooth: true,
        showSymbol: false,
        sampling: 'lttb',
        lineStyle: { width: 2.2, color: '#10b981', type: 'dashed' },
        itemStyle: { color: '#10b981' },
        data: alignedData.map((d) => (isNorm ? d.norm_bat : d.watt_bat)),
      });
    }

    if (selectedParams.lux) {
      seriesList.push({
        name: isNorm ? 'Sensor Lux (%)' : 'Sensor Lux (lx)',
        type: 'line',
        yAxisIndex: luxAxisIndex,
        smooth: true,
        showSymbol: false,
        sampling: 'lttb',
        lineStyle: { width: 2, color: '#8b5cf6', type: 'dotted' },
        itemStyle: { color: '#8b5cf6' },
        data: alignedData.map((d) => (isNorm ? d.norm_lux : d.lux)),
      });
    }

    if (selectedParams.dump) {
      seriesList.push({
        name: isNorm ? 'Dummy Load (%)' : 'Tingkat Dummy Load (PWM %)',
        type: 'line',
        yAxisIndex: dumpAxisIndex,
        smooth: true,
        showSymbol: false,
        sampling: 'lttb',
        lineStyle: { width: 2.5, color: '#e11d48', type: 'solid' },
        itemStyle: { color: '#e11d48' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(225, 29, 72, 0.20)' },
            { offset: 1, color: 'rgba(225, 29, 72, 0.00)' },
          ]),
        },
        data: alignedData.map((d) => (isNorm ? (d.norm_dump !== undefined ? d.norm_dump : d.dump_pwm || 0) : (d.dump_pwm || 0))),
      });
    }

    const rightAxesCount = yAxisConfig.filter((ax) => ax.position === 'right').length;
    let gridRight = '5%';
    if (scaleMode === 'separate') {
      if (rightAxesCount === 2) gridRight = '9%';
      if (rightAxesCount >= 3) gridRight = '14%';
    }

    return {
      backgroundColor: 'transparent',
      animationDuration: 400,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross', crossStyle: { color: '#94a3b8' } },
        backgroundColor: 'rgba(255, 255, 255, 0.98)',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#1e293b', fontSize: 12 },
        padding: [10, 14],
        formatter: (params) => {
          if (!params || !params.length) return '';
          const idx = params[0].dataIndex;
          const item = alignedData[idx];
          if (!item) return '';

          const wibFormatted = item.wibTimestamp ? item.wibTimestamp.substring(11, 16) : '';
          const utcFormatted = item.utcTimestamp ? item.utcTimestamp.substring(11, 16) : '';
          const dualTimeHeader = timeZone === 'UTC'
            ? `${item.timeKey} UTC ${wibFormatted ? `(${wibFormatted} WIB)` : ''}`
            : `${item.timeKey} WIB ${utcFormatted ? `(${utcFormatted} UTC)` : ''}`;

          let html = `
            <div class="font-bold text-slate-800 border-b border-slate-100 pb-1.5 mb-1.5 flex items-center justify-between gap-4">
              <span>Waktu: ${dualTimeHeader}</span>
              <span class="text-[10px] text-slate-400 font-normal">#${idx + 1}</span>
            </div>
            <div class="space-y-1 text-xs">
          `;

          if (selectedParams.aws) {
            html += `
              <div class="flex items-center justify-between gap-4 text-amber-700">
                <span class="flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
                  Pyranometer AWS:
                </span>
                <span class="font-bold font-mono">${item.aws_sr} W/m²</span>
              </div>
            `;
          }

          if (selectedParams.p_pv) {
            const isScaled = panelScale === 4;
            html += `
              <div class="flex items-center justify-between gap-4 text-blue-700">
                <span class="flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block"></span>
                  ${isScaled ? 'Daya PV (1 m² / ×4):' : 'Daya Panel PV:'}
                </span>
                <span class="font-bold font-mono">
                  ${item.watt_pv} ${isScaled ? 'W/m² eq' : 'W'}
                  ${isScaled && item.watt_pv_raw !== undefined ? `<span class="text-[10px] text-slate-400 font-normal"> (asli 50 Wp: ${item.watt_pv_raw} W)</span>` : ''}
                </span>
              </div>
            `;
            if (item.efficiency_pct) {
              html += `
                <div class="flex items-center justify-between gap-4 text-emerald-700 text-[11px] bg-emerald-50/50 px-1.5 py-0.5 rounded">
                  <span class="flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                    Efisiensi Panel (η):
                  </span>
                  <span class="font-bold font-mono text-emerald-700">${item.efficiency_pct}%</span>
                </div>
              `;
            }
          }

          if (selectedParams.p_bat) {
            html += `
              <div class="flex items-center justify-between gap-4 text-emerald-700">
                <span class="flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                  Daya Baterai:
                </span>
                <span class="font-bold font-mono">${item.watt_bat} W</span>
              </div>
            `;
          }

          if (selectedParams.lux) {
            html += `
              <div class="flex items-center justify-between gap-4 text-purple-700">
                <span class="flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block"></span>
                  Sensor Lux:
                </span>
                <span class="font-bold font-mono">${item.lux.toLocaleString('id-ID')} lx</span>
              </div>
            `;
          }

          if (selectedParams.dump) {
            html += `
              <div class="flex items-center justify-between gap-4 text-rose-700">
                <span class="flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block"></span>
                  Dummy Load (PWM):
                </span>
                <span class="font-bold font-mono">${item.dump_pwm || 0}%</span>
              </div>
            `;
          }

          if (item.temp_air !== null) {
            html += `
              <div class="flex items-center justify-between gap-4 text-slate-500 text-[11px] pt-1 border-t border-slate-50">
                <span>Suhu AWS (tt_air):</span>
                <span class="font-mono">${item.temp_air} °C</span>
              </div>
            `;
          }

          if (item.rh_air !== null) {
            html += `
              <div class="flex items-center justify-between gap-4 text-slate-500 text-[11px]">
                <span>Kelembaban AWS (rh):</span>
                <span class="font-mono">${item.rh_air} %</span>
              </div>
            `;
          }

          html += '</div>';
          return html;
        },
      },
      legend: {
        show: true,
        bottom: 24,
        textStyle: { color: '#475569', fontSize: 11, fontWeight: 'bold' },
        icon: 'roundRect',
      },
      grid: {
        top: 40,
        left: '4%',
        right: gridRight,
        bottom: 75,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: timeLabels,
        boundaryGap: false,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          color: '#64748b',
          fontSize: 10,
          formatter: (val) => val.split(' ').join('\n'),
        },
      },
      yAxis: yAxisConfig,
      dataZoom: [
        {
          type: 'slider',
          show: true,
          xAxisIndex: [0],
          start: zoomRangeRef.current.start,
          end: zoomRangeRef.current.end,
          bottom: 0,
          height: 18,
          borderColor: '#e2e8f0',
          fillerColor: 'rgba(245, 158, 11, 0.15)',
          handleStyle: { color: '#f59e0b' },
          textStyle: { color: '#64748b', fontSize: 9 },
        },
        {
          type: 'inside',
          xAxisIndex: [0],
          start: zoomRangeRef.current.start,
          end: zoomRangeRef.current.end,
        },
      ],
      series: seriesList,
    };
  }, [alignedData, selectedParams, scaleMode, resolution, panelScale]);

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-5">
      {/* CARD HEADER & CONTROLS */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60 shadow-2xs">
              <Sun className="w-5 h-5 text-amber-500" />
            </span>
            <div>
              <h3 className="font-extrabold text-slate-800 text-base sm:text-lg tracking-tight">
                Kurva Komparasi: Pyranometer AWS vs Panel Surya
              </h3>
              <p className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                <span>Stasiun: <strong className="text-slate-700">{stationName}</strong></span>
                <span>·</span>
                <span>Resolusi: <strong className="text-amber-700">{resolution === '10min' ? '10 Menit' : 'Rata-rata 1 Jam'}</strong></span>
                <span>·</span>
                <span>Zona: <strong className={timeZone === 'UTC' ? 'text-indigo-700 font-bold bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200' : 'text-slate-700 font-semibold'}>{timeZone === 'UTC' ? 'UTC Standar (WIB - 7 Jam · Puncak 05:00 UTC = 12:00 WIB)' : 'WIB (UTC+7)'}</strong></span>
                {periodLabel && (
                  <>
                    <span>·</span>
                    <span>Filter: <strong className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200/60">{periodLabel}</strong></span>
                  </>
                )}
                <span>·</span>
                {panelScale === 4 ? (
                  <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
                    <Maximize2 className="w-3 h-3 text-emerald-600" />
                    Skala: 1 m² (×4 / 200 Wp)
                  </span>
                ) : (
                  <span className="font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                    Skala: 50 Wp (0.25 m² Asli)
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* SCALE MODE TOGGLES */}
        <div className="flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-2xl border border-slate-200 self-stretch sm:self-auto justify-center">
          <button
            onClick={() => setScaleMode('separate')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${scaleMode === 'separate'
              ? 'bg-white text-blue-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
              }`}
            title="Sumbu kiri & kanan mandiri"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Skala Mandiri</span>
          </button>
          <button
            onClick={() => setScaleMode('normalized')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${scaleMode === 'normalized'
              ? 'bg-white text-blue-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
              }`}
            title="Tampilkan kurva dalam skala 0 - 100%"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Normalisasi (%)</span>
          </button>
          <button
            onClick={() => setScaleMode('shared')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${scaleMode === 'shared'
              ? 'bg-white text-blue-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
              }`}
            title="Satu sumbu nilai terpadu"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Satu Sumbu</span>
          </button>
        </div>
      </div>

      {/* PRESETS & METRIC SELECTOR BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-400 font-semibold text-[11px] mr-0.5">Preset:</span>
          <button
            onClick={() => applyPreset('pv')}
            className={`px-3 py-1.5 rounded-xl font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.aws && selectedParams.p_pv && !selectedParams.p_bat && !selectedParams.lux && !selectedParams.dump
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
          >
            <Zap className="w-3.5 h-3.5" />
            AWS vs Daya PV
          </button>
          <button
            onClick={() => applyPreset('battery')}
            className={`px-3 py-1.5 rounded-xl font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.aws && !selectedParams.p_pv && selectedParams.p_bat && !selectedParams.lux && !selectedParams.dump
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
          >
            <Battery className="w-3.5 h-3.5" />
            AWS vs Baterai
          </button>
          <button
            onClick={() => applyPreset('lux')}
            className={`px-3 py-1.5 rounded-xl font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.aws && !selectedParams.p_pv && !selectedParams.p_bat && selectedParams.lux && !selectedParams.dump
              ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
          >
            <Sun className="w-3.5 h-3.5" />
            AWS vs Lux
          </button>
          <button
            onClick={() => applyPreset('dump')}
            className={`px-3 py-1.5 rounded-xl font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.aws && !selectedParams.p_pv && !selectedParams.p_bat && !selectedParams.lux && selectedParams.dump
              ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            AWS vs Dummy Load
          </button>
          <button
            onClick={() => applyPreset('all')}
            className={`px-3 py-1.5 rounded-xl font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.aws && selectedParams.p_pv && selectedParams.p_bat && selectedParams.lux && selectedParams.dump
              ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Semua Parameter
          </button>
        </div>

        {/* Individual Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-400 font-semibold text-[11px] mr-0.5">Parameter:</span>
          <button
            onClick={() => toggleMetric('aws')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.aws
              ? 'bg-amber-50 text-amber-700 border-amber-300'
              : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
          >
            <span className={`w-2 h-2 rounded-full ${selectedParams.aws ? 'bg-amber-500' : 'bg-slate-300'}`}></span>
            Radiasi AWS
          </button>
          <button
            onClick={() => toggleMetric('p_pv')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.p_pv
              ? 'bg-blue-50 text-blue-700 border-blue-300'
              : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
          >
            <span className={`w-2 h-2 rounded-full ${selectedParams.p_pv ? 'bg-blue-600' : 'bg-slate-300'}`}></span>
            Daya PV
          </button>
          <button
            onClick={() => toggleMetric('p_bat')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.p_bat
              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
              : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
          >
            <span className={`w-2 h-2 rounded-full ${selectedParams.p_bat ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
            Daya Baterai
          </button>
          <button
            onClick={() => toggleMetric('lux')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.lux
              ? 'bg-purple-50 text-purple-700 border-purple-300'
              : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
          >
            <span className={`w-2 h-2 rounded-full ${selectedParams.lux ? 'bg-purple-500' : 'bg-slate-300'}`}></span>
            Sensor Lux
          </button>
          <button
            onClick={() => toggleMetric('dump')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${selectedParams.dump
              ? 'bg-rose-50 text-rose-700 border-rose-300'
              : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
          >
            <span className={`w-2 h-2 rounded-full ${selectedParams.dump ? 'bg-rose-600' : 'bg-slate-300'}`}></span>
            Dummy Load (%)
          </button>
        </div>

        {/* Panel Scale Toggle (0.25 m² vs 1 m² / ×4) */}
        {onTogglePanelScale && (
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 px-1.5 flex items-center gap-1">
              <Maximize2 className="w-3 h-3 text-blue-600" />
              Luas Panel:
            </span>
            <button
              onClick={() => onTogglePanelScale(1)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${panelScale === 1
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
                }`}
              title="Panel Fisik: 50 Wp (Luas 0.25 m²)"
            >
              50 Wp (0.25 m²)
            </button>
            <button
              onClick={() => onTogglePanelScale(4)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${panelScale === 4
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
                }`}
              title="Ekivalen 1 m² (200 Wp / W/m² eq)"
            >
              <span>Ekivalen 1 m²</span>
            </button>
          </div>
        )
        }
      </div >

      {/* ECHARTS CONTAINER */}
      < div className="w-full h-[430px] sm:h-[480px]" >
        {
          alignedData.length > 0 ? (
            <ReactECharts
              option={option}
              onEvents={onEvents}
              notMerge={true}
              style={{ width: '100%', height: '100%' }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">
              Tidak ada data untuk ditampilkan pada filter ini.
            </div>
          )
        }
      </div >
    </div >
  );
}

