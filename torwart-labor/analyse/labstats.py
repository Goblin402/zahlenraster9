"""Analysen fuer den Stuermer-Bericht. Alles baut auf labana.Session / shots_table auf."""
import math
import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy import stats
import labana

LABS = ['L', 'M', 'R']


# ------------------------------------------------------------------ Basis
def basics(S, D):
    n = len(D)
    tout = sum(1 for e in S.ev if e['type'] == 'timeout')
    play = float(np.sum(np.diff(S.t)[np.diff(S.t) < 0.5]))
    by = D.by.value_counts().to_dict()
    return dict(n=n, goals=int(D.goal.sum()), rate=float(D.goal.mean()) if n else None,
                save_gk=int(by.get('goalie', 0)), save_def=int(by.get('def', 0)), save_post=int(by.get('post', 0)),
                save_read=int(by.get('read', 0)), timeouts=tout, play_min=play / 60,
                tready_med=float(D.t_ready.median()) if n else None,
                shots_per_min=n / (play / 60) if play > 0 else None,
                difficulty=S.set.get('difficulty'))


def wilson(k, n, z=1.96):
    if n == 0:
        return (None, None)
    p = k / n
    den = 1 + z * z / n
    c = (p + z * z / (2 * n)) / den
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return (c - h, c + h)


# ------------------------------------------------------------------ Orakel-Werte
def chance_value(S, D, step=0.1):
    """Wie gut waren Zielwahl und Zeitpunkt? Vergleich mit 'blind zielen' und 'zufaelliger Zeitpunkt'."""
    # Zielwahl: tatsaechliche Quote ohne Pfosten/Lesen-Zufall vs. Anteil Treffer-Zielpunkte zum Tippzeitpunkt
    pred_goal = (D.pure == 'tor').mean()
    blind = D.win_share.mean()
    # Zeitpunkt: Treffer-Anteil ueber alle bereiten Momente (Ball liegt) zum Vergleich
    idle_t = S.t[(S.ph == 0)]
    if len(idle_t) > 20:
        samp = idle_t[::max(1, int(len(idle_t) / 1500))]
    else:
        samp = idle_t
    xs = np.linspace(S.G['GL'] + 1, S.G['GR'] - 1, 45)
    shares = []
    for tt in samp:
        r = S.replay(xs, S.G['restX'], tt)
        r = [x for x in r if x is not None]
        if r:
            shares.append(np.mean([x == 'tor' for x in r]))
    return dict(pred_goal=float(pred_goal), blind_at_tap=float(blind), blind_any_time=float(np.mean(shares)) if shares else None,
                aim_gain=float(pred_goal - blind), timing_gain=float(blind - np.mean(shares)) if shares else None)


# ------------------------------------------------------------------ Wahrnehmungs-Verzoegerung
def lag_scan(S, D, lags=range(0, 701, 20)):
    """Mit welchem 'Bild von vorhin' passt die Wahl am besten zusammen?
    largest: Ziel lag in der groessten Luecke von t-tau; open: Ziel lag in irgendeiner freien Luecke von t-tau."""
    out = []
    for lag in lags:
        tau = lag / 1000
        big, opn, cen = [], [], []
        for _, r in D.iterrows():
            g, ad, _ = S.state(r.t - tau)
            gs = S.gaps(g, ad)
            ins = next((q for q in gs if q['a'] <= r.x <= q['b']), None)
            opn.append(ins is not None)
            if gs:
                mx = max(gs, key=lambda q: q['w'])
                big.append(ins is not None and ins is mx)
                cen.append(abs(r.x - mx['c']) / (S.G['goalW']))
        out.append(dict(lag=lag, largest=np.mean(big), open=np.mean(opn), center_err=np.mean(cen)))
    df = pd.DataFrame(out)
    # Vergleich: Ziel zufaellig gleichverteilt -> erwarteter Anteil "in freier Luecke"
    return df


