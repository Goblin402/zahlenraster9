"""Erzeugt den Stuermer-Bericht (eine HTML-Datei, fuers Handy gebaut)."""
import base64, io, math, sys, json, datetime
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import labana, labstats

BG = '#0b1016'; FG = '#e8edf2'; MU = '#8b95a1'; GRN = '#5FC24F'; RED = '#ff6b6b'; BLU = '#5aa9ff'; YEL = '#ffcf66'; GRID = '#ffffff18'
plt.rcParams.update({'figure.facecolor': BG, 'axes.facecolor': BG, 'axes.edgecolor': '#ffffff30', 'axes.labelcolor': MU,
                     'xtick.color': MU, 'ytick.color': MU, 'text.color': FG, 'font.size': 12.5, 'axes.grid': True,
                     'grid.color': GRID, 'axes.spines.top': False, 'axes.spines.right': False, 'font.family': 'DejaVu Sans'})


def fig2b64(fig):
    buf = io.BytesIO()
    fig.savefig(buf, format='png', dpi=170, bbox_inches='tight')
    plt.close(fig)
    return base64.b64encode(buf.getvalue()).decode()


def pct(x, d=0):
    return '–' if x is None or (isinstance(x, float) and math.isnan(x)) else f"{x * 100:.{d}f} %".replace('.', ',')


def num(x, d=1):
    return '–' if x is None else f"{x:.{d}f}".replace('.', ',')


# ------------------------------------------------------------------ Grafiken
def chart_lag(A):
    ls = A['lag']
    fig, ax = plt.subplots(figsize=(4.8, 3.0))
    ax.plot(ls.lag, ls.open * 100, color=GRN, lw=2.2, label='Ziel lag in einer freien Lücke')
    ax.plot(ls.lag, ls.largest * 100, color=BLU, lw=1.8, label='Ziel lag in der größten Lücke')
    pk = A['lag_peak']
    ax.axvline(pk, color=YEL, lw=1, ls='--')
    ax.text(pk + 8, ax.get_ylim()[1] * 0.97, f'{pk} ms', color=YEL, va='top', fontsize=10)
    ax.set_xlabel('So viele Millisekunden vor dem Tippen war das Bild')
    ax.set_ylabel('Anteil deiner Schüsse')
    ax.legend(frameon=False, fontsize=10, loc='lower right')
    return fig2b64(fig)


def chart_logit(A):
    L = A['logit']
    b, se = L['beta'], L['se']
    names = ['Breite', 'geht gerade auf', 'Ecke links', 'Ecke rechts', 'weiter Seitweg']
    fig, ax = plt.subplots(figsize=(4.8, 3.0))
    y = np.arange(len(b))[::-1]
    col = [GRN if (bb - 1.96 * s) > 0 else (RED if (bb + 1.96 * s) < 0 else MU) for bb, s in zip(b, se)]
    ax.barh(y, b, color=col, height=0.55)
    ax.errorbar(b, y, xerr=1.96 * np.nan_to_num(se), fmt='none', ecolor='#ffffff90', capsize=3, lw=1)
    ax.set_yticks(y); ax.set_yticklabels(names)
    ax.axvline(0, color='#ffffff60', lw=1)
    ax.set_xlabel('← meidest du   ·   zieht dich an →')
    return fig2b64(fig)


def chart_shotmap(S, D):
    G = S.G
    fig, ax = plt.subplots(figsize=(4.8, 2.7))
    bins = np.linspace(0, 1, 23)
    gl = D[D.goal].fx; sv = D[~D.goal].fx
    ax.hist([gl, sv], bins=bins, stacked=True, color=[GRN, RED], label=['Tor', 'gehalten'], rwidth=0.92)
    ax.set_xlim(0, 1)
    ax.set_xticks([0, 0.5, 1]); ax.set_xticklabels(['links', 'Mitte', 'rechts'])
    ax.set_ylabel('Schüsse')
    ax.legend(frameon=False, fontsize=9)
    return fig2b64(fig)


