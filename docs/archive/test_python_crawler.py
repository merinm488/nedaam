import sys,unittest,copy,tempfile,json
from unittest.mock import patch
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/crawler'))
from adapters import discover,document_text,identifier
from translate import terminology_safe,numbers,Translator
from crawl import build_record,digest
from network import Client,SourceBlocked

class CrawlerTests(unittest.TestCase):
 def test_aspnet_form_is_not_deleted(self):
  self.assertIn('A genuine benefit',document_text(b'<html><body><form><div id="content-page">A genuine benefit</div><input value="secret"></form></body></html>','text/html'))
 def test_navigation_and_script_are_not_content(self):
  result=document_text(b'<main><script>alert(1)</script><nav>Menu</nav><p>Scholarship criteria</p></main>','text/html')
  self.assertEqual(result,'Scholarship criteria')
 def test_directory_is_not_a_scheme(self):
  self.assertEqual(discover({'adapter':'directory'},b'<a href="/certificate">Birth certificate</a>','https://dashboard.kerala.gov.in/e-services/'),[])
 def test_stable_id_ignores_description_changes(self):
  self.assertEqual(identifier('suneethi','same-title'),identifier('suneethi','same-title'))
 def test_translation_terminology_guard(self):
  self.assertFalse(terminology_safe('ഭിന്നശേഷിയുള്ള വിദ്യാർത്ഥികൾ','Students from different backgrounds','en'))
  self.assertTrue(terminology_safe('ഭിന്നശേഷിയുള്ള വിദ്യാർത്ഥികൾ','Students with disabilities','en'))
  self.assertEqual(numbers('₹ 1000 for 10 months'),['10','1000'])
 def test_no_translation_mode_needs_no_models_or_token(self):
  with tempfile.TemporaryDirectory() as directory, patch.dict(sys.modules,{'torch':None,'transformers':None,'IndicTransToolkit':None}):
   translator=Translator(Path(directory)/'cache.json',enabled=False)
   text,methods=translator.bilingual('ഔദ്യോഗിക വിവരണം','Official description')
   self.assertEqual(text['en'],'Official description')
   self.assertEqual(methods['en'],'authored')
   with self.assertRaisesRegex(RuntimeError,'not enabled'):
    translator.bilingual('പുതിയ വിവരണം')
 def test_unchanged_bilingual_record_refreshes_without_translation(self):
  root=Path(__file__).resolve().parents[1]
  previous=json.loads((root/'api/catalogue.json').read_text())['schemes'][0]
  candidate={'id':previous['id'],'title':previous['title']['ml'],'text':previous['sourceText']['ml']}
  self.assertEqual(digest(candidate['text']),previous['sourceHash'])
  class NoTranslation:
   def bilingual(self,*args):raise AssertionError('Unchanged content must not need a translator')
  updated=build_record(candidate,{},NoTranslation(),{},previous,'2026-12-01T00:00:00Z')
  self.assertEqual(updated['title'],previous['title'])
  self.assertEqual(updated['lastCheckedAt'],'2026-12-01T00:00:00Z')
  self.assertNotEqual(previous['lastCheckedAt'],updated['lastCheckedAt'])
 def test_changed_untranslated_text_cannot_overwrite_previous_record(self):
  root=Path(__file__).resolve().parents[1]
  previous=json.loads((root/'api/catalogue.json').read_text())['schemes'][0]
  before=copy.deepcopy(previous)
  candidate={'id':previous['id'],'title':previous['title']['ml'],'text':'പുതുക്കിയ ഔദ്യോഗിക വിവരണം'}
  with tempfile.TemporaryDirectory() as directory:
   translator=Translator(Path(directory)/'cache.json',enabled=False)
   with self.assertRaisesRegex(RuntimeError,'not enabled'):
    build_record(candidate,{},translator,{},previous,'2026-12-01T00:00:00Z')
  self.assertEqual(previous,before)
 def test_workflow_requires_only_publishing_secret(self):
  workflow=(Path(__file__).resolve().parents[1]/'.github/workflows/crawl.yml').read_text()
  self.assertIn('--no-translate',workflow)
  self.assertIn('NEDAAM_IMPORT_PRIVATE_KEY',workflow)
  self.assertNotIn('HF_TOKEN',workflow)
  self.assertNotIn('requirements-translation.txt',workflow)
  self.assertNotIn('pip install torch',workflow)
 def test_unapproved_urls_fail_before_fetch(self):
  c=Client(['suneethi.sjd.kerala.gov.in'])
  for url in ['http://suneethi.sjd.kerala.gov.in/','https://127.0.0.1/','https://attacker.example/','https://user@ suneethi.sjd.kerala.gov.in/']:
   with self.assertRaises(SourceBlocked):c.validate(url)

if __name__=='__main__':unittest.main()