def lag_estimate(df, col='open'):
    """Gipfel bestimmen und pruefen, ob es ueberhaupt einen deutlichen Gipfel gibt."""
    i = int(df[col].values.argmax())
    peak = df.lag.values[i]
    contrast = df[col].values[i] - np.median(df[col].values)
    return int(peak), float(contrast)


# ------------------------------------------------------------------ Auswahlmodell (bedingtes Logit)
def choice_sets(S, D, lag):
    """Alternativen = freie Luecken zum Zeitpunkt t-lag. Wahl = Luecke, in die gezielt wurde (oder die naechste)."""
    sets = []
    tau = lag / 1000
    for _, r in D.iterrows():
        g, ad, _ = S.state(r.t - tau)
        gs = S.gaps(g, ad)
        if len(gs) < 2:
            continue
        g0, ad0, _ = S.state(r.t - tau - 0.15)
        gs0 = {q['lab']: q['w'] for q in S.gaps(g0, ad0)}
        ins = next((i for i, q in enumerate(gs) if q['a'] <= r.x <= q['b']), None)
        if ins is None:
            ins = int(np.argmin([min(abs(r.x - q['a']), abs(r.x - q['b'])) for q in gs]))
        X = []
        for q in gs:
            grow = (q['w'] - gs0.get(q['lab'], 0.0)) / 0.15            # Einheiten/s, + = geht auf
            X.append([q['w'] / 22.0, grow / 220.0, 1.0 if q['lab'] == 'L' else 0.0, 1.0 if q['lab'] == 'R' else 0.0,
                      abs(q['c'] - r.x0) / 110.0])
        sets.append((np.array(X), ins))
    return sets


FEAT = ['Breite (je Ballbreite)', 'Aufgehen (Torbreiten/s)', 'Ecke links', 'Ecke rechts', 'Seitweg (je halbe Torbreite)']


def clogit(sets, l2=0.01):
    k = sets[0][0].shape[1]

    def nll(b):
        s = 0.0
        for X, y in sets:
            u = X @ b
            m = u.max()
            s -= u[y] - (m + math.log(np.exp(u - m).sum()))
        return s + l2 * float(b @ b)

    def grad(b):
        gr = np.zeros(k)
        for X, y in sets:
            u = X @ b
            p = np.exp(u - u.max())
            p /= p.sum()
            gr -= X[y] - p @ X
        return gr + 2 * l2 * b

    r = minimize(nll, np.zeros(k), jac=grad, method='BFGS')
    # Standardfehler ueber numerische Hesse-Matrix (Fisher)
    H = np.zeros((k, k))
    for X, y in sets:
        u = X @ r.x
        p = np.exp(u - u.max())
        p /= p.sum()
        mu = p @ X
        H += (X - mu).T @ np.diag(p) @ (X - mu)
    try:
        se = np.sqrt(np.diag(np.linalg.inv(H + 1e-9 * np.eye(k))))
    except np.linalg.LinAlgError:
        se = np.full(k, np.nan)
    # Guete: Anteil richtig vorhergesagt (In-Sample) vs. Zufall
    hit = np.mean([int(np.argmax(X @ r.x) == y) for X, y in sets])
    chance = np.mean([1.0 / len(X) for X, _ in sets])
    ll0 = -sum(math.log(len(X)) for X, _ in sets)
    return dict(beta=r.x, se=se, z=r.x / se, hit=hit, chance=chance, n=len(sets),
                mcfadden=1 - (-r.fun) / ll0 if ll0 else None)


def clogit_cv(sets, folds=5, seed=0):
    rng = np.random.default_rng(seed)
    idx = rng.permutation(len(sets))
    hits = []
    for f in range(folds):
        te = set(idx[f::folds])
        tr = [s for i, s in enumerate(sets) if i not in te]
        if len(tr) < 20:
            continue
        m = clogit(tr)
        for i in te:
            X, y = sets[i]
            hits.append(int(np.argmax(X @ m['beta']) == y))
    return float(np.mean(hits)) if hits else None


