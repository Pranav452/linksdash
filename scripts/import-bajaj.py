"""Bajaj Auto importer: Excel -> data/private/bajaj/bajaj.json (gitignored; never commit the output).

Usage:
  python scripts/import-bajaj.py --wo "<path>/Bajaj Auto March 2026.xlsx" --buffer "<path>/BAJAJ BUFFER LIST.xlsx" [--out data/private/bajaj/bajaj.json]
Re-run whenever new Excel arrives. Live tracking results cached by scripts/track-bajaj.py
(data/private/bajaj/track-cache.json) are merged when present.
Prints a data-quality report (rows per tab, fill rates, corrected / rejected values).
"""
import argparse, json, math, os, re, statistics, sys, warnings
from collections import Counter, defaultdict
from datetime import datetime, date, timedelta

warnings.filterwarnings('ignore')
import openpyxl

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bajaj_tables import LANES, HUBS, POD_ALIASES, FAMILIES, PACK, PACK_3W_CKD_V, SPARE_KG_PER_CONT, BOXES, CO2_MAIN, CO2_FEEDER

TODAY = date(2026, 11, 28)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def norm_h(h):
    return re.sub(r'\s+', ' ', str(h or '')).strip().upper()

HEADER = {
    'WO': 'wo', 'F': 'wo', 'W/O': 'wo', 'PORT': 'port', 'COUNTRY': 'country', 'VEH': 'veh', 'QTY': 'qty', 'CONT': 'cont', 'STUFFING DATE': 'stuffing',
    'VSL NAME': 'vsl', 'S/LINE': 'line', 'AGENT': 'agent', 'TRANSPORTER': 'transporter', 'PLANT': 'plant', 'PO NO': 'po', 'LC NO': 'lc', 'LC DATE': 'lcDate',
    'HAZ': 'haz', 'CONSIGNEE': 'consignee', 'REMARK 1': 'remark', 'D/O GIVEN DT': 'doGiven', 'BOOKING NO': 'booking', 'CONTAINER NO': 'containers',
    'POL GATE': 'polGate', 'GATE OPEN': 'gateOpen', 'GATE CUT OFF': 'gateCutoff', 'SI CUT OFF': 'siCutoff', 'DO ETD': 'doEtd', 'CURRENT ETD': 'curEtd',
    'ETA AT DESTINATION': 'etaSheet', 'FINAL VSL SOB': 'sob', 'VGM SUBMITTED': 'vgm', 'SI SUBMITTED': 'si', 'BL NO': 'bl', 'BL DT': 'blDate',
    'BL HAND OVER TIME': 'blHandover', 'FF JOB': 'ffJob', 'S/LINE PAYMENT STATUS': 'payStatus', 'CLEARANCE POINT': 'clearance', 'OPEN ORDER': 'openOrder',
    'BUFFER YARD': 'bufferYard', 'E DOC STATUS': 'edoc', 'COURIER DT': 'courier', 'PICK UP DT': 'pickup', 'CNTR DISPATCH': 'dispatch',
    'CNTR REPORT NHAVA SHEVA': 'reported', 'CNTR GATED IN PORT': 'gatedIn', 'SB NO': 'sb', 'SB DATE': 'sbDate', 'FOR HBL': 'hbl',
}
DATE_FIELDS = ['stuffing', 'doGiven', 'gateOpen', 'gateCutoff', 'siCutoff', 'doEtd', 'curEtd', 'etaSheet', 'sob', 'vgm', 'si', 'blDate', 'blHandover', 'courier', 'pickup', 'dispatch', 'reported', 'gatedIn', 'sbDate', 'lcDate']
# for 'dd-mm/dd-mm' ranges: completion-type milestones take the last date, plans/cut-offs the first
LAST_OF_RANGE = {'reported', 'gatedIn', 'dispatch', 'pickup', 'vgm', 'si', 'courier', 'sob'}
TABS = {'VIPAR': 'VIPAR', 'SRI LINKA VEHICLE': 'Sri Lanka Vehicles', 'SRI LANKA PARTS AND FRAMES': 'Sri Lanka Parts & Frames', 'NIGERIA': 'Nigeria', 'BANGLADESH': 'Bangladesh', 'TRIUMPH': 'Triumph'}

Q = {'corrected': Counter(), 'rejected': Counter(), 'examples': defaultdict(list)}
def flag(kind, field, wo, raw, new=None):
    Q[kind][field] += 1
    if len(Q['examples'][field]) < 4: Q['examples'][field].append({'wo': wo, 'raw': str(raw)[:40], 'kind': kind, 'value': None if new is None else str(new)})

