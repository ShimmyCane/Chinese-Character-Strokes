#!/usr/bin/env python3
"""The voice prototypes for index.html in this folder. Run in a folder outside the repo, with the models in m/
(sherpa-onnx releases on GitHub: tts-models kokoro-multi-lang-v1_1, -v1_0, vits-melo-tts-zh_en;
asr-models sense-voice zh-en, used to check each line). pip install sherpa-onnx soundfile numpy pypinyin.
Writes out/<voice>/<line>.wav; the page's MP3s are made from those with ffmpeg (64k mono)."""
import sherpa_onnx as so, soundfile as sf, numpy as np, os, json, time, sys
from pypinyin import lazy_pinyin, Style
LINES=['苹果。','长大。','请把书放在盒子下面。书应该在哪里？','爸爸在银行工作，他长得很高。','我比弟弟高，可是比姐姐矮。谁最高？','守株待兔。','尽管天气预报说会下雨，他们还是去爬山了。','非淡泊无以明志，非宁静无以致远。']
def kok(d):
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=d+'/model.onnx',voices=d+'/voices.bin',tokens=d+'/tokens.txt',data_dir=d+'/espeak-ng-data',dict_dir=d+'/dict',lexicon=d+'/lexicon-us-en.txt,'+d+'/lexicon-zh.txt'),num_threads=4),rule_fsts=f'{d}/phone-zh.fst,{d}/date-zh.fst,{d}/number-zh.fst'))
def melo(d):
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=so.OfflineTtsVitsModelConfig(model=d+'/model.onnx',lexicon=d+'/lexicon.txt',tokens=d+'/tokens.txt',dict_dir=d+'/dict'),num_threads=4),rule_fsts=f'{d}/phone.fst,{d}/date.fst,{d}/number.fst'))
S='m/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17'
asr=so.OfflineRecognizer.from_sense_voice(model=S+'/model.int8.onnx',tokens=S+'/tokens.txt',language='zh',use_itn=False,num_threads=4)
def hear(a,sr):
    st=asr.create_stream(); st.accept_waveform(sr,np.concatenate([np.zeros(sr//4),a,np.zeros(sr//4)]).astype('float32')); asr.decode_stream(st); return st.result.text
def py(s): return lazy_pinyin(''.join(c for c in s if '\u4e00'<=c<='\u9fff'),style=Style.TONE3,neutral_tone_with_five=True)
def dist(a,b):
    r=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        p,r[0]=r[0],i
        for j,y in enumerate(b,1): p,r[j]=r[j],min(r[j]+1,r[j-1]+1,p+(x!=y))
    return r[-1]
res={}
def run(name,tts,sid,speed):
    os.makedirs('out/'+name,exist_ok=True); err=tot=0; heard=[]; t=time.time()
    for i,l in enumerate(LINES):
        au=tts.generate(l,sid=sid,speed=speed); a=np.array(au.samples,dtype='float32')
        a=a*(0.89/max(1e-6,np.abs(a).max()))
        sf.write(f'out/{name}/{i+1}.wav',a,au.sample_rate)
        h=hear(a,au.sample_rate); heard.append(h); w=py(l); err+=min(len(w),dist(w,py(h))); tot+=len(w)
    res[name]={'err':err,'of':tot,'heard':heard,'secs':round(time.time()-t,1)}
    print(name,err,'/',tot,res[name]['secs'],flush=True)
k=kok('m/kokoro-multi-lang-v1_1')
for sid in [3,4,5,8,12,18,24,30,40,50,58,59,62,68,75,90,100]: run(f'k11-{sid}',k,sid,0.9)
k=kok('m/kokoro-multi-lang-v1_0')
for sid,n in [(47,'xiaoxiao'),(48,'xiaoyi'),(50,'yunxi'),(52,'yunyang')]: run('k10-'+n,k,sid,0.9)
run('melo',melo('m/vits-melo-tts-zh_en'),0,0.9)
json.dump({'lines':LINES,'res':res},open('res.json','w'),ensure_ascii=False,indent=1)