# ------------------------------------------------------------------ Timing
def timing(D):
    tr = D.t_ready.values
    q = np.percentile(tr, [10, 25, 50, 75, 90]) if len(tr) else [np.nan] * 5
    cv = float(np.std(tr) / np.mean(tr)) if len(tr) and np.mean(tr) > 0 else None
    # Zusammenhang Zeitpunkt <-> Torseite (Drittel)
    third = pd.cut(D.fx, [-0.01, 1 / 3, 2 / 3, 1.01], labels=['links', 'Mitte', 'rechts'])
    bucket = pd.cut(D.t_ready, [-0.01, 0.6, 1.2, 2.5, 99], labels=['<0,6 s', '0,6–1,2 s', '1,2–2,5 s', '>2,5 s'])
    ct = pd.crosstab(bucket, third)
    try:
        chi2, p, _, _ = stats.chi2_contingency(ct)
        nmin = ct.values.sum()
        V = math.sqrt(chi2 / (nmin * (min(ct.shape) - 1))) if nmin else None
    except ValueError:
        p, V = None, None
    return dict(q=list(map(float, q)), cv=cv, ct=ct, p=p, V=V)


# ------------------------------------------------------------------ Seiten, Folgen, Vorhersagbarkeit
def sides(D):
    third = pd.cut(D.fx, [-0.01, 1 / 3, 2 / 3, 1.01], labels=['links', 'Mitte', 'rechts']).astype(str)
    sh = third.value_counts(normalize=True).reindex(['links', 'Mitte', 'rechts']).fillna(0)
    ent = float(-(sh[sh > 0] * np.log2(sh[sh > 0])).sum())
    prev = third.shift(1)
    rep = (third == prev)[1:]
    pres = D.prev_res[1:]
    rep_after_goal = float(rep[pres == 'goal'].mean()) if (pres == 'goal').any() else None
    rep_after_save = float(rep[pres == 'save'].mean()) if (pres == 'save').any() else None
    rep_chance = float((sh ** 2).sum())
    return dict(share=sh.to_dict(), entropy=ent, rep_after_goal=rep_after_goal, rep_after_save=rep_after_save,
                rep_chance=rep_chance, thirds=third)


def predictability(S, D):
    """Kann man deine naechste Seite vorhersagen? Kreuzvalidiert, mit Merkmalen die der Torwart kennen koennte."""
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import cross_val_score
    third = pd.cut(D.fx, [-0.01, 1 / 3, 2 / 3, 1.01], labels=[0, 1, 2]).astype(int).values
    if len(D) < 40 or len(set(third)) < 2:
        return None
    prev = np.r_[1, third[:-1]]
    prevres = (D.prev_res == 'goal').astype(float).values
    X = np.c_[np.eye(3)[prev], prevres, np.minimum(D.t_ready.values, 6) / 6,
              (D.g.values - S.G['CX']) / 110, (D.ad.values - S.G['CX']) / 110]
    m = LogisticRegression(max_iter=500, C=1.0)
    acc = float(cross_val_score(m, X, third, cv=5).mean())
    base = float(pd.Series(third).value_counts(normalize=True).max())
    return dict(acc=acc, base=base)


# ------------------------------------------------------------------ Warum gehalten?
def save_causes(S, D):
    rows = []
    G = S.G
    for _, r in D[~D.goal].iterrows():
        if r.by == 'read':
            rows.append('Lese-Parade (gleiche Lücke zu oft)')
            continue
        if r.by == 'post':
            rows.append('Pfosten')
            continue
        blocker = 'def' if r.by == 'def' else 'gk'
        # war der Blocker beim Tippen schon vor dem Ziel?
        g, ad, _ = S.state(r.t)
        half = G['defHalf'] if blocker == 'def' else G['goalieHalf']
        pos_tap = ad if blocker == 'def' else g
        if abs(pos_tap - r.x) < half:
            rows.append('Lücke war beim Tippen schon zu')
            continue
        t_arr = r.t_def if blocker == 'def' else r.t_gk
        # reingefahren? (Verteidigerwechsel oder Kreuzen zwischen Tippen und Ankunft)
        sw = [e for e in S.ev if e['type'] == 'def_switch' and r.t - 0.25 <= e['t'] / 1000 <= t_arr]
        cr = [e for e in S.ev if e['type'] == 'cross' and r.t - 0.25 <= e['t'] / 1000 <= t_arr]
        if blocker == 'def' and sw:
            rows.append('Verteidiger fuhr von außen rein')
        elif cr:
            rows.append('Wechsel: Torwart und Verteidiger kreuzten')
        else:
            rows.append(('Torwart' if blocker == 'gk' else 'Verteidiger') + ' fuhr in die Lücke')
    return pd.Series(rows).value_counts() if rows else pd.Series(dtype=int)


