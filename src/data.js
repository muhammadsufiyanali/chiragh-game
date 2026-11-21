'use strict';
// =====================================================================
//  CHIRAGH — kahani, naqshe, achievements aur dukaan
// =====================================================================

const SPK = {
  'Saif': '#4da3ff', 'Dada Rehmat': '#e8c170', 'Bibi Gul': '#e07a5f', 'Tara': '#b8f55a',
  'Kaala Darban': '#e0533f', 'Sargoshi Rani': '#b57bff', 'Patthar Raja': '#5fc9d9',
  'Saaya': '#a3a8d6', 'Diary': '#d9c7a0',
};

const INTRO = [
  ['', 'Noor Nagar... chiraghon ka shehar.'],
  ['', 'Kehte hain sau saal se yahan raat kabhi andheri nahi hui. Har gali, har chhat par chiragh jalte the.'],
  ['', 'Phir ek raat, shehar ke beech purane kunwein se ek SAAYA utha.'],
  ['', 'Usne saari roshni nigal li. Jis par us ka andhera pada, wo patthar ka ho gaya.'],
  ['Dada Rehmat', 'Saif... beta, idhar aao. Mere paas waqt kam hai.'],
  ['Saif', 'Dada! Aap ke haath... wo patthar ban rahe hain!'],
  ['Dada Rehmat', 'Ye lo. Hamare khandaan ka Chiragh. Shehar ki aakhri roshni ab sirf is mein hai.'],
  ['Dada Rehmat', 'Teen Noor-Patthar dhoondo. Jab Chiragh poora hoga, tab hi tum kunwein mein utar kar Saaye ka saamna kar sakoge.'],
  ['Saif', 'Main akela ye kaise karunga, Dada?'],
  ['Dada Rehmat', 'Har jalta hua chiragh tumhara saathi hai... aur yaad rakhna, beta... har andhere ki bhi ek kahani hoti hai...'],
  ['', 'Aur Dada Rehmat ki awaaz hamesha ke liye khamosh ho gayi.'],
];

const THANKS = [
  'Shukriya beta! Allah tumhe khush rakhe!',
  'Main zinda hoon! Chiragh wale, shukriya!',
  'Mere bachche ghar par hain... shukriya, beta!',
  'Tum Rehmat ke pote ho na? Jeete raho!',
  'Roshni wapas aa rahi hai... shukriya!',
];

let chosen = null;
const FINAL = [
  ['Saaya', 'Bas... karo... Chiragh ki roshni ab mujh se zyada hai. Faisla tumhara hai, Saif.'],
  { spk: 'Saif', text: '(Saaya ab kamzor hai. Pardada ki diary ka sach yaad hai. Kya karna chahiye?)', choices: [
    ['Chiragh ki poori roshni se Saaye ko hamesha ke liye mita do', () => { chosen = 'A'; }],
    ['Khandaan ki taraf se maafi maango aur Saaye ko azaad karo', () => { chosen = 'B'; }],
  ] },
];
const END_A = [
  ['', 'Saif ne Chiragh buland kiya. Ek tez safed roshni phaili... aur Saaya hamesha ke liye mit gaya.'],
  ['', 'Noor Nagar ke log jaag gaye. Har gali mein chiragh phir se jal uthe.'],
  ['', 'Lekin us din ke baad shehar ke asmaan par kabhi sitare nazar nahi aaye. Andhere ke saath kuch aur bhi mit gaya tha.'],
  ['Saif', 'Shayad... kuch andhere mitane ke liye nahi, samajhne ke liye hote hain.'],
];
const END_B = [
  ['Saif', 'Saaya... apni taraf se, aur apne poore khandaan ki taraf se... main tum se maafi maangta hoon.'],
  ['Saaya', '...Sau saal mein pehli baar kisi ne ye lafz kahe hain.'],
  ['', 'Saaye ka andhera narm ho gaya, jaise raat ka asmaan. Us mein hazaron sitare chamakne lage.'],
  ['', 'Shehar mein ek ek kar ke chiragh jal uthe, aur patthar bane log jaagne lage.'],
  ['Dada Rehmat', 'Saif! Mujhe pata tha tum sahi raasta chunoge.'],
  ['Tara', 'Dekho! Asmaan sitaron se bhar gaya!'],
  ['Saaya', 'Main phir se Noor Nagar ki raaton ka muhafiz banunga. Aur is baar... dost ban kar.'],
];

