import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { TrendingUp, Zap, Sun, Battery, Flame } from 'lucide-react';
import { getCorrelationStrength } from '../services/awsService';

function SingleScatterPlot({
  title,
  xName,
  yName,
  color,
  points = [],
  regression = { m: 0, c: 0 },
  r = 0,
  r2 = 0,
  icon: Icon,
}) {
  const strength = getCorrelationStrength(r);

  const option = useMemo(() => {
    if (!points || points.length === 0) {
      return {
        title: {
          text: 'Tidak ada data',
          left: 'center',
          top: 'middle',
          textStyle: { color: '#94a3b8', fontSize: 12 },
        },
      };
    }

    const scatterData = points.map((p) => [p.x, p.y, p.time]);

    // Generate linear regression line points
    const xVals = points.map((p) => p.x);
    const minX = Math.min(...xVals, 0);
    const maxX = Math.max(...xVals, 100);

    const lineData = [
      [minX, parseFloat((regression.m * minX + regression.c).toFixed(2))],
      [maxX, parseFloat((regression.m * maxX + regression.c).toFixed(2))],
    ];

    return {
      backgroundColor: 'transparent',
      animationDuration: 300,
      grid: {
        left: '4%',
        right: '6%',
        bottom: '12%',
        top: '12%',
        containLabel: true,
      },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#ffffff',
        borderColor: '#e2e8f0',
        borderRadius: 10,
        padding: [8, 12],
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        textStyle: { color: '#1e293b', fontSize: 11 },
        formatter: (params) => {
          if (params.seriesType === 'line') {
            return `
              <div style="font-weight: 700; color: #475569;">Garis Regresi Linear</div>
              <div style="font-size: 10px; color: #64748b;">y = ${regression.m.toFixed(4)}x + ${regression.c.toFixed(2)}</div>
            `;
          }
          const [xVal, yVal, timeStr] = params.value;
          return `
            <div style="font-weight: 700; border-bottom: 1px solid #f1f5f9; padding-bottom: 3px; margin-bottom: 4px;">
              Waktu: ${timeStr}
            </div>
            <div style="color: #64748b;">${xName}: <strong style="color: #d97706;">${xVal} W/m²</strong></div>
            <div style="color: #64748b;">${yName}: <strong style="color: ${color};">${yVal}</strong></div>
          `;
        },
      },
      xAxis: {
        type: 'value',
        name: `${xName} (W/m²)`,
        nameLocation: 'middle',
        nameGap: 24,
        nameTextStyle: { color: '#64748b', fontSize: 11 },
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        name: yName,
        nameLocation: 'middle',
        nameGap: 36,
        nameTextStyle: { color: '#64748b', fontSize: 11 },
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: 10 },
      },
      series: [
        {
          name: 'Data Titik',
          type: 'scatter',
          symbolSize: 6,
          itemStyle: {
            color: color,
            opacity: 0.55,
          },
          data: scatterData,
        },
        {
          name: 'Garis Tren (Linear)',
          type: 'line',
          showSymbol: false,
          smooth: false,
          lineStyle: {
            color: '#dc2626',
            width: 2.2,
            type: 'dashed',
          },
          data: lineData,
        },
      ],
    };
  }, [points, regression, color, xName, yName]);

  return (
    <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
            {Icon && <Icon className="w-4 h-4 text-blue-600" />}
          </div>
          <div>
            <h4 className="font-extrabold text-slate-800 text-sm">{title}</h4>
            <div className="text-[11px] text-slate-400">Diagram Pencar & Garis Regresi</div>
          </div>
        </div>

        <div className="text-right">
          <div className="flex items-center gap-1.5 justify-end">
            <span className="text-xs text-slate-400 font-medium">r =</span>
            <span className={`text-base font-black ${strength.color}`}>{r}</span>
          </div>
          <div className="text-[10px] text-slate-400">R² = {r2}%</div>
        </div>
      </div>

      <div className="h-64 w-full">
        <ReactECharts option={option} notMerge={true} style={{ height: '100%', width: '100%' }} />
      </div>

      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
        <span className="text-slate-500 font-mono">
          y = {regression.m.toFixed(4)}x {regression.c >= 0 ? '+' : '-'} {Math.abs(regression.c).toFixed(2)}
        </span>
        <span className={`px-2 py-0.5 rounded-full font-bold border text-[10px] ${strength.badgeBg}`}>
          {strength.label}
        </span>
      </div>
    </div>
  );
}

