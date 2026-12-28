from pathlib import Path
import concurrent.futures, json, os, re, urllib.request, urllib.parse, time, hashlib
ROOT=Path("lookdev-preview")
ASSETS=ROOT/"assets"
ASSETS.mkdir(parents=True,exist_ok=True)
UA="AgoraRiminiLookdev/1.0 (https://github.com/AgoraRimini/agora-rimini-podcast; cinematic WebGL material tests)"
def get(url,timeout=45):
    if not url.startswith("https://"): raise ValueError(url)
    last=None
    for _ in range(3):
        try:
            req=urllib.request.Request(url,headers={"User-Agent":UA,"Accept":"*/*"})
            with urllib.request.urlopen(req,timeout=timeout) as f:return f.read()
        except Exception as e:last=e;time.sleep(1)
    raise RuntimeError(f"{url}: {last}")
def download(url,p,expected=None):
    if p.exists() and p.stat().st_size>100:return
    b=get(url);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    if expected and hashlib.md5(b).hexdigest()!=expected:raise RuntimeError("checksum mismatch: "+str(p))
def files(id):return json.loads(get("https://api.polyhaven.com/files/"+id))
defs={"paving":("cobblestone_floor_02","2k"),"plaster":("yellow_plaster","2k"),"wall":("plaster_stone_wall_01","2k"),"brick":("brick_wall_02","2k"),"stone":("coral_stone_wall","1k"),"roof":("clay_roof_tiles","1k"),"wood":("wood_floor","2k"),"agedwood":("worn_planks","1k"),"leather":("brown_leather","1k"),"carpet":("dirty_carpet","1k")}
def pick(d,key,size,formats=("jpg","png")):
    sub=d.get(key) or d.get(next((k for k in d if k.lower()==key.lower()),""))
    if not sub:return None
    size_key=size if size in sub else ("1k" if "1k" in sub else None)
    if size_key is None:return None
    for ext in formats:
        if ext in sub[size_key]:return sub[size_key][ext],ext
    return None
def texture(item):
    key,(asset,size)=item;d=files(asset);out={}
    for name,options in {"color":["Diffuse","diff"],"normal":["nor_gl","Normal_GL"],"arm":["arm"],"rough":["Rough"],"ao":["AO"],"height":["Displacement","disp"]}.items():
        if name in ("rough","ao") and "arm" in out:continue
        chosen=next((x for opt in options if (x:=pick(d,opt,size))),None)
        if not chosen:continue
        f,ext=chosen;path=ASSETS/"materials"/f"{key}-{name}.{ext}";download(f["url"],path,f.get("md5"));out[name]=str(path.relative_to(ROOT))
    if not all(name in out for name in ("color","normal")):raise RuntimeError(f"Missing color or normal map for {asset}: {list(d)}")
    if not ("arm" in out or "rough" in out):raise RuntimeError("Missing physical roughness map for "+asset)
    # Photographic height data for additional relief on all important surfaces.
    if "height" not in out:
        print("HEIGHT MAP UNAVAILABLE",key,flush=True)
    print("MATERIAL",key,asset,out,flush=True)
    return key,out
def hdr(asset="pretville_street",name="street"):
    d=files(asset);f=d["hdri"]["2k"]["hdr"];p=ASSETS/"lighting"/(name+".hdr");download(f["url"],p,f.get("md5"));return str(p.relative_to(ROOT))
def model(id,alias):
    d=files(id);f=d["gltf"]["1k"]["gltf"];p=ASSETS/"models"/alias/"model.gltf"
    download(f["url"],p,f.get("md5"))
    for rel,dep in (f.get("include") or {}).items():
        dest=(p.parent/rel).resolve()
        if p.parent.resolve() not in dest.parents:raise RuntimeError("unexpected path "+rel)
        download(dep["url"],dest,dep.get("md5"))
    # API dependency names may differ from GLTF references; fetch exact file using download URL if needed.
    doc=json.loads(p.read_bytes())
    for item in doc.get("buffers",[])+doc.get("images",[]):
        rel=item.get("uri")
        if not rel or rel.startswith("data:"):continue
        dep=(p.parent/urllib.parse.unquote(rel)).resolve()
        if p.parent.resolve() not in dep.parents:raise RuntimeError("unexpected glTF path")
        if not dep.exists():download(urllib.parse.urljoin(f["url"],rel),dep)
    return str(p.relative_to(ROOT))