def excel_serial(n):
    return (datetime(1899, 12, 30) + timedelta(days=float(n))).date()

def raw_dates(v, field):
    """-> list of candidate dates (before plausibility checks)"""
    if v is None: return []
    if isinstance(v, datetime): return [v.date()]
    if isinstance(v, date): return [v]
    if isinstance(v, (int, float)):
        return [excel_serial(v)] if 30000 < v < 60000 else []
    s = str(v).strip().upper()
    if not s or s in ('NA', 'N/A', '-', 'NIL', 'TBA', 'NO'): return []
    out = []
    parts = re.findall(r'(\d{1,2})[-./](\d{1,2})(?:[-./](\d{2,4}))?', s)
    for d, m, y in parts:
        try:
            y = int(y) if y else None
            if y is not None and y < 100: y += 2000
            out.append((int(d), int(m), y))
        except ValueError: pass
    res = []
    yr = next((p[2] for p in out if p[2]), None)
    for d, m, y in out:
        try: res.append(date(y or yr or 2026, m, d))
        except ValueError: pass
    if len(res) > 1: res = [res[-1]] if field in LAST_OF_RANGE else [res[0]]
    return res

def fix_date(d, anchor, field, wo, raw):
    """Correct year typos (2062, 2023/2025) and day/month swaps relative to the row's anchor date."""
    if anchor is None: return d
    dist = abs((d - anchor).days)
    lim = 120 if field == 'lcDate' else 75
    cands = []
    for yy in {d.year, anchor.year}:
        for dd, mm in ((d.day, d.month), (d.month, d.day)):
            try: cands.append(date(yy, mm, dd))
            except ValueError: pass
    best = min(cands, key=lambda c: abs((c - anchor).days))
    bd = abs((best - anchor).days)
    if dist <= lim and not (dist > 10 and bd * 2 < dist and d.year == anchor.year and field != 'lcDate'):
        return d
    if bd <= lim:
        flag('corrected', field, wo, raw, best); return best
    flag('rejected', field, wo, raw); return None

CTR_RE = re.compile(r'^[A-Z]{3}[UJZ]\d{7}$')
def iso6346_ok(c):
    vals = {}
    n = 10
    for ch in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ':
        if n % 11 == 0: n += 1
        vals[ch] = n; n += 1
    s = sum((vals[ch] if ch.isalpha() else int(ch)) * (2 ** i) for i, ch in enumerate(c[:10]))
    return (s % 11) % 10 == int(c[10])

def split_containers(v, wo):
    if v is None: return []
    s = str(v).upper()
    toks = re.findall(r'[A-Z]{4}\s?\d{6,7}', s)
    out = []
    for t in toks:
        t = t.replace(' ', '')
        if len(t) == 11 and CTR_RE.match(t): out.append({'no': t, 'valid': iso6346_ok(t)})
        else: out.append({'no': t, 'valid': False}); flag('rejected', 'containerNo(format)', wo, t)
    for c in out:
        if not c['valid'] and len(c['no']) == 11: flag('corrected', 'containerNo(check digit flagged)', wo, c['no'], 'flagged')
    return out

VSL_RE = re.compile(r'^(.*?)\s*(?:/\s*|\bV\s*[-.]?\s*|\s)([0-9][0-9A-Z]{1,12}|[0-9A-Z]{2,4}\d{2,}[A-Z0-9]*)\s*$')
def split_vessel(v):
    if not v: return None, None
    s = re.sub(r'\s+', ' ', str(v)).strip().upper()
    m = re.match(r'^(.*?)\s*(?:/|\bV[-.]\s?|\bV\.?\s?(?=\d))\s*([0-9A-Z]{2,14})$', s)
    if m and m.group(1): return m.group(1).strip(' -/'), m.group(2)
    m = re.match(r'^(.*\D)\s+([0-9][0-9A-Z]{2,12}|[A-Z]{0,3}\d{2,}[A-Z0-9]*)$', s)
    if m: return m.group(1).strip(' -/'), m.group(2)
    return s, None