export default function AwsCorrelationScatterCharts({ alignedData = [], stats = {}, panelScale = 1 }) {
  const pvPoints = useMemo(
    () =>
      alignedData.map((d) => ({
        x: d.aws_sr,
        y: d.watt_pv,
        time: d.displayTime,
      })),
    [alignedData]
  );

  const batPoints = useMemo(
    () =>
      alignedData.map((d) => ({
        x: d.aws_sr,
        y: d.watt_bat,
        time: d.displayTime,
      })),
    [alignedData]
  );

  const luxPoints = useMemo(
    () =>
      alignedData.map((d) => ({
        x: d.aws_sr,
        y: d.lux,
        time: d.displayTime,
      })),
    [alignedData]
  );

  const dumpPoints = useMemo(
    () =>
      alignedData.map((d) => ({
        x: d.aws_sr,
        y: d.dump_pwm || 0,
        time: d.displayTime,
      })),
    [alignedData]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <TrendingUp className="w-5 h-5 text-blue-600" />
        <h3 className="font-extrabold text-slate-800 text-base sm:text-lg tracking-tight">
          Diagram Pencar & Hubungan Linear (Scatter Correlation)
        </h3>
      </div>
      <p className="text-xs text-slate-500 -mt-2">
        Diagram pencar menguji sejauh mana kenaikan intensitas radiasi pyranometer stasiun AWS (W/m²) diikuti secara proporsional oleh daya listrik panel surya ({panelScale === 4 ? 'Skala 1 m² / dikali 4' : 'Panel asli 50 Wp / 0.25 m²'}), sensor cahaya, dan tingkat pelepasan ke dummy load.
      </p>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 pt-2">
          <SingleScatterPlot
            title={panelScale === 4 ? "AWS vs Daya PV (Ekivalen 1 m² / ×4)" : "AWS Pyranometer vs Daya PV"}
            xName="Pyranometer AWS"
            yName={panelScale === 4 ? "Daya PV (1 m² eq · Watt)" : "Daya PV (Watt)"}
            color="#2563eb"
            points={pvPoints}
            regression={stats.reg_pv || { m: 0, c: 0 }}
            r={stats.r_pv || 0}
            r2={stats.r2_pv || 0}
            icon={Zap}
          />
          <SingleScatterPlot
            title="AWS Pyranometer vs Daya Baterai"
            xName="Pyranometer AWS"
            yName="Daya Baterai (Watt)"
            color="#10b981"
            points={batPoints}
            regression={stats.reg_bat || { m: 0, c: 0 }}
            r={stats.r_bat || 0}
            r2={stats.r2_bat || 0}
            icon={Battery}
          />
          <SingleScatterPlot
            title="AWS Pyranometer vs Sensor Lux"
            xName="Pyranometer AWS"
            yName="Sensor Cahaya (Lux)"
            color="#8b5cf6"
            points={luxPoints}
            regression={stats.reg_lux || { m: 0, c: 0 }}
            r={stats.r_lux || 0}
            r2={stats.r2_lux || 0}
            icon={Sun}
          />
          <SingleScatterPlot
            title="AWS Pyranometer vs Dummy Load"
            xName="Pyranometer AWS"
            yName="Dummy Load (PWM %)"
            color="#e11d48"
            points={dumpPoints}
            regression={stats.reg_dump || { m: 0, c: 0 }}
            r={stats.r_dump || 0}
            r2={stats.r2_dump || 0}
            icon={Flame}
          />
        </div>
      </div>
      );
  }

