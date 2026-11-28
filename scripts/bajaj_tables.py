"""Reference tables for the Bajaj Auto workspace estimates (public, researched values; no client data).

LANES: Nhava Sheva (INNSA) -> POD. transit = typical published port-to-port days for the usual
service pattern (incl. transshipment dwell); hub = usual transshipment port; wp = sea-lane waypoints
[lat, lon] from INNSA to the POD (used for distance, CO2e and the map). Inland legs (ICD Dhaka,
Budapest, Toronto) are added as a final straight segment.
Sources: carrier schedule pages (MSC, ONE, Evergreen, CMA CGM, Maersk point-to-point), sea-distances.org.
Red Sea / Suez lanes assume Suez routing; a Cape diversion adds ~10-14 days.
"""

NSA = [18.95, 72.95]
OUT = [[18.6, 72.2], [17.5, 71.5]]
DONDRA = [[8.0, 76.0], [5.6, 80.6]]
CMB = [6.95, 79.85]
TO_ACEH = [[5.6, 80.6], [5.8, 88.0], [6.3, 94.5]]
MALACCA = [[6.3, 94.5], [4.8, 99.0], [2.9, 100.9]]
PKG = [3.0, 101.39]
SGP_FROM_PKG = [[1.9, 102.2], [1.25, 103.6]]
SGP = [1.26, 103.84]
SUEZ = [[15.5, 62.0], [12.6, 51.0], [12.6, 43.4], [15.5, 41.8], [20.0, 38.5], [27.5, 34.0], [29.9, 32.55], [31.3, 32.3]]
MED = [[33.8, 26.0], [36.0, 15.0], [37.5, 10.5], [37.3, 1.0], [36.0, -5.6]]
CAPE = [[12.0, 66.0], [0.0, 60.0], [-15.0, 58.0], [-28.0, 46.0], [-35.5, 25.0], [-35.0, 18.0]]
WAF = [[-30.0, 12.0], [-15.0, 6.0], [-3.0, 3.5], [4.5, 1.8]]
SCS_N = [[5.5, 105.8], [12.0, 110.8], [18.0, 115.5], [23.0, 119.0]]
TPAC = [[30.0, 131.0], [33.0, 138.0], [38.0, 160.0], [40.0, -170.0], [36.0, -140.0]]

def L(code, name, country, lat, lon, transit, hub, wp, note=''):
    return {'code': code, 'name': name, 'country': country, 'lat': lat, 'lon': lon, 'transit': transit, 'hub': hub, 'wp': [NSA, *OUT, *wp, [lat, lon]], 'note': note}