def chart_timing(D):
    fig, ax = plt.subplots(figsize=(4.8, 2.6))
    tr = np.clip(D.t_ready.values, 0, 8)
    bins = np.arange(0, 8.01, 0.2)
    ax.hist([tr[D.goal.values], tr[~D.goal.values]], bins=bins, stacked=True, color=[GRN, RED], rwidth=0.9, label=['Tor', 'gehalten'])
    ax.set_xlabel('Sekunden ab „Ball liegt bereit“ bis zum Tippen')
    ax.set_ylabel('Schüsse')
    ax.legend(frameon=False, fontsize=9)
    return fig2b64(fig)


def chart_bars(labels, vals, colors=None, xlabel='', fmt=lambda v: f'{v:.0f}', figsize=(4.8, 2.6), xmax=None):
    fig, ax = plt.subplots(figsize=figsize)
    y = np.arange(len(vals))[::-1]
    ax.barh(y, vals, color=colors or GRN, height=0.6)
    for yy, v in zip(y, vals):
        ax.text(v, yy, ' ' + fmt(v), va='center', fontsize=11.5, color=FG)
    ax.set_yticks(y); ax.set_yticklabels(labels)
    ax.set_xlabel(xlabel)
    if xmax: ax.set_xlim(0, xmax)
    ax.grid(axis='y', visible=False)
    return fig2b64(fig)


def html_bars(items, color, unit='', maxv=None):
    """Lesbare Balken direkt in HTML: [(Beschriftung, Wert, Farbe optional)]"""
    mx = maxv or max([v for _, v, *_ in items] + [1e-9])
    out = []
    for it in items:
        lab, v = it[0], it[1]
        col = it[2] if len(it) > 2 else color
        out.append(f"<div class='hb'><div class='hl'><span>{lab}</span><b>{v:.0f}{unit}</b></div><div class='ht'><i style='width:{max(2, v / mx * 100):.1f}%;background:{col}'></i></div></div>")
    return ''.join(out)


def rules_html(A, you_rate):
    ra = A['rules_all']; ry = A.get('rules_you', {})
    keys = [k for k in labstats.RULES if ra.get(k) and ra[k][0] is not None]
    keys.sort(key=lambda k: -ra[k][0])
    items = [(labstats.RULES[k], ra[k][0] * 100, BLU) for k in keys]
    items.append(('Du (ohne Streuung)', A['chance']['pred_goal'] * 100, YEL))
    return html_bars(items, BLU, ' %', maxv=100) + "<p class='mu'>Blau: Trefferquote der Regel über alle Momente, in denen der Ball bereit lag.</p>"


def chart_rules(A, you_rate):
    ra = A['rules_all']
    keys = [k for k in labstats.RULES if ra.get(k) and ra[k][0] is not None]
    keys.sort(key=lambda k: ra[k][0])
    labels = [labstats.RULES[k] for k in keys] + ['Deine echte Quote']
    vals = [ra[k][0] * 100 for k in keys] + [you_rate * 100]
    cols = [BLU] * len(keys) + [YEL]
    return chart_bars(labels, vals, cols, 'Trefferquote in %', fmt=lambda v: f'{v:.0f} %', figsize=(4.8, 3.4), xmax=max(vals) * 1.22)


def chart_learning(A):
    lg = A['learning']
    fig, ax = plt.subplots(figsize=(4.8, 2.5))
    x = (lg.index.values + 0.5) * 5
    ax.plot(x, lg.rate * 100, color=GRN, marker='o', lw=2)
    for xx, r, n in zip(x, lg.rate, lg.n):
        ax.text(xx, r * 100 + 2, f'{n}', ha='center', fontsize=8.5, color=MU)
    ax.set_xlabel('Minute der Session (Zahl = Schüsse im Abschnitt)')
    ax.set_ylabel('Trefferquote %')
    ax.set_ylim(0, 100)
    return fig2b64(fig)