def trap_table(S, D):
    G = S.G
    sw_t = np.array([e['t'] / 1000 for e in S.ev if e['type'] == 'def_switch'])
    cr_t = np.array([e['t'] / 1000 for e in S.ev if e['type'] == 'cross'])
    rows = []
    for _, r in D.iterrows():
        w0, w1 = r.t - 0.25, r.t_gk
        ins = bool(((sw_t >= w0) & (sw_t <= w1)).any())
        cro = bool(((cr_t >= w0) & (cr_t <= w1)).any())
        d1, d2 = r.d1, r.d1 + G['S']
        out1 = d1 < G['GL'] - 1 or d1 > G['GR'] + 1
        out2 = d2 < G['GL'] - 1 or d2 > G['GR'] + 1
        incoming = False
        if r.dv and abs(r.dv) > 150:
            for d, o in ((d1, out1), (d2, out2)):
                if o and np.sign(r.dv) == np.sign(G['CX'] - d) and abs(d - r.x) < 140:
                    incoming = True
        rows.append(dict(switch=ins, cross=cro, incoming=incoming, goal=r.goal))
    return pd.DataFrame(rows)


def traps_from_table(T):
    def cmp(col):
        a = T[T[col]]
        b = T[~T[col]]
        return dict(n=len(a), rate=float(a.goal.mean()) if len(a) else None, n_other=len(b),
                    rate_other=float(b.goal.mean()) if len(b) else None,
                    p=float(stats.fisher_exact([[a.goal.sum(), len(a) - a.goal.sum()], [b.goal.sum(), len(b) - b.goal.sum()]])[1]) if len(a) and len(b) else None)
    return dict(switch=cmp('switch'), cross=cmp('cross'), incoming=cmp('incoming'), table=T)


def traps(S, D):
    """Faellst du auf reinfahrende Puppen und Wechsel rein? Quote mit vs. ohne Situation."""
    return traps_from_table(trap_table(S, D))


# ------------------------------------------------------------------ Was haette funktioniert? Einfache Regeln
RULES = {
    'groesste': 'Mitte der größten Lücke',
    'aufgehend': 'Lücke, die gerade aufgeht',
    'hinterTorwart': 'Lücke, aus der der Torwart gerade wegfährt',
    'eckeL': 'immer Ecke links',
    'eckeR': 'immer Ecke rechts',
    'mitte': 'immer Mitte',
}


def rule_aims(S, tt, lag=0.0):
    g, ad, _ = S.state(tt - lag)
    gs = S.gaps(g, ad)
    if not gs:
        return {}
    g0, ad0, _ = S.state(tt - lag - 0.12)
    prevw = {q['lab']: q['w'] for q in S.gaps(g0, ad0)}
    G = S.G
    out = {}
    out['groesste'] = max(gs, key=lambda q: q['w'])['c']
    grow = max(gs, key=lambda q: q['w'] - prevw.get(q['lab'], 0))
    out['aufgehend'] = grow['c']
    gv = (g - g0) / 0.12
    if abs(gv) > 60:
        side = 'L' if gv > 0 else 'R'          # Torwart faehrt nach rechts -> links wird frei
        cand = [q for q in gs if (q['b'] <= g + 1 if side == 'L' else q['a'] >= g - 1)]
        out['hinterTorwart'] = (max(cand, key=lambda q: q['w'])['c'] if cand else out['groesste'])
    else:
        out['hinterTorwart'] = out['groesste']
    out['eckeL'] = G['GL'] + 14
    out['eckeR'] = G['GR'] - 14
    out['mitte'] = G['CX']
    return out