EAST = [*DONDRA, *TO_ACEH, *MALACCA]
LANES = {
    'LKCMB': L('LKCMB', 'Colombo', 'Sri Lanka', 6.95, 79.85, 4, None, [[12.0, 74.5], [8.0, 76.5]], 'Direct India–Sri Lanka services'),
    'BDCGP': L('BDCGP', 'Chattogram', 'Bangladesh', 22.3, 91.8, 14, 'LKCMB', [*DONDRA, CMB, [5.9, 81.5], [10.0, 84.5], [18.0, 89.5], [21.6, 91.5]], 'Feeder ex Colombo'),
    'BDDAC': L('BDDAC', 'ICD Kamlapur, Dhaka', 'Bangladesh', 23.73, 90.43, 18, 'LKCMB', [*DONDRA, CMB, [5.9, 81.5], [10.0, 84.5], [18.0, 89.5], [21.6, 91.5], [22.3, 91.8]], 'Feeder ex Colombo + rail Chattogram–Kamlapur'),
    'MMRGN': L('MMRGN', 'Yangon', 'Myanmar', 16.77, 96.17, 16, 'MYPKG', [*EAST, PKG, [3.5, 100.0], [6.3, 97.5], [14.0, 96.8], [16.3, 96.3]], 'Feeder ex Port Klang'),
    'GBSOU': L('GBSOU', 'Southampton', 'United Kingdom', 50.9, -1.4, 26, None, [*SUEZ, *MED, [37.0, -9.6], [43.5, -9.9], [48.5, -5.6], [50.0, -1.8]], 'India–N.Europe via Suez'),
    'GBLGP': L('GBLGP', 'London Gateway', 'United Kingdom', 51.5, 0.47, 27, None, [*SUEZ, *MED, [37.0, -9.6], [43.5, -9.9], [48.5, -5.6], [50.2, -0.5], [51.0, 1.6]], 'India–N.Europe via Suez'),
    'AOLAD': L('AOLAD', 'Luanda', 'Angola', -8.8, 13.23, 27, None, [*CAPE, [-25.0, 12.0], [-12.0, 12.5]], 'India–West Africa via Cape of Good Hope'),
    'NGAPP': L('NGAPP', 'Apapa, Lagos', 'Nigeria', 6.44, 3.37, 32, 'TGLFW', [*CAPE, *WAF, [6.1, 1.3], [6.2, 3.2]], 'Via Lomé hub'),
    'NGLKK': L('NGLKK', 'Lekki', 'Nigeria', 6.42, 3.98, 32, 'TGLFW', [*CAPE, *WAF, [6.1, 1.3], [6.2, 3.9]], 'Via Lomé hub'),
    'KHKOS': L('KHKOS', 'Sihanoukville', 'Cambodia', 10.64, 103.5, 16, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, [2.5, 104.8], [7.5, 103.5]], 'Feeder ex Singapore'),
    'BRMAO': L('BRMAO', 'Manaus', 'Brazil', -3.13, -60.02, 48, 'BRSSZ', [*CAPE, [-33.0, 0.0], [-25.0, -44.5], [-24.0, -46.3], [-15.0, -38.0], [-5.0, -34.5], [0.5, -47.0], [-1.0, -51.0], [-3.0, -58.0]], 'Asia/India–ECSA via Cape, cabotage feeder ex Santos'),
    'MZBEW': L('MZBEW', 'Beira', 'Mozambique', -19.83, 34.84, 18, None, [[10.0, 62.0], [-5.0, 50.0], [-11.5, 44.5], [-17.0, 39.5]], 'India–East Africa'),
    'MGTMM': L('MGTMM', 'Toamasina', 'Madagascar', -18.15, 49.42, 20, 'MUPLU', [[10.0, 62.0], [-10.0, 56.5], [-20.16, 57.5], [-18.5, 50.5]], 'Via Port Louis'),
    'MGDIE': L('MGDIE', 'Antsiranana (Diego Suarez)', 'Madagascar', -12.27, 49.29, 22, 'MUPLU', [[10.0, 62.0], [-10.0, 56.5], [-20.16, 57.5], [-13.0, 50.5]], 'Via Port Louis'),
    'SGSIN': L('SGSIN', 'Singapore', 'Singapore', 1.26, 103.84, 10, None, [*EAST, *SGP_FROM_PKG], 'Direct'),
    'JPTYO': L('JPTYO', 'Tokyo', 'Japan', 35.6, 139.8, 22, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, *SCS_N, [26.0, 122.5], [30.0, 131.0], [33.0, 137.0], [34.8, 139.8]], 'Via Singapore'),
    'USLAX': L('USLAX', 'Los Angeles', 'USA', 33.73, -118.26, 36, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, *SCS_N, [26.0, 122.5], *TPAC, [33.5, -118.5]], 'Via Singapore, transpacific'),
    'USORF': L('USORF', 'Norfolk', 'USA', 36.9, -76.3, 32, 'ESALG', [*SUEZ, *MED, [36.0, -10.0], [36.5, -40.0], [36.9, -75.5]], 'Via Suez / Algeciras'),
    'CATOR': L('CATOR', 'Toronto', 'Canada', 43.65, -79.38, 38, 'ESALG', [*SUEZ, *MED, [36.0, -10.0], [44.0, -45.0], [47.0, -60.0], [49.0, -66.0], [45.5, -73.55]], 'Via Algeciras to Montreal + rail'),
    'DJJIB': L('DJJIB', 'Djibouti', 'Djibouti', 11.6, 43.14, 7, None, [[15.5, 62.0], [12.6, 51.0], [11.8, 43.6]], 'Direct'),
    'SOBBO': L('SOBBO', 'Berbera', 'Somaliland', 10.44, 45.01, 12, 'DJJIB', [[15.5, 62.0], [12.6, 51.0], [10.8, 45.2]], 'Via Djibouti'),
    'TWKEL': L('TWKEL', 'Keelung', 'Taiwan', 25.15, 121.74, 18, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, *SCS_N, [25.0, 122.2]], 'Via Singapore'),
    'KRPUS': L('KRPUS', 'Busan', 'South Korea', 35.1, 129.04, 20, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, *SCS_N, [26.0, 122.5], [32.5, 127.0]], 'Via Singapore'),
    'ARBUE': L('ARBUE', 'Buenos Aires', 'Argentina', -34.6, -58.37, 40, None, [*CAPE, [-36.0, 0.0], [-35.5, -54.0]], 'India–ECSA via Cape'),
    'IDJKT': L('IDJKT', 'Jakarta (Tanjung Priok)', 'Indonesia', -6.1, 106.88, 14, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, [0.5, 105.5], [-3.0, 106.8]], 'Via Singapore'),
    'IDBLW': L('IDBLW', 'Belawan', 'Indonesia', 3.79, 98.69, 12, 'MYPKG', [*EAST, PKG, [3.2, 99.5]], 'Via Port Klang'),
    'VNCMP': L('VNCMP', 'Cai Mep', 'Vietnam', 10.5, 107.03, 15, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, [5.5, 105.8], [10.0, 107.3]], 'Via Singapore'),
    'VNSGN': L('VNSGN', 'Ho Chi Minh City (Cat Lai)', 'Vietnam', 10.76, 106.79, 16, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, [5.5, 105.8], [10.2, 107.1]], 'Via Singapore'),
    'THLCH': L('THLCH', 'Laem Chabang', 'Thailand', 13.08, 100.88, 14, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, [5.5, 105.0], [10.5, 101.4], [12.6, 100.7]], 'Via Singapore'),
    'COBUN': L('COBUN', 'Buenaventura', 'Colombia', 3.88, -77.07, 42, 'PAMIT', [*SUEZ, *MED, [36.0, -10.0], [18.5, -66.0], [12.0, -76.0], [9.35, -79.9], [7.0, -80.0], [4.0, -77.6]], 'Via Suez, Algeciras, Panama Canal'),
    'MXZLO': L('MXZLO', 'Manzanillo', 'Mexico', 19.05, -104.32, 38, 'KRPUS', [*EAST, *SGP_FROM_PKG, SGP, *SCS_N, [26.0, 122.5], [32.5, 127.0], [35.0, 140.0], [33.0, -150.0], [22.0, -110.0]], 'Via Busan, transpacific'),
    'CLSAI': L('CLSAI', 'San Antonio', 'Chile', -33.59, -71.62, 45, 'KRPUS', [*EAST, *SGP_FROM_PKG, SGP, *SCS_N, [26.0, 122.5], [32.5, 127.0], [20.0, 170.0], [-20.0, -110.0], [-33.0, -72.5]], 'Via Busan, transpacific'),
    'MACAS': L('MACAS', 'Casablanca', 'Morocco', 33.61, -7.61, 22, 'MAPTM', [*SUEZ, *MED, [35.9, -6.5]], 'Via Suez / Tanger Med'),
    'HUBUD': L('HUBUD', 'Budapest', 'Hungary', 47.5, 19.04, 28, 'SIKOP', [*SUEZ, [33.5, 26.0], [36.5, 21.0], [39.8, 19.2], [42.0, 17.0], [45.4, 13.4], [45.55, 13.73]], 'Via Koper + rail'),
    'AEJEA': L('AEJEA', 'Jebel Ali', 'United Arab Emirates', 25.01, 55.06, 5, None, [[22.5, 60.6], [25.8, 57.0], [26.5, 56.4], [25.4, 55.0]], 'Direct (onward road to Afghanistan)'),
    'IQUQR': L('IQUQR', 'Umm Qasr', 'Iraq', 30.03, 47.95, 12, 'AEJEA', [[22.5, 60.6], [25.8, 57.0], [26.5, 56.4], [27.0, 52.0], [29.5, 48.9]], 'Via Jebel Ali'),
    'TZDAR': L('TZDAR', 'Dar es Salaam', 'Tanzania', -6.82, 39.29, 12, None, [[10.0, 62.0], [-3.0, 45.0], [-6.7, 39.6]], 'India–East Africa'),
    'AUMEL': L('AUMEL', 'Melbourne', 'Australia', -37.84, 144.91, 24, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, [-5.5, 105.8], [-20.0, 108.0], [-35.0, 114.5], [-38.5, 135.0], [-38.4, 144.6]], 'Via Singapore'),
    'NZAKL': L('NZAKL', 'Auckland', 'New Zealand', -36.84, 174.77, 28, 'SGSIN', [*EAST, *SGP_FROM_PKG, SGP, [-5.5, 105.8], [-20.0, 108.0], [-35.0, 114.5], [-38.5, 135.0], [-39.5, 150.0], [-35.5, 175.5]], 'Via Singapore'),
}
HUBS = {'LKCMB': ('Colombo', 6.95, 79.85), 'MYPKG': ('Port Klang', 3.0, 101.39), 'SGSIN': ('Singapore', 1.26, 103.84), 'TGLFW': ('Lomé', 6.13, 1.28), 'MUPLU': ('Port Louis', -20.16, 57.5),
        'ESALG': ('Algeciras', 36.13, -5.44), 'BRSSZ': ('Santos', -23.98, -46.3), 'DJJIB': ('Djibouti', 11.6, 43.14), 'KRPUS': ('Busan', 35.1, 129.04), 'PAMIT': ('Manzanillo (Panama)', 9.36, -79.88),
        'MAPTM': ('Tanger Med', 35.89, -5.5), 'SIKOP': ('Koper', 45.55, 13.73), 'AEJEA': ('Jebel Ali', 25.01, 55.06)}