LINE_FIX = {'EVEGRREN': 'EVERGREEN', 'EVERGEEN': 'EVERGREEN', 'EVERGRNEEN': 'EVERGREEN', 'CMA': 'CMA CGM', 'SINO': 'SINOKOR', 'HAPAG': 'HAPAG-LLOYD'}
LINE_KNOWN = {'EVERGREEN', 'ONE', 'CMA CGM', 'MAERSK', 'MSC', 'SINOKOR', 'COSCO', 'HAPAG-LLOYD', 'PIL', 'SAMSARA', 'ESL', 'WAN HAI', 'CCI', 'TS LINE', 'CAIQUE MARITIME LLP', 'ANL', 'ALLCARGO', 'HMM'}
GATE_FIX = {'APM TERMINAL': 'GTI', 'APMT': 'GTI', 'NSIGT': 'NSIGT', 'NSCT': 'NSICT'}
GATE_KNOWN = {'NSICT': 'NSICT (DP World)', 'NSIGT': 'NSIGT (DP World)', 'GTI': 'GTI (APM Terminals)', 'BMCT': 'BMCT (PSA Bharat Mumbai)', 'NSFT': 'NSFT (JNPA Shallow Water)', 'NSGT': 'NSGT', 'NSDS': 'NSDS'}

def clean_text(v):
    if v is None: return None
    s = re.sub(r'\s+', ' ', str(v)).strip()
    return None if s.upper() in ('', 'NA', 'N/A', '-', 'NONE') else s

def family_of(veh):
    s = (veh or '').upper()
    s = re.sub(r'\bPULSA\b', 'PULSAR', s); s = s.replace('TRIUMPTHRUXTON', 'TRIUMPH THRUXTON').replace('TRIUMP ', 'TRIUMPH ').replace('FRAMS', 'FRAMES')
    variant = 'FRAMES' if 'FRAME' in s else 'PARTS' if re.search(r'\bPARTS\b', s) and 'SPARE' not in s and 'SAPRE' not in s else None
    for key, label, kws, cat, kerb, crate in FAMILIES:
        if any(k in s for k in kws): return key, label, cat, kerb, crate, variant
    return None, None, None, None, None, variant

def haversine(a, b):
    R = 6371.0
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))

def lane_km(code):
    wp = LANES[code]['wp']
    return sum(haversine(wp[i - 1], wp[i]) for i in range(1, len(wp)))

def hub_split_km(code):
    """distance NSA->hub (mainline) and hub->POD (feeder), splitting the waypoint path at the hub's nearest waypoint"""
    ln = LANES[code]; wp = ln['wp']; tot = lane_km(code)
    if not ln['hub']: return tot, 0.0
    _, hla, hlo = HUBS[ln['hub']]
    i = min(range(len(wp)), key=lambda k: haversine(wp[k], (hla, hlo)))
    main = sum(haversine(wp[k - 1], wp[k]) for k in range(1, i + 1))
    return main, tot - main

def pod_code(port, country, wo):
    p = norm_h(port); c = norm_h(country)
    code = POD_ALIASES.get(p)
    if not code and POD_ALIASES.get(c): code = POD_ALIASES[c]; flag('corrected', 'port(swapped with country)', wo, f'{port}|{country}', LANES[code]['name'])
    if not code and p: flag('rejected', 'port(unknown)', wo, port)
    return code

def num(v, lo, hi, field, wo):
    if v is None or v == '': return None
    try: x = float(str(v).replace(',', '').strip())
    except ValueError:
        flag('rejected', field, wo, v); return None
    if not (lo <= x <= hi): flag('rejected', field, wo, v); return None
    return int(x) if x == int(x) else x

def iso(d): return d.isoformat() if d else None