def rules_eval(S, lag=0.25, every=0.1):
    """Ueber alle Momente, in denen der Ball bereit lag: wie oft haette jede Regel getroffen?"""
    idle = S.ph == 0
    tt_all = S.t[idle]
    if not len(tt_all):
        return None
    sel = [tt_all[0]]
    for tt in tt_all:
        if tt - sel[-1] >= every:
            sel.append(tt)
    res = {k: [] for k in RULES}
    for tt in sel:
        aims = rule_aims(S, tt, lag)
        if not aims:
            continue
        keys = list(aims)
        out = S.replay([aims[k] for k in keys], S.G['restX'], tt)
        for k, o in zip(keys, out):
            if o is not None:
                res[k].append(o == 'tor')
    return {k: (float(np.mean(v)) if v else None, len(v)) for k, v in res.items()}


def shooter_vs_rules(S, D, lag=0.25):
    """Fuer deine tatsaechlichen Tippzeitpunkte: was haette jede Regel gebracht?"""
    res = {k: [] for k in RULES}
    for _, r in D.iterrows():
        aims = rule_aims(S, r.t, lag)
        keys = list(aims)
        out = S.replay([aims[k] for k in keys], r.x0, r.t)
        for k, o in zip(keys, out):
            if o is not None:
                res[k].append(o == 'tor')
    return {k: float(np.mean(v)) if v else None for k, v in res.items()}


# ------------------------------------------------------------------ Koeder
def probes(S, D):
    act = D[D.probe_active]
    if not len(act):
        return None
    hit = (act.chosen_near == act.probe_on_gap).mean()
    # Vergleich: gleiche Luecken-Bezeichnung ohne Koeder
    base = {lab: (D[~D.probe_active].chosen_near == lab).mean() for lab in LABS}
    exp = np.mean([base.get(l, 0) for l in act.probe_on_gap])
    return dict(n=len(act), hit=float(hit), expected=float(exp), lift=float(hit - exp))