# Free-text POD (upper, spaces collapsed) -> lane code
POD_ALIASES = {
    'COLOMBO': 'LKCMB', 'CHATTOGRAM': 'BDCGP', 'CHITTAGONG': 'BDCGP', 'DHAKA': 'BDDAC', 'ICD KAMLAPUR DHAKA': 'BDDAC', 'ICD DHAKA': 'BDDAC', 'YANGON': 'MMRGN',
    'SOUTHAMPTON': 'GBSOU', 'SOUTHAMTON': 'GBSOU', 'LONDON GATEWAY': 'GBLGP', 'LONDON GATEWAY PORT': 'GBLGP', 'LUANDA': 'AOLAD', 'APAPA LAGOS': 'NGAPP', 'LEKKI': 'NGLKK',
    'SIHANOUKVILLE': 'KHKOS', 'KHSIH': 'KHKOS', 'MANAUS': 'BRMAO', 'BEIRA PORT': 'MZBEW', 'BEIRA': 'MZBEW', 'TAMATAVE': 'MGTMM', 'TOAMASINA': 'MGTMM', 'TAOMASINA': 'MGTMM', 'DEIGO': 'MGDIE',
    'SINGAPORE': 'SGSIN', 'TOKYO': 'JPTYO', 'LOS ANGELES': 'USLAX', 'NORFOLK': 'USORF', 'DJIBOUTI': 'DJJIB', 'PORT BERBERA': 'SOBBO', 'KEELUNG': 'TWKEL', 'BUENOS AIRES': 'ARBUE',
    'DKI JAKARTA': 'IDJKT', 'CAI MEP': 'VNCMP', 'HO CHI MIN': 'VNSGN', 'CAT LAI': 'VNSGN', 'BUENAVENTURA': 'COBUN', 'COBUN': 'COBUN', 'CASABLANCA': 'MACAS', 'LAEM CHABANG': 'THLCH',
    'LAEM CHA BANG': 'THLCH', 'LEAM CHABANG': 'THLCH', 'TORONTO': 'CATOR', 'BUSAN': 'KRPUS', 'MELBOURNE': 'AUMEL', 'JEBEL ALI': 'AEJEA', 'MANZANILLO PORT': 'MXZLO', 'BUDAPEST': 'HUBUD',
    'MEDAN BELAWAN PORT': 'IDBLW', 'BELAWAN': 'IDBLW', 'UMM QASR': 'IQUQR', 'AUCKLAND': 'NZAKL', 'SAN ANTONIO': 'CLSAI', 'DAR ES SALAAM': 'TZDAR',
}

