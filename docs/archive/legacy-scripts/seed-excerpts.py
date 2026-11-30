#!/usr/bin/env python3
"""Development helper: pin bilingual editorial summaries to exact official excerpts.
Supply a downloaded Suneethi page. Changed excerpts stop using these rules/translations.
No dates are invented: the actual crawler establishes successful source-check times.
"""
import json,sys,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent/'crawler'))
from adapters import extract_suneethi
ROOT=Path(__file__).resolve().parents[1]
# Ordered against the 31 services on the official source when these summaries were authored.
EDITIONS=[
('Vidyakiranam','Educational assistance for children of parents with disabilities (one or both parents).',['education','disability'],['student','parentDisability']),
('Vidyajyothi','Financial assistance for students with disabilities to buy study materials and uniforms.',['education','disability'],['student','disability']),
('Scholarship for students with disabilities','Scholarship for students with disabilities studying from Class 1 through postgraduate or professional courses.',['education','disability'],['student','disability']),
('Distance education scholarship','Support for students with disabilities pursuing degree or postgraduate studies through open university programmes or private registration.',['education','disability'],['student','disability']),
('Vijayamritham','Cash awards recognising high achievement by students with disabilities in degree, equivalent, postgraduate or professional courses.',['education','disability'],['disability']),
('Parinayam — daughters of parents with disabilities','Marriage assistance for daughters of parents with disabilities.',['women','disability'],['parentDisability']),
('Parinayam — women with disabilities','Marriage assistance for women with disabilities.',['women','disability'],['disability']),
('Niramaya health insurance','Health insurance for people with autism, cerebral palsy, intellectual disabilities or multiple disabilities. Confirm covered conditions and current terms on the official portal.',['health','disability'],['disability']),
('Reader allowance for advocates','Reader allowance for advocates with visual disabilities.',['employment','disability'],['disability']),
('Assistive devices','Support for providing assistive devices to people with disabilities.',['health','disability'],['disability']),
('Disability distress relief fund','Medical assistance from the disability distress relief fund.',['health','disability'],['disability']),
('Mathrujyothi','Financial assistance for mothers with disabilities to care for their child after childbirth.',['women','disability','health'],['disability']),
('Swasraya','Self-employment assistance for women in BPL households whose husband has died or abandoned them, and who care for children with severe physical or mental disabilities.',['women','employment','disability'],['bpl']),
('Legal guardianship','Legal guardianship for people aged over 18 with disabilities covered by the National Trust Act.',['disability'],['disability']),
('Scholarship for transgender students','Scholarship for transgender students from Class 7 through diploma, degree and postgraduate studies.',['education','transgender'],['student']),
('Saphalam','Financial assistance of up to one lakh rupees for transgender people pursuing professional degree or diploma courses. Confirm the current amount and conditions with the department.',['education','transgender'],['student']),
('Hostel support for transgender students','Hostel or accommodation assistance for transgender students.',['education','transgender','housing'],['student']),
('Gender-affirming surgery assistance','Financial assistance for transgender people who have undergone gender-affirming surgery.',['health','transgender'],[]),
('Post-surgery support','Financial assistance for nutrition and follow-up care for transgender people after gender-affirming surgery.',['health','transgender'],[]),
('Marriage assistance for transgender couples','Marriage assistance for transgender couples.',['transgender'],[]),
('Education assistance for children of prisoners','Educational assistance for children of people in prison.',['education'],['student']),
('Professional education assistance','Assistance for professional education for children of people in prison.',['education'],['student']),
('Self-employment assistance after release','Self-employment assistance for people released from prison.',['employment'],[]),
('Self-employment for dependants of prisoners','Self-employment assistance for dependants of people in prison.',['employment'],[]),
('Marriage assistance for daughters of prisoners','Marriage assistance for daughters of people serving prison sentences.',['women'],[]),
('Education support for children of victims','Educational assistance for children of people who died, became bedridden or were seriously injured as a result of violence.',['education'],['student']),
('Livelihood support for victims and dependants','Self-employment assistance for dependants of people who died as a result of violence, or for people seriously injured by violence.',['employment'],[]),
('Financial assistance for probationers','Financial assistance for probationers under supervision.',['employment'],[]),
('Vayomadhuram','Free glucometers for older people in BPL households.',['seniors','health'],['bpl']),
('Mandahasam','Dentures for senior citizens living below the poverty line.',['seniors','health'],['bpl']),
('Inter-caste marriage assistance','Financial assistance for couples experiencing financial difficulties following an inter-caste marriage.',['women'],[]),
]
LABELS={
 'student':{'en':'The applicant is a student','ml':'അപേക്ഷകൻ/അപേക്ഷക വിദ്യാർത്ഥിയാണ്'},
 'disability':{'en':'The applicant has a disability','ml':'അപേക്ഷകന്/അപേക്ഷകയ്ക്ക് ഭിന്നശേഷിയുണ്ട്'},
 'parentDisability':{'en':'One or both parents have a disability','ml':'മാതാപിതാക്കളിൽ ഒരാൾക്കോ ഇരുവർക്കുമോ ഭിന്നശേഷിയുണ്ട്'},
 'bpl':{'en':'The household is in the BPL category','ml':'കുടുംബം ബി.പി.എൽ വിഭാഗത്തിൽപ്പെടുന്നു'}
}
if __name__=='__main__':
 html=Path(sys.argv[1]).read_bytes()
 records=extract_suneethi(html,'https://suneethi.sjd.kerala.gov.in/Citizen_Platform/suneethi/index.php')
 if len(records)!=len(EDITIONS):raise RuntimeError('Source layout changed; inspect rather than guessing')
 overlays={}
 for record,(title,description,categories,fields) in zip(records,EDITIONS):
  rules=[{'field':field,'op':'eq','value':True,'label':LABELS[field],'evidence':record['text']} for field in fields]
  # Legal guardianship is a supporting service rather than a cash-benefit scheme.
  overlays[record['id']]={'sourceHash':hashlib.sha256(record['text'].encode()).hexdigest(),'titleTranslation':title,'textTranslation':description,'categories':categories,'aliases':[title], 'scope':'central' if title.startswith('Niramaya') else 'state','rules':{'all':rules} if rules else None,'documents':[], 'steps':[]}
 (ROOT/'config/verified-excerpts.json').write_text(json.dumps(overlays,ensure_ascii=False,indent=2)+'\n')
 print('Pinned %s official excerpts. These contain partial rules, never a complete eligibility guarantee.'%len(overlays))
