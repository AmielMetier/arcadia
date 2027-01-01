"""Télécharge les scans de nature de Poly Haven (CC0) dans survival/models/brut/ph/ (hors du dépôt).
python tools/survie/scans.py [nom...]   sans nom : toute la liste. --poids : n'affiche que les tailles."""
import json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
ICI = os.path.dirname(os.path.abspath(__file__)); OU = os.path.join(ICI, '..', '..', 'survival', 'models', 'brut', 'ph')
# nom : finesse des images
LISTE = {
    # arbres
    'jacaranda_tree': '2k', 'island_tree_01': '2k', 'island_tree_02': '2k', 'island_tree_03': '2k', 'tree_small_02': '2k', 'fir_sapling_medium': '2k', 'quiver_tree_01': '2k', 'searsia_burchellii': '2k', 'searsia_lucida': '1k', 'dead_quiver_trunk': '1k', 'dead_tree_trunk': '1k', 'pachira_aquatica_01': '2k',
    # plantes
    'fern_02': '2k', 'anthurium_botany_01': '2k', 'calathea_orbifolia_01': '1k', 'shrub_01': '1k', 'shrub_02': '2k', 'shrub_03': '1k', 'shrub_04': '1k', 'nettle_plant': '1k', 'celandine_01': '1k', 'dandelion_01': '1k', 'flower_gazania': '1k', 'flower_ursinia': '1k', 'flower_empodium': '1k', 'periwinkle_plant': '1k', 'wild_rooibos_bush': '1k', 'weed_plant_02': '1k', 'grass_medium_01': '1k', 'grass_medium_02': '1k', 'grass_bermuda_01': '1k', 'moss_01': '1k', 'dry_branches_medium_01': '1k', 'root_cluster_01': '1k', 'tree_stump_01': '1k',
    # roches
    'boulder_01': '2k', 'namaqualand_boulder_02': '2k', 'namaqualand_boulder_03': '2k', 'namaqualand_boulder_04': '2k', 'namaqualand_boulder_05': '2k', 'rock_moss_set_01': '2k', 'rock_moss_set_02': '2k', 'rock_face_01': '2k', 'rock_face_02': '2k', 'stone_01': '1k', 'namaqualand_stones_01': '1k',
}
def lit(u, n=3):
    for i in range(n):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=90).read()
        except Exception as e:
            if i == n - 1: raise
def prend(k, f, poids):
    D = json.loads(lit('https://api.polyhaven.com/files/' + k)); d = D['gltf']; r = f if f in d else sorted(d)[0]; g = d[r]['gltf']; t = [(k + '.gltf', g['url'], g['size'])] + [(a, b['url'], b['size']) for a, b in g['include'].items()]; t += [(f'textures/{m}.png', D[m][r]['png']['url'], D[m][r]['png']['size']) for m in D if m.lower().endswith('alpha')]  # le .gltf oublie la transparence des feuilles
    s = sum(x[2] for x in t) / 1e6
    if not poids:
        for a, u, n in t:
            if '..' in a or os.path.isabs(a): continue
            p = os.path.join(OU, k, a); os.makedirs(os.path.dirname(p), exist_ok=True)
            if not (os.path.exists(p) and os.path.getsize(p) == n): open(p, 'wb').write(lit(u))
    return k, r, s
if __name__ == '__main__':
    A = [a for a in sys.argv[1:] if a[0] != '-']; P = '--poids' in sys.argv; tot = 0
    with ThreadPoolExecutor(6) as e:
        for f in [e.submit(prend, k, LISTE.get(k, '1k'), P) for k in (A or LISTE)]:
            try: k, r, s = f.result(); tot += s; print(f'{k:28s} {r} {s:7.1f} Mo', flush=True)
            except Exception as x: print('!', x, flush=True)
    print(f'total {tot:.0f} Mo')