# Vehicle families. kerb = published kerb weight (kg); cat = motorcycle | scooter | 3-wheeler | parts.
# CBU crate dims (mm) l,w,h. Sources: Bajaj Auto / Triumph / KTM spec sheets (kerb weights, rounded).
FAMILIES = [
    # key, label, match keywords (any), cat, kerb kg, cbu crate (l,w,h)
    ('PULSAR_NS400', 'Pulsar NS400Z', ['NS 400', 'NS400'], 'motorcycle', 174, (2050, 820, 1150)),
    ('PULSAR_N250', 'Pulsar N250', ['N 250', 'N250'], 'motorcycle', 164, (2000, 800, 1120)),
    ('PULSAR_NS200', 'Pulsar NS200', ['NS 200', 'NS200'], 'motorcycle', 159, (2000, 800, 1120)),
    ('PULSAR_RS200', 'Pulsar RS200', ['RS 200', 'RS200'], 'motorcycle', 166, (2000, 780, 1150)),
    ('PULSAR_NS160', 'Pulsar NS160', ['NS 160'], 'motorcycle', 152, (2000, 800, 1110)),
    ('PULSAR_NS125', 'Pulsar NS125', ['NS 125'], 'motorcycle', 144, (1980, 780, 1100)),
    ('PULSAR_N125', 'Pulsar N125', ['N 125'], 'motorcycle', 125, (1950, 770, 1090)),
    ('PULSAR_N160', 'Pulsar N160', ['N 160', 'PULSAR 160', 'N160'], 'motorcycle', 152, (2000, 800, 1110)),
    ('PULSAR_150', 'Pulsar 150', ['PULSAR 150', 'PULSAR'], 'motorcycle', 150, (2000, 780, 1100)),
    ('DOMINAR_250', 'Dominar 250', ['DOMINAR'], 'motorcycle', 180, (2100, 840, 1150)),
    ('BOXER_150', 'Boxer 150', ['BOXER 150', 'BOXER BM 150', 'BOXEER 150'], 'motorcycle', 122, (1950, 760, 1080)),
    ('BOXER_125', 'Boxer 125', ['BOXER 125', 'BOXE 125'], 'motorcycle', 118, (1950, 760, 1080)),
    ('BOXER_100', 'Boxer 100', ['BOXER 100', 'BOXER'], 'motorcycle', 115, (1930, 750, 1070)),
    ('CT_100', 'CT 100', ['CT 100', 'CT100'], 'motorcycle', 109, (1930, 750, 1070)),
    ('PLATINA_100', 'Platina 100', ['PLATINA'], 'motorcycle', 117, (1950, 750, 1080)),
    ('DISCOVER_125', 'Discover 125', ['DISCOVER 125', 'DISCOVE 125'], 'motorcycle', 124, (1960, 760, 1090)),
    ('DISCOVER_110', 'Discover 110', ['DISCOVER 110', 'DISCOVE 110'], 'motorcycle', 120, (1960, 760, 1090)),
    ('KTM_390ADV', 'KTM 390 Adventure', ['390 ADVENTURE'], 'motorcycle', 182, (2200, 880, 1300)),
    ('KTM_390DUKE', 'KTM 390 Duke', ['DUKE 390', '390 DUKE'], 'motorcycle', 168, (2050, 850, 1150)),
    ('KTM_250DUKE', 'KTM 250 Duke', ['250 DUKE', 'DUKE 250'], 'motorcycle', 162, (2050, 850, 1150)),
    ('KTM_160DUKE', 'KTM 160 Duke', ['160 DUKE'], 'motorcycle', 150, (2000, 820, 1120)),
    ('TRIUMPH_SPEED400', 'Triumph Speed 400', ['SPEED 400'], 'motorcycle', 170, (2100, 850, 1150)),
    ('TRIUMPH_SCRAMBLER400', 'Triumph Scrambler 400', ['SCRAMBLER 400'], 'motorcycle', 185, (2150, 880, 1200)),
    ('TRIUMPH_THRUXTON400', 'Triumph Thruxton 400', ['THRUXTON 400'], 'motorcycle', 176, (2100, 850, 1150)),
    ('TRIUMPH_TRACKER400', 'Triumph Tracker 400', ['TRACKER 400'], 'motorcycle', 176, (2100, 850, 1150)),
    ('CHETAK', 'Chetak electric scooter', ['CHETAK'], 'scooter', 110, (1900, 720, 1150)),
    ('MAXIMA_CARGO', 'Maxima Cargo', ['MAXIMA CARGO', 'CARGO DSL', 'C9009', 'C4005'], '3-wheeler', 460, (3050, 1500, 1800)),
    ('MAXIMA_Z', 'Maxima Z', ['MAXIMA Z', 'MAXIM Z'], '3-wheeler', 420, (2900, 1450, 1800)),
    ('RE_EV', 'RE E-TEC / Riki 3-wheeler', ['P5009', 'RIKI', 'WEGO'], '3-wheeler', 340, (2700, 1350, 1750)),
    ('RE_RE4S', 'RE (RE4S)', ['RE4S', 'RE 4S', 'RE RE'], '3-wheeler', 350, (2700, 1350, 1750)),
    ('SPARE_PARTS', 'Spare parts', ['SPARE PARTS', 'SAPRE PARTS', 'PARTS WOS'], 'parts', 0, (1200, 1000, 1100)),
]