def parse_wo_book(path):
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    rows_out, per_tab, fill = [], {}, defaultdict(Counter)
    for ws in wb.worksheets:
        tab = TABS.get(norm_h(ws.title))
        if not tab: continue
        rows = list(ws.iter_rows(values_only=True))
        hdr = [norm_h(h) for h in rows[0]]
        idx, seen_type = {}, 0
        for i, h in enumerate(hdr):
            if h == 'TYPE':
                idx['ctype' if seen_type == 0 else 'cargo'] = i; seen_type += 1
            elif h in HEADER and HEADER[h] not in idx: idx[HEADER[h]] = i
        n = 0
        for r in rows[1:]:
            g = lambda k: (r[idx[k]] if k in idx and idx[k] < len(r) else None)
            wo_raw = g('wo')
            if wo_raw is None: continue
            wo = re.sub(r'\s+', '', str(wo_raw)).upper()
            if isinstance(wo_raw, float) and wo_raw == int(wo_raw): wo = str(int(wo_raw))
            if not re.match(r'^\d{6,8}(/[A-Z0-9]{1,4})?$', wo):
                flag('rejected', 'wo(row skipped)', wo, wo_raw); continue
            n += 1
            rec = {'wo': wo, 'tab': tab}
            for k in idx:
                if g(k) not in (None, ''): fill[tab][k] += 1
            # dates
            rawd = {f: raw_dates(g(f), f) for f in DATE_FIELDS}
            flat = [d[0] for f, d in rawd.items() if d and 2025 <= d[0].year <= 2027]
            anchor = statistics.median_low(sorted(flat)) if flat else None
            for f in DATE_FIELDS:
                v = g(f)
                if v is not None and not rawd[f] and str(v).strip().upper() not in ('NA', 'N/A', '-', 'NO', ''):
                    # free text in a date field (e.g. shifted columns) -> keep as note, null the date
                    flag('rejected', f, wo, v)
                rec[f] = iso(fix_date(rawd[f][0], anchor, f, wo, v)) if rawd[f] else None
            # text fields
            for k in ['agent', 'transporter', 'plant', 'po', 'lc', 'consignee', 'remark', 'booking', 'bl', 'payStatus', 'clearance', 'openOrder', 'bufferYard', 'edoc', 'sb', 'hbl', 'ffJob']:
                v = g(k)
                if isinstance(v, float) and v == int(v): v = int(v)
                if isinstance(v, datetime): flag('rejected', k, wo, v); v = None
                rec[k] = clean_text(v)
            rec['qty'] = num(g('qty'), 0, 5000, 'qty', wo)
            rec['cont'] = num(g('cont'), 0, 80, 'cont', wo)
            ct = norm_h(g('ctype')).replace("'", '').replace(' ', '')
            rec['ctype'] = {'40HC': '40HC', '20FT': '20GP', '20GP': '20GP', '40GP': '40GP', 'LCL': 'LCL', 'LCL/40HC': '40HC', 'FCL': '40HC'}.get(ct)
            if ct and not rec['ctype']: flag('rejected', 'ctype', wo, g('ctype'))
            cg = norm_h(g('cargo'))
            rec['cargo'] = cg if cg in ('CKD', 'SKD', 'PLP', 'SP', 'CBU') else None
            if cg and not rec['cargo']: flag('rejected', 'cargo type', wo, g('cargo'))
            hz = norm_h(g('haz'))
            rec['haz'] = True if hz.startswith('Y') else False if hz.startswith('N') else None
            ln = norm_h(g('line')); ln = LINE_FIX.get(ln, ln)
            rec['line'] = ln if ln in LINE_KNOWN else None
            if ln and not rec['line']: flag('rejected', 'line', wo, g('line'))
            gt = norm_h(g('polGate')); gt = GATE_FIX.get(gt, gt)
            rec['polGate'] = gt if gt in GATE_KNOWN else None
            if gt and gt != 'NA' and not rec['polGate']: flag('rejected', 'polGate', wo, g('polGate'))
            rec['vslRaw'] = clean_text(g('vsl'))
            rec['vessel'], rec['voyage'] = split_vessel(rec['vslRaw'])
            rec['containerList'] = split_containers(g('containers'), wo)
            rec['veh'] = clean_text(g('veh'))
            rec['portRaw'], rec['countryRaw'] = clean_text(g('port')), clean_text(g('country'))
            rec['pod'] = pod_code(g('port'), g('country'), wo)
            if rec['pod']:
                country = LANES[rec['pod']]['country']
                cr = (rec['countryRaw'] or '').title()
                # destination country = sheet country when it is a plausible final destination (landlocked onward), else POD country
                rec['country'] = cr if cr and cr.upper() not in POD_ALIASES and cr.upper() not in ('NA',) else country
                if rec['country'] == 'United Kingdom' and rec['pod'] != 'GBSOU' and rec['pod'] != 'GBLGP': rec['country'] = country
                rec['country'] = {'Usa': 'USA', 'Indoneisa': 'Indonesia'}.get(rec['country'], rec['country'])
            else:
                rec['country'] = (rec['countryRaw'] or '').title() or None
            rows_out.append(rec)
        per_tab[tab] = n
    return rows_out, per_tab, fill

REASONS = [
    ('Vessel delay / roll-over', ['VESSEL DELAY', 'VSL DELAY', 'ROLL', 'BLANK', 'OMIT', 'SKIP', 'VESSEL CHANG', 'VSL CHANG']),
    ('Space / booking issue', ['SPACE', 'BOOKING', 'OVERBOOK', 'EQUIPMENT', 'EMPTY']),
    ('Documentation / cut-off', ['FORM-13', 'FORM 13', 'DOC', 'SI ', 'CUT', 'DG ', 'VGM', 'CUSTOM', 'LEO', 'SB ']),
    ('Port congestion / traffic', ['CONGESTION', 'TRAFFIC', 'PORT', 'TERMINAL']),
    ('Plant / late dispatch', ['PLANT', 'DISPATCH', 'PICK', 'STUFF', 'LATE MOVEMENT', 'CPP']),
    ('Early stuffing / gate not open', ['EARLY', 'GATE NOT OPEN', 'GATE OPEN']),
]
def reason_bucket(s):
    u = (s or '').upper()
    for b, kws in REASONS:
        if any(k in u for k in kws): return b
    return 'Other' if u else 'Not stated'

