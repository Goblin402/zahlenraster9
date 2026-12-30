"""Auswertung der Torwart-Labor-Daten (tfoos-lab/1).

Kern: Rekonstruktion der Lage zu jedem Zeitpunkt, Schusstabelle, Orakel
(welche Zielpunkte haetten zum Tippzeitpunkt getroffen), Merkmale fuer die
Analyse des Stuermerkopfs.
"""
import json, math
import numpy as np
import pandas as pd

PHASES = {0: 'idle', 1: 'slide', 2: 'shoot', 3: 'bounce', 4: 'done', 5: 'hold'}


def load(path):
    o = json.load(open(path))
    if 'sessions' in o:
        return [Session(s) for s in o['sessions']]
    return [Session(o)]


class Session:
    def __init__(self, o):
        self.raw = o
        self.meta = o['meta']
        self.G = o['meta']['geom']
        self.set = o['meta']['settings']
        F = o['frames']
        self.t = np.asarray(F['t'], float) / 1000.0                       # s
        self.g = (np.asarray(F['g'], float) + np.asarray(F['bg'], float)) / 10.0
        self.d1 = (np.asarray(F['d'], float) + np.asarray(F['bd'], float)) / 10.0
        self.d2 = self.d1 + self.G['S']
        self.bx = np.asarray(F['bx'], float) / 10.0
        self.by = np.asarray(F['by'], float) / 10.0
        self.ph = np.asarray(F['ph'], int)
        self.pg = np.asarray(F['pg'], float) / 10.0
        self.pd = np.asarray(F['pd'], float) / 10.0
        self.ev = o['events']
        G = self.G
        lin = (self.d1 >= G['GL'] - 1) & (self.d1 <= G['GR'] + 1)
        rin = (self.d2 >= G['GL'] - 1) & (self.d2 <= G['GR'] + 1)
        closer1 = np.abs(self.d1 - G['CX']) < np.abs(self.d2 - G['CX'])
        self.ad = np.where(lin & ~rin, self.d1, np.where(rin & ~lin, self.d2, np.where(closer1, self.d1, self.d2)))
        if G.get('real'):                      # echte Masse: Statistik ueber den Bereich, in den der Ball passt
            G.setdefault('postL', G['GL']); G.setdefault('postR', G['GR'])
            G['GL'], G['GR'] = G['aimL'], G['aimR']; G['goalW'] = G['GR'] - G['GL']
        self.min_slide = self.set['speeds'].get('minSlide') or 0.0
        self.side_acc = self.set['speeds'].get('sideAcc')
        self.side_px = self.set['speeds']['sidePx']
        self.shot_px = self.set['speeds']['shotPx']
        self._pause_mask()

    # ---------- Zeitachse ----------
    def _pause_mask(self):
        """Zeitraeume, in denen das Spiel lief (Pausen und Hintergrund herausgerechnet)."""
        dt = np.diff(self.t, prepend=self.t[0])
        self.live = dt < 0.5

    def at(self, arr, tt):
        return np.interp(tt, self.t, arr)

    def state(self, tt):
        return self.at(self.g, tt), self.at(self.ad, tt), self.at(self.d1, tt)

    # ---------- Luecken ----------
    def gaps(self, g, ad):
        G = self.G
        bl = sorted([(g - G['goalieHalf'], g + G['goalieHalf']), (ad - G['defHalf'], ad + G['defHalf'])])
        out, x = [], G['GL']
        for a, b in bl:
            if a > x:
                out.append((x, min(a, G['GR'])))
            x = max(x, b)
            if x >= G['GR']:
                break
        if x < G['GR']:
            out.append((x, G['GR']))
        lo, hi = min(g, ad), max(g, ad)
        res = []
        for a, b in out:
            if b - a <= 0.5:
                continue
            lab = 'L' if b <= lo + 0.01 else ('R' if a >= hi - 0.01 else 'M')
            res.append({'a': a, 'b': b, 'w': b - a, 'c': (a + b) / 2, 'lab': lab})
        return res

    # ---------- Physik / Orakel ----------
    def times(self, x, x0, t_tap):
        """Zeitpunkte, zu denen der Ball die Zweierreihe bzw. die Torlinie erreicht (wie im Spiel)."""
        G = self.G
        d = abs(x - x0)
        ts = d / self.side_px
        if self.side_acc:
            a, v = self.side_acc, self.side_px
            ts = max(self.min_slide, math.sqrt(2 * d / a) if d < v * v / (2 * a) else v / a + (d - v * v / (2 * a)) / v)
        fr = 1 / 60
        t_def = t_tap + fr + ts + (G['yBar'] - G['yDef']) / self.shot_px + fr
        t_gk = t_tap + fr + ts + (G['yBar'] - G['yGoalie']) / self.shot_px + fr
        return t_def, t_gk

    def outcome(self, x, x0, t_tap):
        """Ausgang ohne Zufall (Streuung, Pfostenregel, Lese-Parade): 'tor', 'def', 'gk', 'aus'."""
        G = self.G
        t_def, t_gk = self.times(x, x0, t_tap)
        if t_gk > self.t[-1]:
            return None
        ad = self.at(self.ad, t_def)
        if abs(ad - x) < G['defHalf']:
            return 'def'
        if x < G['GL'] or x > G['GR']:
            return 'aus'
        g = self.at(self.g, t_gk)
        if abs(g - x) < G['goalieHalf']:
            return 'gk'
        return 'tor'

    def replay(self, xs, x0, t_tap, tan=0.0):
        """Bildgenaue Nachbildung von updateBall fuer viele Zielpunkte gleichzeitig.
        Rueckgabe je Zielpunkt: 'def','gk','aus','tor' oder None (Daten zu Ende)."""
        G = self.G
        xs = np.asarray(xs, float)
        n = len(xs)
        k = int(np.searchsorted(self.t, t_tap - 1e-6))
        if k <= 0 or k >= len(self.t):
            return [None] * n
        bx = np.full(n, float(x0))
        by = np.full(n, float(G['yBar']))
        phase = np.zeros(n, int)          # 0 slide, 1 shoot, 2 fertig
        out = np.array([None] * n, dtype=object)
        defc = np.zeros(n, bool)
        sp, shp = self.side_px, self.shot_px
        el = 0.0
        while k < len(self.t) and (phase < 2).any():
            dt = min(0.05, self.t[k] - self.t[k - 1]) if k > 0 else 1 / 60
            g = self.g[k]
            ad = self.ad[k]
            sl = phase == 0
            if sl.any():
                d = xs[sl] - bx[sl]
                step = (min(sp, self.side_acc * (el + dt / 2)) if self.side_acc else sp) * dt
                hold = el + dt < self.min_slide - 1e-9
                near = np.where(d < 0, xs[sl] + .01, xs[sl] - .01) if hold else xs[sl]
                bx[sl] = np.where(np.abs(d) <= step, near, bx[sl] + np.sign(d) * step)
                done = sl.copy()
                done[sl] = bx[sl] == xs[sl]
                phase[done] = 1
                fresh = done
            else:
                fresh = np.zeros(n, bool)
            el += dt
            sh = (phase == 1) & ~fresh
            if sh.any():
                by[sh] -= shp * dt
                bx[sh] = np.clip(bx[sh] + tan * shp * dt, 160, 500)
                chk = sh & ~defc & (by <= G['yDef'])
                if chk.any():
                    defc[chk] = True
                    hit = chk & (np.abs(ad - bx) < G['defHalf'])
                    out[hit] = 'def'
                    phase[hit] = 2
                gl = sh & (phase == 1) & (by <= G['yGoalie'])
                if gl.any():
                    if G.get('real'):
                        d = np.minimum(bx - G['postL'], G['postR'] - bx)
                        bc = np.clip(bx, G['aimL'], G['aimR']) if G.get('real') >= 2 else bx     # ab real 2: Ball passt nicht durch den Spalt am Pfosten
                        outside = gl & (d <= 0.612 * G['BALLR']) & (np.abs(g - bc) >= G['goalieHalf'])
                    else:
                        outside = gl & ((bx < G['GL']) | (bx > G['GR']))
                    out[outside] = 'aus'
                    phase[outside] = 2
                    rest = gl & ~outside
                    save = rest & (np.abs(g - (np.clip(bx, G['aimL'], G['aimR']) if (G.get('real') or 0) >= 2 else bx)) < G['goalieHalf'])
                    out[save] = 'gk'
                    phase[save] = 2
                    gol = rest & ~save
                    out[gol] = 'tor'
                    phase[gol] = 2
            k += 1
        return list(out)

    def oracle(self, x0, t_tap, n=111):
        """Fuer alle Zielpunkte ueber die Torbreite: haette es getroffen?"""
        G = self.G
        xs = np.linspace(G['GL'] + 1, G['GR'] - 1, n)
        return xs, self.replay(xs, x0, t_tap)