// ---------------------------------------------------------------- naqshe
// #=deewar T=darakht ~=paani G=darwaza L=lamp A=arena lamp s=roshni ka tukda h=dil
// V=patthar bana insaan C=khazana D=diary ka panna N=saathi P=Saif B=boss
// dushman: c=saaya-keera w=sargoshi b=bhaari g=patthar-golem x=phatne wala keera
const MAP1 = [
  '########################################',
  '#P.....#..........L..........#.......C.#',
  '#......#..c.......s.......c..#....s....#',
  '#..N...#.....######.....###..#..c......#',
  '#............#....#.....#h#..#.........#',
  '#..L...#.....#.s..#.....#....####.######',
  '#......#.....#....#.....#.....V........#',
  '##.#####.....##.###.....#####..L.....c.#',
  '#...................b..................#',
  '#..c.....L.......c..........######.....#',
  '#.......####...........s....#....#.....#',
  '#.......#..#.V..............#.h..#..w..#',
  '#..s....#..#....##..##......#....#.....#',
  '#.......####....#....#......###.##.....#',
  '#.C.............#.L..#.............L...#',
  '###########################GGG##########',
  '#......................................#',
  '#......................................#',
  '#.......L.......................L......#',
  '#..................B...................#',
  '#......................................#',
  '#......................................#',
  '########################################',
];
const MAP2 = [
  '############################################',
  '#P....TT.....~~~~~.....TT......L......TTT.C#',
  '#.....TT..c..~~~~~..s..TT..w...........T...#',
  '#..L.........~~~~~.....TT.........s.....w..#',
  '#.....TTTT...~~~~~.....TTTTTT..TTTTT.......#',
  '#..N..T......~~~~~..............T......C...#',
  '#.....T..s...........c..........T...TTTTT..#',
  '#.....TTTT...~~~~~......TTTT....T...T..h...#',
  '#............~~~~~...w..T.......L...T......#',
  '#TTTTTTTT....~~~~~......T..s........T..s...#',
  '#.........c..~~~~~TT....TTTT....TTTTT......#',
  '#...s........~~~~~TT..........V............#',
  '#.C.....L....~~~~~.....c.........w.........#',
  '#..........................TTTT............#',
  '#~~~~~....TTTT....L......T....T...TTTTTTTT.#',
  '#~~~~~....T..T...........T.s..T...T........#',
  '#.........TTTT....b......TTTTTT...T..c.....#',
  '#....V.....................................#',
  '##############GGGG##########################',
  '#..........................................#',
  '#.......TT.....................TT..........#',
  '#...L.........................L............#',
  '#..................B.......................#',
  '#.......TT.....................TT..........#',
  '#..........................................#',
  '############################################',
];
const MAP3 = [
  '##########################################',
  '#D....#..............P...........#......C#',
  '#.....#..L.......................L.#.....#',
  '#.....#....#....#.......#....#.....#.....#',
  '#..c..#...................c..........w...#',
  '#.....###.###..........s.......###.###...#',
  '#...s....................................#',
  '#######...#....#..g...#....#.....#########',
  '#........................................#',
  '#..V....L......c...........x....L.....V..#',
  '#.........#######.......#######..........#',
  '####.######.....#.......#.....######.#####',
  '#.......#....s..#...L...#..D..#.......s..#',
  '#...w...#.......#.......#.....#..........#',
  '#.......#..g....#...c...#..x..#....c.....#',
  '#...s...###.#####.......####.##..........#',
  '#..............................g.........#',
  '#..L....C......x.......D.........L....s..#',
  '#........................................#',
  '#........................................#',
  '##################GGGG####################',
  '#........................................#',
  '#...A.......#................#.......A...#',
  '#........................................#',
  '#....................B...................#',
  '#........................................#',
  '#...A.......#................#.......A...#',
  '#........................................#',
  '#........................................#',
  '##########################################',
];
const MAP4 = [
  '####################################',
  '#C...............P.................#',
  '#..L.............................L.#',
  '#......####............####........#',
  '#......#s.#....c.......#.s#....w...#',
  '#......#..#............#..#........#',
  '#.c....##.#............#.##....c...#',
  '#.................g................#',
  '#####.......####L####.......########',
  '#...........#.......#..............#',
  '#..w........#...s...#...x...b......#',
  '#...........#.......#..............#',
  '#....L......###...###.......L......#',
  '#...............h................C.#',
  '################GGGG################',
  '#..................................#',
  '#.....#........................#...#',
  '#..................................#',
  '#..L..............B............L...#',
  '#..................................#',
  '#.....#........................#...#',
  '#..................................#',
  '####################################',
];