# ------------------------------------------------------------------ Texte
def setup_txt(ss):
    d = {'learn': 'Lernender Torwart', 'robot': 'Trainierter Torwart', 'rhythm': 'Rhythmus-Duell'}; p = {.1: 'Auflage ganz links', .3: 'Auflage links ¾', .7: 'Auflage rechts ¾', .9: 'Auflage ganz rechts'}
    a = sorted({d[s.meta['defense']] for s in ss if s.meta.get('defense') in d} | {p[s.meta['startpos']] for s in ss if s.meta.get('startpos') in p})
    if any((s.set.get('speeds') or {}).get('real') for s in ss):
        a.append('Echtes Balltempo')
    return ' · '.join(a) + ' · ' if a else ''


def insights(A):
    b, c, D = A['basics'], A['chance'], A['D']
    out = []
    n = b['n']
    if n < 80:
        lo, hi = labstats.wilson(b['goals'], n)
        out.append(f"<b>Erster Eindruck, noch kein Profil:</b> Mit {n} Schüssen liegt deine wahre Quote irgendwo zwischen {pct(lo)} und {pct(hi)}. Reaktionszeit, Vorlieben und Muster zeige ich erst ab etwa 80 Schüssen, sicher wird es ab 150.")
    oc = A['openclosed']
    if oc['n_open'] and oc['n_cl']:
        out.append(f"Lag dein Ziel beim Tippen in einer offenen Lücke, trafst du <b>{oc['g_open']} von {oc['n_open']}</b>. Stand schon eine Puppe davor, <b>{oc['g_cl']} von {oc['n_cl']}</b>. "
                   f"{oc['late']} dieser {oc['n_cl']} zugestellten Ziele waren höchstens 0,2 s vorher noch offen.")
    # Blick / Reaktion
    if A['lag_ok']:
        out.append(f"Du zielst nach einem Bild, das grob <b>0,1 bis 0,2 s alt</b> ist (Gipfel bei {A['lag_peak']} ms, aber flach). Das ist schnell, vermutlich ahnst du einen Teil der Bewegungen voraus.")
    elif n >= 80 and A['lag_contrast'] < 0.04:
        out.append("Deine Zielwahl hängt <b>kaum</b> mit der aktuellen Lage der Puppen zusammen – du entscheidest eher vorher, wohin es geht.")
    # Treiber
    if 'logit' in A:
        L = A['logit']; z = dict(zip(labstats.FEAT, L['z'])); bb = dict(zip(labstats.FEAT, L['beta']))
        sig = [(k, bb[k]) for k in labstats.FEAT if abs(z[k]) > 2]
        if sig:
            parts = []
            keys = [k for k, _ in sorted(sig, key=lambda kv: -abs(z[kv[0]]))]
            cl, cr = bb['Ecke links'], bb['Ecke rechts']
            both = ('Ecke links' in keys and 'Ecke rechts' in keys and cl > 0 and cr > 0)
            for k in keys:
                v = bb[k]
                if k.startswith('Breite'):
                    parts.append("große Lücken" if v > 0 else "kleine Lücken (!)")
                elif k.startswith('Aufgehen'):
                    parts.append("Lücken, die gerade aufgehen" if v > 0 else "Lücken, die gerade zugehen (!)")
                elif k in ('Ecke links', 'Ecke rechts'):
                    if both:
                        if k == keys[[i for i, kk in enumerate(keys) if kk.startswith('Ecke')][0]]:
                            parts.append("die Ecken statt der Mitte" + (" (links noch lieber)" if cl > cr + 0.5 else (" (rechts noch lieber)" if cr > cl + 0.5 else "")))
                    else:
                        side = 'linke' if k == 'Ecke links' else 'rechte'
                        parts.append(f"die {side} Ecke" if v > 0 else f"weg von der {side}n Ecke")
                elif k.startswith('Seitweg'):
                    parts.append("kurze Wege für den Ball" if v < 0 else "weite Wege für den Ball")
            out.append("Am stärksten reagierst du auf: " + ', '.join(parts) + '.')
    if n < 80:
        return out
    zo = A['zones']
    if zo['n_co'] >= 20 and zo['n_mi'] >= 20:
        out.append(f"In die Ecken triffst du <b>{pct(zo['g_co'] / zo['n_co'])}</b> ({zo['n_co']} Schüsse), dazwischen nur <b>{pct(zo['g_mi'] / zo['n_mi'])}</b> ({zo['n_mi']} Schüsse).")
    if zo['post_in'] > 0.1 * b['goals'] and not A['S'].G.get('real'):
        out.append(f"<b>{zo['post_in']} deiner {b['goals']} Tore</b> gingen über den Pfosten rein. Das löst im Spiel eine Zufallsregel bei Schüssen ganz außen aus. Unterm Strich verzerrt sie wenig: Ohne sie und ohne Streuung wären {pct(c['pred_goal'])} drin gewesen statt {pct(b['rate'])}.")
    bo = A['both']
    if bo['n'] >= 15 and max(bo['L'], bo['R']) > 0.7 * bo['n']:
        w = 'R' if bo['R'] > bo['L'] else 'L'; ot = 'L' if w == 'R' else 'R'; nm = {'L': 'linke', 'R': 'rechte'}
        out.append(f"Waren beide Ecken offen, nahmst du <b>{bo[w]} von {bo['n']}</b> Mal die {nm[w]}. Sogar wenn die {nm[ot]} größer war, noch {bo.get(w + '_when' + ot, 0)} von {bo.get('big' + ot, 0)} Mal.")
    # Zielwahl-Gewinn
    if c['aim_gain'] > 0.03:
        out.append(f"Deine Zielwahl bringt dir <b>+{c['aim_gain'] * 100:.0f} Prozentpunkte</b> gegenüber blindem Zielen im selben Moment.")
    elif c['aim_gain'] < -0.03:
        out.append(f"Achtung: Blind gezielt hättest du im selben Moment <b>{-c['aim_gain'] * 100:.0f} Prozentpunkte mehr</b> getroffen – du wählst oft Stellen, die beim Ankommen zu sind.")
    # Fallen
    tr = A['traps']
    for key, txt in (('cross', 'Wechseln (Torwart und Verteidiger kreuzen)'), ('switch', 'reinfahrenden Verteidigern')):
        t = tr[key]
        if t['rate'] is not None and t['rate_other'] is not None and t['n'] >= 15 and t['p'] is not None and t['p'] < 0.1 and t['rate'] < t['rate_other']:
            out.append(f"Bei {txt} triffst du nur <b>{pct(t['rate'])}</b> statt {pct(t['rate_other'])} – da fällst du messbar rein ({t['n']} Schüsse).")
    # Regeln
    ra = A['rules_all']
    best = max((k for k in ra if ra[k][0] is not None), key=lambda k: ra[k][0])
    if ra[best][0] > c['pred_goal'] + 0.03:
        out.append(f"Die einfache Regel „<b>{labstats.RULES[best]}</b>“ käme auf {pct(ra[best][0])}, du ohne Streuung auf {pct(c['pred_goal'])}.")
    else:
        out.append(f"Keine der einfachen Regeln ist klar besser als du: Die beste („{labstats.RULES[best]}“) käme auf {pct(ra[best][0])}, du ohne Streuung auf <b>{pct(c['pred_goal'])}</b>.")
    # Seiten
    s = A['sides']['share']
    top = max(s, key=s.get)
    if s[top] > 0.45:
        out.append(f"Du schießt <b>{pct(s[top])}</b> deiner Bälle {top if top!='Mitte' else 'in die Mitte'} – ein Torwart, der das weiß, stellt sich darauf ein.")
    return out


