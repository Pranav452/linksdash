// Column catalogue shared by the shipments grid (client) and the Excel/CSV export (server).
// Headers follow the ERP field names (JOBNO, MBL/HBL, CONTMAWB, POL/POD, ETD/ATD/ETA/ATA, LINER…).
export type ColType = 'text' | 'mono' | 'date' | 'int' | 'num1' | 'eur' | 'pct' | 'status';
export interface ColDef { id: string; label: string; erp: string; type: ColType; width: number; grid?: boolean; sort?: string }
export const COLUMNS: ColDef[] = [
  { id: 'job', label: 'Job no', erp: 'JOBNO', type: 'mono', width: 16, grid: true, sort: 'job' },
  { id: 'client', label: 'Client (consignee)', erp: 'CONNAME', type: 'text', width: 26, grid: true, sort: 'client' },
  { id: 'clientCode', label: 'Client code', erp: 'CONCODE', type: 'mono', width: 11 },
  { id: 'group', label: 'Client group', erp: 'MCONCODE', type: 'text', width: 20 },
  { id: 'shipper', label: 'Shipper', erp: 'SHIPPER', type: 'text', width: 26 },
  { id: 'office', label: 'Office', erp: 'OFFICE', type: 'text', width: 12, grid: true, sort: 'office' },
  { id: 'mode', label: 'Mode', erp: 'MODE', type: 'text', width: 8, grid: true, sort: 'mode' },
  { id: 'mbl', label: 'MBL / MAWB', erp: 'MBL', type: 'mono', width: 18, sort: 'mbl' },
  { id: 'hbl', label: 'HBL / HAWB', erp: 'HBL', type: 'mono', width: 18, sort: 'hbl' },
  { id: 'ref', label: 'Container / MAWB', erp: 'CONTMAWB', type: 'mono', width: 18, grid: true },
  { id: 'pol', label: 'POL', erp: 'POL', type: 'mono', width: 8 },
  { id: 'pod', label: 'POD', erp: 'POD', type: 'mono', width: 8 },
  { id: 'lane', label: 'Lane', erp: 'POL > POD', type: 'mono', width: 16, grid: true, sort: 'lane' },
  { id: 'hub', label: 'T/S port', erp: 'TSPORT', type: 'mono', width: 9 },
  { id: 'carrier', label: 'Liner / airline', erp: 'LINER_NAME', type: 'text', width: 18, grid: true, sort: 'carrier' },
  { id: 'vessel', label: 'Vessel / flight', erp: 'VSL_NAME', type: 'text', width: 22 },
  { id: 'etd', label: 'ETD', erp: 'ETD', type: 'date', width: 12, grid: true, sort: 'etd' },
  { id: 'atd', label: 'ATD', erp: 'ATD', type: 'date', width: 12, sort: 'atd' },
  { id: 'eta', label: 'ETA', erp: 'ETA', type: 'date', width: 12, grid: true, sort: 'eta' },
  { id: 'ata', label: 'ATA', erp: 'ATA', type: 'date', width: 12, sort: 'ata' },
  { id: 'transit', label: 'Transit (d)', erp: 'TT_ATD_ATA', type: 'num1', width: 10, sort: 'transit' },
  { id: 'delay', label: 'Delay vs ETA (d)', erp: 'DELAY', type: 'num1', width: 12, grid: true, sort: 'delay' },
  { id: 'status', label: 'Status', erp: 'SHPTSTATUS', type: 'status', width: 12, grid: true, sort: 'status' },
  { id: 'containers', label: 'Containers', erp: 'CONT_COUNT', type: 'int', width: 10 },
  { id: 'size', label: 'Cont. size', erp: 'CONT_CONTSIZE', type: 'text', width: 10 },
  { id: 'teu', label: 'TEU', erp: 'CONT_TEU', type: 'int', width: 7, grid: true, sort: 'teu' },
  { id: 'weight', label: 'Gross wt (kg)', erp: 'CONT_GRWT', type: 'int', width: 13, sort: 'weight' },
  { id: 'volume', label: 'Volume (cbm)', erp: 'CONT_CBM', type: 'num1', width: 12, sort: 'volume' },
  { id: 'incoterm', label: 'Incoterm', erp: 'INCOTERM', type: 'text', width: 9, sort: 'incoterm' },
  { id: 'revenue', label: 'Revenue (EUR)', erp: 'REVENUE', type: 'eur', width: 14, sort: 'revenue' },
  { id: 'cost', label: 'Cost (EUR)', erp: 'COST', type: 'eur', width: 14 },
  { id: 'margin', label: 'Profit (EUR)', erp: 'PROFIT', type: 'eur', width: 14, sort: 'margin' },
  { id: 'marginPct', label: 'Margin %', erp: 'MARGIN_PCT', type: 'pct', width: 10 },
  { id: 'co2', label: 'CO2e (kg)', erp: 'CO2_KG', type: 'int', width: 11, sort: 'co2' },
];
export const COL_BY_ID = Object.fromEntries(COLUMNS.map(c => [c.id, c]));
export const PRESETS: Record<string, string[]> = {
  Operations: ['job', 'client', 'office', 'mode', 'ref', 'lane', 'carrier', 'vessel', 'etd', 'atd', 'eta', 'ata', 'delay', 'status'],
  Finance: ['job', 'client', 'clientCode', 'office', 'mode', 'lane', 'etd', 'revenue', 'cost', 'margin', 'marginPct'],
  Sustainability: ['job', 'client', 'mode', 'lane', 'weight', 'volume', 'co2'],
  'All fields': COLUMNS.map(c => c.id),
};