const CHAPTERS = [
  {
    name: 'Baab 1: Purana Bazaar', map: MAP1, boss: 'darban', npc: 'gul', dark: .84, theme: 'bazaar', music: 'bazaar',
    pal: { floor: '#6b5a46', gap: '#2a2119', dirt: '#5a4630', roof: '#4a2f24', roofLine: '#5e3b2c', face: '#7a5a40', brick: '#5a412d', trim: '#a07b52' },
    fog: '255,170,90',
    intro: [
      ['Saif', 'Bazaar... itna khamosh pehle kabhi nahi tha.'],
      ['Saif', '{CONTROLS}'],
      ['Saif', 'Wahan koi hil raha hai... Bibi Gul ki chai ki dukaan ke paas! Un se baat karni chahiye.'],
    ],
    npcLines: [
      ['Bibi Gul', 'Saif! Shukr hai tum jaag rahe ho. Main is chai ki angeethi ki garmi ki wajah se bachi rahi.'],
      ['Bibi Gul', 'Suno, Saaya aaya to bazaar ki roshni toot kar bikhar gayi. Saare {N} tukde jama karo.'],
      ['Bibi Gul', 'Jab saare tukde mil jayenge to neeche wala purana darwaza khul jayega. Pehla Noor-Patthar wahin hai.'],
      ['Bibi Gul', 'Raaste mein bujhe hue lamp milenge. Unhe jalao (E). Lamp ki roshni saayon ko jalati hai, aur agar tum gir gaye to wahin se dobara uthoge.'],
      ['Bibi Gul', 'Kuch log patthar ban gaye hain. Un ke paas jao, Chiragh ki garmi unhe azaad kar degi. Aur purane khazane bhi dhoondna, sikke kaam aayenge!'],
      ['Bibi Gul', 'Lekin hoshiyar rehna! Darwaze ke peeche Kaala Darban pehra deta hai.'],
    ],
    npcRepeat: [['Bibi Gul', 'Tukde jama karo, beta. Darwaza neeche hai. Allah tumhari hifazat kare.']],
    gateLines: [['Saif', 'Saare tukde mil gaye! Neeche wala darwaza khul gaya hai.']],
    bossIntro: [
      ['Kaala Darban', 'Chiragh wala ladka... Saaye ne kaha tha tum zaroor aaoge.'],
      ['Saif', 'Raasta chhodo! Mujhe Noor-Patthar chahiye.'],
      ['Kaala Darban', 'Is darwaze ka pehra main sau saal se de raha hoon. Aaj bhi doonga!'],
    ],
    bossDown: [['Kaala Darban', 'Sau saal... ka pehra... khatam...']],
    outro: [
      ['Saif', 'Pehla Noor-Patthar! Chiragh ki lau aur tez ho gayi.'],
      ['Saaya', 'Tum bilkul apne purkhon jaise ho, Saif... wo bhi roshni ke naam par jhoot bolte the.'],
      ['Saif', 'Kaun hai?! Saamne aao!'],
      ['Saaya', 'Jungle mein aao, ladke. Wahan ki sargoshiyaan tumhe sach batayengi.'],
    ],
    diary: [],
  },
  {
    name: 'Baab 2: Sargoshi Jungle', map: MAP2, boss: 'rani', npc: 'tara', dark: .87, theme: 'jungle', music: 'jungle',
    pal: { floor: '#2f5a33', gap: '#1d3a20', dirt: '#5a4a2e', roof: '#1f3a22', roofLine: '#2a4d2c', face: '#3b4a3a', brick: '#2c3a2b', trim: '#5a7a4a', water: '#123552' },
    fog: '120,255,170',
    intro: [
      ['Saif', 'Sargoshi Jungle... yahan ke darakht bhi baatein karte mehsoos hote hain.'],
      ['Saif', 'Wo hari si chamakti cheez kya hai? Koi jugnu?'],
    ],
    npcLines: [
      ['Tara', 'Ruko ruko, maaro mat! Main Tara hoon, is jungle ka aakhri jugnu.'],
      ['Tara', 'Tumhare paas Chiragh hai? Iska matlab tum Rehmat ke pote ho!'],
      ['Tara', 'Ek sach sunoge? Saaya hamesha se bura nahi tha. Sau saal pehle wo raat ka muhafiz tha. Andhere mein shehar ki hifazat karta tha.'],
      ['Tara', 'Phir tumhare pardada ne usay kunwein mein qaid kar diya, taake log sirf unke chiraghon ki izzat karein.'],
      ['Saif', 'Ye... ye jhoot hai!'],
      ['Tara', 'Jungle mein {N} tukde bikhre hain. Darwaza khulega to Sargoshi Rani se khud pooch lena.'],
    ],
    npcRepeat: [['Tara', 'Tukde dhoondo, Saif. Paani ke us paar bhi dekhna!']],
    gateLines: [['Saif', 'Darwaza khul gaya. Sargoshiyaan tez ho rahi hain... wo neeche hai.']],
    bossIntro: [
      ['Sargoshi Rani', 'Sun rahe ho ye sargoshiyaan? Ye wo log hain jinhe tumhare khandaan ne bhula diya.'],
      ['Saif', 'Mujhe sirf sach chahiye!'],
      ['Sargoshi Rani', 'Sach ki qeemat chukani padti hai, chiragh wale!'],
    ],
    bossDown: [['Sargoshi Rani', 'Tara ne... sach kaha tha... Saaya... ek muhafiz tha...']],
    outro: [
      ['Saif', 'Doosra Noor-Patthar. Kya Dada ko ye sab pata tha?'],
      ['Tara', 'Shayad. Lekin poora sach Patthar Mahal mein dafan hai, tumhare pardada Sardar Noor-ud-Din ke mahal mein.'],
      ['Tara', 'Teesra Noor-Patthar bhi wahin hai. Main tumhare saath chalungi, Saif. Ab tum akele nahi ho!'],
    ],
    diary: [],
  },
  {
    name: 'Baab 3: Patthar Mahal', map: MAP3, boss: 'raja', npc: null, dark: .88, theme: 'palace', music: 'palace',
    pal: { floor: '#b8ad92', floor2: '#2d4f52', gap: '#1b2a2c', dirt: '#8a7a5a', roof: '#1f3436', roofLine: '#2c4749', face: '#35575a', brick: '#284446', trim: '#c9a64a' },
    fog: '120,220,255',
    intro: [
      ['Saif', 'Patthar Mahal... bachpan mein Dada yahan ki kahaniyan sunate the.'],
      ['Tara', 'Dekho, mahal ke log bhi patthar ban gaye hain. Un ke paas jao (E), Chiragh ki garmi unhe azaad kar degi.'],
      ['Tara', 'Aur suna hai Sardar ki diary ke panne mahal mein bikhre hain. Asal sach unhi mein likha hai.'],
      ['Saif', 'Phatne wale keeron se door rehna... aur ye patthar ke golem! Inpe Noor-Blast zyada asar karega.'],
    ],
    npcLines: [], npcRepeat: [],
    gateLines: [['Tara', 'Takht-e-Shahi ka darwaza khul gaya! Patthar Raja wahin hai... hoshiyar, Saif.']],
    bossIntro: [
      ['Patthar Raja', 'Kaun hai jo Sardar Noor-ud-Din ke takht ke saamne aaya?'],
      ['Saif', 'Unka pota... aur main sach jaan chuka hoon.'],
      ['Patthar Raja', 'Sach is mahal ki deewaron mein dafan rahega! Mera kavach koi nahi tod sakta!'],
      ['Tara', 'Saif! Uska patthar ka kavach sirf roshni se tootega. Arena ke chaaron lamp jalao (E)!'],
    ],
    bossDown: [['Patthar Raja', 'Kavach... toot gaya... Sardar ka raaz... ab azaad hai...']],
    outro: [
      ['Saif', 'Teesra Noor-Patthar. Chiragh ab poora hai.'],
      ['Saif', 'Pardada ne sirf darr aur ghuroor ki wajah se ye sab kiya... aur hum sau saal tak ek jhoot ke saath jeete rahe.'],
      ['Tara', 'Ab faisla tumhare haath mein hai, Saif. Kunwan tumhara intezar kar raha hai.'],
    ],
    diary: [
      [['Diary', 'Pehla panna: "Aaj phir Saaye ne raat mein bhediyon se shehar ko bachaya. Log usay duayein dete hain... mujhe ye baat chubhti hai."']],
      [['Diary', 'Doosra panna: "Agar log raat ke muhafiz ki izzat karenge, to Sardar ki kaun karega? Maine kunwein ka purana jaadu dhoond liya hai."']],
      [['Diary', 'Aakhri panna: "Maine usay qaid kar diya, aur logon ko bataya ke wo ek bala tha. Kaash koi mera ye gunaah maaf kar sake..."'], ['Saif', 'Pardada... ye aap ne kya kiya.']],
    ],
  },
  {
    name: 'Baab 4: Purana Kunwan', map: MAP4, boss: 'saaya', npc: null, dark: .92, theme: 'well', music: 'well',
    pal: { floor: '#3a3748', gap: '#16141d', dirt: '#2a2735', roof: '#1c1a26', roofLine: '#2a2738', face: '#3d3a4d', brick: '#2b2938', trim: '#5c5878' },
    fog: '170,110,255',
    intro: [
      ['Saif', 'Kunwan... yahin se sab shuru hua tha.'],
      ['Tara', 'Andhera yahan bohat gehra hai. Main tumhare kareeb rahungi.'],
      ['Saif', 'Teen tukde aur... phir Saaya. Is dafa main sirf ladne nahi, sach bolne aaya hoon.'],
    ],
    npcLines: [], npcRepeat: [],
    gateLines: [['Saif', 'Aakhri darwaza... Dada, mujhe himmat do.']],
    bossIntro: [
      ['Saaya', 'Sau saal, Saif. Sau saal is kunwein ke andhere mein.'],
      ['Saaya', 'Main is shehar ki raaton ka muhafiz tha. Aur badle mein mujhe qaid mili.'],
      ['Saif', 'Jo galti mere purkhon ne ki, us ki saza in begunah logon ko kyun?'],
      ['Saaya', 'Kyunki sau saal mein kisi ne... ek baar bhi... maafi nahi maangi!'],
    ],
    bossDown: [], outro: [], diary: [],
  },
];

