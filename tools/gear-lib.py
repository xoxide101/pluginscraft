# Turns the NetBox device-type library (CC0) into what Gear reads: one small index to search,
# and one file per maker with each model's ports. Run in a python container on the server:
#   docker run --rm -v <library>:/lib:ro -v <pluginscraft>/data:/out -v <pluginscraft>/tools:/t python:3.12-alpine \
#     sh -c "pip -q install pyyaml && python /t/gear-lib.py /lib /out/gear-lib"
import json, os, re, sys
import yaml

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
safe = lambda s: re.sub(r'[^A-Za-z0-9._-]+', '_', s)
index, made, bad = [], 0, 0

def comps(d, key, extra=()):
    rows = []
    for c in d.get(key) or []:
        if not isinstance(c, dict) or not c.get('name'):
            continue
        r = [str(c['name']), str(c.get('type') or '')]
        for k in extra:
            r.append(c.get(k))
        rows.append(r)
    return rows

for kind in ('device-types', 'module-types'):
    base = os.path.join(src, kind)
    if not os.path.isdir(base):
        continue
    for maker in sorted(os.listdir(base)):
        mdir = os.path.join(base, maker)
        if not os.path.isdir(mdir):
            continue
        models = {}
        for f in sorted(os.listdir(mdir)):
            if not f.endswith(('.yaml', '.yml')):
                continue
            try:
                with open(os.path.join(mdir, f), encoding='utf-8') as fh:
                    d = yaml.safe_load(fh)
            except Exception:
                bad += 1
                continue
            if not isinstance(d, dict) or not d.get('model'):
                continue
            slug = str(d.get('slug') or safe(f.rsplit('.', 1)[0]).lower())
            m = {
                'make': str(d.get('manufacturer') or maker), 'model': str(d['model']), 'slug': slug,
                'kind': 'module' if kind == 'module-types' else 'device',
                'part': str(d.get('part_number') or ''), 'u': d.get('u_height', 1 if kind == 'device-types' else 0),
                'full': bool(d.get('is_full_depth', True)), 'airflow': str(d.get('airflow') or ''),
                'if': comps(d, 'interfaces', ('mgmt_only',)), 'con': comps(d, 'console-ports'),
                'pwr': comps(d, 'power-ports', ('maximum_draw',)), 'out': comps(d, 'power-outlets'),
                'fp': comps(d, 'front-ports'), 'rp': comps(d, 'rear-ports'),
                'mb': comps(d, 'module-bays', ('position',)), 'db': comps(d, 'device-bays'),
                'img': [bool(d.get('front_image')), bool(d.get('rear_image'))],
            }
            models[slug] = m
            index.append([m['make'], m['model'], slug, m['u'], m['kind'], safe(maker), len(m['if']), m['part']])
            made += 1
        if models:
            name = ('mod-' if kind == 'module-types' else '') + safe(maker) + '.json'
            with open(os.path.join(out, name), 'w', encoding='utf-8') as fh:
                json.dump(models, fh, separators=(',', ':'))

with open(os.path.join(out, 'index.json'), 'w', encoding='utf-8') as fh:
    json.dump({'source': 'NetBox device-type library (CC0)', 'count': made, 'models': index}, fh, separators=(',', ':'))
print(f'{made} models, {bad} unreadable, {len(set(r[0] for r in index))} makers')