def days(v):
    if v is None: return None
    if isinstance(v, (int, float)): return int(v) if 0 <= v < 400 else None
    m = re.search(r'(\d{1,3})', str(v))
    return int(m.group(1)) if m else None

def money(v):
    if v is None: return None
    if isinstance(v, (int, float)): return float(v) if 0 <= v < 1e8 else None
    m = re.sub(r'[^\d.]', '', str(v).replace(',', ''))
    try: return float(m) if m else None
    except ValueError: return None

def parse_buffer(path):
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    buf, chg = [], []
    for ws in wb.worksheets:
        t = norm_h(ws.title)
        rows = list(ws.iter_rows(values_only=True)); hdr = [norm_h(h) for h in rows[0]]
        ix = {h: i for i, h in reversed(list(enumerate(hdr)))}
        for r in rows[1:]:
            g = lambda h: (r[ix[h]] if h in ix and ix[h] < len(r) else None)
            wo = g('WO') if 'WO' in ix else g('W/O')
            if wo is None: continue
            wo = str(int(wo)) if isinstance(wo, float) else re.sub(r'\s+', '', str(wo)).upper()
            if not re.match(r'^\d{6,8}', wo): continue
            def dt(h, f='x'):
                ds = raw_dates(g(h), f); return ds[0] if ds else None
            base = {'wo': wo, 'port': clean_text(g('PORT')), 'country': clean_text(g('COUNTRY')), 'veh': clean_text(g('VEHICLE') or g('VEH')), 'qty': num(g('QTY'), 0, 5000, 'buffer qty', wo),
                    'cont': num(g('CONT'), 0, 80, 'buffer cont', wo), 'line': LINE_FIX.get(norm_h(g('LINE')), norm_h(g('LINE'))) or None, 'agent': clean_text(g('AGENT')), 'transporter': clean_text(g('TRANS')),
                    'plant': clean_text(g('PLANT')), 'booking': clean_text(g('BOOKING NO')), 'gate': clean_text(g('GATE')), 'reason': clean_text(g('REASON'))}
            base['reasonGroup'] = reason_bucket(base['reason'])
            anchor_l = [d for d in [dt('STUFFED ON'), dt('PICK UP DATE'), dt('GATE OPEN'), dt('ETD')] if d and 2025 <= d.year <= 2027]
            anchor = statistics.median_low(sorted(anchor_l)) if anchor_l else None
            def fd(h, f):
                d = dt(h, f)
                return iso(fix_date(d, anchor, 'buffer ' + f, wo, g(h))) if d else None
            if t.startswith('BUFFER'):
                base.update({'finalStuffing': fd('FINAL ST. DT', 'stuffing'), 'plannedVsl': fd('PLANNED VSL', 'plannedEtd'), 'gateOpen': fd('GATE OPEN', 'gateOpen'), 'portCut': fd('PORT CUT', 'portCut'),
                             'etd': fd('ETD', 'etd'), 'pickup': fd('PICK UP DATE', 'pickup'), 'stuffed': fd('STUFFED ON', 'stuffed'), 'reported': fd('CNTNR./ CARGO REPORTED', 'reported'),
                             'actualGateOpen': fd('ACTUAL PLANNED VSL GATE OPEN', 'actualGateOpen'), 'actualEtd': fd('ACTUAL PLANNED VSL ETD', 'actualEtd'),
                             'tatBuffer': days(g('TAT TILL DATE OF BUFFER')), 'tatGateOpen': days(g('TAT TILL GATE OPEN')), 'haz': norm_h(g('HAZ/OR NON HAZ')).startswith('Y')})
                buf.append(base)
            else:
                payable = money(g('PAYABLE AMOUNT'))
                total = money(g('TOTAL CHARGES')) if 'TOTAL CHARGES' in ix else money(g('DETENTION'))
                base.update({'vessel': clean_text(g('VESSEL NAME')), 'gateOpen': fd('GATE OPEN', 'gateOpen'), 'etd': fd('ETD', 'etd'), 'pickup': fd('PICK UP DATE', 'pickup'), 'stuffed': fd('STUFFED ON', 'stuffed'),
                             'gateIn': fd('CNTR GATE IN', 'gateIn'), 'actualEtd': fd('ACTUAL PLANNED VSL ETD', 'actualEtd'), 'totalDays': days(g('TOTAL NO OF DAYS')), 'freeDays': days(g('DETENTION FREE DAYS')),
                             'detentionDays': days(g('DETENTION APPLICABLE DAYS')), 'perDay': money(g('CHARGES PER DAYS')), 'total': total, 'payable': payable, 'currency': 'INR', 'sheet': ws.title.strip()})
                chg.append(base)
    return buf, chg

