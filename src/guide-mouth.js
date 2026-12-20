// 開場 MP3 每秒 30 個音量樣本，取人聲頻段並平滑成 0–15 級開口幅度。
function createGuideMouth(face) {
  const levels = '00000000016bbbdeddefd820149bbaaaccdeeefeddeb439eeeea3017cb7531000136776410000003adeeca9754200026ab941025777520169877641000028b98510029da731000000000029edbaceedddc99adfeda78ca98653100000000000000000000014bd94115adeccdeeeb426bca6238db412aefecbca744359db4377531029dcb987753100000000000016ceffffb68bcbb72368adfe920015ba6214641016beb5127bc96300000000003aeeec87cefed8212210000017dea62000000000029efda4129ed941000000000029efeeffd748cdc8337addddcdfecbb94100269abdeb4003bffec9410136643332100002574103bffeca8632100147885100000027defd6258742128ddefd87aed8349b941257631000000000000000149efecbb9439dfeb3159989878b9521000028bba89cccca877667744bffd849efd6100000016cc952000000000000000000244579deeeeffedceea8cefeda74100000000000000000000000000279631038bbbcddcccccddda620015beeb620000000000'.split('').map(n=>parseInt(n,16));
  // 依這段錄音的音節標記校正。每組是字、起始時間（百分之一秒）、依序出現的嘴型。
  // 同一個字可從聲母轉到不同韻母；空字代表停頓。
  const syllables = [
    ['',0,'M'],['朋',27,'ME'],['友',50,'IOU'],['傳',77,'SUA'],['來',104,'LAI'],
    ['一',130,'I'],['堆',148,'LUI'],['訊',174,'SÜ'],['息',202,'SI'],['',240,'M'],
    ['要',255,'IAO'],['你',280,'LI'],['查',301,'SA'],['餐',332,'SA'],['廳',361,'LI'],['',398,'M'],
    ['找',404,'SAO'],['信',430,'SI'],['',463,'M'],
    ['翻',490,'FA'],['譯',520,'I'],['日',545,'SE'],['文',568,'UE'],['',601,'M'],
    ['敢',655,'EA'],['跟',682,'E'],['我',706,'UO'],['這',728,'SE'],['隻',747,'SI'],
    ['樹',765,'SU'],['懶',790,'LA'],['比',815,'MI'],['手',836,'SOU'],['速',855,'SU'],['嗎',878,'MA'],['',905,'M'],
    ['第',941,'LI'],['一',960,'I'],['回',975,'UI'],['合',998,'E'],['',1026,'M'],
    ['自',1032,'SI'],['己',1051,'SI'],['複',1072,'FU'],['製',1098,'SE'],['',1126,'M'],
    ['切',1153,'SIE'],['換',1178,'UA'],['程',1200,'SE'],['式',1225,'SE'],['',1259,'M'],
    ['貼',1285,'LIE'],['上',1310,'SA'],['',1343,'M'],
    ['第',1369,'LI'],['二',1393,'E'],['回',1410,'UI'],['合',1431,'E'],['用',1454,'IOU'],
    ['Snap',1485,'SLAM'],['Bar',1526,'MA'],['',1560,'M'],
    ['點',1568,'LIE'],['橘',1601,'SÜ'],['色',1625,'SE'],['文',1650,'UE'],['字',1675,'SI'],['',1700,'M'],
    ['再',1712,'SAI'],['選',1739,'SÜE'],['動',1764,'LO'],['作',1788,'SUO'],
    ['就',1811,'SIU'],['好',1831,'AO'],['',1862,'M'],
    ['同',1901,'LO'],['樣',1921,'IA'],['二',1946,'E'],['十',1964,'SE'],['秒',1983,'MIAO'],['',2011,'M'],
    ['看',2021,'EA'],['看',2045,'EA'],['你',2063,'LI'],['能',2078,'LE'],
    ['多',2091,'LUO'],['做',2110,'SO'],['幾',2131,'SI'],['件',2151,'SIE'],['',2185,'M'],
    ['你',2230,'LI'],['慢',2256,'MA'],['慢',2280,'MA'],['點',2302,'LIE'],['',2336,'M'],
    ['我',2412,'UO'],['先',2436,'SIE'],['瞇',2468,'MI'],['一',2499,'I'],['下',2511,'SIA'],['',2546,'M']
  ];
  // 張口程度、收圓程度、露齒程度。M 代表閉唇，F 代表上齒碰下唇。
  const poses = {
    M:[0,0,0], F:[.16,.1,1], S:[.22,.16,.9], L:[.31,.08,.45],
    A:[1,.08,0], E:[.58,.15,.1], I:[.32,0,.54],
    O:[.9,.72,0], U:[.67,1,0], Ü:[.49,.83,.18]
  };
  const keys = [];
  syllables.forEach(([word,start,phones],index) => {
    const duration = (syllables[index+1]?.[1] ?? start+10)-start;
    const first = 'MFSL'.includes(phones[0]) ? 0 : .23;
    const times = [[.35],[first,.59],[first,.42,.76],[first,.28,.54,.84]][phones.length-1];
    if (!word) {
      keys.push([start,poses.M],[start+duration-1,poses.M]);
    } else {
      for (let j=0;j<phones.length;j++) keys.push([start+duration*times[j],poses[phones[j]]]);
    }
  });
  let current = 0;
  function articulation(time) {
    const at = time*100+2;
    while (current>0 && keys[current][0]>at) current--;
    while (current<keys.length-2 && keys[current+1][0]<=at) current++;
    const [a,from] = keys[current], [b,to] = keys[current+1];
    const t = Math.min(1,(at-a)/(b-a));
    const blend = t*t*(3-2*t);
    return from.map((value,j)=>value+(to[j]-value)*blend);
  }

  // 表情圖各格為 512px。從左嘴角起，每隔 10px 標記一次唇線。
  const lips = {
    sleep:[195,268,267,268,266,264,260,256,250,246,241,236,227,215],
    peek:[178,271,271,273,273,271,267,263,256,253,248,242,231,214],
    press:[190,277,279,284,287,289,289,288,286,284,280,275,267,254],
    smug:[216,197,197,195,191,187,181,175,169,163,160,158,157,153],
    watch:[203,249,250,253,252,251,248,245,241,236,232,227,219,203],
    cheer:[206,207,207,205,201,197,193,189,186,183,180,178,174,168]
  };
  // 歡呼的原圖已經張嘴，依下唇位置縮小開口。
  const lower = [207,219,229,239,248,254,258,259,257,253,245,226,168];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  const image = new Image();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let mood, level, source, frame, unavailable = false;
  const interpolate = (values,i,t) => values[i]*(1-t)+values[i+1]*t;

  // 各格眼眶的中心、半徑及傾斜角。偷看時右眼已閉，得意時保留原本的瞇眼笑。
  const eyes = {
    peek:[[159,230,36,23,-.34]],
    watch:[[182,213,35,25,-.30],[315,160,32,24,-.37]],
    press:[[182,238,35,23,.07],[313,204,30,24,-.48]],
    cheer:[[190,177,33,22,-.33],[315,134,29,21,-.22]],
    sleep:[[174,231,34,22,-.42],[303,175,34,22,-.41]]
  };
  const blinks = [[2.13,.21],[4.67,.26],[6.07,.18],[11.27,.23],[13.38,.19],
    [14.62,.2],[16.97,.22],[20.06,.24],[21.85,.31]];
  const smooth = n => {
    const t = Math.max(0,Math.min(1,n));
    return t*t*(3-2*t);
  };
  function blinkAt(time) {
    if (mood==='sleep') return smooth((time-24.25)/.99);
    for (const [start,length] of blinks) {
      const t = (time-start)/length;
      if (t>=0 && t<=1) return smooth(t/.35)*smooth((1-t)/.54);
    }
    return 0;
  }
  // 從原圖取出閉眼與睜眼的毛皮，邊緣漸淡，使其能貼合不同角度的臉。
  const patches = {};
  function eyePatch(type,index) {
    const key = type+index;
    if (patches[key]) return patches[key];
    const patch = document.createElement('canvas');
    patch.width = 100;
    patch.height = 72;
    const brush = patch.getContext('2d');
    const [x,y,w,h,angle] = eyes[type][index];
    const offset = type==='watch' ? 512 : 0;
    brush.translate(50,36);
    brush.save();
    brush.scale(34/w,22/h);
    brush.rotate(-angle);
    brush.drawImage(image,-x-offset,-y-offset);
    brush.restore();
    brush.scale(1,.71);
    const fade = brush.createRadialGradient(0,0,30,0,0,48);
    fade.addColorStop(0,'black');
    fade.addColorStop(1,'transparent');
    brush.globalCompositeOperation = 'destination-in';
    brush.fillStyle = fade;
    brush.fillRect(-50,-52,100,104);
    patches[key] = patch;
    return patch;
  }
  function eyelids(closed) {
    if (!eyes[mood] || (mood==='sleep' ? closed===1 : !closed)) return;
    eyes[mood].forEach(([x,y,w,h,angle],index)=>{
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.scale(w/34,h/22);
      ctx.save();
      if (mood==='sleep') ctx.drawImage(eyePatch('watch',index),-50,-36);
      const edge = -21+closed*29;
      // 上眼皮降下、下眼皮微微上提，兩者在原圖的眼縫相接。
      ctx.beginPath();
      ctx.moveTo(-50,-36);
      ctx.lineTo(50,-36);
      ctx.lineTo(50,36);
      ctx.lineTo(-50,36);
      ctx.closePath();
      if (closed<1) {
        ctx.moveTo(-36,0);
        ctx.quadraticCurveTo(0,edge*2,36,0);
        ctx.quadraticCurveTo(0,2*(21-13*closed),-36,0);
      }
      ctx.clip('evenodd');
      ctx.drawImage(eyePatch('sleep',index),-50,-36);
      ctx.restore();
      if (closed>.8 && closed<1) {
        ctx.globalAlpha = smooth((closed-.8)*5);
        ctx.drawImage(eyePatch('sleep',index),-50,-36);
      }
      ctx.restore();
    });
  }
  function moveHead(time,energy) {
    const rest = smooth((time-24.1)/1.24);
    const sway = Math.sin(time*2.6)+.38*Math.sin(time*4.6);
    const tilt = sway*.98*(1-rest)-2.5*rest;
    const nod = (1.6*Math.sin(time*4.1)+energy*2.2)*(1-rest)+8*rest;
    canvas.style.transform = 'translateY('+nod/5.12+'%) rotate('+tilt+'deg)';
    face.classList.toggle('dozing',time>=25.24);
  }

  function draw(time) {
    if (motion.matches || unavailable || !image.naturalWidth || !ctx) return clear();
    const pos = (time+.025)*30, i = Math.floor(pos);
    const energy = i+1<levels.length ? interpolate(levels,i,pos-i)/15 : 0;
    const [jaw,round,teeth] = articulation(time);
    const value = Math.round(30*jaw*(.48+.52*energy))/2;
    moveHead(time,energy);
    if (face.dataset.mood!==mood) {
      mood = face.dataset.mood;
      const tile = Object.keys(lips).indexOf(mood);
      ctx.drawImage(image,tile%3*512,Math.floor(tile/3)*512,512,512,0,0,512,512);
      try {
        source = ctx.getImageData(0,0,512,512);
        frame = ctx.getImageData(0,0,512,512);
      } catch {
        unavailable = true;
        return clear();
      }
      level = -1;
      face.append(canvas);
    }
    const closed = Math.round(blinkAt(time)*60)/60;
    const pose = [value,Math.round(round*16),Math.round(teeth*8),closed].join('/');
    if (level===pose) return;
    level = pose;
    const [left,...top] = lips[mood];
    const cheer = mood==='cheer';
    const pixels = frame.data, original = source.data;
    for (let x=0;x<120;x++) {
      const k = Math.floor(x/10), t = x%10/10;
      const line = interpolate(top,k,t);
      const arc = Math.sin(Math.PI*x/120);
      const narrow = arc**(round*round*(cheer ? 1.2 : 10));
      const shape = arc**1.5*narrow;
      const gap = cheer ? interpolate(lower,k,t)-line : 0;
      const open = cheer ? gap*(.035+.965*narrow*value/15) : shape*value*(mood==='sleep' ? 1.55 : 2.4);
      // 沿唇線移動下巴，位移在下方的毛皮上逐漸歸零。
      const end = line+gap+86;
      for (let y=Math.ceil(line);y<end;y++) {
        const p = 4*(512*y+left+x);
        const d = y-line;
        if (d<open && (!cheer || open<6)) {
          const tongue = Math.max(0,Math.min(1,(d/open-.91+.34*shape)*6));
          const light = Math.min(1,open/18)*shape*Math.min(1,(open-d)/4);
          const enamel = 145*teeth*shape*Math.max(0,Math.min(1,open*.55-d))*Math.min(1,d);
          pixels[p] = 24+light*(13+105*tongue)+enamel;
          pixels[p+1] = 10+light*44*tongue+.88*enamel;
          pixels[p+2] = 9+light*42*tongue+.73*enamel;
        } else {
          const sy = d<open ? line+d*gap/open : y+(gap-open)*(end-y)/(end-line-open);
          const q = 4*(512*Math.floor(sy)+left+x);
          const f = sy-Math.floor(sy);
          for (let c=0;c<3;c++) pixels[p+c] = original[q+c]*(1-f)+original[q+c+2048]*f;
        }
      }
    }
    ctx.putImageData(frame,0,0,100,90,270,295);
    eyelids(closed);
  }
  function clear() {
    if (mood) canvas.remove();
    face.classList.remove('dozing');
    mood = null;
  }
  // 重用已內嵌的表情圖，保留未載入或停用動畫時的 CSS 表情。
  function start() {
    if (!image.src) image.src = getComputedStyle(face).backgroundImage.slice(5,-2);
  }
  return {start,draw,clear};
}
