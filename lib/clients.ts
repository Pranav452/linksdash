// Client master data (fictional companies). Client groups mirror the "MCONCODE" parent concept.
export interface Client { code: string; name: string; group: string; country: string; city: string; manager: string; origins: string[]; w: number; margin: number; industry: string; contacts: { name: string; role: string; email: string }[] }

const M = ['Priya Nair', 'Arjun Kapoor', 'Meera Shah', 'Tom Verhoeven', 'Linh Tran', 'Sven Holm'];
const raw: [string, string, string, string, string, string[], number, number, string][] = [
  ['APXTEX', 'Apex Textiles Ltd', 'Apex Group', 'Netherlands', 'Amsterdam', ['INNSA', 'INMUN', 'BDCGP'], 14, 0.242, 'Apparel'],
  ['APXHOM', 'Apex Home Furnishings', 'Apex Group', 'Netherlands', 'Utrecht', ['INNSA', 'INMAA', 'BOM'], 7, 0.226, 'Home'],
  ['APXKID', 'Apex Kidswear BV', 'Apex Group', 'Belgium', 'Antwerp', ['BDCGP', 'INMUN'], 4, 0.21, 'Apparel'],
  ['NORRET', 'Nordhaven Retail BV', 'Nordhaven Group', 'Netherlands', 'Rotterdam', ['VNSGN', 'CNNGB', 'CNSHA', 'INNSA'], 13, 0.217, 'Retail'],
  ['NOROUT', 'Nordhaven Outdoor AB', 'Nordhaven Group', 'Sweden', 'Gothenburg', ['VNSGN', 'CNNGB'], 6, 0.2, 'Retail'],
  ['NORDIG', 'Nordhaven Digital', 'Nordhaven Group', 'Germany', 'Hamburg', ['CNSHA', 'PVG'], 5, 0.18, 'Electronics'],
  ['KESFOO', 'Kestrel Foods GmbH', 'Kestrel Group', 'Germany', 'Bremen', ['THLCH', 'CNSHA', 'VNSGN', 'INMUN'], 11, 0.189, 'Food'],
  ['KESBEV', 'Kestrel Beverages', 'Kestrel Group', 'Germany', 'Cologne', ['THLCH', 'INMUN'], 5, 0.176, 'Food'],
  ['ORBAUT', 'Orbis Auto Europe NV', 'Orbis Industrial', 'Belgium', 'Ghent', ['KRPUS', 'CNNGB', 'BOM', 'PVG'], 10, 0.153, 'Automotive'],
  ['ORBPAR', 'Orbis Parts Logistics', 'Orbis Industrial', 'France', 'Lyon', ['KRPUS', 'DEL', 'CNNGB'], 6, 0.141, 'Automotive'],
  ['LUMHOM', 'Lumen Home Ltd', 'Lumen Group', 'United Kingdom', 'Manchester', ['INMAA', 'LKCMB', 'INMUN', 'CNSHA'], 9, 0.128, 'Home'],
  ['LUMLIT', 'Lumen Lighting', 'Lumen Group', 'United Kingdom', 'Leeds', ['CNSHA', 'CNNGB'], 4, 0.12, 'Electronics'],
  ['HALPHA', 'Halden Pharma GmbH', 'Halden Life Sciences', 'Germany', 'Frankfurt', ['BOM', 'DEL', 'INNSA'], 7, 0.205, 'Pharma'],
  ['HALMED', 'Halden Medical Devices', 'Halden Life Sciences', 'Switzerland', 'Basel', ['DEL', 'PVG'], 4, 0.23, 'Pharma'],
  ['SIEELE', 'Sierra Electronics Co', 'Sierra Tech', 'Netherlands', 'Eindhoven', ['CNSHA', 'KRPUS', 'PVG', 'VNSGN'], 8, 0.171, 'Electronics'],
  ['SIECOM', 'Sierra Components', 'Sierra Tech', 'Germany', 'Munich', ['KRPUS', 'PVG'], 4, 0.16, 'Electronics'],
  ['BALTIM', 'Baltic Timber Sp. z o.o.', 'Independent', 'Poland', 'Gdańsk', ['DEDUS', 'PLWAW'], 5, 0.14, 'Materials'],
  ['MERCOF', 'Meridian Coffee Traders', 'Independent', 'Netherlands', 'Amsterdam', ['VNSGN', 'INMAA'], 4, 0.195, 'Food'],
  ['VALCER', 'Valencia Ceramics SA', 'Independent', 'Spain', 'Castellón', ['INMUN', 'CNSHA'], 3, 0.165, 'Materials'],
  ['TERSPO', 'Terra Sportswear', 'Independent', 'Germany', 'Herzogenaurach', ['VNSGN', 'BDCGP'], 5, 0.21, 'Apparel'],
  ['HELBIK', 'Helix Bikes BV', 'Independent', 'Netherlands', 'Apeldoorn', ['CNNGB', 'KRPUS'], 3, 0.158, 'Retail'],
  ['AURCHE', 'Aurora Chemicals', 'Independent', 'Belgium', 'Antwerp', ['INMUN', 'INNSA'], 4, 0.132, 'Chemicals'],
  ['POLTOY', 'Polar Toys Ltd', 'Independent', 'United Kingdom', 'Birmingham', ['CNSHA', 'CNNGB'], 4, 0.19, 'Retail'],
  ['SOLPAN', 'Solaris Panels GmbH', 'Independent', 'Germany', 'Freiburg', ['CNSHA', 'VNSGN'], 4, 0.124, 'Energy'],
  ['GRAMAR', 'Granite & Marble Co', 'Independent', 'Italy', 'Verona', ['INMAA', 'INNSA'], 3, 0.15, 'Materials'],
  ['ATLSPI', 'Atlas Spices', 'Independent', 'United Kingdom', 'London', ['INMAA', 'LKCMB', 'INNSA'], 3, 0.22, 'Food'],
  ['NEXFAS', 'Nexa Fashion House', 'Independent', 'France', 'Paris', ['BOM', 'DEL', 'BDCGP'], 4, 0.25, 'Apparel'],
  ['ZENFUR', 'Zenith Furniture', 'Independent', 'Denmark', 'Aarhus', ['VNSGN', 'THLCH'], 3, 0.17, 'Home'],
  ['CORMED', 'Cormac Medical', 'Independent', 'Ireland', 'Dublin', ['DEL', 'BOM'], 2, 0.24, 'Pharma'],
  ['RHIMAC', 'Rhine Machinery AG', 'Independent', 'Germany', 'Düsseldorf', ['DEDUS', 'KRPUS', 'PLWAW'], 3, 0.135, 'Industrial'],
];
const first = ['Anna', 'Jeroen', 'Katrin', 'Lars', 'Sophie', 'Marco', 'Elena', 'Pieter', 'Hannah', 'Lucas'], last = ['de Vries', 'Müller', 'Jansen', 'Rossi', 'Dubois', 'Berg', 'Novak', 'Smit', 'Larsen', 'Moreau'];
export const CLIENTS: Client[] = raw.map(([code, name, group, country, city, origins, w, margin, industry], i) => ({
  code, name, group, country, city, origins, w, margin, industry, manager: M[i % M.length],
  contacts: [0, 1].map(k => { const f = first[(i * 3 + k) % 10], l = last[(i * 7 + k * 3) % 10], dom = name.toLowerCase().split(' ')[0].replace(/[^a-z]/g, ''); return { name: `${f} ${l}`, role: k ? 'Import operations' : 'Supply chain manager', email: `${f.toLowerCase()}.${l.toLowerCase().replace(/[^a-z]/g, '')}@${dom}.example` }; }),
}));
export const CLIENT_BY_NAME = Object.fromEntries(CLIENTS.map(c => [c.name, c]));
export const CLIENT_BY_CODE = Object.fromEntries(CLIENTS.map(c => [c.code, c]));
export const GROUPS = [...new Set(CLIENTS.map(c => c.group))];