# ------------------------------------------------------------------ Verlauf
def learning(D, block_min=5):
    if not len(D):
        return None
    b = (D.t // (block_min * 60)).astype(int)
    g = D.groupby(b).agg(n=('goal', 'size'), rate=('goal', 'mean'), tready=('t_ready', 'median'))
    return g


def analyze(S):
    return analyze_multi([S])


def analyze_multi(sessions):
    """Mehrere Sessions gemeinsam auswerten (Schuesse zusammenlegen, sessionabhaengiges pro Session rechnen)."""
    parts = []
    for i, S in enumerate(sessions):
        D = labana.shots_table(S)
        D['sess'] = i
        parts.append((S, D))
    S0 = sessions[0]
    D = pd.concat([d for _, d in parts], ignore_index=True) if parts else pd.DataFrame()
    bs = [basics(S, d) for S, d in parts]
    b = dict(bs[0])
    if len(bs) > 1:
        b['n'] = sum(x['n'] for x in bs); b['goals'] = sum(x['goals'] for x in bs)
        b['rate'] = b['goals'] / b['n'] if b['n'] else None
        for k in ('save_gk', 'save_def', 'save_post', 'save_read', 'timeouts'):
            b[k] = sum(x[k] for x in bs)
        b['play_min'] = sum(x['play_min'] for x in bs)
        b['tready_med'] = float(D.t_ready.median())
        b['difficulty'] = ', '.join(sorted(set(x['difficulty'] for x in bs)))
    out = dict(S=S0, D=D, basics=b, parts=parts, n_sessions=len(sessions))
    if len(D) < 5:
        return out
    w = np.array([len(d) for _, d in parts], float)
    ch = [chance_value(S, d) for S, d in parts if len(d)]
    out['chance'] = {k: float(np.average([c[k] for c in ch if c[k] is not None], weights=[len(d) for (S, d), c in zip(parts, ch) if c[k] is not None])) for k in ch[0]}
    lss = [lag_scan(S, d) for S, d in parts if len(d)]
    ls = lss[0].copy()
    for col in ('largest', 'open', 'center_err'):
        ls[col] = np.average(np.vstack([x[col].values for x in lss]), axis=0, weights=[len(d) for _, d in parts if len(d)])
    out['lag'] = ls
    peak, con = lag_estimate(ls, 'open')
    out['lag_peak'], out['lag_contrast'] = peak, con
    # Menschlich moegliche Verzoegerung und genug Schuesse, sonst Standardwert 250 ms
    out['lag_ok'] = bool(len(D) >= 80 and con > 0.08 and 120 <= peak <= 600)
    lagc = peak if out['lag_ok'] else 250
    sets = []
    for S, d in parts:
        sets += choice_sets(S, d, lagc)
    if len(sets) >= 60:
        out['logit'] = clogit(sets)
        out['logit_cv'] = clogit_cv(sets)
        out['logit_lag'] = lagc
    out['timing'] = timing(D)
    out['sides'] = sides(D)
    out['pred'] = predictability(S0, D)
    cs = [save_causes(S, d) for S, d in parts]
    out['causes'] = pd.concat(cs).groupby(level=0).sum().sort_values(ascending=False) if cs else pd.Series(dtype=int)
    out['traps'] = traps_from_table(pd.concat([trap_table(S, d) for S, d in parts], ignore_index=True))
    ra = [rules_eval(S, lag=lagc / 1000) for S, _ in parts]
    out['rules_all'] = {k: (float(np.average([r[k][0] for r in ra if r and r[k][0] is not None], weights=[r[k][1] for r in ra if r and r[k][0] is not None])),
                            int(sum(r[k][1] for r in ra if r))) for k in RULES}
    ry = [shooter_vs_rules(S, d, lag=lagc / 1000) for S, d in parts if len(d)]
    out['rules_you'] = {k: float(np.average([r[k] for r in ry if r[k] is not None], weights=[len(d) for (S, d), r in zip([p for p in parts if len(p[1])], ry) if r[k] is not None])) for k in RULES}
    # Beide Ecken gleichzeitig offen: welche nimmst du?
    bc = dict(n=0, L=0, R=0, M=0, against=0, bigger=0)
    for S, d in parts:
        for _, r in d.iterrows():
            q = {x['lab']: x['w'] for x in S.gaps(*S.state(r.t - 0.25)[:2])}
            if q.get('L', 0) > 25 and q.get('R', 0) > 25:
                w = 'L' if r.fx < .15 else ('R' if r.fx > .85 else 'M')
                bc['n'] += 1; bc[w] += 1
                big = 'L' if q['L'] > q['R'] else 'R'
                bc['big' + big] = bc.get('big' + big, 0) + 1
                bc[w + '_when' + big] = bc.get(w + '_when' + big, 0) + 1
    out['both'] = bc
    co = (D.fx < .12) | (D.fx > .85)
    out['zones'] = dict(n_co=int(co.sum()), g_co=int(D.goal[co].sum()), n_mi=int((~co).sum()), g_mi=int(D.goal[~co].sum()), post_in=int((D.by == 'post_in').sum()))
    late = 0
    for S, d in parts:
        for _, r in d[~d.open_at_tap].iterrows():
            late += any(any(q['a'] <= r.x <= q['b'] for q in S.gaps(*S.state(r.t - l / 1000)[:2])) for l in range(20, 201, 20))
    op, cl = D[D.open_at_tap], D[~D.open_at_tap]
    out['openclosed'] = dict(n_open=len(op), g_open=int(op.goal.sum()), n_cl=len(cl), g_cl=int(cl.goal.sum()), late=int(late))
    out['probes'] = probes(S0, D)
    out['learning'] = learning(parts[-1][1]) if len(parts) == 1 else None
    return out
