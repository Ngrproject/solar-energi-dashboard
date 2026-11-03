import React, { useState, useMemo } from 'react';
import { Download, ChevronLeft, ChevronRight, Search, Table, FileSpreadsheet } from 'lucide-react';

export default function AwsComparisonTable({
  alignedData = [],
  stationName = 'AWS Digi Stamet Cilacap',
  panelScale = 1,
  timeZone = 'WIB',
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [searchTerm, setSearchTerm] = useState('');

  // Filter aligned data
  const filteredData = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return alignedData;
    return alignedData.filter((item) => {
      return (
        item.timeKey.toLowerCase().includes(term) ||
        String(item.aws_sr).includes(term) ||
        String(item.watt_pv).includes(term) ||
        String(item.watt_pv_1m2 || '').includes(term) ||
        String(item.watt_bat).includes(term) ||
        String(item.dump_pwm || '').includes(term) ||
        String(item.lux).includes(term)
      );
    });
  }, [alignedData, searchTerm]);

  // Pagination
  const totalPages = Math.ceil(filteredData.length / itemsPerPage) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, currentPage, itemsPerPage]);

  const handleExportCsv = () => {
    if (!alignedData || alignedData.length === 0) return;
    const headers = [
      `Waktu_${timeZone}`,
      'Radiasi_Pyranometer_AWS_W_m2',
      'Radiasi_Maks_AWS_W_m2',
      'Daya_PV_50Wp_Watt_Asli',
      'Daya_PV_1m2_Watt_eq_x4',
      'Efisiensi_PV_Persen',
      'Daya_Baterai_Watt',
      'Tegangan_PV_Volt',
      'Tegangan_Baterai_Volt',
      'Dummy_Load_PWM_Persen',
      'Intensitas_Cahaya_Lux',
      'Suhu_Udara_AWS_C',
      'Kelembaban_AWS_Persen',
    ];

    const rows = alignedData.map((d) => [
      d.timeKey,
      d.aws_sr,
      d.aws_sr_max,
      d.watt_pv_raw !== undefined ? d.watt_pv_raw : d.watt_pv,
      d.watt_pv_1m2 !== undefined ? d.watt_pv_1m2 : (d.watt_pv * 4).toFixed(2),
      d.efficiency_pct !== null && d.efficiency_pct !== undefined ? d.efficiency_pct : '',
      d.watt_bat,
      d.v_pv,
      d.v_bat,
      d.dump_pwm !== undefined ? d.dump_pwm : 0,
      d.lux,
      d.temp_air !== null ? d.temp_air : '',
      d.rh_air !== null ? d.rh_air : '',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Komparasi_AWS_Pyranometer_vs_Panel_${panelScale === 4 ? '1m2_' : ''}${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-4">
      {/* HEADER & CONTROLS */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Table className="w-5 h-5 text-blue-600" />
          <div>
            <h3 className="font-extrabold text-slate-800 text-base sm:text-lg tracking-tight">
              Tabel Komparasi Pyranometer AWS vs Panel Surya
            </h3>
            <p className="text-xs text-slate-500">
              Total <span className="font-bold text-slate-700">{filteredData.length.toLocaleString('id-ID')}</span> data cocok tersinkronisasi ({stationName})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {/* SEARCH BAR */}
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari waktu / nilai..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* EXPORT CSV BUTTON */}
          <button
            onClick={handleExportCsv}
            disabled={alignedData.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
            title="Unduh seluruh data hasil komparasi dalam format CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      {/* TABLE */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="px-3.5 py-3">No</th>
              <th className="px-3.5 py-3">Waktu ({timeZone})</th>
              <th className="px-3.5 py-3 text-right">Radiasi AWS (W/m²)</th>
              <th className="px-3.5 py-3 text-right">Maks AWS (W/m²)</th>
              <th className="px-3.5 py-3 text-right text-blue-700 font-black">
                {panelScale === 4 ? 'Daya PV (1 m² / ×4)' : 'Daya PV (50Wp)'}
              </th>
              <th className="px-3.5 py-3 text-right text-indigo-700">Ekivalen 1 m² (×4)</th>
              <th className="px-3.5 py-3 text-right text-emerald-700">Efisiensi (η)</th>
              <th className="px-3.5 py-3 text-right text-emerald-700">Daya Bat (Watt)</th>
              <th className="px-3.5 py-3 text-right text-rose-700">Dummy Load (%)</th>
              <th className="px-3.5 py-3 text-right text-purple-700">Sensor Lux (lx)</th>
              <th className="px-3.5 py-3 text-right text-slate-500">Suhu Udara (°C)</th>
              <th className="px-3.5 py-3 text-right text-slate-500">Kelembaban (%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
            {paginatedData.length > 0 ? (
              paginatedData.map((row, idx) => {
                const globalIndex = (currentPage - 1) * itemsPerPage + idx + 1;
                return (
                  <tr key={row.key || idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-3.5 py-2.5 text-slate-400 font-mono text-[11px]">{globalIndex}</td>
                    <td className="px-3.5 py-2.5 font-bold text-slate-800 font-mono">{row.timeKey}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-amber-600 bg-amber-50/30">
                      {row.aws_sr}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-500">
                      {row.aws_sr_max}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-blue-700 bg-blue-50/30">
                      {row.watt_pv} W
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-indigo-700 bg-indigo-50/20">
                      {row.watt_pv_1m2 !== undefined ? `${row.watt_pv_1m2} W` : `${(row.watt_pv * 4).toFixed(2)} W`}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-emerald-700 bg-emerald-50/20">
                      {row.efficiency_pct !== null && row.efficiency_pct !== undefined ? `${row.efficiency_pct}%` : '-'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-emerald-700">
                      {row.watt_bat} W
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-rose-700 bg-rose-50/20">
                      {row.dump_pwm !== undefined ? `${row.dump_pwm}%` : '0%'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-purple-700">
                      {row.lux.toLocaleString('id-ID')}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-500">
                      {row.temp_air !== null ? `${row.temp_air}°C` : '-'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-500">
                      {row.rh_air !== null ? `${row.rh_air}%` : '-'}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                  <td colSpan={12} className="text-center py-8 text-slate-400 text-xs">
                    Tidak ada data yang cocok dengan kriteria filter.
                  </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION CONTROLS */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span>Tampilkan</span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-slate-700 font-semibold focus:outline-none"
          >
            <option value={15}>15</option>
            <option value={30}>30</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span>data per halaman</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="mr-2">
            Halaman <strong className="text-slate-800">{currentPage}</strong> dari{' '}
            <strong className="text-slate-800">{totalPages}</strong>
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage === 1}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