# Packing state factors -> (weight factor on kerb incl. packing, packed volume m3 per unit as fraction of CBU crate)
# CBU: whole vehicle in steel/wood crate (+~25 kg crate). SKD: semi-knocked-down, wheels/handlebar off.
# CKD/PLP: complete knocked-down kit, nested in multi-unit cases. Parts kits / frames per unit.
PACK = {
    'CBU': {'w': lambda k: k * 1.0 + 25, 'v': 1.00},
    'SKD': {'w': lambda k: k * 1.03 + 12, 'v': 0.52},
    'CKD': {'w': lambda k: k * 1.02 + 6, 'v': 0.26},
    'PLP': {'w': lambda k: k * 1.02 + 6, 'v': 0.26},
    'PARTS': {'w': lambda k: k * 0.55 + 4, 'v': 0.22},
    'FRAMES': {'w': lambda k: 14.0, 'v': 0.07},
}
# 3-wheeler CKD packs less densely than bike kits (body shell)
PACK_3W_CKD_V = 0.32
# Spare parts with no meaningful qty: est. per container (kg) — typical parts density ~ 250-320 kg/m3 at ~85% fill
SPARE_KG_PER_CONT = {'20GP': 7000, '40GP': 13000, '40HC': 15000}

BOXES = {
    '20GP': {'inner': (5898, 2352, 2393), 'payload': 28180, 'tare': 2200},
    '40GP': {'inner': (12032, 2352, 2393), 'payload': 26680, 'tare': 3800},
    '40HC': {'inner': (12032, 2352, 2698), 'payload': 26460, 'tare': 4020},
}

# GLEC Framework v3 default intensity for container ship, ~8,000+ TEU trades incl. WTW: ~ 8.4–16 g CO2e/tkm.
# We use 12.0 g/tkm for mainline + 20 g/tkm for feeder legs (smaller vessels).
CO2_MAIN = 12.0
CO2_FEEDER = 20.0
