import { SOURCE as PENSION_SOURCE } from './pension-config.js';
export const LSG_SOURCE={id:'lsg',name:'Local Self Government Department',url:'https://lsgkerala.gov.in/en/schemes'};
export const KERALA_SOURCE={id:'kerala',name:'Government of Kerala',url:'https://kerala.gov.in/'};
export const SUNEETHI_SOURCE={id:'suneethi',name:'Suneethi · Social Justice Department',url:'https://suneethi.sjd.kerala.gov.in/Citizen_Platform/suneethi/index.php'};
export const FIMS_SOURCE={id:'fims',name:'FIMS · Department of Fisheries',url:'https://fims.kerala.gov.in/portalassets/schemes.php?gtoken='};
export const DEPARTMENT_SOURCES=[
 {id:'agriculture',name:'Department of Agriculture Development & Farmers’ Welfare',url:'https://keralaagriculture.gov.in/'},
 {id:'stdd',name:'Scheduled Tribes Development Department',url:'https://stdd.kerala.gov.in/'},
 {id:'kboc',name:'Kerala Building and Other Construction Workers Welfare Board',url:'https://kbocwwboard.kerala.gov.in/kboc/'},
 {id:'hpwc',name:'Kerala State Handicapped Persons Welfare Corporation',url:'https://hpwc.kerala.gov.in/'},
 {id:'lc',name:'Labour Commissionerate',url:'https://lc.kerala.gov.in/'},
 {id:'sha',name:'State Health Agency',url:'https://sha.kerala.gov.in/'},
 {id:'health',name:'Health & Family Welfare Department',url:'https://health.kerala.gov.in/'}
];
export const DEPARTMENT_IDS=DEPARTMENT_SOURCES.map(s=>s.id);
export const SOURCES=[PENSION_SOURCE,LSG_SOURCE,KERALA_SOURCE,SUNEETHI_SOURCE,FIMS_SOURCE,...DEPARTMENT_SOURCES];
export const sourceFor=id=>SOURCES.find(source=>source.id===id);
export function sourceOwnsURL(id,value){
 try{return new URL(value).origin===new URL(sourceFor(id)?.url).origin;}catch{return false;}
}
