"""Live carrier tracking for Bajaj work orders via the local tracker API (cargoo-tracker, http://localhost:8000).

Only carriers the tracker has enabled (MSC, COSCO) are queried; blocked carriers are skipped, bot checks are never bypassed.
One request per WO group, by first container number (falls back to booking), 3 s apart. Results are cached per WO in
data/private/bajaj/track-cache.json (gitignored); re-run scripts/import-bajaj.py afterwards to merge.
Usage: python scripts/track-bajaj.py [--limit 80] [--refresh] [--api http://localhost:8000]
"""
import argparse, json, os, re, time, urllib.request
from datetime import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, 'data', 'private', 'bajaj')
CARRIERS = {'MSC': 'MSC', 'COSCO': 'COSCO'}

def post(api, number, carrier, eta):
    req = urllib.request.Request(f'{api}/api/track/sea', data=json.dumps({'number': number, 'carrier': carrier, 'system_eta': eta or 'N/A'}).encode(), headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r: return json.loads(r.read())

def legs_of(events):
    out = []
    for e in events or []:
        d = (e.get('description') or '').lower(); loc = e.get('location') or ''
        if not e.get('date'): continue
        if any(k in d for k in ('transship', 'discharg', 'loaded', 'load on', 'departure', 'arriv')):
            out.append({'date': e['date'][:10], 'location': loc, 'event': e.get('description')})
    return out

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--limit', type=int, default=80); ap.add_argument('--refresh', action='store_true'); ap.add_argument('--api', default='http://localhost:8000')
    a = ap.parse_args()
    data = json.load(open(os.path.join(DIR, 'bajaj.json'), encoding='utf-8'))
    cp = os.path.join(DIR, 'track-cache.json'); cache = json.load(open(cp, encoding='utf-8')) if os.path.exists(cp) else {}
    health = json.loads(urllib.request.urlopen(f'{a.api}/health', timeout=10).read())
    enabled = {k for k, v in health.get('carriers', {}).items() if v == 'enabled'}
    groups = {}
    for w in data['workOrders']:
        c = CARRIERS.get(w.get('line') or '')
        if not c or c not in enabled: continue
        num = (w['containerList'][0]['no'] if w['containerList'] else '') or (w.get('booking') or '').replace(' ', '')
        if not num: continue
        groups.setdefault((c, num), []).append(w)
    todo = [(k, ws) for k, ws in groups.items() if a.refresh or not all(w['wo'] in cache for w in ws)][: a.limit]
    print(f'{len(groups)} trackable bookings ({", ".join(sorted(enabled & set(CARRIERS)))}); querying {len(todo)}')
    ok = 0
    for i, ((carrier, num), ws) in enumerate(todo):
        try: r = post(a.api, num, carrier, ws[0].get('eta'))
        except Exception as e: print(f'  {num}: error {e!r}'); time.sleep(3); continue
        found = r.get('live_eta_iso') and r.get('status') not in ('Unavailable', 'Not Found')
        etd0 = ws[0].get('etd')
        # guard against container re-use: live ETA must fall within the lane's plausible transit window of this WO's ETD
        if found and etd0:
            dd = (datetime.fromisoformat(r['live_eta_iso'][:10]) - datetime.fromisoformat(etd0)).days
            if not (0 <= dd <= max(30, ((data['lanes'].get(ws[0].get('pod') or '') or {}).get('transit') or 40) * 2.5)): found = False; r['status'] = f'Ignored (ETA {dd} d from ETD)'
        # no dated events: still accept the carrier's arrival status when its POD matches this WO's POD
        lane = data['lanes'].get(ws[0].get('pod') or '') or {}
        podok = bool(lane) and (r.get('status') in ('Arrived', 'Delivered', 'Discharged')) and lane['name'].split(' ')[0].split(',')[0].lower() in (r.get('pod') or '').lower()
        rec = {'fetchedAt': datetime.now().isoformat(timespec='seconds'), 'number': num, 'provider': r.get('provider') or carrier, 'status': r.get('status'),
               'etaIso': r.get('live_eta_iso') if found else None, 'isActual': bool(r.get('eta_is_actual')) if found else False, 'vessel': r.get('vessel'), 'voyage': r.get('voyage'),
               'pol': r.get('pol'), 'pod': r.get('pod'), 'podConfirmed': podok,
               'legs': legs_of(r.get('events')) if found else [], 'summary': (r.get('smart_summary') or '')[:300]}
        for w in ws: cache[w['wo']] = rec
        ok += bool(found or podok)
        print(f'  [{i + 1}/{len(todo)}] {carrier} {num}: {rec["status"]} eta={rec["etaIso"]}')
        json.dump(cache, open(cp, 'w', encoding='utf-8'), ensure_ascii=False)
        time.sleep(3)
    print(f'done: {ok}/{len(todo)} with a live ETA or POD-confirmed arrival; cache {cp}')

if __name__ == '__main__':
    main()