def ct_html(ct):
    rows = ''.join(f"<tr><td>{i}</td>" + ''.join(f"<td>{int(ct.loc[i, c]) if c in ct.columns else 0}</td>" for c in ['links', 'Mitte', 'rechts']) + "</tr>" for i in ct.index)
    return "<table><tr><th>Zeitpunkt</th><th>links</th><th>Mitte</th><th>rechts</th></tr>" + rows + "</table>"


# ------------------------------------------------------------------ HTML
CSS = """
*{box-sizing:border-box}body{margin:0;background:#070a0e;color:#e8edf2;font-family:-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;line-height:1.5}
.w{max-width:720px;margin:0 auto;padding:22px 16px 60px}
h1{font-size:27px;margin:8px 0 2px}h2{font-size:19px;margin:30px 0 6px}
.sub{color:#8b95a1;font-size:14px;margin:0 0 16px}
.kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0}
.kpi div{background:#ffffff0b;border:1px solid #ffffff14;border-radius:14px;padding:10px 6px;text-align:center}
.kpi b{display:block;font-size:22px}.kpi span{font-size:11.5px;color:#8b95a1}
.card{background:linear-gradient(180deg,#ffffff0c,#ffffff06);border:1px solid #ffffff14;border-radius:18px;padding:14px 14px 10px;margin:10px 0}
.card p{margin:6px 0 10px;font-size:14.5px}.card img{width:100%;display:block;border-radius:10px}
.ins{list-style:none;padding:0;margin:0}.ins li{padding:10px 12px;margin:8px 0;border-radius:14px;background:#5FC24F14;border:1px solid #5FC24F33;font-size:14.5px}
.mu{color:#8b95a1;font-size:13px}table{width:100%;border-collapse:collapse;font-size:13.5px}td,th{padding:6px 4px;border-bottom:1px solid #ffffff12;text-align:left}
th{color:#8b95a1;font-weight:600}.hb{margin:9px 0}.hl{display:flex;justify-content:space-between;gap:10px;font-size:14px}.hl b{font-variant-numeric:tabular-nums}
.ht{height:9px;border-radius:5px;background:#ffffff10;margin-top:4px;overflow:hidden}.ht i{display:block;height:100%;border-radius:5px}
.tag{display:inline-block;padding:2px 8px;border-radius:99px;background:#ffcf6622;color:#ffcf66;font-size:12px}
"""


