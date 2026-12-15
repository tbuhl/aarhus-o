import requests, concurrent.futures, pathlib
def get(id):
    data=requests.get('https://api.polyhaven.com/files/'+id).json()
    for channel in (['hdri'] if 'sky' in id else ['Diffuse','nor_gl']):
        f='hdr' if channel=='hdri' else 'jpg'
        size='4k' if f=='hdr' else '2k' if id in ['asphalt_02','concrete_pavement_02','red_brick_03','weathered_planks','concrete_pavers_02'] else '1k'
        it=data[channel][size][f]
        dest=pathlib.Path('assets/'+id+'_'+channel+'.'+f)
        if dest.exists() and dest.stat().st_size==it['size']: continue
        r=requests.get(it['url'],timeout=60)
        r.raise_for_status()
        if len(r.content)!=it['size']:raise ValueError(id)
        dest.write_bytes(r.content)
        print(dest,len(r.content),flush=True)
with concurrent.futures.ThreadPoolExecutor(5) as pool:
    jobs=[pool.submit(get,i) for i in ['kloofendal_38d_partly_cloudy_puresky','asphalt_02','concrete_pavement_02','concrete_wall_004','grass_ground','weathered_planks','red_brick_03','brown_brick_02','concrete_pavers_02','trident_maple_bark','granular_concrete','gravel_concrete_03','concrete_pavement_03','granite_tile_02','brick_wall_09','concrete_wall_007']]
    for j in jobs:
        if j.exception():print(j.exception())