def pack_estimate(w):
    key, label, cat, kerb, crate, variant = family_of(w['veh'])
    w['family'], w['model'], w['category'] = key, label, cat
    w['variant'] = variant
    cargo = w['cargo']
    state = 'FRAMES' if variant == 'FRAMES' else 'PARTS' if variant == 'PARTS' else ('CBU' if (cargo in (None, 'CBU') and cat in ('motorcycle', 'scooter') and w['tab'] == 'Triumph') else (cargo if cargo in ('CKD', 'SKD', 'PLP') else ('SP' if cargo == 'SP' or key == 'SPARE_PARTS' else 'CBU')))
    if key and key.startswith('TRIUMPH') and cargo not in ('CKD', 'SKD'): state = 'CBU'
    w['packState'] = state
    box = w['ctype'] if w['ctype'] in BOXES else '40HC'
    ncont = w['cont'] or max(1, len(w['containerList'])) if (w['cont'] or w['containerList']) else None
    w['nContainers'] = ncont
    prov = {}
    if not ncont:
        w.update({'estKg': None, 'estCbm': None, 'unitKg': None, 'unitCbm': None}); return
    payload = BOXES[box]['payload'] * ncont
    cap_cbm = (BOXES[box]['inner'][0] * BOXES[box]['inner'][1] * BOXES[box]['inner'][2] / 1e9) * ncont
    if state == 'SP' or not kerb:
        kg = SPARE_KG_PER_CONT[box] * ncont; cbm = cap_cbm * 0.80; ukg = ucbm = None
        method = f'Spare parts: typical {SPARE_KG_PER_CONT[box]:,} kg per {box} (parts density ~250–320 kg/m³ at ~80% fill) × {ncont} container(s)'
    else:
        qty = w['qty'] or 0
        if not qty:
            w.update({'estKg': None, 'estCbm': None, 'unitKg': None, 'unitCbm': None, 'estMethod': 'Quantity not provided'}); return
        pk = PACK[state if state in PACK else 'CBU']
        ukg = round(pk['w'](kerb), 1)
        vf = PACK_3W_CKD_V if (cat == '3-wheeler' and state in ('CKD', 'PLP')) else pk['v']
        ucbm = round(crate[0] * crate[1] * crate[2] / 1e9 * vf, 3)
        kg, cbm = ukg * qty, ucbm * qty
        method = f'{label}: kerb {kerb} kg → packed {state} {ukg} kg/unit, {ucbm} m³/unit × {qty} units'
    capped = kg > payload
    if capped: method += f'; capped at {box} max payload ({payload:,} kg)'
    w['estKg'] = round(min(kg, payload)); w['estCbm'] = round(min(cbm, cap_cbm), 1); w['unitKg'] = ukg; w['unitCbm'] = ucbm
    w['estMethod'] = method; w['box'] = box
    w['volUtil'] = round(min(1, cbm / cap_cbm), 3); w['wtUtil'] = round(min(1, kg / payload), 3)

def teu_of(w):
    n = w.get('nContainers') or 0
    return n * (1 if w['ctype'] == '20GP' else 2) if w['ctype'] != 'LCL' else 0