def build(sessions, title='Stürmer-Bericht', sample_note=None):
    S = sessions[0]
    A = labstats.analyze_multi(sessions)
    D, b, c = A['D'], A['basics'], A['chance']
    # Datenqualitaet: Nachbildung der echten Ausgaenge
    m = D[(~D.by.isin(['post', 'read', 'post_in'])) & (D.force_post == 0)]
    nfr = sum(len(x.t) for x in sessions)
    act = m.by.map({'open': 'tor', 'goalie': 'gk', 'def': 'def'})
    replay_acc = float((m.pred == act).mean()) if len(m) else None
    when = datetime.datetime.fromisoformat(S.meta['start'].replace('Z', '+00:00'))
    try:
        from zoneinfo import ZoneInfo
        when = when.astimezone(ZoneInfo(S.meta.get('tz') or 'Europe/Berlin'))
    except Exception:
        when = when.astimezone()
    h = []
    when_txt = f"{when:%d.%m.%Y, %H:%M}" if len(sessions) == 1 else f"{len(sessions)} Sessions ab {when:%d.%m.%Y}"
    h.append(f"<h1>{title}</h1><p class='sub'>{when_txt} · {setup_txt(sessions)}{b['difficulty'].capitalize()} · {num(b['play_min'], 0)} min gespielt · {b['n']} Schüsse</p>")
    if sample_note:
        h.append(f"<p><span class='tag'>Hinweis</span> <span class='mu'>{sample_note}</span></p>")
    h.append(f"<div class='kpi'><div><b>{pct(b['rate'])}</b><span>Trefferquote</span></div><div><b>{b['goals']}</b><span>Tore</span></div>"
             f"<div><b>{num(b['tready_med'])} s</b><span>Zeit bis Schuss (Median)</span></div>"
             f"<div><b>{b['save_gk'] + b['save_read'] + b['save_post']}</b><span>Torwart hält</span></div><div><b>{b['save_def']}</b><span>Zweierreihe hält</span></div>"
             f"<div><b>{b['timeouts']}</b><span>Zeit abgelaufen</span></div></div>")
    h.append("<h2>Das Wichtigste</h2><ul class='ins'>" + ''.join(f'<li>{x}</li>' for x in insights(A)) + '</ul>')

    if b['n'] >= 80:
        h.append("<h2>Dein Blick: wie alt ist das Bild, nach dem du zielst?</h2><div class='card'>"
                 "<p>Für jede mögliche Verzögerung prüfe ich, ob dein Zielpunkt in einer Lücke lag, die <i>damals</i> offen war. "
                 "Der Gipfel zeigt, mit welchem Bild in deinem Kopf du tatsächlich zielst – Wahrnehmung, Entscheidung und Fingerweg zusammen.</p>"
                 f"<img src='data:image/png;base64,{chart_lag(A)}'>"
                 f"<p class='mu'>Ohne Bezug zur Lage wäre die Linie flach. Unterschied Gipfel zu Mittelwert: {num(A['lag_contrast'] * 100)} Prozentpunkte.</p></div>")

    if 'logit' in A:
        L = A['logit']
        h.append("<h2>Worauf du reagierst</h2><div class='card'>"
                 f"<p>Ein Auswahlmodell vergleicht bei jedem Schuss alle Lücken, die du (vor ~{A['logit_lag']} ms) sehen konntest, und lernt, was deine Wahl erklärt. "
                 "Grün = zieht dich messbar an, Rot = meidest du, Grau = kein sicherer Effekt. Die Striche zeigen die 95-%-Unsicherheit.</p>"
                 f"<img src='data:image/png;base64,{chart_logit(A)}'>"
                 f"<p class='mu'>Das Modell sagt deine Lücke in {pct(A.get('logit_cv'))} der Fälle richtig vorher (getestet an Schüssen, die es nicht kannte); Zufall wäre {pct(L['chance'])}.</p></div>")

    h.append("<h2>Wohin du schießt</h2><div class='card'><p class='mu'>Links und rechts wie auf deiner Schussleiste.</p>"
             f"<img src='data:image/png;base64,{chart_shotmap(S, D)}'>"
             f"<p>Beim Tippen lag dein Ziel in {pct(D.open_at_tap.mean())} der Fälle in einer offenen Lücke, in {pct(D.chose_largest.mean())} in der größten. "
             f"Reserve bis zur nächsten Berührung im Mittel: {num(D[D.open_at_tap].edge_dist.mean() / (S.G.get('unitsPerMm') or 220 / 205))} mm.</p></div>")

    t = A['timing']
    h.append("<h2>Dein Timing</h2><div class='card'>"
             f"<img src='data:image/png;base64,{chart_timing(D)}'>"
             f"<p>Die Hälfte deiner Schüsse kommt zwischen {num(t['q'][1])} und {num(t['q'][3])} s. "
             + ("Dein Rhythmus ist <b>sehr gleichmäßig</b> – das ist für einen Torwart lesbar. " if t['cv'] and t['cv'] < 0.25 else "")
             + (f"Zeitpunkt und Ecke hängen zusammen (p = {num(t['p'], 3)}) – wann du schießt, verrät, wohin." if t['p'] is not None and t['p'] < 0.05 else "Zeitpunkt und Ecke hängen nicht erkennbar zusammen.")
             + "</p>" + ct_html(t['ct']) + "</div>")

    s = A['sides']; pr = A['pred']
    h.append("<h2>Seiten, Muster, Vorhersagbarkeit</h2><div class='card'><table><tr><th></th><th>links</th><th>Mitte</th><th>rechts</th></tr>"
             f"<tr><td>Anteil</td><td>{pct(s['share']['links'])}</td><td>{pct(s['share']['Mitte'])}</td><td>{pct(s['share']['rechts'])}</td></tr></table>"
             f"<p>Gleiche Seite wie beim Schuss davor: nach einem Tor {pct(s['rep_after_goal'])}, nach einer Parade {pct(s['rep_after_save'])} (Zufall bei deiner Verteilung: {pct(s['rep_chance'])}).</p>"
             + (f"<p>Ein Torwart, der deine letzte Seite, dein Ergebnis, deinen Zeitpunkt und die Puppenlage kennt, hätte deine Seite in <b>{pct(pr['acc'])}</b> der Fälle richtig geraten (blind raten: 33 %).</p>" if pr else '')
             + "</div>")

    cs = A['causes']
    if len(cs):
        h.append("<h2>Warum gehalten wurde</h2><div class='card'>"
                 + html_bars([(k, float(v)) for k, v in cs.items()], RED) +
                 "<p class='mu'>„Schon zu“ heißt: die Puppe stand beim Tippen bereits vor deinem Ziel. Die anderen Gründe entstehen in den ~0,3 s, die der Ball unterwegs ist.</p></div>")

    tr = A['traps']
    rows = ''
    for key, txt in (('cross', 'Wechsel (Torwart und Verteidiger kreuzen)'), ('switch', 'Verteidiger fährt von außen rein'), ('incoming', 'Verteidiger draußen, aber auf dem Weg zu deinem Ziel')):
        v = tr[key]
        rows += f"<tr><td>{txt}</td><td>{v['n']}</td><td>{pct(v['rate'])}</td><td>{pct(v['rate_other'])}</td><td>{num(v['p'], 3) if v['p'] is not None else '–'}</td></tr>"
    h.append("<h2>Fällst du darauf rein?</h2><div class='card'><table><tr><th>Situation beim Schuss</th><th>Schüsse</th><th>Quote</th><th>sonst</th><th>p</th></tr>"
             + rows + "</table><p class='mu'>p unter 0,05 heißt: der Unterschied ist sehr wahrscheinlich kein Zufall.</p></div>")

    h.append("<h2>Was gegen diese Verteidigung funktioniert</h2><div class='card'>"
             "<p>Ich habe alle Momente nachgespielt, in denen der Ball bereit lag, und für einfache Regeln geprüft, ob der Schuss reingegangen wäre – mit " + (f"deiner Reaktionszeit ({A['lag_peak']} ms)" if A['lag_ok'] else 'angenommenen 250 ms Reaktionszeit') + ".</p>"
             + rules_html(A, b['rate']) + "</div>")

    if A.get('probes'):
        p = A['probes']
        h.append("<h2>Köder-Lücken</h2><div class='card'>"
                 f"<p>Bei {p['n']} Schüssen war gerade eine Köder-Lücke offen. Du hast {pct(p['hit'])} davon in die geköderte Lücke geschossen – erwartet wären {pct(p['expected'])}. "
                 + ("Du achtest also auf genau so eine Lücke." if p['lift'] > 0.08 else "Ein deutlicher Köder-Effekt ist (noch) nicht zu sehen.") + "</p></div>")

    if A.get('learning') is not None and len(A['learning']) > 1:
        h.append("<h2>Verlauf über die Session</h2><div class='card'>"
                 f"<img src='data:image/png;base64,{chart_learning(A)}'></div>")

    h.append("<h2>Wie das gemessen wurde</h2><div class='card'><p class='mu'>"
             f"{nfr} Bilder aufgezeichnet{' in ' + str(len(sessions)) + ' Sessions' if len(sessions) > 1 else ''}. Die Nachbildung der Spielphysik trifft die echten Ausgänge zu {pct(replay_acc, 1)} – damit lassen sich auch Schüsse bewerten, die du nicht abgegeben hast. "
             f"{'Echte Leonhart-Maße: Tor 205, Ball 35, Fuß 22 mm. ' if S.G.get('real') else 'Alte Spielmaße mit Pfostenregel und Lese-Parade. '} Effektive Reaktionszeit = Gipfel der Bild-Alter-Kurve.</p></div>")
    html = f"<!DOCTYPE html><html lang='de'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>{title}</title><style>{CSS}</style></head><body><div class='w'>{''.join(h)}</div></body></html>"
    return html, A


if __name__ == '__main__':
    paths, out = sys.argv[1].split(','), sys.argv[2]
    note = sys.argv[3] if len(sys.argv) > 3 else None
    ss = []
    for p in paths:
        ss += labana.load(p)
    html, A = build(ss, sample_note=note)
    open(out, 'w').write(html)
    print('ok', out, len(html))
