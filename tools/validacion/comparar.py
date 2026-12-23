"""Compara PandaOrbital con Skyfield + DE421 (JPL) y con la efeméride de la ISS publicada por NASA/JSC (OEM).
Uso: python comparar.py salida.json de421.bsp ISS.OEM_J2K_EPH.txt"""
import sys, json, datetime as dt, numpy as np
from skyfield.api import load, load_file, EarthSatellite, wgs84
from skyfield.framelib import itrs
from skyfield import almanac
from sgp4.api import Satrec
from sgp4 import omm
sys.stdout.reconfigure(encoding='utf-8')
D = json.load(open(sys.argv[1])); eph = load_file(sys.argv[2]); ts = load.timescale(builtin=True)
UTC = dt.timezone.utc
T = lambda ms: ts.from_datetimes([dt.datetime.fromtimestamp(m/1000, UTC) for m in np.atleast_1d(ms)])
def res(n, v, u):
    v = np.abs(np.array(v, float)); print(f'  {n:<44} n={len(v):<5} mediana={np.median(v):.4f}  p95={np.percentile(v,95):.4f}  máx={v.max():.4f} {u}')
print('1) Pasos frente a Skyfield (mismos elementos, sin refracción)')
dr, ds, dm, da, de, dd, falt, sobr, n = [], [], [], [], [], [], 0, 0, 0
for c in D['casos']:
    r = Satrec(); f = {k: str(v) for k, v in c['omm'].items()}
    f.update(CLASSIFICATION_TYPE='U', EPHEMERIS_TYPE='0', ELEMENT_SET_NO='999', REV_AT_EPOCH='0'); omm.initialize(r, f)
    s = EarthSatellite.from_satrec(r, ts); o = wgs84.latlon(c['lat'], c['lon'], elevation_m=c['alt'])
    t, ev = s.find_events(o, T(D['t0']-3600e3)[0], T(D['t1']+3600e3)[0], altitude_degrees=0.0)
    ms = np.array([x.timestamp()*1000 for x in t.utc_datetime()]) if len(ev) else np.array([])
    su, pu = ms[ev == 0] if len(ev) else ms, ms[ev == 2] if len(ev) else ms
    prop = [p for p in c['pasos'] if p['sale'] and p['sale']['t'] > D['t0']]
    n += len(prop)
    ref = [x for x in su if D['t0'] < x < D['t1']]
    for x in ref:
        if not any(abs(p['sale']['t']-x) < 20e3 for p in prop): falt += 1
    for p in prop:
        if not len(su) or np.abs(su-p['sale']['t']).min() > 20e3: sobr += 1; continue
        dr.append(np.abs(su-p['sale']['t']).min()/1000)
        if p['pone'] and len(pu) and np.abs(pu-p['pone']['t']).min() < 60e3: ds.append(np.abs(pu-p['pone']['t']).min()/1000)
        m = p['max']; el, az, di = (s-o).at(T(m['t'])[0]).altaz(); de.append(el.degrees-m['el'])
        da.append(((az.degrees-m['az']+180) % 360-180)*np.cos(np.radians(el.degrees))); dd.append(di.km-m['dist'])
print(f'  pasos propios comparados: {n}; en Skyfield y no aquí: {falt}; aquí y no en Skyfield: {sobr}')
res('hora de aparición', dr, 's'); res('hora de desaparición', ds, 's'); res('elevación en el máximo', de, '°'); res('azimut·cos(el) en el máximo', da, '°'); res('distancia en el máximo', dd, 'km')

print('2) Sombra: trazado de rayos al limbo solar (DE421) contra el elipsoide WGS-84')
a, b, RS = 6378.137, 6356.752314245, 695700.0
from skyfield.sgp4lib import TEME
ea, sun = eph['earth'], eph['sun']
def frac(p, tt):
    s = ea.at(tt).observe(sun).apparent().frame_xyz(TEME).km - p; u = s/np.linalg.norm(s); q = np.cross(u, [0, 0, 1.]); q /= np.linalg.norm(q); w = np.cross(u, q)
    k = np.linspace(0, 2*np.pi, 721)[:-1]; d = s[:, None] + RS*(np.outer(q, np.cos(k))+np.outer(w, np.sin(k))); e = np.array([1/a, 1/a, 1/b])
    P, V = (p*e)[:, None], d*e[:, None]; A_, B_, C_ = (V*V).sum(0), 2*(P*V).sum(0), (P*P).sum()-1; q_ = B_*B_-4*A_*C_
    return ((q_ > 0) & (B_ < 0)).mean()