const ACHS = [
  ['lamp1', 'Pehli Roshni', 'Pehla lamp jalao'],
  ['alllamps', 'Chiraghon ka Shehar', 'Kisi baab ke saare lamp jalao'],
  ['kill50', 'Saaya Shikari', '50 saaye mitao'],
  ['kill150', 'Andhere ka Dushman', '150 saaye mitao'],
  ['combo10', 'Toofan', '10 hit ka combo banao'],
  ['save', 'Rehmdil', '5 logon ko patthar se azaad karo'],
  ['chest', 'Khazana Hunter', '8 khazane kholo'],
  ['rich', 'Ameer Saif', 'Ek waqt mein 200 sikke jama karo'],
  ['dash100', 'Bijli', '100 dafa dash karo'],
  ['nohit', 'Bedaagh', 'Kisi boss ko bina chot khaye haraao'],
  ['diary', 'Raaz-daan', 'Pardada ki diary ke saare panne parho'],
  ['darban', 'Darwaza Toot Gaya', 'Kaala Darban ko haraao'],
  ['rani', 'Khamosh Sargoshiyaan', 'Sargoshi Rani ko haraao'],
  ['raja', 'Patthar Toota', 'Patthar Raja ko haraao'],
  ['endA', 'Bina Sitaron Ki Raat', 'Pehli ending dekho'],
  ['endB', 'Raat Ka Muhafiz', 'Asli ending dekho'],
];

const SHOP = [
  { id: 'hp', label: '+1 Dil', base: 60, fn: () => { stats.maxHp++; } },
  { id: 'light', label: 'Roshni +30', base: 45, fn: () => { stats.light += 30; } },
  { id: 'melee', label: 'Hamla +1', base: 55, fn: () => { stats.melee += 1; } },
  { id: 'blast', label: 'Noor-Blast +2', base: 50, fn: () => { stats.blastDmg += 2; } },
  { id: 'dash', label: 'Tez Dash', base: 40, fn: () => { stats.dashCd = Math.max(.3, stats.dashCd - .1); } },
];

const UPGRADE = {
  spk: '', text: 'Noor-Patthar ki taqat Chiragh mein samaa rahi hai. Ek muft taqat chuno:',
  choices: [
    ['+1 Dil  (zyada zindagi)', () => { stats.maxHp++; }],
    ['Bari Roshni  (zyada door tak roshni + tez hamla)', () => { stats.light += 40; stats.melee += 1; }],
    ['Taqatwar Noor-Blast  (zyada damage, kam energy)', () => { stats.blastDmg += 2; stats.blastCost = Math.max(12, stats.blastCost - 6); }],
  ],
};
