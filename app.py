from pathlib import Path
import io, json, base64, csv, threading
import streamlit as st
from streamlit.components.v1 import declare_component
from PIL import Image, ImageOps
import numpy as np

ROOT = Path(__file__).resolve().parent
st.set_page_config(page_title='Polong — Kualitas biji kedelai', layout='wide')
st.markdown("""<style>header[data-testid="stHeader"]{display:none}
.stMain{overflow:hidden!important}.stMainBlockContainer{padding:0!important;max-width:none!important}
.stVerticalBlock{gap:0!important}iframe{height:100dvh!important;display:block;border:0}
[data-stale=true]{opacity:1!important}</style>""",unsafe_allow_html=True)
ui = declare_component('polong',path=str(ROOT/'ui'))

@st.cache_resource
def models():
    from core import restore, torch
    torch.set_num_threads(2)
    return threading.Lock(), {k:restore(ROOT,k) for k in ('CNN','ResNet18')}

def predict(request):
    if 'sample' in request:
        i=int(request['sample'])
        if not 0<=i<5: raise ValueError
        f=ROOT/f'sample_{i}.png'
    else:
        data=request['image']
        if len(data)>12000000: raise ValueError
        f=io.BytesIO(base64.b64decode(data,validate=True))
    with Image.open(f) as im:
        if im.format not in ('PNG','JPEG') or im.width*im.height>20000000: raise ValueError
        image=ImageOps.exif_transpose(im).convert('RGB')
    lock,nets=models()
    from core import explain
    result=[]
    with lock:
        for name,net in nets.items():
            p,cam=explain(net,image)
            buf=io.BytesIO()
            Image.fromarray((cam*255).astype('uint8')).save(buf,'PNG')
            result.append(dict(name=name,p=p.tolist(),cam=base64.b64encode(buf.getvalue()).decode()))
    return result

def asset(file):
    return 'data:image/png;base64,'+base64.b64encode((ROOT/file).read_bytes()).decode()

@st.cache_data
def content():
    return dict(scores=[[float(r["f1-score"]) for r in list(csv.DictReader((ROOT/(name+"_report.csv")).read_text().splitlines()))[:5]] for name in ("CNN","ResNet18")],samples=[asset(f'sample_{i}.png') for i in range(5)],
                metrics=list(csv.DictReader((ROOT/'hasil.csv').read_text().splitlines())),
                charts=[asset(k+'.png') for k in ('matriks','kurva','distribusi')])

ss=st.session_state
req=ui(**content(),answer=ss.get('answer'),key='studio',default=None)
if req and req.get('id')!=ss.get('answer',{}).get('id'):
    response={'id':req['id']}
    try:
        response['results']=predict(req)
    except (ValueError,KeyError,OSError,Image.DecompressionBombError):
        response['error']='Foto tidak terbaca. Coba JPG atau PNG lain hingga 8 MB dan 20 megapiksel.'
    except Exception:
        import traceback
        traceback.print_exc()
        response['error']='Model gagal dijalankan. Coba lagi atau periksa log Streamlit.'
    ss.answer=response
    st.rerun()