def eta_estimate(w, live):
    """ETD/ETA/ATD/ATA with provenance. live = cached carrier result for this WO (or None)."""
    P = {}
    etd, src = (w['sob'], 'sheet: FINAL VSL SOB (actual)') if w['sob'] else (w['curEtd'], 'sheet: CURRENT ETD') if w['curEtd'] else (w['doEtd'], 'sheet: DO ETD') if w['doEtd'] else (None, None)
    w['etd'] = etd; P['etd'] = {'source': 'sheet', 'method': src} if etd else None
    w['atd'] = w['sob']; P['atd'] = {'source': 'sheet', 'method': 'FINAL VSL SOB'} if w['sob'] else None
    lane = LANES.get(w['pod']) if w['pod'] else None
    w['transitDays'] = lane['transit'] if lane else None
    w['eta'] = w['ata'] = None; w['tsLegs'] = []
    if live and live.get('etaIso') and etd and lane:
        # container re-use guard: a live ETA far beyond the lane's typical transit belongs to a later voyage
        gap = (date.fromisoformat(live['etaIso'][:10]) - date.fromisoformat(etd)).days
        if not (0 <= gap <= max(30, lane['transit'] * 2.5)):
            Q['rejected']['live ETA (later voyage of container)'] += 1
            live = {**live, 'etaIso': None, 'isActual': False, 'legs': [], 'podConfirmed': False}
    if live and live.get('etaIso'):
        w['eta'] = live['etaIso'][:10]
        P['eta'] = {'source': 'carrier-live', 'method': f"{live.get('provider')} public tracking, fetched {live.get('fetchedAt', '')[:10]}"}
        if live.get('isActual'): w['ata'] = w['eta']; P['ata'] = P['eta']
        if live.get('atd') and not w['atd']: w['atd'] = live['atd']; P['atd'] = {'source': 'carrier-live', 'method': P['eta']['method']}
        w['tsLegs'] = live.get('legs') or []
    elif w['etaSheet']:
        w['eta'] = w['etaSheet']; P['eta'] = {'source': 'sheet', 'method': 'ETA AT DESTINATION'}
    elif etd and lane:
        w['eta'] = (date.fromisoformat(etd) + timedelta(days=lane['transit'])).isoformat()
        P['eta'] = {'source': 'estimated', 'method': f"ETD ({src.split(': ')[1]}) + {lane['transit']} d typical NSA→{lane['name']} transit{(' via ' + HUBS[lane['hub']][0]) if lane['hub'] else ' (direct)'}"}
    if not w['ata'] and w['eta'] and date.fromisoformat(w['eta']) < TODAY and w['atd']:
        w['ata'] = w['eta']; P['ata'] = {'source': 'estimated' if P['eta']['source'] == 'estimated' else P['eta']['source'], 'method': 'ETA has passed: arrival assumed on ETA'}
    w['prov'] = P
    # status
    t = TODAY.isoformat()
    if w['ata'] and w['ata'] <= t: st = 'Arrived'
    elif w['atd'] and w['atd'] <= t: st = 'In transit'
    elif w['gatedIn']: st = 'Gated in'
    elif w['dispatch'] or w['reported'] or w['pickup']: st = 'Pre-carriage'
    else: st = 'Planned'
    w['status'] = st
    w['live'] = None
    if live:
        w['live'] = {k: live.get(k) for k in ('provider', 'status', 'pod', 'fetchedAt', 'number', 'podConfirmed', 'summary')}
        if live.get('podConfirmed') and not live.get('etaIso'):
            P['status'] = {'source': 'carrier-live', 'method': f"{live.get('provider')} public tracking: container {live.get('number')} {str(live.get('status')).lower()} at {live.get('pod')} (no event dates published; arrival date remains estimated)"}
            if st != 'Arrived' and w['atd']: w['status'] = 'Arrived'
    w['statusEst'] = st in ('Arrived', 'In transit') and (P.get('ata') or P.get('eta') or {}).get('source') == 'estimated'

