
/* ===================== DATA ===================== */
const DATA=window.__DATA;
const DATA_DATE=DATA.updatedAt.slice(0,10);
// Al Makhazen, Khaldeh branch (branch 288). [sku,title,priceUSD,wasUSD,category,promoFlag]
const MAKH=DATA.items;
// Carrefour Lebanon: only the staples that were read on DATA_DATE. [title, price, currency('LBP'|'USD'), searchKeyword]
const CARRE=[];
const FX_DEFAULT=DATA.fx||89500; // LBP per USD, the rate Al Makhazen displays on its site on DATA_DATE

/* ===================== SIZE PARSING ===================== */
function parseSize(title,wantCount){
  let s=String(title).toLowerCase().replace(/(\d),(\d)/g,'$1.$2').replace(/,/g,' ');
  if(/weight must vary|price per/.test(s)) return null;
  const U={kg:['g',1000],g:['g',1],gr:['g',1],gm:['g',1],l:['ml',1000],lt:['ml',1000],ltr:['ml',1000],ml:['ml',1],cl:['ml',10]};
  const unit='(kg|gr|gm|g|ltr|lt|ml|cl|l)';
  let m;
  if((m=s.match(new RegExp('(\\d+)\\+(\\d+)\\s*'+unit+'\\b')))){const u=U[m[3]];return{u:u[0],q:(+m[1]+ +m[2])*u[1]};}
  if((m=s.match(new RegExp('(\\d+)\\s*x\\s*(\\d+(?:\\.\\d+)?)\\s*'+unit+'\\b')))){const u=U[m[3]];return{u:u[0],q:+m[1]*+m[2]*u[1]};}
  if((m=s.match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*'+unit+'\\s*[x*]\\s*(\\d+)\\b')))){const u=U[m[2]];return{u:u[0],q:+m[1]*u[1]*+m[3]};}
  if(!wantCount && (m=s.match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*'+unit+'\\b')))){const u=U[m[2]];return{u:u[0],q:+m[1]*u[1]};}
  if(wantCount){
    if((m=s.match(/[*x]\s*(\d{1,3})\b/))) return{u:'pc',q:+m[1]};
    if((m=s.match(/\b(\d{1,3})\s*(?:pcs|pieces|pc|'s|s\b|pack|pk)/))) return{u:'pc',q:+m[1]};
    if((m=s.match(/\b(\d{1,3})\s*$/))&&+m[1]>=4&&+m[1]<=60) return{u:'pc',q:+m[1]};
    if((m=s.match(/\bdz\b|\bdozen\b/))) return{u:'pc',q:12};
  }
  return null;
}

/* ===================== STAPLES (monthly, family of 4) ===================== */
// unit: kg | L | pcs.  need = per month for 4 people.  re/not: title matching.
const STAPLES=[
 {id:'rice',g:'Grains & pasta',n:'Rice (Egyptian / American)',u:'kg',need:3,re:/\brice\b/,not:/powder|cake|pudding|krispies|noodle|milk|cracker|bran|vinegar|flour|sushi|basmati|jasmine|italian|risotto|parboiled|puffed|wafer|cooker|crispy|cereal|rolls?|paper|ball|bar|soup|snack|shampoo|conditioner|oil|syrup|drink|flakes|arborio/},
 {id:'pasta',g:'Grains & pasta',n:'Pasta (spaghetti / penne)',u:'kg',need:2,re:/spaghetti|penne|fusilli|macaroni|pasta|elbow|rigate/,not:/sauce|pesto|salad|instant|noodle|gluten|bolognese|ready|cup\b|soup|chips|snack|master|cheese|tuna|lasagn|stuffed|tomato|cheddar|cream|meal|chicken|beef|sandwich|kit|mix/},
 {id:'flour',g:'Grains & pasta',n:'All-purpose flour',u:'kg',need:3,re:/\bflour\b/,not:/corn|gluten|chickpea|almond|coconut|rice|self|cake|pancake|mix|tortilla|snack|whole|wholemeal|brown|zero|oat|semolina|fine|pastry|yeast/},
 {id:'bulgur',g:'Grains & pasta',n:'Bulgur / moghrabieh / couscous',u:'kg',need:1.5,re:/bulgur|burghul|burgul|couscous|moghrabieh|maghrabieh/,not:/salad|ready|instant|mix|cup|soup|snack/},
 {id:'oats',g:'Grains & pasta',n:'Oats',u:'kg',need:1,re:/\boats\b|oat flakes|rolled oats/,not:/milk|drink|bar|biscuit|cookie|choco|orange|almond|flavou?r|snack|cereal|honey|chocolate|apple/},
 {id:'sugar',g:'Pantry',n:'White sugar',u:'kg',need:2,re:/\bsugar\b/,not:/free|brown|powder|icing|cane|sweetener|2\s?in\s?1|3\s?in\s?1|2in1|3in1|coffee|caffe|cappu|capu|cereal|biscuit|gum|candy|jam|cola|drink|juice|syrup|vanilla|cocoa|chocolate|cookie|wafer|cake|yogurt|milk|bean|cube|sachet|stick|mix|bag|no sugar|light|diet|zero|cafe|latte|spray/},
 {id:'oil',g:'Pantry',n:'Sunflower / vegetable oil',u:'L',need:3,re:/(sunflower|corn|vegetable|canola|frying)\s*oil/,not:/tuna|sardine|olive|hair|body|baby|massage|argan|conditioner|shampoo|serum|sesame|spray|popcorn|chips|fried|pepper|garlic|mask|cream|moringa|coconut|aerosol/},
 {id:'olive',g:'Pantry',n:'Olive oil',u:'L',need:1,re:/olive oil/,not:/shower|gel\b|tuna|sardine|hair|body|baby|massage|conditioner|shampoo|soap|spray|olives|lotion|cream|mask|serum|green beans|hindbeh|eat it|moringa|wet|wipe|cleanser|sunscreen|lip|balm|mayonnaise|sandwich|dressing|salad|pesto|hummus|sauce|spread|mixture|hand|nail|scalp|shine|treatment|silk|keratin|aloe|jojoba|cd\b|conditionner|nutri|care/},
 {id:'tomatopaste',g:'Pantry',n:'Tomato paste',u:'kg',need:1,re:/tomato paste|paste tomato|tomato puree|tomato sauce/,not:/pasta|chips|bean|pizza|soup|ketchup/},
 {id:'salt',g:'Pantry',n:'Salt',u:'kg',need:1,re:/\bsalt\b/,not:/pepper|bath|scrub|body|vinegar|chips|crackers|popcorn|snack|himalayan|sea salt grinder|grinder|lick|nuts|peanut|almond|cashew|seeds|biscuit|pretzel|caramel|dead sea|light|reduced|substitute|cube|tablet|toothpaste|seasoning|garlic|onion|celery|lemon|cleanser|spray|water|mix/},
 {id:'lentils',g:'Legumes & cans',n:'Red lentils',u:'kg',need:1,re:/lentil|adas|adass/,not:/soup|chips|snack|salad|ready|instant|noodle|cup\b/},
 {id:'chickpeas',g:'Legumes & cans',n:'Chickpeas (dry or canned)',u:'kg',need:2,re:/chick\s?peas/,not:/dip|hummus|snack|roasted|flour|salad|bar\b|chips|puff|pasta|falafel|spread|curry|masala|mix|pickled|crisps|cracker|pancake|stew|stuffed|noodle/},
 {id:'foul',g:'Legumes & cans',n:'Foul medames (canned)',u:'kg',need:1.6,re:/\b(foul|ful|fava)\b/,not:/sandwich|salad|dip|snack|ready|powder|flour|seed|oil|mix/},
 {id:'tuna',g:'Legumes & cans',n:'Canned tuna',u:'kg',need:1,re:/\btuna\b/,not:/sandwich|salad|eat it|cat\b|pet\b|pasta|sauce|pizza|cracker|dog|kitten|pouch|chips|snack|steak|fillet|burger|bake|mix|spread|noodle|dip|jerky|rice|bowl|wrap|can opener/},
 {id:'eggs',g:'Dairy & eggs',n:'Eggs',u:'pcs',need:60,re:/\beggs?\b/,not:/plant|noodle|mayo|salad|roll|sandwich|bread|mix|pasta|easter|chocolate|kinder|cake|biscuit|rice|powder|substitute|quail|free range|shampoo|face|mask|cream|hair|egg ?roll|boiled|pie|toy|surprise|nest|sauce|dye|white colou?r/},
 {id:'milk',g:'Dairy & eggs',n:'UHT milk',u:'L',need:12,re:/\bmilk\b/,not:/chocolate|choc|flavou?r|banana|strawberry|biscoff|milka|dairy milk|almond|soy|oat|coconut|rice|powder|condensed|evaporated|kid|baby|formula|lactose|shake|cereal|cookie|wafer|\bbar\b|cream|mango|moistur|lotion|body|soap|bath|cleanser|mask|cappuc|latte|coffee|mocha|caramel|vanilla|tea\b|pudding|rice|ice|malt|cheese|toffee|cake|cocoa|hazelnut|nestle|nido|bottle|bear|goat|sheep|camel|barista|jelly|dessert|custard|lait|kefir|protein|whey|face|facial|hair|cleansing|fresh milk|oral|scrub|nutella|spread|sauce|skin|candy|gum/,must:/uht|long life|full fat|whole|nadec|mazaraana|almarai|candia|klio|puck|lacnor|halwani|\b1\s?l\b|\b1l\b|\b2\s?l\b/},
 {id:'laban',g:'Dairy & eggs',n:'Laban / plain yogurt',u:'kg',need:4,re:/laban|yogh?urt/,not:/drink|ayran|flavou?r|fruit|strawberry|vanilla|honey|peach|cereal|bar\b|ice|shampoo|body|cream|face|skin|mask|dessert|dip|sauce|cheese|granola|cookie|spread|kefir|lotion|conditioner|oat|coconut|almond|soy|probiotic|greek|baby|powder|cone|bean|coated|raisin|mix|biscuit|toast|bread|cake/},
 {id:'labneh',g:'Dairy & eggs',n:'Labneh',u:'kg',need:1,re:/labn[ea]h?/,not:/sandwich|dip|balls|olive|spread|cheese|garlic|chips|cracker|bread|croissant|pie|manakish|borak|roll|zaatar|mix|wrap|eat it|pizza|toast|snack/},
 {id:'cheese',g:'Dairy & eggs',n:'White cheese (akkawi / halloumi / feta)',u:'kg',need:1,re:/akkawi|halloumi|feta|jibneh|white cheese/,not:/pizza|sandwich|borak|roll|pie|manakish|eat it|cracker|snack|burger|mix|chips|spread|wrap|bread/},
 {id:'butter',g:'Dairy & eggs',n:'Butter',u:'kg',need:0.5,re:/\bbutter\b/,not:/peanut|almond|cookie|shea|cocoa|body|nut\b|cream|biscuit|croissant|popcorn|chicken|ball|bean|fly|milk|bread|cup\b|scotch|brioche|cake|chocolate|lotion|balm|hair|face|lip|squash|garlic|spread|oil|ghee|sauce|puff|sandwich|tuna|turkey|cashew|hazelnut|pistachio|sesame|chips|wafer|candy|toffee|caramel|flavou?r|bar\b|paste|crackers?|rice|pasta|tub|mix/},
 {id:'chicken',g:'Meat, chicken & fish',n:'Whole chicken',u:'kg',need:4,re:/whole chicken|chicken whole|fresh chicken|^chicken,?\s*\d/,not:/wings|fillet|nuggets|breast|soup|stock|cube|sandwich|mortadella|roll|salami|ham|sausage|smoked|burger|shawarma|tawook|cold cut|cordon|pops|rings|tenders|escalope|kofta|biscuit|crispy|stripe|drumstick|spice|seasoning|noodle|flavou?r|cat\b|dog|pet\b|food|mix/},
 {id:'mince',g:'Meat, chicken & fish',n:'Beef kofta / minced beef',u:'kg',need:2,re:/(beef|meat).*(kofta|mince|ground)|(kofta|mince|ground).*(beef|meat)|\bmince(d)?\b|^kofta/,not:/burger|sauce|sandwich|stuffed|chicken|pet\b|cat\b|dog|pie|roll|shawarma|spice|seasoning|soya|vegan|plant|mix\b|pizza|ready|canned|loaf|ball/},
 {id:'fish',g:'Meat, chicken & fish',n:'Fish (fillet / whole)',u:'kg',need:1.5,re:/pangasius|tilapia|basa fillet|white fish|fish fillet|sultan ibrahim|sea bass|\bbrak\b|salmon|\bseabream\b|\bbream\b/,not:/pet|cat\b|dog|burger|nugget|finger|canned|sandwich|oil|sauce|sticks|cake|ball|cream|smoked|sushi|eat it|pie|salad|dip|spread|terrine|tin/},
 {id:'potato',g:'Fruit & veg',n:'Potatoes',u:'kg',need:5,re:/potato/,not:/chips|wedges|fries|sweet|dipper|snack|mashed|frozen|salad|starch|hash|croquette|mccain|stuffed|crisps|dumpling|flour|bread|roll|pie|samosa|gnocchi|lamb weston|country|herb|hazel|flavou?r|doritos|lay|pringles|bake|mix|soup|sauce|powder|cracker|instant|puree|pellets|kibbeh|eat it|vegetable|cheese|baby|cooker|paste/},
 {id:'onion',g:'Fruit & veg',n:'Onions',u:'kg',need:4,re:/onion/,not:/rings|powder|soup|fried|crispy|dip|sauce|chips|pickled|spring|green|sandwich|flavou?r|cheese|snack|dried|crackers|salt|cream|seeds|dressing|jam|bhaji|mix|pearl|stuffed|pie|bread|burger|marinated|vinegar|garlic|crunchy|pop|puffs|sticks|bake/},
 {id:'garlic',g:'Fruit & veg',n:'Garlic',u:'kg',need:0.4,re:/\bgarlic\b/,not:/powder|sauce|bread|toum|pickle|dip|bulb|spread|salt|flavou?r|butter|mayo|paste|seasoning|minced|granulated|mix|chips|cheese|snack|oil|hummus|dressing|flakes|crackers|crispy|naan|baguette/},
 {id:'carrot',g:'Fruit & veg',n:'Carrots',u:'kg',need:2,re:/\bcarrots?\b/,not:/cake|juice|baby|puree|canned|frozen|chips|snack|salad|dip|soup|shampoo|cream|mask|oil|hair|body|lotion|seed|sticks|pickled|stew|muffin|mix|drink|peas|bread|biscuit|ready/},
 {id:'cucumber',g:'Fruit & veg',n:'Cucumbers',u:'kg',need:3,re:/cucumber/,not:/pickle|face|eye|water|shower|gel|soap|lotion|cream|mask|toner|deo|deodor|body|scrub|mist|salad|yogurt|dip|green tea|tzatziki|sandwich|flavou?r|drink|mix|chips|snack|juice|fresh & clean|malizia|hand|wash|care|moist|cleanser|shampoo/},
 {id:'banana',g:'Fruit & veg',n:'Bananas',u:'kg',need:4,re:/banana/,not:/chips|cake|milk|yogurt|shampoo|hair|conditioner|flavou?r|bread|muffin|juice|drink|baby|puree|snack|bar\b|dried|split|biscuit|cereal|wafer|candy|gum|body|cream|lotion|soap|oat|smoothie|food|pudding|ud\b|treatment|mask|shake|cheese|nutri|oil|cologne|mix|wrap/},
 {id:'apple',g:'Fruit & veg',n:'Apples',u:'kg',need:4,re:/\bapples?\b/,not:/juice|pie\b|cider|vinegar|watch|sauce|dried|chips|drink|candy|tea|shampoo|conditioner|flavou?r|crumble|cake|jam|bar\b|yogurt|fine|\bdw\b|water|malt|beverage|soda|carbonated|baby|puree|cereal|vape|snack|bottle|rim|bavaria|cinnamon|ring|compote|jelly|spread|sparkling|lotion|cream|body|soap|mix|green tea|essence|muffin|treats|strudel|fruit cup/},
 {id:'lemon',g:'Fruit & veg',n:'Lemons',u:'kg',need:1.5,re:/\blemons?\b/,not:/juice|tea|soap|cleaner|detergent|dish|fairy|flavou?r|cake|biscuit|drink|soda|sprite|ice|tart|candy|gum|wafer|lotion|air|fresh|scent|cream|candle|freshener|disinfect|toilet|bath|shampoo|shower|body|bleach|ade|7.?up|mix|water|yogurt|mousse|pudding|gel|powder|sauce|salt|pepper|spray|dressing|olive|zest|preserved|pickled|mint|garlic|chicken|herb|bar\b|cheese|cookie|marinade|sherbet|syrup|jam|squash|vinegar|cool|honey|ginger|dried|bottle|paste/},
 {id:'tomato',g:'Fruit & veg',n:'Fresh tomatoes',u:'kg',need:0,extra:1,re:/\btomato(es)?\b/,not:/paste|puree|purre|sauce|juice|ketchup|soup|chips|dried|seed|salad|canned|sun|pomi|chopped|herbs|cream|powder|pizza|flavou?r|spaghetti|mix|crisps|sandwich|stuffed|can\b/},
 {id:'zucchini',g:'Fruit & veg',n:'Zucchini',u:'kg',need:0,extra:1,re:/zucchini|courgette|kousa/,not:/stuffed|emptied|eat it|pickle|mix|soup|chips|ready/},
 {id:'eggplant',g:'Fruit & veg',n:'Eggplant',u:'kg',need:0,extra:1,re:/eggplant|aubergine/,not:/makdous|stew|oil|eat it|pickle|stuffed|turab|chickpea|dip|moutabal|baba|cream|spread|salad|mix/},
 {id:'cabbage',g:'Fruit & veg',n:'Cabbage',u:'kg',need:0,extra:1,re:/\bcabbage\b/,not:/pickle|salad|kimchi|stuffed|coleslaw|eat it|mix|soup|rolls|sauce/},
 {id:'pita',g:'Grains & pasta',n:'Pita / Arabic bread',u:'kg',need:0,extra:1,re:/\bpita\b|arabic bread|bread arabic|\bsaj\b|arabic (brown|white|chaiir|choufan)/,not:/breaded|chips|sandwich|hot dog|tortilla|wrap|crisps|pizza|crumb|kaak|snack|mix|flour|dough|parota|biscuit|toast|bun\b|stuffed|zaatar|cheese/},
 {id:'breast',g:'Meat, chicken & fish',n:'Chicken breast / escalope',u:'kg',need:0,extra:1,re:/chicken.*(escalope|breast|fajita|fillet)|(escalope|breast|fillet).*chicken/,not:/crispy|breaded|nugget|tender|smoked|turkey|crisp|cheese|stuffed|pet\b|cat\b|dog|sauce|spicy|hot\b|burger|schnitzel|cordon|pop\b|spice|seasoning|cube|stock|soup|sandwich|ham|salami|liver/},
];
const GROUPS=['Grains & pasta','Pantry','Legumes & cans','Dairy & eggs','Meat, chicken & fish','Fruit & veg','Custom'];
/* ===== Meal-plan data ===== */
// Nutrition per 100 g / 100 ml (eggs: per piece). Raw / dry weights, approximate (USDA-style averages): [kcal, protein g]
const NUT={
 rice:[360,7],pasta:[357,12],flour:[364,10],bulgur:[342,12],oats:[389,13],sugar:[387,0],oil:[810,0],olive:[810,0],tomatopaste:[82,4],salt:[0,0],
 lentils:[352,25],chickpeas:[364,19],foul:[100,7],tuna:[130,25],eggs:[70,6],milk:[61,3.3],laban:[60,3.2],labneh:[170,6],cheese:[270,18],butter:[717,1],
 chicken:[150,17],breast:[120,23],mince:[250,18],fish:[95,14],potato:[72,2],onion:[38,1],garlic:[149,6],carrot:[38,0.9],cucumber:[14,0.6],
 banana:[57,0.7],apple:[48,0.3],lemon:[25,0.9],tomato:[18,0.9],zucchini:[17,1.2],eggplant:[24,1],cabbage:[22,1.2],pita:[275,9]
};
// t: b=breakfast l=lunch d=dinner s=snack. i: [staple id, amount per serving in g / ml / pieces]
const RECIPES=[
 {id:'b1',t:'b',n:'Oats with milk & banana',i:[['oats',40],['milk',200],['banana',120]]},
 {id:'b2',t:'b',n:'Egg & tomato omelette with pita',i:[['eggs',2],['oil',5],['tomato',100],['onion',30],['pita',50]]},
 {id:'b3',t:'b',n:'Labneh, cucumber & pita',i:[['labneh',60],['cucumber',100],['pita',60],['tomato',60],['olive',5]]},
 {id:'b4',t:'b',n:'Foul with lemon & pita',i:[['foul',200],['lemon',20],['olive',5],['tomato',60],['pita',50]]},
 {id:'b5',t:'b',n:'Boiled eggs, veg & pita',i:[['eggs',2],['cucumber',120],['tomato',100],['pita',40]]},
 {id:'b6',t:'b',n:'Yogurt, oats & apple',i:[['laban',200],['oats',30],['apple',120]]},
 {id:'l1',t:'l',n:'Lentil & potato soup',i:[['lentils',80],['onion',60],['carrot',60],['potato',100],['oil',8]]},
 {id:'l2',t:'l',n:'Chicken & rice plate with salad',i:[['breast',150],['rice',60],['tomato',100],['cucumber',50],['oil',5]]},
 {id:'l3',t:'l',n:'Chickpea & tomato stew with bulgur',i:[['chickpeas',70],['tomato',150],['onion',60],['oil',8],['garlic',5],['bulgur',30]]},
 {id:'l4',t:'l',n:'Tuna & chickpea salad with pita',i:[['tuna',80],['chickpeas',40],['cucumber',100],['tomato',100],['lemon',15],['olive',8],['pita',50]]},
 {id:'l5',t:'l',n:'Bulgur pilaf with chickpeas',i:[['bulgur',70],['tomato',100],['onion',50],['oil',8],['chickpeas',30]]},
 {id:'l6',t:'l',n:'Tuna tomato pasta',i:[['pasta',70],['tomatopaste',30],['tuna',70],['onion',40],['garlic',5],['oil',6]]},
 {id:'l7',t:'l',n:'Beef & cabbage skillet with rice',i:[['mince',100],['cabbage',250],['onion',60],['tomatopaste',20],['oil',5],['rice',30]]},
 {id:'d1',t:'d',n:'Grilled chicken, potatoes & salad',i:[['breast',160],['potato',200],['cucumber',100],['tomato',100],['oil',8],['lemon',20]]},
 {id:'d2',t:'d',n:'Baked fish with lemon, zucchini & potato',i:[['fish',200],['zucchini',200],['potato',150],['oil',8],['lemon',20]]},
 {id:'d3',t:'d',n:'Eggplant & lentil bake',i:[['eggplant',250],['lentils',60],['onion',60],['tomato',150],['oil',8],['garlic',5]]},
 {id:'d4',t:'d',n:'Chicken & veg tray',i:[['breast',150],['zucchini',150],['carrot',100],['potato',120],['oil',6]]},
 {id:'d5',t:'d',n:'Zucchini & egg skillet with pita',i:[['eggs',3],['zucchini',150],['onion',40],['oil',6],['pita',50]]},
 {id:'d6',t:'d',n:'Lean kofta with salad & pita',i:[['mince',100],['onion',40],['tomato',150],['cucumber',100],['pita',60]]},
 {id:'d7',t:'d',n:'Tuna & egg salad',i:[['tuna',100],['eggs',2],['cucumber',150],['tomato',100],['cabbage',100],['lemon',15],['olive',8]]},
 {id:'s1',t:'s',n:'Apple',i:[['apple',180]]},
 {id:'s2',t:'s',n:'Banana',i:[['banana',150]]},
 {id:'s3',t:'s',n:'Plain yogurt (laban) cup',i:[['laban',200]]},
 {id:'s4',t:'s',n:'Cucumber & labneh dip',i:[['cucumber',150],['labneh',40]]},
 {id:'s5',t:'s',n:'Two boiled eggs',i:[['eggs',2]]},
 {id:'s6',t:'s',n:'Carrots with labneh',i:[['carrot',150],['labneh',50]]},
 {id:'s7',t:'s',n:'Glass of milk',i:[['milk',250]]},
 {id:'s8',t:'s',n:'Apple with white cheese',i:[['apple',150],['cheese',30]]},
 {id:'s9',t:'s',n:'Carrot & cucumber with lemon',i:[['carrot',100],['cucumber',100],['lemon',10]]},
 {id:'s10',t:'s',n:'Cheese & cucumber',i:[['cheese',40],['cucumber',100]]},
 {id:'s11',t:'s',n:'Labneh with olive oil',i:[['labneh',80],['olive',8]]},
 {id:'b7',t:'b',n:'Oats with banana & apple (no milk)',i:[['oats',50],['banana',100],['apple',80]]},
 {id:'b8',t:'b',n:'Chickpea & tomato breakfast with pita',i:[['chickpeas',50],['tomato',100],['pita',60],['olive',8]]},
 {id:'b10',t:'b',n:'Cheese & egg omelette in butter',i:[['eggs',3],['cheese',40],['butter',10],['tomato',60]]},
 {id:'b11',t:'b',n:'Fried eggs with cucumber & cheese',i:[['eggs',2],['butter',8],['cucumber',100],['cheese',30]]},
 {id:'b12',t:'b',n:'Rice with banana & white cheese',i:[['rice',60],['banana',100],['cheese',30]]},
 {id:'b13',t:'b',n:'Pan-fried potatoes in olive oil',i:[['potato',250],['olive',10]]},
 {id:'l8',t:'l',n:'Mujaddara: lentils, rice & onion',i:[['lentils',70],['rice',50],['onion',80],['oil',10]]},
 {id:'l9',t:'l',n:'Chickpea & potato stew',i:[['chickpeas',70],['potato',150],['tomato',100],['onion',50],['oil',8]]},
 {id:'l10',t:'l',n:'Bulgur, lentils & cabbage salad',i:[['bulgur',50],['lentils',40],['cabbage',150],['lemon',15],['olive',8]]},
 {id:'l11',t:'l',n:'Chicken breast & zucchini in olive oil',i:[['breast',180],['zucchini',200],['olive',15],['garlic',5]]},
 {id:'l12',t:'l',n:'Beef kofta with cucumber & tomato salad',i:[['mince',150],['cucumber',150],['tomato',100],['olive',12],['onion',30]]},
 {id:'l13',t:'l',n:'Beef & potato stew with carrots',i:[['mince',120],['potato',250],['carrot',100],['olive',10]]},
 {id:'l14',t:'l',n:'Rice with beef kofta',i:[['mince',120],['rice',80],['olive',8]]},
 {id:'d8',t:'d',n:'Rice-stuffed-style zucchini (vegan)',i:[['zucchini',250],['rice',50],['tomatopaste',20],['onion',40],['oil',8]]},
 {id:'d9',t:'d',n:'Chickpea & eggplant stew with rice',i:[['chickpeas',60],['eggplant',200],['tomato',120],['onion',40],['oil',8],['rice',40]]},
 {id:'d10',t:'d',n:'Lentil soup with pita',i:[['lentils',80],['carrot',60],['onion',50],['oil',8],['pita',60],['lemon',15]]},
 {id:'d11',t:'d',n:'Baked fish with butter & zucchini',i:[['fish',200],['zucchini',200],['butter',15],['lemon',20]]},
 {id:'d12',t:'d',n:'Cheesy beef & cabbage skillet',i:[['mince',150],['cabbage',250],['cheese',40],['butter',10]]},
 {id:'d13',t:'d',n:'Beef with zucchini & rice',i:[['mince',100],['zucchini',250],['rice',70],['olive',8]]},
 {id:'d14',t:'d',n:'Beef, potato & eggplant bake',i:[['mince',100],['potato',200],['eggplant',200],['olive',8]]}
];
/* ===== Diets: which staples are off the menu, how needs shift, and how to spot them in online recipes ===== */
const DIETS={
 none:{n:'Balanced (no restriction)',ex:[],mul:{},lab:null,note:''},
 vegetarian:{n:'Vegetarian',ex:['chicken','breast','mince','fish','tuna'],mul:{lentils:1.5,chickpeas:1.5,foul:1.5,eggs:1.25},lab:/^(Chicken|Minced|Beef|Oily|White fish|Tuna|Other meat)/,note:'No meat, chicken or fish. Eggs and dairy stay. Legumes go up by half to cover protein.'},
 vegan:{n:'Vegan',ex:['chicken','breast','mince','fish','tuna','eggs','milk','laban','labneh','cheese','butter'],mul:{lentils:1.75,chickpeas:1.75,foul:1.75,oats:1.5},lab:/^(Chicken|Minced|Beef|Oily|White fish|Tuna|Other meat|Egg|Milk|Yogurt|White cheese|Cheese|Butter|Cream)/,note:'Nothing from animals. Legumes go up a lot for protein. Vitamin B12 does not come from plants, so a supplement is normally needed.'},
 pescatarian:{n:'Pescatarian',ex:['chicken','breast','mince'],mul:{fish:1.5,tuna:1.5},lab:/^(Chicken|Minced|Beef|Other meat)/,note:'Fish, eggs and dairy, but no meat or chicken.'},
 dairyfree:{n:'Dairy-free',ex:['milk','laban','labneh','cheese','butter'],mul:{},lab:/^(Milk|Yogurt|White cheese|Cheese|Butter|Cream)/,note:'No milk, yogurt, labneh, cheese or butter. Calcium has to come from elsewhere.'},
 glutenfree:{n:'Gluten-free',ex:['pasta','flour','bulgur','oats','pita'],mul:{rice:1.5,potato:1.25},lab:/^(Pasta|Flour|Bulgur|Oats)/,note:'No wheat, pasta, bulgur, bread or oats. Check labels on packaged items, since hidden gluten is common.'},
 lowcarb:{n:'Low-carb',ex:['rice','pasta','flour','bulgur','oats','sugar','potato','pita','banana'],mul:{eggs:1.5,cheese:1.5,mince:1.25,breast:1.25,olive:1.5},lab:/^(Rice|Pasta|Flour|Sugar|Potato|Sweet potato|Bulgur|Oats|Dried fruit|Sweet treat|Peas)/,note:'No grains, bread, sugar or potatoes. Protein, vegetables and olive oil carry the meals.'},
 keto:{n:'Keto',ex:['rice','pasta','flour','bulgur','oats','sugar','potato','pita','banana','lentils','chickpeas','foul','carrot','apple','milk'],mul:{eggs:2,cheese:2,butter:2,mince:1.5,breast:1.25,olive:2,labneh:1.5},lab:/^(Rice|Pasta|Flour|Sugar|Potato|Sweet potato|Bulgur|Oats|Dried fruit|Sweet treat|Peas|Banana|Apple|Beans|Lentils|Chickpeas|Carrot|Milk)/,note:'Very few carbs, more fat. Meals lean on eggs, cheese, butter, olive oil, meat and non-starchy vegetables. Not suitable for everyone, so check with a doctor if you take medication.'},
 tayyibat:{n:'Nizam al-Tayyibat (Dr. Diaa El-Awady)',ex:['chicken','breast','eggs','milk','laban','labneh','fish','tuna','tomato','tomatopaste','onion','garlic','cucumber','cabbage','lentils','chickpeas','foul','pasta','flour','pita','oats'],mul:{rice:1.5,potato:1.5,mince:1.5},lab:/^(Chicken|Egg|Milk|Yogurt|Oily|White fish|Tuna|Other meat|Leafy|Tomato|Onion|Spring onion|Garlic|Lentils|Chickpeas|Beans|Pasta|Flour|Cabbage|Cucumber|Oats)/,
  note:'Built from the published allowed and forbidden lists of this controversial diet. It excludes chicken, eggs, milk, yogurt, most fish, tomatoes, onions, raw greens and all legumes, and the sources disagree on some items, so doubtful ones are left out. Egypt\'s doctors\' syndicate says it has no scientific or clinical backing, and doctors have reported harm, especially when people stop their medication. It is not a medical plan. Never stop prescribed treatment, and talk to a doctor first, especially if you have diabetes, anemia, a thyroid or kidney condition, or are pregnant.'}
};
const dietOf=()=>DIETS[(typeof S!=='undefined'&&S&&S.diet)||'none']||DIETS.none;
const dietOk=id=>!dietOf().ex.includes(id);
const recipeOk=r=>r.i.every(([id])=>dietOk(id));
function dietBlocksIng(ing){const e=ing.ent;if(!e)return false;const d=dietOf();if(e[6]&&d.ex.includes(e[6]))return true;return !!(d.lab&&d.lab.test(e[1]))}


/* ===================== STORAGE ===================== */
const LS='gb.v1';
const defaultState=()=>({diet:'none',family:4,budget:150,fx:FX_DEFAULT,currency:'USD',
  needs:{},removed:{},overrides:{},stores:{makhazen:true,carrefour:true},customStores:[],
  manual:[],customStaples:[],extras:[],checked:{},meal:defMeal(),customRecipes:[]});
let S;
try{S=Object.assign(defaultState(),JSON.parse(localStorage.getItem(LS)||'{}'))}catch(e){S=defaultState()}
S.extras=(S.extras||[]).filter(x=>x.store==='makhazen');S.manual=[];S.customRecipes=S.customRecipes||[];S.stores={makhazen:true};
let _mn=null,_cu={};
function save(){_mn=null;_cu={};try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}}

/* ===================== STORES & ITEMS ===================== */
const BASE_STORES=[
 {id:'makhazen',name:'Al Makhazen (Khaldeh)',kind:'auto',date:DATA_DATE,url:'https://almakhazen.me/',note:'Full online catalog read from the store, Khaldeh branch.',currency:'USD'},
];
const storeList=()=>BASE_STORES;
const storeById=id=>storeList().find(s=>s.id===id);

const ITEMS={makhazen:[],carrefour:[]};
MAKH.forEach(r=>ITEMS.makhazen.push({k:'m'+r[0],store:'makhazen',title:r[1],price:r[2],was:r[3],cat:r[4],promo:!!r[5],prev:r[6]||0,chg:r[7]||'',date:DATA_DATE,src:'https://almakhazen.me/'}));
CARRE.forEach((r,i)=>{const usd=r[2]==='LBP'?r[1]/FX_DEFAULT:r[1];
  ITEMS.carrefour.push({k:'c'+i,store:'carrefour',title:r[0],price:usd,native:r[2]==='LBP'?r[1]:null,was:0,cat:'Staples',date:DATA_DATE,src:BASE_STORES[1].url+encodeURIComponent(r[3])})});
const allSize=new Map();
function sizeOf(it,wantCount){const key=it.k+(wantCount?'#':'');if(allSize.has(key))return allSize.get(key);const z=it.sz||parseSize(it.title,wantCount);allSize.set(key,z);return z}
function manualItems(){return S.manual.map(m=>({k:'u'+m.id,store:m.store,title:m.title,price:m.price,was:0,cat:'Manual',date:m.date,src:'',sz:m.size||null,staple:m.staple||'',manual:true,id:m.id}))}
function itemsOf(store){return (ITEMS[store]||[]).concat(manualItems().filter(m=>m.store===store))}
function activeStores(){return storeList().filter(s=>S.stores[s.id]!==false)}

/* ===================== STAPLES ENGINE ===================== */
function allStaples(){
  const base=STAPLES.filter(s=>dietOk(s.id)&&(!S.removed[s.id]||MN()[s.id]>0)&&(!s.extra||S.needs[s.id]>0||MN()[s.id]>0)).map(s=>Object.assign({},s,{need:S.needs[s.id]??(s.need*(dietOf().mul[s.id]||1))}));
  const custom=S.customStaples.map(c=>({id:c.id,g:'Custom',n:c.name,u:c.u,need:S.needs[c.id]??c.need,custom:true,words:c.words.toLowerCase().split(/\s+/).filter(Boolean)}));
  return base.concat(custom);
}
const CLASS={kg:'g',L:'ml',pcs:'pc'};
function scaledNeed(st){return Math.max(st.need*S.family/4,MN()[st.id]||0)} // the meal plan replaces the generic base amount when it needs more, instead of stacking on top
function matches(st,it){
  if(it.manual){ if(it.staple===st.id) return true; if(it.staple) return false; }
  const t=it.title.toLowerCase();
  if(st.custom){return st.words.every(w=>t.includes(w))}
  if(!st.re.test(t)) return false;
  if(st.not&&st.not.test(t)) return false;
  if(st.must&&!st.must.test(t)) return false;
  return true;
}
const _candCache={};
function candidates(st,store){
  const ck=st.id+'|'+store+'|'+S.manual.length+'|'+scaledNeed(st);
  if(_candCache[ck]) return _candCache[ck];
  const cls=CLASS[st.u], need=st.u==='kg'?scaledNeed(st)*1000:st.u==='L'?scaledNeed(st)*1000:scaledNeed(st);
  const out=[];
  for(const it of itemsOf(store)){
    if(!matches(st,it)) continue;
    const sz=sizeOf(it,st.u==='pcs'); if(!sz||sz.u!==cls||sz.q<=0||it.price<=0) continue;
    const packs=Math.max(1,Math.ceil(need/sz.q-1e-9));
    const cost=packs*it.price;
    const unit=it.price/sz.q*(st.u==='pcs'?1:1000); // price per kg / L / pc
    out.push({it,sz,packs,cost,unit,left:packs*sz.q-need});
  }
  out.sort((a,b)=>a.cost-b.cost||a.unit-b.unit);
  _candCache[ck]=out; return out;
}
function pick(st,store){
  const c=candidates(st,store); if(!c.length) return null;
  const ov=S.overrides[st.id+'|'+store];
  if(ov){const f=c.find(x=>x.it.k===ov); if(f) return f}
  return c[0];
}
function compute(){
  const sts=allStaples(), stores=activeStores();
  const rows=sts.map(st=>{
    const per={};let best=null;
    stores.forEach(s=>{const p=pick(st,s.id);per[s.id]=p;if(p&&(!best||p.cost<best.p.cost))best={store:s.id,p}});
    return{st,per,best,need:scaledNeed(st),meal:MN()[st.id]||0};
  });
  const totals={};stores.forEach(s=>{totals[s.id]={sum:0,n:0}});
  let mix=0,mixN=0;
  rows.forEach(r=>{stores.forEach(s=>{const p=r.per[s.id];if(p){totals[s.id].sum+=p.cost;totals[s.id].n++}});if(r.best){mix+=r.best.p.cost;mixN++}});
  return{rows,totals,mix,mixN,stores,total:rows.length};
}

/* ===================== FORMAT ===================== */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function money(usd,opt){
  if(usd==null||isNaN(usd)) return '—';
  if(S.currency==='LBP'){return Math.round(usd*S.fx/1000)*1000===0?'0 LBP':(Math.round(usd*S.fx/1000)*1000).toLocaleString('en-US')+' LBP'}
  const d=usd<10?2:(usd<100?2:1);return '$'+usd.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
}
const qtyTxt=(st,n)=>st.u==='pcs'?Math.round(n)+' pcs':(n>=10?n.toFixed(0):n.toFixed(n<1?2:1).replace(/\.0$/,''))+' '+st.u;
function sizeTxt(sz){if(!sz)return'';if(sz.u==='pc')return sz.q+' pcs';if(sz.q>=1000)return (sz.q/1000)+(sz.u==='g'?' kg':' L');return sz.q+(sz.u==='g'?' g':' ml')}
function age(d){const days=Math.floor((Date.now()-new Date(d+'T00:00:00'))/864e5);return days}
function ageChip(d){const a=age(d);if(isNaN(a))return'';return a>30?'<span class="chip warn">'+a+' days old</span>':'<span class="chip">'+(a<=0?'today':a+'d ago')+'</span>'}

/* ===================== VIEWS ===================== */
const TABS=[['plan','Monthly plan'],['meals','Meal plan'],['list','Shopping list'],['deals','Deals'],['prices','Price search'],['stores','Stores & data']];
let tab=(location.hash||'#plan').slice(1); if(!TABS.find(t=>t[0]===tab)) tab='plan';
function nav(){document.getElementById('nav').innerHTML=TABS.map(t=>`<button data-t="${t[0]}" class="${t[0]===tab?'on':''}">${t[1]}</button>`).join('');
  document.querySelectorAll('#nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;location.hash=tab;render(true)})}
function keepScroll(fn){
  const app=document.getElementById('app'),y=window.scrollY;
  const sc=[...app.querySelectorAll('.scroll')].map(e=>[e.scrollLeft,e.scrollTop]);
  document.querySelectorAll('.acbox').forEach(b=>b.remove());
  app.style.minHeight=app.offsetHeight+'px';
  fn();
  [...app.querySelectorAll('.scroll')].forEach((e,i)=>{if(sc[i]){e.scrollLeft=sc[i][0];e.scrollTop=sc[i][1]}});
  window.scrollTo(0,y);app.style.minHeight='';
}
function render(fresh){
  const go=()=>{nav();document.getElementById('curSel').value=S.currency;const u=document.getElementById('upd');if(u)u.textContent='Prices updated '+new Date(DATA.updatedAt).toLocaleString([], {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});VIEWS[tab]()};
  if(fresh){document.querySelectorAll('.acbox').forEach(b=>b.remove());go();window.scrollTo(0,0);return}
  keepScroll(go);
}
document.getElementById('curSel').onchange=e=>{S.currency=e.target.value;save();render()};
const $app=()=>document.getElementById('app');

function dietBox(){
  const d=dietOf();
  return `<label>Diet<select data-diet="1" style="max-width:260px">${Object.entries(DIETS).map(([k,v])=>`<option value="${k}" ${(S.diet||'none')===k?'selected':''}>${esc(v.n)}</option>`).join('')}</select></label>`;
}
function dietNote(){const d=dietOf();return d.note?`<div class="note" style="margin-top:12px${S.diet==='tayyibat'?';background:var(--warn-bg)':''}"><b>${esc(d.n)}:</b> ${esc(d.note)}</div>`:''}
function setDiet(v){
  const had=S.meal.week.some(day=>SLOTS.some(([sl])=>day[sl]));
  S.diet=DIETS[v]?v:'none';
  S.meal.week.forEach(day=>SLOTS.forEach(([sl])=>{const c=day[sl];if(c&&RBY[c.r]&&!recipeOk(RBY[c.r]))day[sl]=null}));
  S.overrides={};
  save();
  let msg='Diet: '+dietOf().n;
  if(had){const r=autoFill();if(r.ok){window._mealWarn=r.warn;save();msg+=' · week rebuilt for '+target().t+' kcal'}else{msg+=' · '+r.msg}}
  render();toast(msg);
}
function bindDiet(){document.querySelectorAll('[data-diet]').forEach(sl=>sl.onchange=()=>setDiet(sl.value))}
function vPlan(){
  const C=compute();
  const bestStore=C.stores.filter(s=>C.totals[s.id].n===C.total).sort((a,b)=>C.totals[a.id].sum-C.totals[b.id].sum)[0];
  const pct=Math.min(100,C.mix/S.budget*100);
  const missing=C.total-C.mixN;
  const mealShare=C.rows.reduce((a,r)=>a+(r.best&&r.meal>0&&r.need>0?r.best.p.cost*r.meal/r.need:0),0),hasMeals=Object.keys(MN()).length>0;
  let h=`<h2>Monthly plan</h2><p class="sub">Staples for ${S.family} people, priced from real store data (read ${DATA_DATE}). Quantities scale with family size.</p>`;
  h+=`<div class="card" style="margin-bottom:14px"><div class="row">
    <label>Family size<input type="number" id="fam" min="1" max="12" value="${S.family}"></label>
    <label>Monthly budget (USD)<input type="number" id="bud" min="0" value="${S.budget}"></label>
    <label>LBP per USD<input type="number" id="fx" min="1000" step="500" value="${S.fx}"></label>
    ${dietBox()}
  </div>${dietNote()}</div>`;
  h+=`<div class="grid g4" style="margin-bottom:14px">
   <div class="card kpi"><div class="l">Monthly total</div><div class="v">${money(C.mix)}</div><div class="n">${C.mixN} of ${C.total} items priced</div>
     <div class="bargraph"><div class="${C.mix>S.budget?'over':''}" style="width:${pct}%"></div></div>
     <div class="n">${C.mix>S.budget?'<b style="color:var(--bad)">'+money(C.mix-S.budget)+' over budget</b>':money(S.budget-C.mix)+' left of '+money(S.budget)}</div></div>
   ${hasMeals?`<div class="card kpi"><div class="l">From your meal plan</div><div class="v">${money(mealShare)}</div><div class="n">share of the best-mix total · <a href="#meals" data-go="meals">edit meals</a></div></div>`:''}
  </div>`;
  if(missing) h+=`<div class="note">${missing} item${missing>1?'s have':' has'} no matching product at Makhazen, so the total is incomplete. Remove it or change its search words.</div>`;
  h+=`<div class="scroll"><table><thead><tr><th>Item</th><th class="num">Monthly need</th>${C.stores.map(s=>`<th>${esc(s.name)}</th>`).join('')}<th>Best</th><th></th></tr></thead><tbody>`;
  GROUPS.forEach(g=>{
    const rs=C.rows.filter(r=>r.st.g===g); if(!rs.length) return;
    h+=`<tr><td colspan="${C.stores.length+4}" style="background:var(--chip);font-weight:700">${g}</td></tr>`;
    rs.forEach(r=>{
      h+=`<tr><td><b>${esc(r.st.n)}</b></td>
      <td class="num"><b style="font-size:15px">${qtyTxt(r.st,r.need)}</b> <span class="mute small">total</span><div class="mute small" style="margin-top:3px">base <input type="number" step="any" min="0" data-need="${r.st.id}" value="${+(r.st.need*S.family/4).toFixed(2)}" style="width:64px"> ${r.st.u}${r.meal>0?' · meal plan '+qtyTxt(r.st,r.meal)+' (larger one is used)':''}</div></td>`;
      C.stores.forEach(s=>{
        const p=r.per[s.id],isBest=r.best&&r.best.store===s.id&&r.best.p===p&&p;
        if(!p){h+=`<td class="mute">no match</td>`;return}
        const cands=candidates(r.st,s.id);
        const sel=cands.length>1?`<select data-ov="${r.st.id}|${s.id}" style="max-width:190px;font-size:12px;padding:3px 6px;margin-top:4px">${cands.slice(0,14).map(c=>`<option value="${c.it.k}" ${c.it.k===p.it.k?'selected':''}>${esc(c.it.title.slice(0,38))} · ${money(c.cost)}</option>`).join('')}</select>`:'';
        h+=`<td class="${isBest?'best-cell':''}"><div class="pick">${money(p.cost)}${isBest?'<span class="tag">BEST</span>':''}<small>${p.packs} × ${esc(p.it.title.length>46?p.it.title.slice(0,44)+'…':p.it.title)} (${sizeTxt(p.sz)}) @ ${money(p.it.price)}${p.it.was?` <s>${money(p.it.was)}</s>`:''}</small></div>${sel}</td>`;
      });
      h+=`<td>${r.best?`<span class="chip best">${esc(storeById(r.best.store).name.split(' (')[0])}</span>`:''}</td>
      <td><button class="x" title="Remove from plan" data-rm="${r.st.id}">✕</button></td></tr>`;
    });
  });
  h+=`</tbody></table></div>`;
  const rem=STAPLES.filter(s=>S.removed[s.id]);
  h+=`<div class="row" style="margin-top:14px">${rem.length?`<label>Restore removed item<select id="restore"><option value="">Choose…</option>${rem.map(s=>`<option value="${s.id}">${esc(s.n)}</option>`).join('')}</select></label>`:''}
   <div class="card" style="flex:1;min-width:300px"><b>Add your own item</b><div class="row" style="margin-top:8px">
     <label>Name<input id="cn" placeholder="e.g. Tahini"></label>
     <label>Search words<input id="cw" placeholder="tahini"></label>
     <label>Unit<select id="cu"><option value="kg">kg</option><option value="L">L</option><option value="pcs">pcs</option></select></label>
     <label>Need (for ${S.family===1?'1 person':S.family+' people'})<input id="cq" type="number" step="any" value="${+(S.family/4).toFixed(2)}"></label>
     <button class="btn" id="cadd">Add</button></div><div class="mute small" style="margin-top:6px">All search words must appear in the product title. Prices come from any selected store that carries it, plus your manual prices.</div></div></div>`;
  $app().innerHTML=h;
  fam.onchange=e=>{S.family=Math.max(1,+e.target.value||4);save();render()};
  bindDiet();
  bud.onchange=e=>{S.budget=+e.target.value||0;save();render()};
  fx.onchange=e=>{S.fx=+e.target.value||FX_DEFAULT;save();render()};
  document.querySelectorAll('[data-s]').forEach(c=>c.onchange=()=>{S.stores[c.dataset.s]=c.checked;save();render()});
  document.querySelectorAll('[data-need]').forEach(i=>i.onchange=()=>{S.needs[i.dataset.need]=(+i.value||0)*4/S.family;save();render()});
  document.querySelectorAll('[data-ov]').forEach(sl=>sl.onchange=()=>{S.overrides[sl.dataset.ov]=sl.value;save();render()});
  document.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{const id=b.dataset.rm;const cs=S.customStaples.findIndex(c=>c.id===id);if(cs>=0)S.customStaples.splice(cs,1);else S.removed[id]=true;save();render()});
  attachAC(document.getElementById('cw'),(it)=>{const w=it.title.toLowerCase().replace(/[\d.,]+\s*(kg|gr|g|ml|ltr|l|pcs)?\b/g,' ').replace(/\s+/g,' ').trim();document.getElementById('cw').value=w;if(!document.getElementById('cn').value)document.getElementById('cn').value=it.title.replace(/[\d.,]+\s*(kg|gr|g|ml|ltr|l|pcs)\b/ig,'').trim()});
  const rs=document.getElementById('restore');if(rs)rs.onchange=()=>{if(rs.value){delete S.removed[rs.value];save();render()}};
  cadd.onclick=()=>{const n=cn.value.trim(),w=cw.value.trim();if(!n||!w)return;S.customStaples.push({id:'c'+Date.now(),name:n,words:w,u:cu.value,need:(+cq.value||S.family/4)*4/S.family});save();render();document.getElementById('cn').focus()};
}

function vCompare(){
  const C=compute();
  let h=`<h2>Compare stores</h2><p class="sub">Cheapest way to buy each monthly need, per store. Cost includes rounding up to whole packs. Prices read ${DATA_DATE}.</p>`;
  h+=`<div class="scroll"><table><thead><tr><th>Item</th>${C.stores.map(s=>`<th class="num">${esc(s.name)}<div style="text-transform:none;font-weight:400">per kg / L / pc</div></th>`).join('')}<th>Cheapest unit price</th></tr></thead><tbody>`;
  C.rows.forEach(r=>{
    const u=C.stores.map(s=>{const p=r.per[s.id];return p?p.unit:null});
    const valid=u.filter(x=>x!=null),min=valid.length?Math.min(...valid):null;
    h+=`<tr><td><b>${esc(r.st.n)}</b><div class="mute small">per ${r.st.u==='pcs'?'piece':r.st.u}</div></td>`+
      C.stores.map((s,i)=>`<td class="num ${u[i]!=null&&u[i]===min&&valid.length>1?'best-cell':''}">${u[i]==null?'<span class="mute">—</span>':money(u[i])}</td>`).join('')+
      `<td>${min==null?'':esc(storeById(C.stores[u.indexOf(min)].id).name.split(' (')[0])}</td></tr>`;
  });
  h+=`</tbody></table></div><p class="mute small">"—" means that store has no matching sized product in the data. Manual stores fill in as you add prices.</p>`;
  $app().innerHTML=h;
}

function vDeals(){
  const q=(window._dq||'').toLowerCase();
  const disc=ITEMS.makhazen.filter(i=>i.was>i.price&&i.title.toLowerCase().includes(q)).map(i=>({i,off:Math.round((1-i.price/i.was)*100)})).sort((a,b)=>b.off-a.off);
  const promo=ITEMS.makhazen.filter(i=>i.promo&&!(i.was>i.price)&&i.title.toLowerCase().includes(q));
  let h=`<h2>Deals</h2><p class="sub">Only genuine markdowns count as deals here (was-price shown by the store). Items the store merely tags "Promotion" are listed separately.</p>
  <div class="toolbar"><label>Filter<input id="dq" value="${esc(window._dq||'')}" placeholder="chicken, rice…"></label></div>`;
  h+=`<div class="card" style="margin-bottom:14px"><b>Real discounts at Al Makhazen (${disc.length})</b>
   ${disc.length?`<div class="scroll" style="margin-top:10px;max-height:44vh"><table><thead><tr><th>Item</th><th class="num">Now</th><th class="num">Was</th><th class="num">Off</th></tr></thead><tbody>${disc.map(d=>`<tr><td>${esc(d.i.title)}<div class="mute small">${esc(d.i.cat)}</div></td><td class="num"><b>${money(d.i.price)}</b></td><td class="num mute"><s>${money(d.i.was)}</s></td><td class="num"><span class="chip best">-${d.off}%</span></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No markdowns match.</div>'}</div>`;
  const cheap=allStaples().map(st=>{let b=null;activeStores().forEach(s=>{const p=pick(st,s.id);if(p&&(!b||p.unit<b.p.unit))b={s,p}});return{st,b}}).filter(x=>x.b).sort((a,b)=>a.st.g.localeCompare(b.st.g));
  const chg=ITEMS.makhazen.filter(i=>i.prev&&i.prev!==i.price&&i.title.toLowerCase().includes(q)).map(i=>({i,pct:Math.round((i.price/i.prev-1)*100)})).sort((a,b)=>a.pct-b.pct);
  h+=`<div class="card" style="margin-bottom:14px"><b>Price changes since the last update (${chg.length})</b><div class="mute small">Drops first. Compared with the previous daily snapshot of the same branch.</div>
   ${chg.length?`<div class="scroll" style="margin-top:10px;max-height:40vh"><table><thead><tr><th>Item</th><th class="num">Was</th><th class="num">Now</th><th class="num">Change</th><th>When</th></tr></thead><tbody>${chg.slice(0,300).map(c=>`<tr><td>${esc(c.i.title)}</td><td class="num mute">${money(c.i.prev)}</td><td class="num"><b>${money(c.i.price)}</b></td><td class="num"><span class="chip ${c.pct<0?'best':'warn'}">${c.pct<0?'▼':'▲'} ${Math.abs(c.pct)}%</span></td><td>${esc(c.i.chg)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No price changes recorded yet. They appear after the second daily update.</div>'}</div>`;
  h+=`<div class="card" style="margin-bottom:14px"><b>Cheapest unit prices on your staples</b><div class="scroll" style="margin-top:10px;max-height:50vh"><table><thead><tr><th>Item</th><th>Where</th><th>Product</th><th class="num">Per ${'kg / L / pc'}</th></tr></thead><tbody>${cheap.map(x=>`<tr><td><b>${esc(x.st.n)}</b></td><td>${esc(x.b.s.name.split(' (')[0])}</td><td>${esc(x.b.p.it.title)} <span class="mute small">(${sizeTxt(x.b.p.sz)})</span></td><td class="num">${money(x.b.p.unit)}</td></tr>`).join('')}</tbody></table></div></div>`;
  h+=`<div class="card"><b>Tagged "Promotion" but no markdown shown (${promo.length})</b><div class="mute small">These are featured items; the store shows no old price, so I can't call them discounts.</div></div>`;
  $app().innerHTML=h;
  dq.oninput=e=>{window._dq=e.target.value;clearTimeout(window._dt);window._dt=setTimeout(()=>{keepScroll(vDeals);const el=document.getElementById('dq');el.focus();el.setSelectionRange(el.value.length,el.value.length)},250)};
}

function vAdd(){
  const ms=S.manual.slice().reverse();
  let h=`<h2>Add prices</h2><p class="sub">For stores with no online prices (Coop, Rammal, Harkous, or any shop), type in what you actually pay. Each entry keeps its date, so you can see when it goes stale.</p>
  <div class="card" style="margin-bottom:14px"><div class="row">
   <label>Store<select id="ms">${storeList().filter(s=>s.kind==='manual').map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
   <label>Product (as on the label)<input id="mt" placeholder="e.g. Rice Egyptian 1kg" style="width:230px"></label>
   <label>Price<input id="mp" type="number" step="any" min="0" style="width:100px"></label>
   <label>Currency<select id="mc"><option>USD</option><option>LBP</option></select></label>
   <label>Pack size<input id="mq" type="number" step="any" min="0" style="width:84px" placeholder="1"></label>
   <label>Unit<select id="mu"><option value="kg">kg</option><option value="g">g</option><option value="L">L</option><option value="ml">ml</option><option value="pc">pieces</option></select></label>
   <label>Counts as<select id="mst"><option value="">Auto-match by name</option>${allStaples().map(s=>`<option value="${s.id}">${esc(s.n)}</option>`).join('')}</select></label>
   <label>Date<input id="md" type="date" value="${new Date().toISOString().slice(0,10)}"></label>
   <button class="btn" id="madd">Add price</button></div>
   <div class="mute small" style="margin-top:8px">Pick what it counts as so it lands in the right row of your plan. Leave the pack size empty if the size is already in the product name.</div><div id="mhint" class="small" style="margin-top:6px;color:var(--accent)"></div></div>`;
  h+=ms.length?`<div class="scroll"><table><thead><tr><th>Store</th><th>Product</th><th class="num">Price (USD)</th><th>Pack</th><th>Counts as</th><th>Date</th><th></th></tr></thead><tbody>${ms.map(m=>`<tr><td>${esc(storeById(m.store)?.name||m.store)}</td><td>${esc(m.title)}</td><td class="num">${money(m.price)}</td><td>${m.size?sizeTxt(m.size):'<span class="mute">from name</span>'}</td><td>${esc(allStaples().find(s=>s.id===m.staple)?.n||'auto')}</td><td>${esc(m.date)} ${ageChip(m.date)}</td><td><button class="x" data-del="${m.id}">✕</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty card">No manual prices yet.</div>';
  $app().innerHTML=h;
  attachAC(document.getElementById('mt'),(it)=>{
    mt.value=it.title;
    const z=parseSize(it.title,false);
    if(z&&!(parseFloat(mq.value)>0)){const big=z.q>=1000&&z.u!=='pc';mq.value=z.u==='pc'?z.q:(big?z.q/1000:z.q);mu.value=z.u==='pc'?'pc':z.u==='g'?(big?'kg':'g'):(big?'L':'ml')}
    const st=allStaples().find(s=>matches(s,it));if(st)mst.value=st.id;
    document.getElementById('mhint').textContent='Reference: '+storeById(it.store).name.split(' (')[0]+' sells this for '+money(it.price)+' (read '+it.date+').';
  });
  madd.onclick=()=>{
    const title=mt.value.trim(),p=parseFloat(mp.value);if(!title||!(p>0)){alert('Enter a product name and a price.');return}
    let size=null;const q=parseFloat(mq.value);
    if(q>0){const u=mu.value;size=u==='kg'?{u:'g',q:q*1000}:u==='L'?{u:'ml',q:q*1000}:{u:u,q:q}}
    const usd=mc.value==='LBP'?p/S.fx:p;
    S.manual.push({id:Date.now().toString(36),store:ms.value,title,price:usd,size,staple:mst.value,date:md.value});
    for(const k in _candCache)delete _candCache[k];save();render();
  };
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{S.manual=S.manual.filter(m=>m.id!==b.dataset.del);for(const k in _candCache)delete _candCache[k];save();render()});
}

function vStores(){
  let h=`<h2>Stores & data</h2><p class="sub">Where each price comes from, and how fresh it is. Nothing here is guessed: anything not read from a store is marked manual.</p><div class="grid g2">`;
  storeList().forEach(s=>{
    const n=itemsOf(s.id).length;
    h+=`<div class="card storecard"><h3>${esc(s.name)} <span class="chip ${s.kind==='auto'?'auto':s.kind==='snapshot'?'':'warn'}">${s.kind==='auto'?'live catalog snapshot':s.kind==='snapshot'?'staples snapshot':'manual entry'}</span></h3>
    <div class="mute">${esc(s.note)}</div><div style="margin-top:8px"><b>${n.toLocaleString()}</b> prices${s.date?` · read ${s.date} ${ageChip(s.date)}`:''}${s.url&&s.kind!=='manual'?` · <a href="${esc(s.url)}" target="_blank" rel="noopener">source</a>`:''}</div></div>`;
  });
  h+=`</div>`;
  h+=`<div class="card" style="margin-top:14px"><b>Backup and sync</b><div class="mute small" style="margin:4px 0 8px">Your settings and manual prices live in this browser only. Export them to move to another device or to share with family: copy the text, paste it on the other device, press Import.</div>
   <textarea id="bk" spellcheck="false"></textarea><div class="row" style="margin-top:8px"><button class="btn ghost" id="bexp">Export</button><button class="btn" id="bimp">Import</button><button class="btn ghost" id="bres">Reset everything</button></div></div>`;
  h+=`<div class="card" style="margin-top:14px"><b>How it works</b><div class="mute small" style="margin-top:4px">Each staple has matching rules for product names and a unit (kg, L or pieces). For every store the app finds matching products with a readable size, rounds up to whole packs for your monthly need, and picks the lowest total cost (or your choice from the dropdown). Prices are a snapshot, so check the date. Online prices can differ from in-store shelf prices. Quantities are starting estimates scaled to your family size; edit any of them.</div></div>`;
  $app().innerHTML=h;
  bexp.onclick=()=>{bk.value=JSON.stringify(S);bk.select()};
  bimp.onclick=()=>{try{const o=JSON.parse(bk.value);S=Object.assign(defaultState(),o);for(const k in _candCache)delete _candCache[k];save();render();alert('Imported.')}catch(e){alert('That text is not valid backup data.')}};
  bres.onclick=()=>{if(confirm('Delete all your settings and manual prices on this device?')){S=defaultState();for(const k in _candCache)delete _candCache[k];save();render()}};
}

/* ===================== MEAL PLANNER ENGINE ===================== */
const SLOTS=[['b','Breakfast'],['l','Lunch'],['d','Dinner'],['s','Snack'],['s2','Snack 2']];
const SLOT_TYPE={b:'b',l:'l',d:'d',s:'s',s2:'s'};
const TYPE_NAME={b:'Breakfast',l:'Lunch',d:'Dinner',s:'Snack'};
const TYPE_ORDER={b:0,l:1,d:2,s:3};
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const STBY=Object.fromEntries(STAPLES.map(s=>[s.id,s]));
const RBY=Object.fromEntries(RECIPES.map(r=>[r.id,r]));
function defMeal(){return{p:{sex:'m',age:26,h:175,w:85,act:1.375,deficit:500,set:false},days:30,variety:3,
  week:Array.from({length:7},()=>({b:null,l:null,d:null,s:null,s2:null}))}}
function recNut(r){let k=0,p=0;for(const [id,a] of r.i){const n=NUT[id];if(!n)continue;const f=STBY[id].u==='pcs'?a:a/100;k+=n[0]*f;p+=n[1]*f}for(const x of (r.x||[])){k+=x[1];p+=x[2]}return{k,p}}
function cheapUnit(id){
  if(id in _cu) return _cu[id];
  const st=STBY[id];let best=null;
  for(const s of activeStores()){for(const x of candidates(st,s.id)){if(best==null||x.unit<best)best=x.unit}}
  return _cu[id]=best;
}
function recCost(r){if(!r.i.length)return null;let t=0;for(const [id,a] of r.i){const u=cheapUnit(id);if(u==null)return null;t+=STBY[id].u==='pcs'?a*u:a/1000*u}return t}
function inBase(id){return !S.removed[id]&&((S.needs[id]??STBY[id].need)>0)}
function target(){
  const p=S.meal.p;
  const bmr=10*p.w+6.25*p.h-5*p.age+(p.sex==='m'?5:-161);
  const tdee=bmr*p.act, floor=p.sex==='m'?1500:1200, raw=tdee-p.deficit;
  const t=Math.max(floor,Math.round(raw/10)*10);
  return{bmr,tdee,t,floor,raised:raw<floor,loss:Math.max(0,(tdee-t)*7/7700)};
}
function calcMN(){
  const m=S.meal,out={},k=m.days/7*Math.max(1,S.family||1); // one weekly plan, cooked for everyone at the table
  m.week.forEach(day=>SLOTS.forEach(([s])=>{
    const c=day[s];if(!c||!RBY[c.r])return;
    RBY[c.r].i.forEach(([id,a])=>{const amt=a*c.x*k;out[id]=(out[id]||0)+(STBY[id].u==='pcs'?amt:amt/1000)});
  }));
  return out;
}
function MN(){return _mn||(_mn=calcMN())}

/* Realistic daily ceilings per person (g, ml, or pieces for eggs), loosely from common dietary guidance.
   They scale with the calorie target, so a bigger eater gets more room. The planner treats them as limits to stay under. */
const CAP={rice:150,pasta:110,flour:100,bulgur:100,oats:60,sugar:25,oil:25,olive:25,tomatopaste:30,lentils:100,chickpeas:100,foul:250,tuna:70,eggs:2,milk:400,laban:250,labneh:80,cheese:60,butter:20,
 chicken:200,breast:200,mince:120,fish:150,potato:250,onion:100,garlic:8,carrot:120,cucumber:120,banana:150,apple:200,lemon:30,tomato:180,zucchini:200,eggplant:200,cabbage:150,pita:120};
const VEGG=['tomato','cucumber','zucchini','eggplant','cabbage','carrot','onion','garlic'];
const FISHG=['fish','tuna'],MEATG=['chicken','breast','mince'],FRUITG=['apple','banana','lemon'];
function autoFill(){
  const m=S.meal,T=target().t,warn=[];
  const capScale=Math.max(.75,Math.min(1.5,T/2000));
  const stats=RECIPES.filter(recipeOk).map(r=>({r,s:recNut(r),c:recCost(r)})).filter(x=>x.c!=null);
  const by={};
  ['b','l','d','s'].forEach(t=>{
    const L=stats.filter(x=>x.r.t===t);
    const byCost=[...L].sort((a,b)=>a.c/a.s.k-b.c/b.s.k),byProt=[...L].sort((a,b)=>b.s.p/b.s.k-a.s.p/a.s.k);
    L.forEach(x=>x.sc=(byCost.indexOf(x)+byProt.indexOf(x))/Math.max(1,L.length));   // 0 (best) .. 2 (worst)
    by[t]=L;
  });
  const missing=['b','l','d','s'].filter(t=>!by[t].length);
  if(missing.length){return{ok:false,msg:'No '+dietOf().n+' recipes with Makhazen prices for: '+missing.map(t=>TYPE_NAME[t]).join(', ')+'. Check your store selection.'}}
  const vw=m.variety>=4?1.5:m.variety===3?.9:.45;           // how hard repeats are discouraged
  const uses=new Map();
  const grp=(u,ids)=>ids.reduce((a,id)=>a+(u[id]||0),0);
  const dayUse=(sel,f)=>{const u={};const add=(x,k)=>x&&x.r.i.forEach(([id,a])=>{u[id]=(u[id]||0)+a*k});add(sel.b,f);add(sel.l,f);add(sel.d,f);add(sel.s,1);add(sel.s2,1);return u};
  const overOf=u=>{let o=0;for(const id in u){const c=CAP[id];if(c)o+=Math.max(0,u[id]/(c*capScale)-1)}
    o+=Math.max(0,grp(u,VEGG)/(500*capScale)-1)+Math.max(0,grp(u,FISHG)/(150*capScale)-1)+Math.max(0,grp(u,MEATG)/(260*capScale)-1)+Math.max(0,grp(u,FRUITG)/(320*capScale)-1);return o};
  const fOf=sel=>{const kc=x=>x?x.s.k:0,main=kc(sel.b)+kc(sel.l)+kc(sel.d),snk=kc(sel.s)+kc(sel.s2);
    let f=(T-snk)/main;f=Math.max(.5,Math.min(1.8,f));return{f:Math.round(f*20)/20,main,snk}};
  const J=sel=>{const {f,main,snk}=fOf(sel);const o=overOf(dayUse(sel,f));
    const rep=['b','l','d','s','s2'].reduce((a,k)=>a+(sel[k]?(sel[k].sc+vw*(uses.get(sel[k].r.id)||0)):0),0);
    return o*9+rep+Math.abs(f*main+snk-T)/T*6};
  const pickBest=(t,sel,k)=>{let best=null,bj=1e9;for(const x of by[t]){const j=J(Object.assign({},sel,{[k]:x}));if(j<bj){bj=j;best=x}}return best};
  const plan=[];
  for(let d=0;d<7;d++){
    const sel={};
    // greedy seed, then two passes of single-slot improvements so caps and repeats are balanced across the whole day
    sel.b=by.b[0];sel.l=by.l[0];sel.d=by.d[0];sel.s=by.s[0];
    for(let pass=0;pass<3;pass++){
      for(const [k,t] of [['b','b'],['l','l'],['d','d'],['s','s']])sel[k]=pickBest(t,sel,k);
      const {f,main,snk}=fOf(sel);
      if((T-snk)/main>1.35&&!sel.s2)sel.s2=pickBest('s',sel,'s2');
    }
    const {f,main,snk}=fOf(sel);
    const o=overOf(dayUse(sel,f));
    if(Math.abs(f*main+snk-T)/T>.06||o>.15)warn.push(DAYS[d]);
    ['b','l','d','s','s2'].forEach(k=>{if(sel[k])uses.set(sel[k].r.id,(uses.get(sel[k].r.id)||0)+1)});
    const cell=(x,q)=>x?{r:x.r.id,x:q}:null;
    plan.push({b:cell(sel.b,f),l:cell(sel.l,f),d:cell(sel.d,f),s:cell(sel.s,1),s2:cell(sel.s2,1)});
  }
  m.week=plan;
  return{ok:true,warn};
}

/* ===================== AUTOCOMPLETE ===================== */
function suggest(q,max,pref){
  const words=q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if(!words.length) return{list:[],n:0};
  const res=[];
  for(const s of activeStores()){
    for(const it of itemsOf(s.id)){
      const t=it.lt||(it.lt=it.title.toLowerCase());
      let ok=true,sc=0;
      for(const w of words){const i=t.indexOf(w);if(i<0){ok=false;break}sc+=i===0?0:(t[i-1]===' '?1:3)}
      if(ok) res.push([sc+t.length/100-(pref&&pref(it)?6:0)+(/snack|organic|personal|home care|baby|pet care|beverages|kitchen|frozen/i.test(it.cat)?2.5:0),it]);
    }
  }
  res.sort((a,b)=>a[0]-b[0]||a[1].price-b[1].price);
  return{list:res.slice(0,max).map(x=>x[1]),n:res.length};
}
function hl(t,q){
  const ws=q.trim().split(/\s+/).filter(Boolean).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  if(!ws.length) return esc(t);
  return t.split(new RegExp('('+ws.join('|')+')','ig')).map((p,i)=>i%2?'<mark>'+esc(p)+'</mark>':esc(p)).join('');
}
function attachAC(inp,onPick,opt){
  opt=opt||{};
  let box=null,items=[],act=-1;
  const close=()=>{if(box){box.remove();box=null}act=-1};
  const place=()=>{
    if(!box) return;
    if(!document.body.contains(inp)){close();return}
    const r=inp.getBoundingClientRect(),below=innerHeight-r.bottom-12;
    box.style.left=Math.max(8,Math.min(r.left,innerWidth-Math.max(r.width,360)-8))+'px';
    box.style.width=Math.max(r.width,360)+'px';
    if(below<220&&r.top>below){box.style.top='auto';box.style.bottom=(innerHeight-r.top+4)+'px';box.style.maxHeight=Math.min(340,r.top-16)+'px'}
    else{box.style.bottom='auto';box.style.top=(r.bottom+4)+'px';box.style.maxHeight=Math.min(340,below)+'px'}
  };
  const paint=()=>{if(box)box.querySelectorAll('.it').forEach((e,i)=>e.classList.toggle('on',i===act))};
  const draw=()=>{
    const q=inp.value;
    if(!q.trim()){close();return}
    const {list,n}=suggest(q,opt.max||8,opt.pref);items=list;act=-1;
    if(!box){box=document.createElement('div');box.className='acbox';document.body.appendChild(box);
      box.addEventListener('mousedown',e=>{e.preventDefault();const el=e.target.closest('.it');if(el)pick(+el.dataset.i)})}
    if(!list.length){box.innerHTML='<div class="ft">Nothing in the selected stores matches “'+esc(q)+'”</div>';place();return}
    box.innerHTML=list.map((it,i)=>{
      const sz=parseSize(it.title,false),up=sz&&sz.u!=='pc'?it.price/sz.q*1000:null;
      return `<div class="it" data-i="${i}"><div><div>${hl(it.title,q)}</div><div class="mute small">${esc(storeById(it.store).name.split(' (')[0])} · ${esc(it.cat)}</div></div>
      <div class="r"><b>${money(it.price)}</b>${it.was>it.price?` <s class="mute small">${money(it.was)}</s>`:''}${up!=null?`<div class="mute small">${money(up)} / ${sz.u==='ml'?'L':'kg'}</div>`:''}</div></div>`}).join('')+
      (n>list.length?`<div class="ft">${(n-list.length).toLocaleString()} more match. Keep typing to narrow it down.</div>`:'');
    place();
  };
  const pick=i=>{const it=items[i];if(!it)return;close();onPick(it,inp)};
  inp.setAttribute('autocomplete','off');
  inp.addEventListener('input',draw);
  inp.addEventListener('focus',()=>{if(inp.value.trim())draw()});
  inp.addEventListener('blur',close);
  inp.addEventListener('keydown',e=>{
    if(!box||!items.length) return;
    if(e.key==='ArrowDown'){e.preventDefault();act=(act+1)%items.length;paint()}
    else if(e.key==='ArrowUp'){e.preventDefault();act=(act-1+items.length)%items.length;paint()}
    else if(e.key==='Enter'){if(act>=0||opt.enterFirst){e.preventDefault();pick(act>=0?act:0)}}
    else if(e.key==='Escape'){close()}
  });
  window.addEventListener('scroll',place,true);window.addEventListener('resize',place);
}
let _tt;
function toast(m){
  let t=document.getElementById('toast');
  if(!t){t=document.createElement('div');t.id='toast';t.className='toast';document.body.appendChild(t)}
  t.textContent=m;t.style.opacity=1;clearTimeout(_tt);_tt=setTimeout(()=>{t.style.opacity=0},1900);
}
function addExtra(it){
  const ex=S.extras.find(x=>x.k===it.k);
  if(ex)ex.qty++;else S.extras.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),k:it.k,store:it.store,title:it.title,price:it.price,qty:1});
  save();toast('Added to list: '+it.title.slice(0,44));
}
function findItem(k){for(const s of storeList()){const f=itemsOf(s.id).find(i=>i.k===k);if(f)return f}return null}
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-go]');
  if(a){e.preventDefault();tab=a.dataset.go;location.hash=tab;render(true)}
});

/* ===================== PRICE SEARCH (live) ===================== */
function vPrices(){
  const sf=window._ps||'all',sort=window._po||'price';
  $app().innerHTML=`<h2>Price search</h2><p class="sub">Search every product in the selected stores. Suggestions appear as you type; press <b>+ List</b> to put anything on your shopping list.</p>
  <div class="toolbar"><label>Search<input id="pq" value="${esc(window._pq||'')}" placeholder="e.g. rice, labneh, olive oil" style="width:280px"></label>
   <label>Store<select id="ps"><option value="all">All stores</option>${activeStores().map(s=>`<option value="${s.id}" ${sf===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>
   <label>Sort<select id="po"><option value="price" ${sort==='price'?'selected':''}>Price (low to high)</option><option value="unit" ${sort==='unit'?'selected':''}>Unit price</option><option value="name" ${sort==='name'?'selected':''}>Name</option></select></label>
   <span class="mute" id="pcount"></span></div><div id="presults"></div>`;
  const draw=()=>{
    const q=(window._pq||'').toLowerCase().trim(),sf=window._ps||'all',sort=window._po||'price';
    let list=[];
    activeStores().forEach(s=>{if(sf!=='all'&&sf!==s.id)return;itemsOf(s.id).forEach(i=>list.push(i))});
    if(q){const ws=q.split(/\s+/);list=list.filter(i=>{const t=i.title.toLowerCase();return ws.every(w=>t.includes(w))})}
    list=list.map(i=>{const sz=parseSize(i.title,false);return{i,sz,up:sz&&sz.u!=='pc'?i.price/sz.q*1000:null}});
    if(sort==='unit')list.sort((a,b)=>(a.up??1e9)-(b.up??1e9));else if(sort==='name')list.sort((a,b)=>a.i.title.localeCompare(b.i.title));else list.sort((a,b)=>a.i.price-b.i.price);
    const shown=list.slice(0,250);
    document.getElementById('pcount').textContent=list.length.toLocaleString()+' results'+(list.length>250?' (showing first 250)':'');
    document.getElementById('presults').innerHTML=shown.length?`<div class="scroll"><table><thead><tr><th>Product</th><th>Store</th><th class="num">Price</th><th class="num">Per kg / L</th><th>Source</th><th></th></tr></thead><tbody>${shown.map(x=>`<tr><td>${esc(x.i.title)}<div class="mute small">${esc(x.i.cat)}</div></td><td>${esc(storeById(x.i.store).name.split(' (')[0])}</td><td class="num"><b>${money(x.i.price)}</b>${x.i.was>x.i.price?` <s class="mute">${money(x.i.was)}</s>`:''}${x.i.prev&&x.i.prev!==x.i.price?` <span class="chip ${x.i.price<x.i.prev?'best':'warn'}">${x.i.price<x.i.prev?'▼':'▲'} ${Math.abs(Math.round((x.i.price/x.i.prev-1)*100))}%</span>`:''}</td><td class="num">${x.up!=null?money(x.up):'—'}</td><td>${x.i.src?`<a href="${esc(x.i.src)}" target="_blank" rel="noopener">link</a> `:''}${ageChip(x.i.date)}</td><td><button class="btn sm ghost" data-ladd="${x.i.k}">+ List</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty card">No products match.</div>';
    document.querySelectorAll('[data-ladd]').forEach(b=>b.onclick=()=>{const it=findItem(b.dataset.ladd);if(it){addExtra(it);b.textContent='✓ Added';b.classList.remove('ghost')}});
  };
  const pq=document.getElementById('pq'),ps=document.getElementById('ps'),po=document.getElementById('po');
  let t;pq.oninput=()=>{window._pq=pq.value;clearTimeout(t);t=setTimeout(draw,140)};
  ps.onchange=()=>{window._ps=ps.value;draw()};po.onchange=()=>{window._po=po.value;draw()};
  attachAC(pq,it=>{pq.value=it.title;window._pq=it.title;draw()});
  draw();
}

/* ===================== MEAL PLAN VIEW ===================== */
function vMeals(){
  const m=S.meal,p=m.p,T=target();
  const cellK=c=>{if(!c||!RBY[c.r])return[0,0];const n=recNut(RBY[c.r]);return[n.k*c.x,n.p*c.x]};
  const dayTot=m.week.map(d=>SLOTS.reduce((a,[s])=>{const v=cellK(d[s]);return[a[0]+v[0],a[1]+v[1]]},[0,0]));
  const planned=dayTot.filter(t=>t[0]>0);
  const avgK=planned.length?planned.reduce((a,t)=>a+t[0],0)/planned.length:0;
  const optsFor=(s,sel)=>RECIPES.filter(r=>r.t===SLOT_TYPE[s]&&(recipeOk(r)||r.id===sel)).map(r=>`<option value="${r.id}" ${r.id===sel?'selected':''}>${esc(r.n)} · ${Math.round(recNut(r).k)}</option>`).join('');
  const heavy=p.deficit>1000||T.loss>p.w*0.01;
  let h=`<h2>Meal plan</h2><p class="sub">Build one week; it repeats for the number of days you set. The plan is one person's plate at your calorie target, and quantities are multiplied by the number of people set below, so change it to 1 and every need shrinks to one person. Everything you add flows into your Monthly plan and Shopping list automatically. No need for a different recipe every day.</p>`;
  if(!p.set)h+=`<div class="note">These are placeholder numbers (26 years, 175 cm, 85 kg). Enter your real height and weight so the calorie target is right.</div>`;
  h+=`<div class="card" style="margin-bottom:14px"><div class="row">
    <label>Sex<select data-pf="sex"><option value="m" ${p.sex==='m'?'selected':''}>Male</option><option value="f" ${p.sex==='f'?'selected':''}>Female</option></select></label>
    <label>Age<input type="number" data-pf="age" min="14" max="90" value="${p.age}"></label>
    <label>Height (cm)<input type="number" data-pf="h" min="120" max="230" value="${p.h}"></label>
    <label>Weight (kg)<input type="number" data-pf="w" min="35" max="250" step="0.1" value="${p.w}"></label>
    <label>Activity<select data-pf="act">${[[1.2,'Sedentary'],[1.375,'Light (on your feet some)'],[1.55,'Moderate'],[1.725,'Very active']].map(a=>`<option value="${a[0]}" ${p.act===a[0]?'selected':''}>${a[1]}</option>`).join('')}</select></label>
    <label>Daily deficit (kcal)<input type="number" data-pf="deficit" min="100" max="1200" step="50" value="${p.deficit}"></label>
    <label>People eating this plan<input type="number" data-fam="1" min="1" max="12" value="${S.family}"></label>
    ${dietBox()}
    <label>Days to cover<input type="number" data-mf="days" min="1" max="60" value="${m.days}"></label>
    <label>Variety<select data-mf="variety">${[[2,'Rotation: simple (repeats allowed)'],[3,'Rotation: balanced'],[4,'Rotation: very varied']].map(a=>`<option value="${a[0]}" ${m.variety===a[0]?'selected':''}>${a[1]}</option>`).join('')}</select></label>
  </div>${dietNote()}</div>`;
  h+=`<div class="grid g4" style="margin-bottom:14px">
   <div class="card kpi"><div class="l">Maintenance</div><div class="v">${Math.round(T.tdee).toLocaleString()}</div><div class="n">kcal/day (BMR ${Math.round(T.bmr).toLocaleString()})</div></div>
   <div class="card kpi"><div class="l">Daily target</div><div class="v">${T.t.toLocaleString()}</div><div class="n">${T.raised?'<b style="color:var(--warn)">raised to the safety floor of '+T.floor+'</b>':'kcal/day, strict deficit'}</div></div>
   <div class="card kpi"><div class="l">Expected loss</div><div class="v">${T.loss.toFixed(2)} kg</div><div class="n">per week (about 7,700 kcal per kg)</div></div>
   <div class="card kpi"><div class="l">Your plan averages</div><div class="v">${planned.length?Math.round(avgK).toLocaleString():'—'}</div><div class="n">${planned.length?(avgK>T.t*1.03?'<b style="color:var(--bad)">'+Math.round(avgK-T.t)+' kcal over target</b>':Math.round(T.t-avgK)+' kcal under target'):'kcal/day, nothing planned yet'}</div></div>
  </div>`;
  if(heavy)h+=`<div class="note">That deficit is aggressive (over about 1 kg a week or 1,000 kcal a day). A smaller deficit is easier to keep up and safer.</div>`;
  h+=`<div class="row noprint" style="margin-bottom:12px"><button class="btn" id="afill">Auto-fill the week for my deficit</button><button class="btn ghost" id="aclear">Clear week</button>
   <span class="mute small">Auto-fill picks the cheapest high-protein recipes at today's prices and scales portions so each day lands on your target.</span></div>`;
  if(window._mealWarn&&window._mealWarn.length)h+=`<div class="note">${window._mealWarn.join(', ')}: with this diet there are too few recipes to stay under the daily limits for one ingredient (such as eggs or tomatoes) and still reach your calories, so those days lean on it more than ideal. Add a few recipes of your own to widen the choice.</div>`;
  h+=`<div class="scroll"><table><thead><tr><th>Day</th>${SLOTS.map(([s,n])=>`<th>${n}</th>`).join('')}<th class="num">Day total</th></tr></thead><tbody>
   <tr><td class="mute small">Set every day</td>${SLOTS.map(([s])=>`<td class="cell"><select data-all="${s}"><option value="">Choose…</option>${optsFor(s)}</select></td>`).join('')}<td></td></tr>`;
  m.week.forEach((d,i)=>{
    const k=dayTot[i][0],pr=dayTot[i][1],over=k>T.t*1.03;
    h+=`<tr><td><b>${DAYS[i]}</b></td>${SLOTS.map(([s])=>{const c=d[s];const kk=c&&RBY[c.r]?Math.round(cellK(c)[0]):0;
      return `<td class="cell"><select data-cell="${i}|${s}"><option value="">—</option>${optsFor(s,c&&c.r)}</select>${c&&RBY[c.r]?`<div style="margin-top:4px"><span class="mute small">portions ×</span> <input type="number" min="0.25" max="3" step="0.05" data-x="${i}|${s}" value="${c.x}"> <span class="mute small">${kk} kcal</span></div>`:''}</td>`}).join('')}
      <td class="num"><b>${Math.round(k)}</b> kcal<div class="mute small">${Math.round(pr)} g protein</div><div class="daybar"><div class="${over?'over':''}" style="width:${Math.min(100,T.t?k/T.t*100:0)}%"></div></div></td></tr>`;
  });
  h+=`</tbody></table></div>`;
  const mn=MN(),ids=Object.keys(mn).filter(id=>mn[id]>0);
  let tot=0;
  const gr=ids.map(id=>{const st=STBY[id],u=cheapUnit(id),c=u==null?null:mn[id]*u;if(c)tot+=c;return{st,id,amt:mn[id],c}}).sort((a,b)=>a.st.g.localeCompare(b.st.g)||a.st.n.localeCompare(b.st.n));
  h+=`<h2 style="margin-top:22px">What this plan adds to your groceries</h2><p class="sub">For ${S.family} ${S.family===1?'person':'people'} over ${m.days} days (the week above is one person's plate, multiplied by the number of people). Costs here use the cheapest unit price; your Monthly plan rounds up to whole packs.</p>`;
  h+=gr.length?`<div class="scroll" style="max-height:44vh"><table><thead><tr><th>Item</th><th class="num">Needed</th><th class="num">Est. cost</th><th></th></tr></thead><tbody>${gr.map(x=>`<tr><td><b>${esc(x.st.n)}</b></td><td class="num">${qtyTxt(x.st,x.amt)}</td><td class="num">${x.c==null?'—':money(x.c)}</td><td>${inBase(x.id)?'<span class="chip">already in your list</span>':'<span class="chip best">new in your list</span>'}</td></tr>`).join('')}<tr><td><b>Total (approx.)</b></td><td></td><td class="num"><b>${money(tot)}</b></td><td></td></tr></tbody></table></div>
   <div style="margin-top:10px"><button class="btn ghost" data-go="plan">See it in the Monthly plan</button> <button class="btn ghost" data-go="list">Open shopping list</button></div>`:`<div class="empty card">Nothing planned yet. Press Auto-fill, or pick recipes in the grid or the library below.</div>`;
  h+=`<h2 style="margin-top:22px">Recommended recipes</h2><p class="sub">Calories and protein are per serving. Adding a recipe puts it in the week and pulls its ingredients into your groceries.</p>
   <div class="toolbar noprint"><label>Meal<select id="rft"><option value="">All</option>${Object.entries(TYPE_NAME).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
    <label>Search<input id="rfq" placeholder="chicken, lentil…" autocomplete="off"></label>
    <label class="checks" style="flex-direction:row;align-items:center;gap:6px;color:var(--ink);font-weight:500"><input type="checkbox" id="rfc" style="width:auto"> Only recipes my current grocery list already covers</label></div>
   <div id="lib"></div><div id="builder"></div><div id="online"></div>
   <p class="mute small" style="margin-top:14px">Calories and protein are approximate averages for raw or dry weights. Chickpeas and lentils are counted dry, and meat as bought. This is an estimate, not medical advice. If you have a health condition, check the plan with a doctor or dietitian.</p>`;
  $app().innerHTML=h;

  const fr=window._rf||(window._rf={t:'',q:'',cov:false});
  document.getElementById('rft').value=fr.t;document.getElementById('rfq').value=fr.q;document.getElementById('rfc').checked=fr.cov;
  const drawLib=()=>{
    let list=RECIPES.filter(recipeOk).map(r=>({r,n:recNut(r),c:recCost(r)}));
    if(fr.t)list=list.filter(x=>x.r.t===fr.t);
    const q=fr.q.toLowerCase().trim();
    if(q)list=list.filter(x=>x.r.n.toLowerCase().includes(q)||x.r.i.some(([id])=>STBY[id].n.toLowerCase().includes(q)));
    if(fr.cov)list=list.filter(x=>x.r.i.every(([id])=>inBase(id)));
    list.sort((a,b)=>TYPE_ORDER[a.r.t]-TYPE_ORDER[b.r.t]||b.n.p/b.n.k-a.n.p/a.n.k);
    document.getElementById('lib').innerHTML=list.length?`<div class="recipes">${list.map(x=>{
      const r=x.r,newIds=r.i.filter(([id])=>!inBase(id)&&!(MN()[id]>0));
      return `<div class="card rc"><h4>${esc(r.n)}</h4><div class="meta"><span class="chip">${TYPE_NAME[r.t]}</span><span class="chip best">${Math.round(x.n.k)} kcal</span><span class="chip">${Math.round(x.n.p)} g protein</span><span class="chip">${x.c==null?(r.i.length?'no price yet':'no Makhazen items'):money(x.c)+' / serving'}</span>${r.custom?'<span class="chip warn">your recipe</span>':''}</div>
      <div class="mute small">${T.t?Math.round(x.n.k/T.t*100):0}% of your daily target</div>
      <ul>${r.i.map(([id,a])=>`<li>${+a.toFixed(1)}${STBY[id].u==='pcs'?' ×':STBY[id].u==='L'?' ml':' g'} ${esc(STBY[id].n)}</li>`).join('')}${(r.x||[]).map(x=>`<li>${esc(x[0])} <span class="mute">(${Math.round(x[1])} kcal, not in groceries)</span></li>`).join('')}</ul>
      ${newIds.length?`<div class="small" style="color:var(--accent)">Adds to groceries: ${newIds.map(([id])=>esc(STBY[id].n.toLowerCase())).join(', ')}</div>`:''}
      <div class="row noprint" style="margin-top:8px;align-items:center"><select data-rday="${r.id}"><option value="all">Every day</option>${DAYS.map((d,i)=>`<option value="${i}">${d}</option>`).join('')}</select><button class="btn sm" data-radd="${r.id}">Add to plan</button>${r.custom?`<button class="x" data-rdel="${r.id}" title="Delete this recipe">✕</button>`:''}${r.src?`<a class="small" href="${esc(r.src)}" target="_blank" rel="noopener">source</a>`:''}</div></div>`}).join('')}</div>`:'<div class="empty card">No recipes match.</div>';
    document.querySelectorAll('[data-rdel]').forEach(b=>b.onclick=()=>{const id=b.dataset.rdel;S.customRecipes=S.customRecipes.filter(c=>c.id!==id);const ix=RECIPES.findIndex(x=>x.id===id);if(ix>=0)RECIPES.splice(ix,1);delete RBY[id];S.meal.week.forEach(d=>SLOTS.forEach(([sl])=>{if(d[sl]&&d[sl].r===id)d[sl]=null}));save();render()});
    document.querySelectorAll('[data-radd]').forEach(b=>b.onclick=()=>{
      const r=RBY[b.dataset.radd],dv=document.querySelector('[data-rday="'+r.id+'"]').value;
      const days=dv==='all'?[0,1,2,3,4,5,6]:[+dv];
      days.forEach(di=>{
        const day=m.week[di];let slot=r.t;
        if(r.t==='s'){slot=!day.s?'s':!day.s2?'s2':'s'}
        day[slot]={r:r.id,x:1};
      });
      save();render();toast('Added '+r.n+' ('+(dv==='all'?'every day':DAYS[+dv])+')');
    });
  };
  drawLib();renderBuilder();renderOnline();
  document.getElementById('rft').onchange=e=>{fr.t=e.target.value;drawLib()};
  document.getElementById('rfq').oninput=e=>{fr.q=e.target.value;drawLib()};
  document.getElementById('rfc').onchange=e=>{fr.cov=e.target.checked;drawLib()};

  document.querySelectorAll('[data-pf]').forEach(i=>i.onchange=()=>{const k=i.dataset.pf;m.p[k]=k==='sex'?i.value:(+i.value||m.p[k]);m.p.set=true;save();render()});
  bindDiet();
  document.querySelectorAll('[data-fam]').forEach(i=>i.onchange=()=>{S.family=Math.max(1,Math.min(12,Math.round(+i.value)||S.family));save();render()});
  document.querySelectorAll('[data-mf]').forEach(i=>i.onchange=()=>{const k=i.dataset.mf;m[k]=Math.max(1,+i.value||m[k]);save();render()});
  document.querySelectorAll('[data-cell]').forEach(sl=>sl.onchange=()=>{const [d,s]=sl.dataset.cell.split('|'),old=m.week[d][s];m.week[d][s]=sl.value?{r:sl.value,x:old?old.x:1}:null;save();render()});
  document.querySelectorAll('[data-x]').forEach(i=>i.onchange=()=>{const [d,s]=i.dataset.x.split('|');if(m.week[d][s]){m.week[d][s].x=Math.max(.25,Math.min(3,+i.value||1));save();render()}});
  document.querySelectorAll('[data-all]').forEach(sl=>sl.onchange=()=>{if(!sl.value)return;const s=sl.dataset.all;m.week.forEach(day=>{day[s]={r:sl.value,x:1}});save();render()});
  document.getElementById('afill').onclick=()=>{const r=autoFill();if(!r.ok){toast(r.msg);return}window._mealWarn=r.warn;p.set||(0);save();render();toast('Week filled for '+T.t+' kcal/day')};
  document.getElementById('aclear').onclick=()=>{m.week=defMeal().week;window._mealWarn=[];save();render()};
}

/* ===================== SHOPPING LIST ===================== */
function listLines(){
  const C=compute(),lines=[];
  C.rows.forEach(r=>{
    if(!r.best||r.need<=0)return;
    const p=r.best.p;
    lines.push({key:'p|'+r.st.id,store:r.best.store,what:r.st.n,title:p.it.title,packs:p.packs,sz:p.sz,cost:p.cost,meal:r.meal>0});
  });
  S.extras.forEach(x=>lines.push({key:'x|'+x.id,store:x.store,what:'Added by you',title:x.title,packs:x.qty,cost:x.price*x.qty,extra:x}));
  return lines;
}
function vList(){
  const lines=listLines(),C=compute();
  const unpriced=C.rows.filter(r=>!r.best&&r.need>0);
  const total=lines.reduce((a,l)=>a+l.cost,0),left=lines.filter(l=>!S.checked[l.key]).reduce((a,l)=>a+l.cost,0);
  let h=`<h2>Shopping list</h2><p class="sub">Your plan, grouped by the cheapest store for each item, plus anything you add. Tick items as you put them in the basket.</p>
  <div class="card noprint" style="margin-bottom:14px"><div class="row"><label style="flex:1;min-width:280px">Add anything<input id="la" placeholder="Type to search every store, then press Enter or click…" autocomplete="off"></label>
   <button class="btn ghost" id="lcopy">Copy as text</button><button class="btn ghost" id="lclr">Untick all</button><button class="btn ghost" onclick="window.print()">Print</button></div></div>
  <div class="grid g4" style="margin-bottom:14px"><div class="card kpi"><div class="l">List total</div><div class="v">${money(total)}</div><div class="n">${lines.length} lines · ${total>S.budget?'<b style="color:var(--bad)">'+money(total-S.budget)+' over budget</b>':money(S.budget-total)+' under budget'}</div></div>
   <div class="card kpi"><div class="l">Still to buy</div><div class="v">${money(left)}</div><div class="n">${lines.filter(l=>!S.checked[l.key]).length} lines left</div></div></div>`;
  if(unpriced.length)h+=`<div class="note">No price found yet for: ${unpriced.map(r=>esc(r.st.n)).join(', ')}. Makhazen has no matching product for these, so they are left out of the total.</div>`;
  const order=storeList();let any=false;
  order.forEach(s=>{
    const ls=lines.filter(l=>l.store===s.id);if(!ls.length)return;any=true;
    const sub=ls.reduce((a,l)=>a+l.cost,0);
    h+=`<div class="card" style="margin-bottom:14px"><div class="row" style="justify-content:space-between;align-items:center"><b>${esc(s.name)}</b><span class="mute">${ls.length} items · ${money(sub)}</span></div>
     <table style="margin-top:6px"><tbody>${ls.map(l=>{const done=!!S.checked[l.key];
      return `<tr class="${done?'done':''}"><td style="width:28px"><input type="checkbox" data-chk="${esc(l.key)}" ${done?'checked':''} style="width:auto"></td>
      <td><b>${l.extra?esc(l.title):l.packs+' × '+esc(l.title)}</b>${l.sz?` <span class="mute small">(${sizeTxt(l.sz)})</span>`:''}<div class="mute small">${esc(l.what)}${l.meal?' · includes meal plan':''}</div></td>
      <td class="num">${l.extra?`<input type="number" min="1" step="1" value="${l.extra.qty}" data-qty="${l.extra.id}" style="width:64px">`:''}</td>
      <td class="num">${money(l.cost)}</td><td>${l.extra?`<button class="x" data-xdel="${l.extra.id}" title="Remove">✕</button>`:''}</td></tr>`}).join('')}</tbody></table></div>`;
  });
  if(!any)h+=`<div class="empty card">Your list is empty. Add something above, or build a plan first.</div>`;
  $app().innerHTML=h;
  document.querySelectorAll('[data-chk]').forEach(c=>c.onchange=()=>{if(c.checked)S.checked[c.dataset.chk]=1;else delete S.checked[c.dataset.chk];save();render()});
  document.querySelectorAll('[data-qty]').forEach(i=>i.onchange=()=>{const x=S.extras.find(e=>e.id===i.dataset.qty);if(x){x.qty=Math.max(1,Math.round(+i.value||1));save();render()}});
  document.querySelectorAll('[data-xdel]').forEach(b=>b.onclick=()=>{S.extras=S.extras.filter(e=>e.id!==b.dataset.xdel);save();render()});
  document.getElementById('lclr').onclick=()=>{S.checked={};save();render()};
  document.getElementById('lcopy').onclick=()=>{
    const txt=order.map(s=>{const ls=lines.filter(l=>l.store===s.id);if(!ls.length)return'';return '== '+s.name+' ==\n'+ls.map(l=>(S.checked[l.key]?'[x] ':'[ ] ')+(l.extra?l.packs+' × '+l.title:l.packs+' × '+l.title)+' — '+money(l.cost)).join('\n')}).filter(Boolean).join('\n\n');
    const done=()=>toast('List copied');
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(done,()=>fallback());else fallback();
    function fallback(){const t=document.createElement('textarea');t.value=txt;document.body.appendChild(t);t.select();try{document.execCommand('copy');done()}catch(e){toast('Copy failed')}t.remove()}
  };
  const la=document.getElementById('la');
  attachAC(la,(it,inp)=>{addExtra(it);inp.value='';render();document.getElementById('la').focus()},{enterFirst:true});
}

const VIEWS={plan:vPlan,meals:vMeals,list:vList,compare:vCompare,deals:vDeals,prices:vPrices,add:vAdd,stores:vStores};

/* ===================== ONLINE RECIPES & PLATE BUILDER ===================== */
function regRecipe(r){const ix=RECIPES.findIndex(x=>x.id===r.id);if(ix>=0)RECIPES[ix]=r;else RECIPES.push(r);RBY[r.id]=r}
const DEN={oil:.92,olive:.92,milk:1.03,laban:1.03};
// [regex, label, kcal/100g, protein/100g, g per cup, g per item, staple id (what you'd buy at Makhazen) | null, approximate match?, density g/ml]
const SEASON_RE=/black pepper|white pepper|ground pepper|chilli|chili|paprika|cumin|coriander|cinnamon|oregano|thyme|turmeric|bay leaf|bay leaves|parsley|mint\b|cilantro|basil|rosemary|nutmeg|cardamom|saffron|\bcloves?\b|ginger|mustard|vinegar|soy|worcester|ketchup|\bsalt\b|spice|seasoning|herb|dill|sage|allspice|curry|cayenne|garam|zaatar|sumac|msg|tabasco|^pepper|sea salt/;
const ING=[
 [/rice (vinegar|wine|noodle|noodles|flour|paper|stick|vermicelli)/,'Rice product',360,6,0,100,null,0,1],
 [/vinegar|soy sauce|worcester|ketchup|mustard|hot sauce|tabasco|sriracha|fish sauce|oyster sauce/,'Seasoning',150,6,0,2,null,0,1],
 [/stock|broth|bouillon/,'Stock',10,1,240,0,null,0,1],
 [/chicken (breast|fillet|escalope)/,'Chicken breast',120,23,150,170,'breast',0,1],
 [/chicken|poultry/,'Chicken',190,18,150,200,'chicken',1,1],
 [/minced|mince|ground (beef|lamb|turkey)/,'Minced meat',250,18,225,100,'mince',0,1],
 [/beef|steak|lamb|mutton|veal/,'Beef / lamb',220,20,150,150,'mince',1,1],
 [/salmon|mackerel|pilchard/,'Oily fish',208,20,150,150,'fish',1,1],
 [/cod\b|haddock|white fish|tilapia|sea bass|trout|pollock|basa|pangasius|fish fillet|monkfish|^fish/,'White fish',90,19,150,150,'fish',0,1],
 [/tuna/,'Tuna',130,25,150,150,'tuna',0,1],
 [/prawn|shrimp|bacon|sausage|chorizo|\bham\b|pork|salami|pancetta/,'Other meat / seafood',250,17,150,100,null,0,1],
 [/aubergine|eggplant|egg plant/,'Eggplant',25,1,82,250,'eggplant',0,1],
 [/\beggs?\b/,'Egg',143,12.6,243,50,'eggs',0,1],
 [/sweet potato/,'Sweet potato',86,1.6,130,200,'potato',1,1],
 [/potato/,'Potato',77,2,150,170,'potato',0,1],
 [/spring onion|scallion|green onion/,'Spring onion',32,1.8,100,15,null,0,1],
 [/onion|shallot/,'Onion',40,1.1,160,110,'onion',0,1],
 [/garlic/,'Garlic',149,6,136,4,'garlic',0,1],
 [/carrot/,'Carrot',41,0.9,128,70,'carrot',0,1],
 [/tomato (puree|paste)|passata|tomato purée/,'Tomato paste',82,4,260,16,'tomatopaste',0,1],
 [/tomato/,'Tomato',18,0.9,180,120,'tomato',0,1],
 [/cucumber/,'Cucumber',15,0.7,104,200,'cucumber',0,1],
 [/courgette|zucchini/,'Zucchini',17,1.2,124,200,'zucchini',0,1],
 [/cabbage/,'Cabbage',25,1.3,70,500,'cabbage',0,1],
 [/lemon|lime/,'Lemon',29,1.1,240,60,'lemon',0,1.03],
 [/banana/,'Banana',89,1.1,150,120,'banana',0,1],
 [/\bapples?\b/,'Apple',52,0.3,125,180,'apple',0,1],
 [/bell pepper|capsicum|(yellow|red|green|orange) pepper/,'Bell pepper',26,1,150,120,null,0,1],
 [/kale|spinach|lettuce|chard|rocket|arugula|cress|greens/,'Leafy greens',25,2.5,30,100,null,0,1],
 [/broccoli|cauliflower/,'Broccoli / cauliflower',34,2.8,90,300,null,0,1],
 [/mushroom/,'Mushroom',22,3,70,20,null,0,1],
 [/pumpkin|squash|butternut|beetroot|turnip|swede|parsnip|celeriac|leek|celery|fennel/,'Other vegetable',30,1,120,200,null,0,1],
 [/green beans|runner beans/,'Green beans',31,1.8,110,0,null,0,1],
 [/peas|sweetcorn|\bcorn\b|edamame/,'Peas / corn',80,5,150,0,null,0,1],
 [/avocado/,'Avocado',160,2,150,200,null,0,1],
 [/olives?\b(?! oil)/,'Olives',115,0.8,135,4,null,0,1],
 [/raisin|sultana|dates?\b|apricot|prune|\bfig/,'Dried fruit',290,3,150,10,null,0,1],
 [/lentil/,'Lentils',352,25,192,0,'lentils',0,1],
 [/chickpea|garbanzo/,'Chickpeas',364,19,200,0,'chickpeas',0,1],
 [/fava|broad bean|foul|kidney bean|black bean|cannellini|butter bean|haricot|baked bean|beans/,'Beans',100,7,180,0,'foul',1,1],
 [/bulgur|bulghur|couscous|cracked wheat|freekeh/,'Bulgur / couscous',342,12,140,0,'bulgur',0,1],
 [/oats|oatmeal|porridge/,'Oats',389,13,90,0,'oats',0,1],
 [/spaghetti|pasta|penne|fusilli|macaroni|tagliatelle|linguine|rigatoni|farfalle|lasagne|fettuccine|pappardelle|vermicelli|noodle/,'Pasta',357,12,100,0,'pasta',0,1],
 [/\brice\b/,'Rice',360,7,185,0,'rice',0,1],
 [/flour|cornflour|cornstarch/,'Flour',364,10,125,0,'flour',0,1],
 [/sugar|caster|icing|honey|syrup/,'Sugar',387,0,200,0,'sugar',1,1],
 [/olive oil/,'Olive oil',884,0,216,0,'olive',0,0.92],
 [/\boil\b/,'Cooking oil',884,0,216,0,'oil',0,0.92],
 [/peanut butter/,'Peanut butter',588,25,258,0,null,0,1],
 [/butter|ghee|margarine/,'Butter',717,1,227,0,'butter',0,1],
 [/coconut (milk|cream)/,'Coconut milk',197,2,240,0,null,0,1],
 [/milk/,'Milk',61,3.3,245,0,'milk',0,1.03],
 [/yogh?urt|laban/,'Yogurt',60,3.2,245,0,'laban',0,1.03],
 [/feta|halloumi|akkawi|white cheese/,'White cheese',270,18,150,0,'cheese',0,1],
 [/cheese|parmesan|mozzarella|cheddar/,'Cheese',350,22,100,0,'cheese',1,1],
 [/cream|mayonnaise|mayo/,'Cream / mayo',220,2,240,0,null,0,1],
 [/tahini|sesame/,'Tahini',595,17,240,0,null,0,1],
 [/cashew|almond|peanut|walnut|pistachio|pine nut|\bnuts?\b/,'Nuts',580,20,140,0,null,0,1],
 [/chocolate|cocoa|biscuit|cake|jam|marmalade/,'Sweet treat',450,5,200,0,null,0,1],
 [/wine|beer|brandy|rum|vodka|sherry|stout|cider/,'Alcohol',90,0,240,0,null,0,1],
 [/^water|^ice\b/,'Water',0,0,240,0,null,0,1],
 [SEASON_RE,'Seasoning',150,6,0,2,null,0,1]
];
function findEnt(name){const n=name.toLowerCase();return ING.find(e=>e[0].test(n))||null}
function uRe(s){return new RegExp('(?<![a-z])(?:'+s+')(?![a-z])')}
function measureToG(meas,e){
  let s=(meas||'').toLowerCase().trim().replace(/½/g,' 1/2').replace(/¼/g,' 1/4').replace(/¾/g,' 3/4').replace(/⅓/g,' 1/3');
  const den=e?e[8]:1,each=e&&e[5]?e[5]:100;
  if(!s) return 0;
  let q=NaN,m;
  if((m=s.match(/(\d+)\s+(\d+)\/(\d+)/)))q=+m[1]+m[2]/m[3];
  else if((m=s.match(/(\d+)\/(\d+)/)))q=m[1]/m[2];
  else if((m=s.match(/(\d+(?:\.\d+)?)/)))q=+m[1];
  if(isNaN(q)) return /handful/.test(s)?30:/pinch|dash|taste|drizzle|splash|sprinkle|garnish/.test(s)?1:(e&&e[5]?Math.min(e[5],20):5);
  const factor=/large|big/.test(s)?1.3:/small|little/.test(s)?.7:1;
  const paren=s.match(/\((\d+(?:\.\d+)?)\s*(g|ml)\)/);
  const tests=[[uRe('kg|kilo|kilos'),1000],[uRe('g|gr|gram|grams'),1],[uRe('ml'),den],[uRe('l|litre|liter|litres|liters'),1000*den],
    [uRe('cups?'),e&&e[4]?e[4]:240*den],[uRe('tbsp|tblsp|tbls|tbs|tablespoons?|tblspn|tbl'),15*den],[uRe('tsp|teaspoons?'),5*den],
    [uRe('oz|ounces?'),28.35],[uRe('lbs?|pounds?'),453.6]];
  if(uRe('cans?|tins?|jars?|packs?|packets?|bottles?').test(s)){return paren?+paren[1]*q:(uRe('g|gram|grams').test(s)&&!/^\d+\s*(can|tin)/.test(s)?q:400*q)}
  for(const [re,mul] of tests) if(re.test(s)) return q*mul;
  if(uRe('cloves?').test(s)) return q*4;
  if(uRe('slices?').test(s)) return q*30;
  if(uRe('bunch|bunches|sprigs?|handfuls?').test(s)) return q*(/handful|bunch/.test(s)?30:2);
  return q*each*factor;
}
function parseMeal(meal){
  const out=[];
  for(let i=1;i<=20;i++){
    const raw=(meal['strIngredient'+i]||'').trim();if(!raw)continue;
    const meas=(meal['strMeasure'+i]||'').trim(),ent=findEnt(raw);
    const cooked=!!ent&&(ent[6]==='lentils'||ent[6]==='chickpeas')&&/can|tin|cooked|boiled|drained/i.test(meas);
    out.push({raw,meas,ent,g:measureToG(meas,ent),cooked,season:!!ent&&(ent[1]==='Seasoning'||ent[1]==='Water'||ent[1]==='Stock')});
  }
  return out;
}
const avail=st=>!!st&&!!NUT[st]&&cheapUnit(st)!=null;
function ingCalc(ing,sel){
  sel=sel||'auto';
  if(sel==='skip') return{k:0,p:0,skip:true};
  const e=ing.ent;
  let st=sel==='auto'?(e&&avail(e[6])?e[6]:null):(sel==='keep'?null:sel);
  if(st&&avail(st)){
    const s0=STBY[st],g=ing.cooked&&(st==='lentils'||st==='chickpeas')?ing.g*0.4:ing.g;
    const amt=s0.u==='pcs'?ing.g/50:s0.u==='L'?g/(DEN[st]||1):g,f=s0.u==='pcs'?amt:amt/100,n=NUT[st];
    return{k:n[0]*f,p:n[1]*f,st,amt};
  }
  if(ing.userK!=null&&ing.userK!==''){return{k:+ing.userK*ing.g/100,p:0,native:true}}
  if(e){const c=ing.cooked?0.4:1;return{k:e[2]*c*ing.g/100,p:e[3]*c*ing.g/100,native:true}}
  return{k:0,p:0,unknown:true};
}
function olStats(P,sel,serv){
  let k=0,p=0,cost=0;
  const items=P.map((ing,i)=>{const c=ingCalc(ing,sel[i]);k+=c.k;p+=c.p;if(c.st){const u=cheapUnit(c.st);cost+=STBY[c.st].u==='pcs'?c.amt*u:c.amt/1000*u}return c});
  return{k,p,cost,items,kp:k/serv,pp:p/serv,cp:cost/serv};
}
function olMatch(P){
  const rel=P.filter(x=>!x.season);
  const hit=rel.filter(x=>x.ent&&avail(x.ent[6])).length;
  return{hit,tot:rel.length,pct:rel.length?hit/rel.length:0};
}
const OL_CHIPS=[['Chicken breast','chicken_breast'],['Chicken','chicken'],['Minced beef','minced_beef'],['Lamb mince','lamb_mince'],['Beef','beef'],['Cod','cod'],['Salmon','salmon'],['Tuna','tuna'],
  ['Eggs','eggs'],['Rice','rice'],['Lentils','lentils'],['Chickpeas','chickpeas'],['Potatoes','potatoes'],['Spaghetti','spaghetti'],['Courgettes','courgettes'],['Aubergine','aubergine'],['Cabbage','cabbage'],['Couscous','couscous'],['Yogurt','yogurt'],['Feta','feta']];
async function mdb(path){
  const r=await fetch('https://www.themealdb.com/api/json/v1/1/'+path);
  if(!r.ok)throw new Error('HTTP '+r.status);
  return r.json();
}
function olState(){return window._ol||(window._ol={q:'',list:[],busy:false,err:'',open:null,sel:{},serv:{},meal:'d',cache:{}})}
async function olLoad(kind,val){
  const o=olState();o.busy=true;o.err='';o.open=null;olDraw();
  try{
    let meals=[];
    if(kind==='search'){const j=await mdb('search.php?s='+encodeURIComponent(val));meals=j.meals||[]}
    else{
      const j=await mdb('filter.php?i='+encodeURIComponent(val));const ids=(j.meals||[]).slice(0,14).map(m=>m.idMeal);
      meals=(await Promise.all(ids.map(async id=>{if(o.cache[id])return o.cache[id];const d=await mdb('lookup.php?i='+id);return d.meals&&d.meals[0]}))).filter(Boolean);
    }
    meals.forEach(m=>o.cache[m.idMeal]=m);
    o.list=meals.map(m=>m.idMeal);
    if(!meals.length)o.err='No recipes found for that. Try another word.';
  }catch(e){o.err='Could not reach TheMealDB ('+e.message+'). Check your internet connection and try again.'}
  o.busy=false;olDraw();
}
function renderOnline(){
  const box=document.getElementById('online');if(!box)return;
  const o=olState();
  box.innerHTML=`<h2 style="margin-top:22px">Find recipes online</h2><p class="sub">Pulls real recipes from TheMealDB and scores each against your Makhazen list. Anything you don't have gets a swap option, and calories are worked out from the ingredients you actually use.</p>
   <div class="toolbar noprint"><label>Search by name<input id="olq" placeholder="e.g. lentil soup, kofta" value="${esc(o.q)}" style="width:240px"></label><button class="btn" id="olgo">Search</button></div>
   <div class="row noprint" style="margin-bottom:12px"><span class="mute small" style="align-self:center">Or by main ingredient:</span>${OL_CHIPS.map(c=>`<button class="btn sm ghost" data-olchip="${c[1]}">${c[0]}</button>`).join('')}</div>
   <div id="olres"></div>`;
  const q=document.getElementById('olq');
  const go=()=>{o.q=q.value.trim();if(o.q)olLoad('search',o.q)};
  document.getElementById('olgo').onclick=go;q.onkeydown=e=>{if(e.key==='Enter')go()};
  document.querySelectorAll('[data-olchip]').forEach(b=>b.onclick=()=>olLoad('filter',b.dataset.olchip));
  olDraw();
}
function olDraw(){
  const res=document.getElementById('olres');if(!res)return;
  const o=olState(),T=target();
  if(o.busy){res.innerHTML='<div class="empty card">Loading recipes…</div>';return}
  if(o.err){res.innerHTML='<div class="note">'+esc(o.err)+'</div>';return}
  if(!o.list.length){res.innerHTML='';return}
  if(o.open&&o.cache[o.open]){olDetail(res,o.cache[o.open],T);return}
  const all=o.list.map(id=>{const m=o.cache[id],P=parseMeal(m),mt=olMatch(P),st=olStats(P,{},o.serv[id]||4);return{m,P,mt,st}}),rows=all.filter(x=>!x.P.some(dietBlocksIng)),hid=all.length-rows.length;rows.sort((a,b)=>b.mt.pct-a.mt.pct||a.st.k-b.st.k);
  res.innerHTML=`<div class="recipes">${rows.map(({m,mt,st})=>`<div class="card rc">${m.strMealThumb?`<img src="${esc(m.strMealThumb)}/small" alt="" style="width:100%;height:120px;object-fit:cover;border-radius:10px;margin-bottom:8px" loading="lazy">`:''}
    <h4>${esc(m.strMeal)}</h4><div class="mute small">${esc(m.strCategory||'')}${m.strArea?' · '+esc(m.strArea):''}</div>
    <div class="meta"><span class="chip ${mt.pct>=.7?'best':mt.pct>=.4?'':'warn'}">${mt.hit}/${mt.tot} in your list</span><span class="chip">~${Math.round(st.kp)} kcal/plate (4)</span></div>
    <div class="row noprint" style="margin-top:6px"><button class="btn sm" data-olopen="${m.idMeal}">Open &amp; adjust</button></div></div>`).join('')}</div>
    <p class="mute small" style="margin-top:8px">Recipes from <a href="https://www.themealdb.com" target="_blank" rel="noopener">TheMealDB</a>. Sorted by how much of each recipe your Makhazen list already covers.</p>`;
  res.querySelectorAll('[data-olopen]').forEach(b=>b.onclick=()=>{o.open=b.dataset.olopen;keepScroll(olDraw)});
}
function olDetail(res,m,T){
  const o=olState(),id=m.idMeal,P=parseMeal(m),sel=o.sel[id]||(o.sel[id]={}),serv=o.serv[id]||4;
  P.forEach((ing,i)=>{if(ing.userK===undefined&&sel['k'+i]!==undefined)ing.userK=sel['k'+i]});
  const st=olStats(P,sel,serv),mt=olMatch(P);
  const stOpts=STAPLES.filter(s=>NUT[s.id]&&avail(s.id)).sort((a,b)=>a.g.localeCompare(b.g)||a.n.localeCompare(b.n));
  const rows=P.map((ing,i)=>{
    const c=st.items[i],e=ing.ent,auto=e&&avail(e[6]);
    const cur=sel[i]||'auto';
    const autoLbl=auto?(e[7]?'≈ ':'')+STBY[e[6]].n+' (from your list)':'Keep as is (not in groceries)';
    return `<tr><td><b>${esc(ing.raw)}</b><div class="mute small">${esc(ing.meas||'no amount')} ≈ ${Math.round(ing.g)} g${ing.cooked?' cooked':''}</div></td>
      <td><select data-olsel="${i}" style="font-size:12px;max-width:260px"><option value="auto" ${cur==='auto'?'selected':''}>${esc(autoLbl)}</option><option value="keep" ${cur==='keep'?'selected':''}>Keep as is (not in groceries)</option><option value="skip" ${cur==='skip'?'selected':''}>Leave out</option>
      <optgroup label="Swap for something in your list">${stOpts.map(s=>`<option value="${s.id}" ${cur===s.id?'selected':''}>${esc(s.n)}</option>`).join('')}</optgroup></select>
      ${c.unknown?`<div style="margin-top:4px"><input type="number" min="0" step="1" data-olk="${i}" placeholder="kcal per 100 g" style="width:120px;font-size:12px;padding:4px 6px" value="${ing.userK??''}"> <span class="small" style="color:var(--warn)">no calorie data, enter it</span></div>`:''}</td>
      <td class="num">${c.skip?'—':Math.round(c.k)+' kcal'}<div class="mute small">${c.st?'buys '+esc(STBY[c.st].n):c.skip?'':'not bought'}</div></td></tr>`}).join('');
  res.innerHTML=`<div class="card"><div class="row noprint" style="justify-content:space-between;align-items:center"><h4 style="margin:0;font-size:16px">${esc(m.strMeal)}</h4><button class="btn sm ghost" id="olback">← Back to results</button></div>
   <div class="mute small" style="margin:4px 0 10px">${mt.hit} of ${mt.tot} ingredients are in your Makhazen list. Change any row to swap it for something you have.</div>
   <div class="scroll" style="max-height:50vh"><table><thead><tr><th>Ingredient</th><th>Use</th><th class="num">Calories (whole recipe)</th></tr></thead><tbody>${rows}</tbody></table></div>
   <div class="row" style="margin-top:12px;align-items:flex-end"><label>Servings it makes<input type="number" min="1" max="20" id="olserv" value="${serv}"></label>
    <div><div class="mute small">Per plate</div><div style="font-size:20px;font-weight:700">${Math.round(st.kp)} kcal · ${Math.round(st.pp)} g protein</div><div class="mute small">${T.t?Math.round(st.kp/T.t*100):0}% of your daily target · about ${money(st.cp)} per plate</div></div>
    <label>Save as<select id="olmeal">${Object.entries(TYPE_NAME).map(([k,v])=>`<option value="${k}" ${o.meal===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <button class="btn" id="oladd">Save to my recipes</button></div>
   <details style="margin-top:12px"><summary class="mute">Method</summary><p style="white-space:pre-wrap">${esc(m.strInstructions||'')}</p></details>
   <div class="small" style="margin-top:6px"><a href="https://www.themealdb.com/meal/${esc(id)}" target="_blank" rel="noopener">Source: TheMealDB</a></div></div>`;
  document.getElementById('olback').onclick=()=>{o.open=null;keepScroll(olDraw)};
  res.querySelectorAll('[data-olsel]').forEach(s=>s.onchange=()=>{sel[s.dataset.olsel]=s.value;keepScroll(olDraw)});
  res.querySelectorAll('[data-olk]').forEach(i=>i.onchange=()=>{sel['k'+i.dataset.olk]=i.value===''?'':+i.value;keepScroll(olDraw)});
  document.getElementById('olserv').onchange=e=>{o.serv[id]=Math.max(1,Math.min(20,+e.target.value||4));keepScroll(olDraw)};
  document.getElementById('olmeal').onchange=e=>{o.meal=e.target.value};
  document.getElementById('oladd').onclick=()=>{
    const r={id:'o'+id,t:document.getElementById('olmeal').value,n:m.strMeal,i:[],x:[],src:'https://www.themealdb.com/meal/'+id,custom:1};
    const agg={},nat={};let season=[0,0];
    P.forEach((ing,i)=>{const c=st.items[i];if(c.skip)return;
      if(c.st){agg[c.st]=(agg[c.st]||0)+c.amt/serv}
      else if(ing.season){season[0]+=c.k/serv;season[1]+=c.p/serv}
      else{const k=ing.raw;nat[k]=nat[k]||[0,0];nat[k][0]+=c.k/serv;nat[k][1]+=c.p/serv}});
    r.i=Object.entries(agg).map(([k,v])=>[k,Math.round(v*10)/10]);
    r.x=Object.entries(nat).map(([k,v])=>[k,Math.round(v[0]),Math.round(v[1]*10)/10]);
    if(season[0]>0.5)r.x.push(['Seasoning & stock',Math.round(season[0]),Math.round(season[1]*10)/10]);
    S.customRecipes=S.customRecipes.filter(c=>c.id!==r.id).concat(r);regRecipe(r);save();
    window._rf=window._rf||{};render();toast('Saved. Find it in Recommended recipes and add it to your week.');
  };
}

/* ---------- build your own plate ---------- */
function pbState(){return window._pb||(window._pb={name:'',t:'l',serv:2,rows:[]})}
function renderBuilder(){
  const box=document.getElementById('builder');if(!box)return;
  const b=pbState();
  const sts=STAPLES.filter(s=>NUT[s.id]&&s.id!=='salt');
  const inPlan=sts.filter(s=>inBase(s.id)||MN()[s.id]>0),others=sts.filter(s=>!inPlan.includes(s));
  const unit=id=>STBY[id].u==='pcs'?'pcs':STBY[id].u==='L'?'ml':'g';
  const T=target();
  let tk=0,tp=0,tc=0;
  const rowsH=b.rows.map((r,i)=>{
    if(r.kind==='st'){const n=NUT[r.st],f=STBY[r.st].u==='pcs'?r.amt:r.amt/100,k=n[0]*f,p=n[1]*f;tk+=k;tp+=p;const u=cheapUnit(r.st);if(u!=null)tc+=STBY[r.st].u==='pcs'?r.amt*u:r.amt/1000*u;
      return `<tr><td><select data-pbst="${i}" style="font-size:12px"><optgroup label="In your list">${inPlan.map(s=>`<option value="${s.id}" ${s.id===r.st?'selected':''}>${esc(s.n)}</option>`).join('')}</optgroup><optgroup label="Other Makhazen items">${others.map(s=>`<option value="${s.id}" ${s.id===r.st?'selected':''}>${esc(s.n)}</option>`).join('')}</optgroup></select></td>
       <td><input type="number" min="0" step="any" data-pbamt="${i}" value="${r.amt}" style="width:80px"> <span class="mute small">${unit(r.st)}</span></td><td class="num">${Math.round(k)} kcal</td><td><button class="x" data-pbdel="${i}">✕</button></td></tr>`}
    const g=+r.g||0,k=(+r.k||0)*g/100,p=(+r.p||0)*g/100;tk+=k;tp+=p;
    return `<tr><td><input data-pbxn="${i}" value="${esc(r.name)}" placeholder="Item name" style="width:100%;font-size:12px"></td>
     <td><input type="number" min="0" step="any" data-pbxg="${i}" value="${r.g}" style="width:70px"> <span class="mute small">g</span> <input type="number" min="0" step="any" data-pbxk="${i}" value="${r.k}" placeholder="kcal/100g" style="width:90px"></td><td class="num">${Math.round(k)} kcal<div class="mute small">not in groceries</div></td><td><button class="x" data-pbdel="${i}">✕</button></td></tr>`;
  }).join('');
  box.innerHTML=`<h2 style="margin-top:22px">Build your own plate</h2><p class="sub">Add items from your list with the amount for the whole pot or tray. Calories come from the items, then divide by how many plates it makes, so one plate is the average.</p>
   <div class="card"><div class="row" style="align-items:flex-end"><label>Name<input id="pbn" value="${esc(b.name)}" placeholder="e.g. Chicken & rice tray"></label>
    <label>Meal<select id="pbt">${Object.entries(TYPE_NAME).map(([k,v])=>`<option value="${k}" ${b.t===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label>Plates it makes<input type="number" min="1" max="20" id="pbs" value="${b.serv}" style="width:80px"></label>
    <label style="min-width:260px;flex:1">Add from Makhazen (search)<input id="pbq" placeholder="Type to search, e.g. chicken, rice, labneh" autocomplete="off"></label>
    <button class="btn ghost" id="pbadd">+ Item from my list</button><button class="btn ghost" id="pbother">+ Other item</button></div>
    ${b.rows.length?`<div class="scroll" style="margin-top:12px;max-height:40vh"><table><thead><tr><th>Item</th><th>Amount for the whole pot</th><th class="num">Calories</th><th></th></tr></thead><tbody>${rowsH}</tbody></table></div>
    <div class="row" style="margin-top:12px;align-items:center"><div><div class="mute small">Per plate (${b.serv} plate${b.serv>1?'s':''})</div><div style="font-size:20px;font-weight:700">${Math.round(tk/b.serv)} kcal · ${Math.round(tp/b.serv)} g protein</div><div class="mute small">${T.t?Math.round(tk/b.serv/T.t*100):0}% of your daily target · about ${money(tc/b.serv)} per plate</div></div>
     <button class="btn" id="pbsave" style="margin-left:auto">Save to my recipes</button></div>`:`<div class="empty">Nothing added yet. Search above or press a button.</div>`}</div>`;
  const re=()=>keepScroll(renderBuilder);
  document.getElementById('pbn').oninput=e=>{b.name=e.target.value};
  document.getElementById('pbt').onchange=e=>{b.t=e.target.value};
  document.getElementById('pbs').onchange=e=>{b.serv=Math.max(1,Math.min(20,Math.round(+e.target.value||1)));re()};
  const defAmt=id=>STBY[id].u==='pcs'?2:200;
  document.getElementById('pbadd').onclick=()=>{const id=(inPlan[0]||sts[0]).id;b.rows.push({kind:'st',st:id,amt:defAmt(id)});re()};
  document.getElementById('pbother').onclick=()=>{b.rows.push({kind:'x',name:'',g:100,k:'',p:''});re()};
  attachAC(document.getElementById('pbq'),(it,inp)=>{
    const s=STAPLES.find(s=>NUT[s.id]&&matches(s,it));
    if(s)b.rows.push({kind:'st',st:s.id,amt:defAmt(s.id)});
    else b.rows.push({kind:'x',name:it.title,g:100,k:'',p:''});
    inp.value='';re();toast(s?'Added '+s.n:'Not a tracked staple. Enter its kcal per 100 g.');
  },{enterFirst:true,pref:it=>STAPLES.some(s=>NUT[s.id]&&matches(s,it))});
  box.querySelectorAll('[data-pbst]').forEach(s=>s.onchange=()=>{const r=b.rows[+s.dataset.pbst];r.st=s.value;re()});
  box.querySelectorAll('[data-pbamt]').forEach(i=>i.onchange=()=>{b.rows[+i.dataset.pbamt].amt=Math.max(0,+i.value||0);re()});
  box.querySelectorAll('[data-pbxn]').forEach(i=>i.oninput=()=>{b.rows[+i.dataset.pbxn].name=i.value});
  box.querySelectorAll('[data-pbxg]').forEach(i=>i.onchange=()=>{b.rows[+i.dataset.pbxg].g=+i.value||0;re()});
  box.querySelectorAll('[data-pbxk]').forEach(i=>i.onchange=()=>{b.rows[+i.dataset.pbxk].k=i.value;re()});
  box.querySelectorAll('[data-pbdel]').forEach(x=>x.onclick=()=>{b.rows.splice(+x.dataset.pbdel,1);re()});
  const sv=document.getElementById('pbsave');
  if(sv)sv.onclick=()=>{
    if(!b.name.trim()){toast('Give the plate a name first');document.getElementById('pbn').focus();return}
    const r={id:'u'+Date.now().toString(36),t:b.t,n:b.name.trim(),i:[],x:[],custom:1};
    const agg={};
    b.rows.forEach(x=>{if(x.kind==='st')agg[x.st]=(agg[x.st]||0)+x.amt/b.serv;else if(x.name.trim())r.x.push([x.name.trim(),Math.round((+x.k||0)*(+x.g||0)/100/b.serv),Math.round((+x.p||0)*(+x.g||0)/100/b.serv*10)/10])});
    r.i=Object.entries(agg).map(([k,v])=>[k,Math.round(v*10)/10]);
    S.customRecipes.push(r);regRecipe(r);save();pbState().rows=[];pbState().name='';render();toast('Saved. Add it to your week from Recommended recipes.');
  };
}
S.customRecipes.forEach(regRecipe);

render();