def shots_table(S):
    """Eine Zeile pro Schuss mit allen Merkmalen."""
    G = S.G
    by_n = {}
    for e in S.ev:
        n = e.get('n')
        if n is None:
            continue
        by_n.setdefault(n, []).append(e)
    rows = []
    prev_res = None
    prev_lab = None
    prev_x = None
    for n in sorted(by_n):
        evs = by_n[n]
        tap = next((e for e in evs if e['type'] == 'tap'), None)
        res = next((e for e in evs if e['type'] == 'result'), None)
        rdy = next((e for e in evs if e['type'] == 'ready'), None)
        if not tap or not res:
            continue
        rel = next((e for e in evs if e['type'] == 'release'), None)
        rc = next((e for e in evs if e['type'] == 'read_check'), None)
        pplan = next((e for e in evs if e['type'] == 'probe_plan'), None)
        pon = next((e for e in evs if e['type'] == 'probe_on'), None)
        t_tap = tap['t'] / 1000.0
        x = tap['target']
        x0 = tap['from']
        g, ad, d1 = S.state(t_tap)
        gs = S.gaps(g, ad)
        inside = next((q for q in gs if q['a'] <= x <= q['b']), None)
        widths = sorted([q['w'] for q in gs], reverse=True)
        # Dynamik: Luecken 150 ms vorher
        g0, ad0, _ = S.state(t_tap - 0.15)
        gs0 = S.gaps(g0, ad0)
        chosen_lab = inside['lab'] if inside else None
        if inside is None and gs:
            near = min(gs, key=lambda q: min(abs(x - q['a']), abs(x - q['b'])))
            chosen_lab_near = near['lab']
        else:
            chosen_lab_near = chosen_lab
        w_prev = next((q['w'] for q in gs0 if q['lab'] == chosen_lab), 0.0) if chosen_lab else None
        # Puppenbewegung beim Tippen
        gv = (S.at(S.g, t_tap) - S.at(S.g, t_tap - 0.1)) / 0.1
        dv = (S.at(S.d1, t_tap) - S.at(S.d1, t_tap - 0.1)) / 0.1
        # Orakel
        xs, orc = S.oracle(x0, t_tap)
        win = np.array([o == 'tor' for o in orc])
        pred = S.replay([x], x0, t_tap, tan=(rel['tan'] if rel else 0.0))[0]
        pure = S.replay([x], x0, t_tap)[0]            # ohne Streuung und Pfosten-Regel
        t_def, t_gk = S.times(x, x0, t_tap)
        # Lage beim Ankommen
        g_arr = S.at(S.g, t_gk)
        ad_arr = S.at(S.ad, t_def)
        open_at_tap = inside is not None
        rows.append(dict(
            n=n, t=t_tap, t_ready=tap['tReady'] / 1000.0, x=x, aim=tap['aim'], x0=x0,
            fx=(x - G['GL']) / G['goalW'],
            res=res['res'], by=res['by'], goal=res['res'] == 'goal', bx=res['bx'],
            g=g, ad=ad, d1=d1, gv=gv, dv=dv,
            n_gaps=len(gs), gaps=gs, chosen=chosen_lab, chosen_near=chosen_lab_near,
            w_chosen=inside['w'] if inside else 0.0, w_max=widths[0] if widths else 0.0,
            w_2nd=widths[1] if len(widths) > 1 else 0.0,
            chose_largest=(inside is not None and abs(inside['w'] - widths[0]) < 1e-6),
            w_change=(inside['w'] - w_prev) if inside and w_prev is not None else None,
            edge_dist=(min(x - inside['a'], inside['b'] - x) if inside else -min([abs(x - q['a']) for q in gs] + [abs(x - q['b']) for q in gs] + [99])),
            open_at_tap=open_at_tap,
            pure=pure, win_share=float(win.mean()), any_win=bool(win.any()), pred=pred,
            oracle_xs=xs, oracle_win=win,
            g_arr=g_arr, ad_arr=ad_arr, t_def=t_def, t_gk=t_gk,
            read=bool(rc and rc.get('ret')),
            tan=rel['tan'] if rel else 0.0, force_post=rel['forcePost'] if rel else 0,
            probe_planned=bool(pplan and not pplan.get('none')), probe_gap=(pplan or {}).get('gap'),
            probe_active=bool(tap.get('probe')), probe_on_gap=(tap.get('probe') or {}).get('gap') if tap.get('probe') else None,
            prev_res=prev_res, prev_lab=prev_lab, prev_x=prev_x,
        ))
        prev_res, prev_lab, prev_x = res['res'], chosen_lab_near, x
    return pd.DataFrame(rows)