errs = []; J = {d: None for d in ()}
for x in D['sombras']:
    c = next(c for c in D['casos'] if c['omm']['NORAD_CAT_ID'] == x['id']); r = Satrec(); f = {k: str(v) for k, v in c['omm'].items()}
    f.update(CLASSIFICATION_TYPE='U', EPHEMERIS_TYPE='0', ELEMENT_SET_NO='999', REV_AT_EPOCH='0'); omm.initialize(r, f)
    def F(ms):
        j = ms/86400e3+2440587.5; _, p, _ = r.sgp4(j//1, j % 1); return frac(np.array(p), T(ms)[0])
    for k in x['cambios']:
        ext = 'umbra' in k['cambio'].split('>'); g = (lambda ms: F(ms) >= 1) if ext else (lambda ms: F(ms) > 0)
        lo, hi = k['t']-90e3, k['t']+90e3
        if g(lo) == g(hi): continue
        v = g(lo)
        while hi-lo > 20:
            mid = (lo+hi)/2
            if g(mid) == v: lo = mid
            else: hi = mid
        errs.append(((lo+hi)/2-k['t'])/1000)
print('  transiciones generadas:', sum(len(x['cambios']) for x in D['sombras'])); res('instante de entrada/salida de penumbra y umbra', errs, 's')

print('3) Sol y Luna frente a DE421, 2026-2035, desde Guatemala')
o = wgs84.latlon(14.64072, -90.51327, elevation_m=1508); t = T([x['t'] for x in D['astros']]); ob = (ea+o).at(t)
el, az, _ = ob.observe(sun).apparent().altaz(); res('altitud solar', el.degrees-np.array([x['sol']['el'] for x in D['astros']]), '°')
il = almanac.fraction_illuminated(eph, 'moon', t); res('iluminación lunar', 100*(il-np.array([x['luna']['iluminacion'] for x in D['astros']])), 'puntos %')
el, az, _ = ob.observe(eph['moon']).apparent().altaz(); res('altitud lunar', el.degrees-np.array([x['luna']['el'] for x in D['astros']]), '°')

print('4) ISS frente a la efeméride NASA/JSC TOPO (OEM, EME2000)')
R = []
for l in open(sys.argv[3], encoding='utf-8', errors='replace'):
    q = l.split()
    if len(q) == 7 and q[0][:2] == '20': R.append((dt.datetime.fromisoformat(q[0]).replace(tzinfo=UTC).timestamp()*1000, *map(float, q[1:])))
R = np.array(sorted({x[0]: x for x in R}.values())); print('  efeméride:', dt.datetime.fromtimestamp(R[0, 0]/1000, UTC), 'a', dt.datetime.fromtimestamp(R[-1, 0]/1000, UTC))
def nasa(ms):  # interpolación de Lagrange de 8 puntos, girada a ITRS
    ms = np.atleast_1d(ms); out = np.empty((3, len(ms)))
    for i, m in enumerate(ms):
        k = min(max(np.searchsorted(R[:, 0], m)-4, 0), len(R)-8); X = (R[k:k+8, 0]-m)/1e5
        w = [np.prod([-X[j]/(X[h]-X[j]) for j in range(8) if j != h]) for h in range(8)]; out[:, i] = np.dot(w, R[k:k+8, 1:4])
    M = itrs.rotation_at(T(ms)); return np.einsum('ijk,jk->ik', M, out)
pos = [p for p in D['iss']['pos'] if R[0, 0]+1e6 < p['t'] < R[-1, 0]-1e6]; tt = np.array([p['t'] for p in pos]); d = np.linalg.norm(nasa(tt)-np.array([p['f'] for p in pos]).T, axis=0); dias = (tt-D['iss']['epoca'])/86400e3
for k in range(int(dias.max())+1):
    m = (dias >= k) & (dias < k+1)
    if m.any(): print(f'  día {k}-{k+1} desde la época: error de posición mediana {np.median(d[m]):.2f} km, máx {d[m].max():.2f} km')
ro = o.itrs_xyz.km; la, lo = np.radians(14.64072), np.radians(-90.51327); up = np.array([np.cos(la)*np.cos(lo), np.cos(la)*np.sin(lo), np.sin(la)])
def E(ms): v = nasa(ms)-ro[:, None]; return np.degrees(np.arcsin((up[:, None]*v).sum(0)/np.linalg.norm(v, axis=0)))
A1, A2, A3 = [], [], []
print('  Paso (hora de Guatemala)   PandaOrbital máx   NASA máx   Δaparición  Δmáximo')
for p in D['iss']['pasos']:
    g = np.arange(p['max']['t']-500e3, p['max']['t']+500e3, 1000.); e = E(g); k = e.argmax(); up_ = np.where((e[:-1] <= 0) & (e[1:] > 0))[0]
    d1 = (g[up_[0]]+500-p['sale']['t'])/1000 if len(up_) else np.nan; d2 = (g[k]-p['max']['t'])/1000
    A1.append(d1); A2.append(d2); A3.append(e[k]-p['max']['el'])
    print('  ', dt.datetime.fromtimestamp(p['max']['t']/1000-21600, UTC).strftime('%Y-%m-%d %H:%M:%S'), f"{p['max']['el']:12.2f}° {e[k]:12.2f}° {d1:9.1f} s {d2:8.1f} s  {p['clase']}")
A1 = [x for x in A1 if x == x]; res('ISS hora de aparición', A1, 's'); res('ISS hora del máximo', A2, 's'); res('ISS elevación máxima', A3, '°')