def human():
    p=ASSETS/"models"/"human-jeans.glb"
    try:
        download("https://grab3d.com/dl/man-in-t-shirt-rigged/man-in-t-shirt-rigged.glb",p)
        if p.read_bytes()[:4]!=b"glTF":raise RuntimeError("human asset not glTF")
    except Exception as e:
        print("Alternative human unavailable",str(e),flush=True)
        p=ASSETS/"models"/"human.glb"
        download("https://www.innerscene.com/api/library/idle-standing-jordan-3d-person-animated-1721c58f/download",p)
        if p.read_bytes()[:4]!=b"glTF":raise RuntimeError("fallback human asset not glTF")
    return str(p.relative_to(ROOT))
def safe(key,fun):
    try:return (key,fun())
    except Exception as e:print("OPTIONAL FAILED",key,str(e),flush=True);return (key,None)
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    futures=[pool.submit(texture,x) for x in defs.items()]
    hf=pool.submit(hdr);skyf=pool.submit(hdr,"grasslands_sunset","sky");props=[pool.submit(safe,"plant",lambda:model("potted_plant_02","plant")),pool.submit(safe,"human",human)]
    for alias,asset in {"streetlamp":"street_lamp_01","walllamp":"street_lamp_02","door":"large_castle_door","terracotta":"potted_plant_01","cabinet":"WoodenTable_03","radio":"boombox","cassette":"cassette_player","bench":"painted_wooden_bench"}.items():
        props.append(pool.submit(safe,alias,lambda asset=asset,alias=alias:model(asset,alias)))
    maps=dict(f.result() for f in futures);lighting=hf.result();sky=skyf.result();models=dict(f.result() for f in props)
# Only images from the project's own published article, episode and song catalogues. No audio download.
from PIL import Image,ImageOps
def web_asset(src,dst):
    if not src:return False
    try:
        if src.startswith("/") and Path(src[1:]).is_file(): b=Path(src[1:]).read_bytes()
        else:b=get(urllib.parse.urljoin("https://agorariminipodcast.it/",src),20)
        import io
        im=Image.open(io.BytesIO(b)).convert("RGB")
        im=ImageOps.fit(im,(512,512),method=Image.Resampling.LANCZOS)
        p=ROOT/dst;p.parent.mkdir(parents=True,exist_ok=True);im.save(p,"JPEG",quality=86);return True
    except Exception as e:print("COVER UNAVAILABLE",str(e)[:160],flush=True);return False
def catalog_file(name):return json.loads(Path("data",name).read_text(encoding="utf-8"))
articles=[{"title":a["title"],"sub":a.get("subtitle",""),"author":a.get("author",""),"source":a.get("image")} for a in catalog_file("articles.json")[:12]]
episodes=[{"title":e["title"],"source":e.get("image")} for e in catalog_file("episodes.json")[:12]]
songs=[{"title":s["title"],"source":None} for s in catalog_file("content-catalog.json")["items"] if s["type"]=="song"]
try:
    tracks=json.loads(get("https://agora-editorial-api.paolo-rocchetti.workers.dev/v1/music",18))["tracks"]
    songs=[{"title":t["title"],"source":t.get("image")} for t in tracks[:15]]
except Exception as e:print("Music covers not available:",str(e)[:220],flush=True)
def make_cover(pair):
    kind,i,item=pair;dst=f"assets/covers/{kind}-{i}.jpg"
    return kind,i,dst if web_asset(item.get("source"),dst) else None
groups={"articles":articles,"episodes":episodes,"songs":songs}
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    for kind,i,dst in pool.map(make_cover,[(k,i,item) for k,items in groups.items() for i,item in enumerate(items)]):groups[kind][i]["image"]=dst
for items in groups.values():
    for item in items:item.pop("source",None)
manifest={"materials":maps,"hdri":lighting,"sky":sky,"models":models,"content":groups}
(ROOT/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding="utf-8")
print("MANIFEST",json.dumps({"materials":list(maps),"models":models,"covers":{k:sum(bool(v["image"]) for v in x) for k,x in groups.items()}},ensure_ascii=False),flush=True)