def co2_estimate(w):
    if not w['pod'] or not w.get('estKg'): w['co2eKg'] = None; w['distanceKm'] = LANES[w['pod']] and round(lane_km(w['pod'])) if w['pod'] else None; return
    main, feeder = hub_split_km(w['pod'])
    t = w['estKg'] / 1000
    w['distanceKm'] = round(main + feeder)
    w['co2eKg'] = round(t * (main * CO2_MAIN + feeder * CO2_FEEDER) / 1000, 1)
    w['co2Method'] = f'{t:.1f} t (est.) × ({main:,.0f} km mainline × {CO2_MAIN} g/tkm + {feeder:,.0f} km feeder × {CO2_FEEDER} g/tkm); GLEC Framework default sea intensities'

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--wo', required=True); ap.add_argument('--buffer', required=True)
    ap.add_argument('--out', default=os.path.join(ROOT, 'data', 'private', 'bajaj', 'bajaj.json'))
    a = ap.parse_args()
    wos, per_tab, fill = parse_wo_book(a.wo)
    buf, chg = parse_buffer(a.buffer)
    cache_p = os.path.join(os.path.dirname(a.out), 'track-cache.json')
    cache = json.load(open(cache_p, encoding='utf-8')) if os.path.exists(cache_p) else {}
    # duplicate WOs across tabs: keep the most complete row, suffix none
    seen = {}
    for w in wos:
        k = w['wo']; score = sum(1 for v in w.values() if v not in (None, '', []))
        if k not in seen or score > seen[k][0]: seen[k] = (score, w)
    dups = len(wos) - len(seen)
    wos = [v[1] for v in seen.values()]
    for w in wos:
        pack_estimate(w)
        w['teu'] = teu_of(w)
        eta_estimate(w, cache.get(w['wo']))
        co2_estimate(w)
        w['bufferIds'] = []
    by = {w['wo']: w for w in wos}
    for i, b in enumerate(buf):
        b['id'] = i; b['linked'] = b['wo'] in by
        if b['linked']: by[b['wo']]['bufferIds'].append(i)
    for c in chg: c['linked'] = c['wo'] in by
    lanes = {k: {**{x: v[x] for x in ('code', 'name', 'country', 'lat', 'lon', 'transit', 'hub', 'note')}, 'hubName': HUBS[v['hub']][0] if v['hub'] else None, 'hubAt': [HUBS[v['hub']][1], HUBS[v['hub']][2]] if v['hub'] else None, 'wp': v['wp'], 'km': round(lane_km(k))} for k, v in LANES.items()}
    fams = {f[0]: {'key': f[0], 'label': f[1], 'category': f[3], 'kerbKg': f[4], 'crate': f[5]} for f in FAMILIES}
    live_n = sum(1 for w in wos if (w['prov'].get('eta') or {}).get('source') == 'carrier-live')
    est_n = sum(1 for w in wos if (w['prov'].get('eta') or {}).get('source') == 'estimated')
    quality = {
        'rowsPerTab': per_tab, 'workOrders': len(wos), 'duplicatesMerged': dups, 'bufferRows': len(buf), 'bufferLinked': sum(b['linked'] for b in buf), 'chargeRows': len(chg), 'chargesLinked': sum(c['linked'] for c in chg),
        'fillRates': {tab: {k: round(v / max(1, per_tab[tab]), 3) for k, v in sorted(c.items())} for tab, c in fill.items()},
        'corrected': dict(Q['corrected']), 'rejected': dict(Q['rejected']), 'examples': dict(Q['examples']),
        'containers': sum(len(w['containerList']) for w in wos), 'containersInvalidCheckDigit': sum(1 for w in wos for c in w['containerList'] if not c['valid']),
        'unmappedModels': dict(Counter(w['veh'] for w in wos if not w['family']).most_common(15)), 'noPod': sum(1 for w in wos if not w['pod']),
        'etaLive': live_n, 'statusLive': sum(1 for w in wos if (w['prov'].get('status') or {}).get('source') == 'carrier-live'), 'liveQueried': sum(1 for w in wos if w.get('live')), 'etaEstimated': est_n, 'etaSheet': sum(1 for w in wos if (w['prov'].get('eta') or {}).get('source') == 'sheet'), 'etaNone': sum(1 for w in wos if not w['eta']),
    }
    out = {'generatedAt': datetime.now().isoformat(timespec='seconds'), 'today': TODAY.isoformat(), 'sources': [os.path.basename(a.wo), os.path.basename(a.buffer)],
           'workOrders': wos, 'buffer': buf, 'charges': chg, 'lanes': lanes, 'hubs': {k: {'name': v[0], 'lat': v[1], 'lon': v[2]} for k, v in HUBS.items()}, 'families': fams, 'boxes': BOXES,
           'co2': {'main': CO2_MAIN, 'feeder': CO2_FEEDER}, 'quality': quality}
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    with open(a.out, 'w', encoding='utf-8') as f: json.dump(out, f, ensure_ascii=False, default=str)
    # report
    print(f"\n== Bajaj import -> {a.out}")
    print('Rows per tab:', per_tab, f'| work orders: {len(wos)} (duplicates merged: {dups})')
    print(f"Buffer rows: {len(buf)} ({quality['bufferLinked']} linked to a WO) | charge rows: {len(chg)} ({quality['chargesLinked']} linked)")
    print(f"Containers: {quality['containers']} | invalid ISO 6346 check digit: {quality['containersInvalidCheckDigit']} | WOs without POD: {quality['noPod']}")
    print(f"ETA: live {live_n} | sheet {quality['etaSheet']} | estimated {est_n} | none {quality['etaNone']}")
    print('Corrected:', dict(Q['corrected']))
    print('Rejected :', dict(Q['rejected']))
    print('Unmapped models:', quality['unmappedModels'])
    for tab, c in quality['fillRates'].items():
        low = {k: v for k, v in c.items() if v < 0.6}
        print(f'Fill <60% [{tab}]:', low)

if __name__ == '__main__':
    main()
