"""Offline public-text translation with pinned IndicTrans2 models (MIT).
A free Hugging Face account must accept the models' access conditions first.
No personal profiles, notes or audio are passed to this module.
"""
import hashlib
import json
import os
import re
from pathlib import Path

MODELS = {
    'en': ('ai4bharat/indictrans2-indic-en-dist-200M', 'd66a2122ad6d28184f3dc3797b652bd80ae3f65f'),
    'ml': ('ai4bharat/indictrans2-en-indic-dist-200M', '2cfd0a20057756d756bf3e53528f492afc52f91a'),
}
LANGUAGES={'en':'eng_Latn','ml':'mal_Mlym'}

def malayalam(text):
    return bool(re.search('[\u0d00-\u0d7f]',text))

def numbers(text):
    return sorted(re.findall(r'\d+(?:[.,]\d+)*',text))

def terminology_safe(source,translated,target):
    if target!='en':return True
    checks=[(('ഭിന്നശേഷി','വൈകല്യ'),('disab','differently abled','differently-abled')),
            (('വിധവ',),('widow',)),(('പെന്‍ഷ','പെൻഷ'),('pension',)),
            (('വയോജന','മുതിര്‍ന്ന'),('elder','older','senior','aged')),
            (('ട്രാന്‍സ്ജെന്‍ഡ','ട്രാൻസ്ജെൻഡ'),('transgender',))]
    return all(not any(term in source for term in originals) or any(term in translated.lower() for term in english) for originals,english in checks)

class Translator:
    def __init__(self,cache_path,enabled=True):
        self.path=Path(cache_path)
        self.cache=json.loads(self.path.read_text()) if self.path.exists() else {}
        self.enabled=enabled
        self.models={}

    def _load(self,target):
        if target in self.models:return self.models[target]
        if not os.environ.get('HF_TOKEN'):
            raise RuntimeError('IndicTrans2 model access is not configured; see docs/TRANSLATION.md')
        import torch
        from transformers import AutoModelForSeq2SeqLM,AutoTokenizer
        from IndicTransToolkit.processor import IndicProcessor
        torch.set_num_threads(2)
        model_id,revision=MODELS[target]
        # Model-specific code and weights are revision-pinned; never execute crawled code.
        tokenizer=AutoTokenizer.from_pretrained(model_id,revision=revision,trust_remote_code=True)
        model=AutoModelForSeq2SeqLM.from_pretrained(model_id,revision=revision,trust_remote_code=True,attn_implementation='eager')
        model.eval()
        self.models[target]=(tokenizer,model,IndicProcessor(inference=True))
        return self.models[target]

    def translate(self,text,target):
        if not text.strip():return ''
        model_id,revision=MODELS[target]
        key=hashlib.sha256((model_id+revision+text).encode()).hexdigest()
        if key in self.cache and terminology_safe(text,self.cache[key],target) and numbers(text)==numbers(self.cache[key]):return self.cache[key]
        if not self.enabled:raise RuntimeError('Translation model is not enabled')
        import torch
        tokenizer,model,processor=self._load(target)
        source='ml' if target=='en' else 'en'
        # Small, explicit chunks; never silently truncate a long official paragraph.
        sentences=re.split(r'(?<=[.!?।])\s+|\n+',text)
        chunks=[]
        for sentence in sentences:
            words=sentence.split()
            current=[]
            for word in words:
                if len(' '.join(current+[word]))>550 and current:
                    chunks.append(' '.join(current));current=[word]
                else:current.append(word)
            if current:chunks.append(' '.join(current))
        translated=[]
        for chunk in chunks:
            batch=processor.preprocess_batch([chunk],src_lang=LANGUAGES[source],tgt_lang=LANGUAGES[target])
            tokens=tokenizer(batch,return_tensors='pt',truncation=False,padding='longest',return_attention_mask=True)
            if tokens['input_ids'].shape[1]>450:raise RuntimeError('Translation segment exceeds token limit')
            with torch.inference_mode():
                output=model.generate(**tokens,max_length=512,num_beams=5,num_return_sequences=1,use_cache=True)
            if output.shape[1]>=512:raise RuntimeError('Translation reached the length limit')
            decoded=tokenizer.batch_decode(output,skip_special_tokens=True,clean_up_tokenization_spaces=True)
            result=processor.postprocess_batch(decoded,lang=LANGUAGES[target])[0].strip()
            if not result or numbers(chunk)!=numbers(result) or not terminology_safe(chunk,result,target):
                raise RuntimeError('Translation failed numeric or terminology checks')
            if target=='en' and malayalam(result):raise RuntimeError('English translation contains untranslated text')
            if target=='ml' and re.search('[A-Za-z]{3}',chunk) and not malayalam(result):
                raise RuntimeError('Malayalam translation is missing')
            translated.append(result)
        result='\n'.join(translated)
        self.cache[key]=result
        self.save()
        return result

    def bilingual(self,text,authored=None):
        source='ml' if malayalam(text) else 'en'
        target='en' if source=='ml' else 'ml'
        result={source:text}
        method={source:'original'}
        if authored:
            result[target]=authored
            method[target]='authored'
        else:
            result[target]=self.translate(text,target)
            method[target]='machine'
        return result,method

    def save(self):
        self.path.parent.mkdir(parents=True,exist_ok=True)
        tmp=self.path.with_suffix('.tmp')
        tmp.write_text(json.dumps(self.cache,ensure_ascii=False))
        tmp.replace(self.path)
