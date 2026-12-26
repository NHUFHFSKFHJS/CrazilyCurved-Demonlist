// 193 UN members, the two UN observer states, and Taiwan.
const COUNTRY_CODES=Object.freeze(('AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW PS TW').split(' '));
const COUNTRY_NAMES={VA:'Vatican City',PS:'Palestine',TW:'Taiwan',TR:'Türkiye',KR:'South Korea',KP:'North Korea',GB:'United Kingdom',US:'United States'};
const countryNames=new Intl.DisplayNames(['en'],{type:'region'});
function countryName(code){return COUNTRY_NAMES[code]||countryNames.of(code)||code}
function countryFlag(code){return COUNTRY_CODES.includes(code)?String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0))):''}
function countryOptions(){return COUNTRY_CODES.map(code=>({code,name:countryName(code)})).sort((a,b)=>a.name.localeCompare(b.name))}
if(typeof module!=='undefined'&&module.exports)module.exports={COUNTRY_CODES,countryName,countryFlag,countryOptions};
