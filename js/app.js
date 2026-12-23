
{
const L=(a,b,c,d,w=8,k='f')=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" class="${k}" stroke-width="${w}"/>`;
const C=(x,y,r,k='ff')=>`<circle cx="${x}" cy="${y}" r="${r}" class="${k}"/>`;
const E=(x,y,rx,ry,r=0)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" class="hot" transform="rotate(${r} ${x} ${y})"/>`;
const R=(x,y,w,h,k='ef')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" class="${k}"/>`;
const A=d=>`<path d="${d}" class="ar" marker-end="url(#ah)"/>`;
const P=(d,w,k='f')=>`<path d="${d}" class="${k}" stroke-width="${w}"/>`;
const arm=(s,e,w,k='f')=>L(s[0],s[1],e[0],e[1],9,k)+L(e[0],e[1],w[0],w[1],8,k);
const leg=(h,k,a,c='f')=>L(h[0],h[1],k[0],k[1],11,c)+L(k[0],k[1],a[0],a[1],9,c);
const floor=y=>L(4,y,196,y,2,'eq');
const svg=(b,v='0 0 200 140')=>`<svg viewBox="${v}" role="img">${b}</svg>`;


const gripSvg=(ok)=>{const lx=ok?60:56,rx=ok?140:144,lh=ok?60:84,rh=ok?140:116;
 return svg(L(16,42,184,42,5,'eq')+R(8,28,10,28)+R(182,28,10,28)+(ok?L(60,30,60,110,1,'gd')+L(140,30,140,110,1,'gd'):'')
 +`<ellipse cx="100" cy="96" rx="32" ry="12" class="ff"/>`+E(100,90,22,5)
 +arm([74,94],[lx,106],[lh,44])+arm([126,94],[rx,106],[rh,44])+C(100,104,9,'ff'));};

const EXN=[
 {id:'w',t:0,d:6,k:'s',n:'Khởi động vai và bả vai',tag:'Làm ấm khớp vai, giúp bả vai ổn định trước khi đẩy nặng',
  meta:[['Xoay vai','1 phút'],['Hít đất bả vai','2 × 10'],['Nghỉ','30"']],sets:['1','2'],rest:30,
  poses:[['scapDown','<b>Hạ</b> · khép bả vai, ngực chùng xuống'],['scapUp','<b>Đẩy</b> · đẩy sàn ra xa, bả vai dang ra']],
  bin:'Khi khép bả vai, ngực hạ xuống',bout:'Khi đẩy sàn, bả vai dang ra',
  form:['Tay thẳng, chỉ bả vai di chuyển: không gập khuỷu','Thân thẳng như tấm ván, siết mông và bụng','Biên độ chỉ 3–5 cm là đúng'],err:[]},
 {id:'a',t:6,d:5,k:'a',n:'Ép ngực máy bướm (pec deck)',tag:'Đánh thức ngực: tìm cảm giác ngực trước khi vào bài đẩy',
  meta:[['Set','2 × 15'],['Nghỉ','60"'],['Nhịp','ép 1s · siết 1s · mở 2s'],['Sức','còn 3 rep']],sets:['1','2'],rest:60,ld:R=>[kg(.35*R),kg(.35*R)],ln:'Máy mỗi hãng nặng nhẹ khác nhau: chỉnh để hết 15 rep vẫn còn dư khoảng 3 rep.',
  poses:[['deckOpen','<b>Mở</b> · nhìn từ trên xuống, tay ngang thân'],['deckShut','<b>Ép</b> · hai tay gặp nhau trước ngực, siết 1s']],
  bin:'Khi mở tay ra, ngực giãn căng',bout:'Khi ép vào, thở hết ra và nín 1s lúc siết',
  why:'Tạ nhẹ, mục tiêu là cảm nhận chứ không phải làm mỏi. Khi vào bài đẩy bạn đã biết ngực "ở đâu", nên dễ dồn lực vào ngực thay vì tay sau.',
  form:['Chỉnh ghế để tay cầm ngang giữa ngực','Ưỡn ngực, kéo bả vai ra sau và xuống, giữ suốt set','Khuỷu hơi cong và cố định: chuyển động từ vai, không từ khuỷu','Tưởng tượng ôm một thân cây lớn, ép bắp tay trong vào nhau'],
  err:[['Vai nhô ra trước lúc ép','giữ lưng dán ghế, bả vai khép'],['Mở tay quá xa ra sau, đau vai','dừng khi tay ngang thân, ngực căng vừa']]},
 {id:'b',t:11,d:15,k:'k',n:'Đẩy ngực tạ đòn, ghế phẳng',tag:'Bài chính để tăng tạ theo tuần, xây độ dày toàn khối ngực',
  meta:[['Làm nóng','10 rep rồi 5 rep, nhẹ dần lên'],['Set chính','3 × 6–8'],['Nghỉ','2\'30"'],['Nhịp','hạ 3s · dừng 1s · đẩy'],['Sức','còn 1–2 rep']],sets:['K1','K2','1','2','3'],warm:2,rest:150,ld:R=>{const sd=t=>r((t-20)/2),w=sd(.72*R),f=x=>x>0?kg(x,'/bên'):'đòn không';return [f(r(w*.35)),f(r(w*.7)),f(w),f(w),f(w)]},ln:'Số trên nút là tạ lắp MỖI BÊN, chưa tính thanh đòn 20 kg. Ví dụ 15 kg/bên = 15 + 15 + 20 = tổng 50 kg. Thanh đòn ở phòng gym bạn khác 20 kg thì giữ nguyên số mỗi bên, tổng sẽ khác. Mức này tính cho kiểu hạ 3 giây và dừng 1 giây, nên nhẹ hơn mức bạn quen đẩy nhanh.',
  poses:[['benchUp','<b>Trên cao</b> · hít sâu vào bụng, siết bụng'],['benchDown','<b>Chạm ngực dưới</b> · dừng 1s rồi đẩy lên']],
  bin:'Hít sâu vào bụng ở trên cao, nín giữ suốt lúc hạ và chạm ngực',bout:'Thở ra mạnh khi đẩy qua điểm khó (khoảng nửa đường lên)',
  form:['Nằm sao cho mắt ngay dưới thanh đòn','Khép và hạ bả vai, ưỡn nhẹ ngực: "đưa ngực lên gặp thanh đòn"','Tay rộng khoảng 1,5 lần vai, ở đáy cẳng tay thẳng đứng','Khuỷu 45–60° so với thân, không bè 90°, không ép sát sườn','Chạm ngực dưới (ngang núm vú), đẩy chéo nhẹ về phía vai','Dừng trước khi khoá khuỷu hẳn để ngực luôn căng'],
  err:[['Nảy tạ khỏi ngực','dừng 1 giây thật sự ở đáy'],['Cổ tay gập ra sau','thanh nằm ở gót bàn tay, cổ tay thẳng hàng cẳng tay'],['Mông nhấc khỏi ghế','bàn chân ép xuống sàn, mông luôn chạm ghế']],
  safe:'Tập nặng thì nhờ người hỗ trợ hoặc đặt thanh chặn an toàn. Luôn nắm ngón cái quanh thanh đòn.'},
 {id:'c',t:26,d:12,k:'a',n:'Đẩy tạ đơn ghế dốc 30°',tag:'Ngực trên, biên độ sâu hơn tạ đòn',
  meta:[['Set','3 × 8–10'],['Nghỉ','2\''],['Nhịp','hạ 3s · đẩy'],['Sức','còn 1 rep']],sets:['1','2','3'],rest:120,ld:R=>Array(3).fill(kg(.24*R,'/tay')),ln:'Mức cho mỗi quả tạ đơn. Phòng gym chỉ có bước 2 kg thì chọn quả nhẹ hơn gần nhất.',
  poses:[['incUp','<b>Trên cao</b> · hai tạ gần nhau trên ngực trên'],['incDown','<b>Đáy</b> · tạ ngang ngực, ngực giãn căng']],
  bin:'Hít vào khi hạ tạ',bout:'Thở ra khi đẩy lên',
  why:'Tạ đơn cho hai tay chụm vào ở đỉnh, đúng chức năng khép tay của ngực, nên ngực làm việc nhiều hơn tay sau so với tạ đòn.',
  form:['Ghế dốc khoảng 30° (2–3 nấc): dốc hơn thì vai trước gánh','Bả vai khép, lưng trên ép vào ghế','Hạ tới khi tạ ngang ngực, cảm giác ngực giãn','Đẩy theo đường vòng nhẹ, hai tạ tiến gần nhau ở đỉnh, không cụng','Nhìn từ phía trước, cẳng tay luôn thẳng đứng'],
  err:[['Ghế dốc 45° trở lên','hạ về khoảng 30°'],['Hạ quá nông','hạ tới khi tạ ngang ngực'],['Khuỷu bè 90°','giữ 45–60°']],
  safe:'Đưa tạ lên: đặt tạ trên đùi, ngả lưng cùng lúc hất đùi đẩy tạ lên vị trí.'},
 {id:'d',t:38,d:9,k:'a',n:'Ép cáp từ thấp lên cao',tag:'Hướng kéo trùng thớ ngực trên, cáp giữ căng suốt biên độ',
  meta:[['Set','3 × 12–15'],['Nghỉ','75"'],['Nhịp','siết 1s ở đỉnh'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:75,ld:R=>Array(3).fill(kg(.09*R,'/bên')),ln:'Mức trên mỗi bên cáp. Ròng rọc có hệ số khác nhau giữa các máy: ưu tiên đúng form và siết được 1 giây ở đỉnh.',
  poses:[['cableLow','<b>Bắt đầu</b> · tay thấp, mở rộng, ngực giãn'],['cableHigh','<b>Kết thúc</b> · tay gặp nhau ngang cằm, siết 1s']],
  bin:'Khi tay hạ xuống và mở ra',bout:'Thở hết ra khi ép lên, nín 1s lúc siết',
  form:['Ròng rọc ở nấc thấp nhất, bước lên một bước, chân trước chân sau','Ưỡn ngực, bả vai ra sau','Khuỷu hơi cong và khoá góc suốt set','Đưa tay lên ngang cằm, hai tay gặp nhau trước mặt'],
  err:[['Gập khuỷu, kéo bằng tay trước','khoá góc khuỷu, chỉ di chuyển ở vai'],['Nhún vai lên tai','hạ vai xuống, cổ dài'],['Lắc người lấy đà','giảm tạ']]},
 {id:'e',t:47,d:8,k:'a',n:'Máy đẩy ngực ngồi + drop set',tag:'Dồn kích thích cuối, đẩy gần hết sức một cách an toàn',
  meta:[['Set','2 × 10–12'],['Set cuối','hết rep → giảm 30% tạ → làm tiếp tới hết sức'],['Nghỉ','90"']],sets:['1','2'],rest:90,ld:R=>{const w=r(.6*R);return [kg(w),kg(w)+' → '+kg(.7*w)]},ln:'Set 2: hết rep ở mức đầu thì giảm ngay xuống mức sau và làm tiếp tới hết sức. Máy khác nhau đòn bẩy khác nhau, buổi đầu hãy dò.',
  poses:[['pressIn','<b>Về</b> · tay cầm ngang giữa ngực'],['pressOut','<b>Đẩy</b> · gần thẳng tay, không khoá khuỷu']],
  bin:'Khi tay cầm về, về chậm 2–3s',bout:'Khi đẩy ra',
  why:'Máy tự giữ thăng bằng nên khi đã mỏi bạn vẫn đẩy tới gần hết sức an toàn, không cần người hỗ trợ.',
  form:['Chỉnh ghế để tay cầm ngang giữa ngực','Lưng dán ghế, bả vai khép suốt set','Đẩy bằng ngực: tưởng tượng ép hai bắp tay vào nhau','Không khoá khuỷu ở cuối'],
  err:[['Ghế quá thấp, tay cầm ngang vai','nâng ghế, vai trước sẽ bớt gánh'],['Vai rời ghế cuối mỗi rep','giữ lưng trên dán ghế']]},
 {id:'f',t:55,d:5,k:'s',n:'Giãn ngực ở khung cửa',tag:'Thả lỏng ngực và vai trước sau buổi tập',
  meta:[['Giữ','2 × 30" mỗi bên']],sets:['Trái','Phải','Trái','Phải'],rest:30,
  poses:[['doorA','<b>Đặt tay</b> · cẳng tay áp khung, khuỷu ngang vai'],['doorB','<b>Nghiêng tới</b> · bước chân lên, ngực căng vừa']],
  bin:'Hít chậm bằng mũi',bout:'Mỗi lần thở ra, nghiêng tới thêm một chút',
  form:['Cẳng tay áp khung cửa, khuỷu ngang vai','Bước chân cùng bên lên trước, nghiêng nhẹ người tới','Căng vừa phải, không đau nhói'],err:[],timer:'Giữ'}
];

const EXB=[
 {id:'a',t:0,d:3,k:'a',n:'Bọ chết (dead bug)',tag:'Kích hoạt: học cách giữ lưng dưới ép sàn khi tay chân di chuyển',
  meta:[['Set','2 × 8 mỗi bên'],['Nghỉ','30"'],['Nhịp','duỗi 2s · về 1s']],sets:['1','2'],rest:30,ld:()=>['8/bên','8/bên'],
  poses:[['dbA','<b>Bắt đầu</b> · tay thẳng lên trần, gối gập 90°'],['dbB','<b>Duỗi</b> · tay và chân đối diện duỗi ra, sát sàn']],
  bin:'Khi kéo tay chân về',bout:'Thở ra dài khi duỗi tay chân, giữ lưng dưới ép sàn',
  form:['Lưng dưới ép sát sàn suốt bài: không có khe hở dưới lưng','Duỗi tay và chân đối diện cùng lúc (tay phải, chân trái)','Chỉ duỗi xa đến mức lưng vẫn ép sàn','Chậm: duỗi 2 giây, về 1 giây'],
  err:[['Lưng dưới cong lên khi duỗi','duỗi ngắn hơn, chân cao hơn'],['Làm nhanh, vung tay','chậm lại, dừng 1 giây ở điểm duỗi']]},
 {id:'b',t:3,d:5,k:'k',n:'Gập bụng cáp quỳ',tag:'Bài chính xây cơ bụng thẳng ("6 múi"): gập thân có tạ',
  meta:[['Set','3 × 10–12'],['Nghỉ','60"'],['Nhịp','gập 1s · dừng 1s · về 2s'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:60,
  ld:(bw,ck)=>Array(3).fill(kg(ck||.4*bw)),ln:'Máy cáp mỗi phòng gym có ròng rọc khác nhau: con số chỉ là điểm xuất phát.',
  poses:[['ccA','<b>Bắt đầu</b> · quỳ, dây thừng ôm hai bên đầu'],['ccB','<b>Gập</b> · cuộn sườn về hông, khuỷu về đùi']],
  bin:'Khi về lại tư thế thẳng, về chậm 2s',bout:'Thở ra hết khi gập, dừng 1s lúc bụng co mạnh nhất',
  form:['Ròng rọc cao nhất, dây thừng; quỳ cách máy khoảng một bước','Hông cố định ngay trên gối: không ngồi lùi về gót','Cuộn cột sống, kéo khuỷu về phía giữa đùi','Tay giữ yên cạnh đầu: tay không kéo, bụng kéo'],
  err:[['Ngồi lùi về gót (gập ở hông)','khoá hông trên gối, chỉ lưng cuộn tròn'],['Kéo bằng tay','giữ tay yên, giảm tạ'],['Đầu chúi trước, lưng thẳng','cằm hướng về ngực, lưng tròn dần']]},
 {id:'c',t:8,d:5,k:'a',n:'Nâng gối treo xà',tag:'Bụng dưới: cuộn hông lên, không chỉ nâng chân',
  meta:[['Set','3 × 8–12'],['Nghỉ','60"'],['Nhịp','lên 1s · dừng 1s · hạ 2s'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:60,ld:()=>Array(3).fill('co gối'),
  ln:'Mức khởi đầu là co gối. Khi làm được 3 × 12 sạch sẽ, chuyển sang duỗi thẳng chân.',
  poses:[['hangA','<b>Treo</b> · vai siết, người không đung đưa'],['hangB','<b>Cuộn</b> · gối lên ngực, xương chậu cuộn lên']],
  bin:'Khi hạ chân xuống chậm',bout:'Thở ra khi cuộn hông lên',
  form:['Treo chắc, kéo vai xuống khỏi tai, siết lưng xô nhẹ','Đưa gối lên rồi cuộn tiếp xương chậu về phía ngực','Hạ chậm 2 giây để không đung đưa','Dừng ở dưới một nhịp trước rep tiếp theo'],
  err:[['Đung đưa lấy đà','hạ chậm, dừng hẳn ở dưới'],['Gối chỉ lên ngang hông','cuộn tiếp hông lên mới là phần của bụng'],['Tuột tay trước khi bụng mỏi','dùng dây kéo (strap) hoặc ghế tựa tay']],
  safe:'Phòng gym không có xà: làm nâng chân trên ghế tựa tay (captain’s chair) hoặc cuộn hông nằm trên ghế phẳng, cùng số set và rep.'},
 {id:'d',t:13,d:4,k:'a',n:'Gập xoay cáp chéo (cao xuống thấp)',tag:'Cơ liên sườn hai bên: xoay thân có kiểm soát',
  meta:[['Set','2 × 10–12 mỗi bên'],['Nghỉ','30" giữa hai bên'],['Nhịp','kéo 1s · về 2s']],sets:['T1','P1','T2','P2'],rest:30,
  ld:bw=>Array(4).fill(kg(.15*bw)),ln:'Mức cho mỗi lượt. T là bên trái, P là bên phải.',
  poses:[['wcA','<b>Bắt đầu</b> · hai tay nắm tay cầm ở trên cao, chéo vai'],['wcB','<b>Kéo</b> · xoay thân, đưa tay chéo xuống hông bên kia']],
  bin:'Khi về lên cao chậm',bout:'Thở ra khi kéo chéo xuống',
  form:['Ròng rọc cao, đứng nghiêng, chân rộng hơn vai','Tay gần thẳng, chuyển động từ thân: ngực xoay theo tay','Xoay trên bàn chân sau như dập tắt điếu thuốc','Về chậm, không để tạ giật thân về'],
  err:[['Kéo bằng tay, thân đứng yên','khoá tay, xoay ngực'],['Cúi gập lưng dưới','giữ ngực mở, gập ở hông nhẹ'],['Giật nhanh','giảm tạ, về 2 giây']]},
 {id:'e',t:17,d:3,k:'a',n:'Plank siết (RKC plank)',tag:'Giữ thân cứng: ngắn nhưng siết hết sức',
  meta:[['Giữ','2 × 20–30"'],['Nghỉ','30"']],sets:['1','2'],rest:30,timer:'Giữ',ld:()=>['giữ 30"','giữ 30"'],
  poses:[['plA','<b>Vào thế</b> · khuỷu dưới vai, thân thẳng'],['plB','<b>Siết</b> · kéo khuỷu về chân, chân về khuỷu, siết mông']],
  bin:'Hít ngắn, nhẹ qua mũi',bout:'Thở ra từng hơi ngắn "xì", không thả lỏng bụng',
  form:['Khuỷu ngay dưới vai, nắm tay siết chặt','Cụp mông, siết mông và đùi hết sức','Kéo khuỷu về phía mũi chân (không di chuyển thật)','Siết đúng thì 20–30 giây đã run: không cần giữ lâu hơn'],
  err:[['Mông võng, lưng dưới cong','cụp mông, siết bụng dưới'],['Mông chổng cao','hạ hông thành đường thẳng vai – gót'],['Giữ 2 phút nhưng thả lỏng','ngắn hơn, siết mạnh hơn']]}
];

const EXT=[
 {id:'a',t:0,d:5,k:'k',n:'Đẩy cáp xuống bằng dây thừng',tag:'Đầu ngoài và đầu trong tay sau: bài chính, dễ tăng tạ',
  meta:[['Set','3 × 10–12'],['Nghỉ','60"'],['Nhịp','đẩy 1s · siết 1s · về 2s'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:60,
  ld:a=>Array(3).fill(kg(a.pd)),ln:'Nếu tập ngay sau buổi ngực, tay sau đã mỏi: set đầu nhẹ hơn 1 nấc rồi dò lên.',
  poses:[['pdUp','<b>Bắt đầu</b> · khuỷu kẹp sườn, cẳng tay cao hơn song song sàn'],['pdDown','<b>Đẩy</b> · duỗi thẳng, tách 2 đầu dây ra hai bên đùi']],
  bin:'Khi cẳng tay về lên chậm 2s',bout:'Thở ra khi đẩy xuống, siết 1s ở dưới',
  form:['Ròng rọc cao nhất, dây thừng; đứng sát máy, người hơi nghiêng trước','Khuỷu kẹp sát sườn và cố định: chỉ cẳng tay di chuyển','Cuối đường tách hai đầu dây ra hai bên đùi, siết 1 giây','Về tới khi cẳng tay cao hơn song song sàn, khuỷu không trôi lên'],
  err:[['Khuỷu trôi ra trước khi về','giảm tạ, khoá khuỷu sát sườn'],['Dồn thân đè xuống','đứng vững, thân giữ yên'],['Cổ tay gập','cổ tay thẳng hàng cẳng tay']]},
 {id:'b',t:5,d:5,k:'a',n:'Duỗi tay qua đầu với cáp',tag:'Đầu dài, phần lớn nhất của tay sau: chỉ căng hết khi tay đưa qua đầu',
  meta:[['Set','3 × 10–12'],['Nghỉ','60"'],['Nhịp','hạ 2s · căng 1s · duỗi'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:60,
  ld:a=>Array(3).fill(kg(a.pd*.75)),
  why:'Một nghiên cứu năm 2023 ghi nhận duỗi tay qua đầu làm tay sau to hơn khoảng 40% so với đẩy cáp xuống với cùng số set, nhờ đầu dài được kéo giãn sâu. Đây là bài đáng giá nhất trong 15 phút.',
  poses:[['ohIn','<b>Căng</b> · quay lưng về máy, tay gập sau đầu'],['ohOut','<b>Duỗi</b> · đưa tay ra trước theo hướng bắp tay']],
  bin:'Khi hạ tay ra sau đầu, cảm thấy căng mặt sau tay',bout:'Thở ra khi duỗi tay',
  form:['Ròng rọc ngang hông, dây thừng; quay lưng về máy, kéo dây qua đầu','Chân trước chân sau, thân nghiêng khoảng 30°, bụng siết','Bắp tay giữ yên cạnh đầu, khuỷu hướng ra trước','Hạ sâu tới khi căng rõ mặt sau tay, dừng 1 giây'],
  err:[['Khuỷu bè rộng ra hai bên','khép khuỷu hẹp bằng vai'],['Ưỡn võng lưng dưới','siết bụng, cụp mông'],['Hạ nông','hạ sâu, đây là phần quan trọng nhất của bài']]},
 {id:'c',t:10,d:4,k:'a',n:'Nằm duỗi tay với tạ đơn',tag:'Cả ba đầu tay sau, đầu dài được kéo giãn nhờ cánh tay nghiêng về phía đầu',
  meta:[['Set','2 × 10–12'],['Sức','set 1 còn 2 rep, set 2 còn 1 rep'],['Nghỉ','60"'],['Nhịp','hạ 2s · duỗi']],sets:['1','2'],rest:60,
  ld:a=>Array(2).fill(kg(a.pd*.35,'/tay')),
  poses:[['lyDown','<b>Hạ</b> · tạ xuống hai bên đầu, phía sau tai; khuỷu chỉ lên và hơi về phía đầu'],['lyUp','<b>Duỗi</b> · gần thẳng tay, không khoá khuỷu']],
  bin:'Khi hạ tạ ra sau đầu',bout:'Thở ra khi duỗi tay lên',
  form:['Vào thế: ngồi cuối ghế, đặt tạ trên đùi, ngả lưng nằm xuống rồi đẩy tạ lên thẳng trên ngực','Lòng bàn tay hướng vào nhau, cánh tay hơi nghiêng về phía đầu (không dựng thẳng đứng) để tay sau luôn căng','Hạ tạ xuống hai bên đầu, phía sau tai; bắp tay đứng yên, chỉ cẳng tay di chuyển','Duỗi tới gần thẳng, không khoá khuỷu','Kết thúc set: đưa tạ về trên ngực, hạ xuống bụng rồi ngồi dậy; không thả tạ qua đầu'],
  err:[['Khuỷu bè ra hai bên','khép khuỷu hẹp bằng vai'],['Cánh tay đung đưa theo, thành bài đẩy','cố định bắp tay, giảm tạ'],['Cánh tay dựng thẳng đứng ở trên','nghiêng nhẹ về phía đầu để tay sau không được nghỉ'],['Hạ nhanh, tạ chạm đầu','hạ đều 2 giây, dừng khi tạ ngang tai']],
  safe:'Tạ đi gần đầu: không làm tới thất bại. Dừng set khi còn khoảng 1 rep, hoặc sớm hơn nếu form bắt đầu lệch. Đau nhói ở khuỷu thì bỏ bài, thay bằng thêm 2 set đẩy cáp xuống.'},
 {id:'d',t:14,d:1,k:'s',n:'Giãn tay sau',tag:'Thả lỏng sau buổi tập',
  meta:[['Giữ','30" mỗi bên']],sets:['Trái','Phải'],rest:30,timer:'Giữ',
  poses:[['tStretch','<b>Giãn</b> · tay gập sau đầu, tay kia kéo nhẹ khuỷu']],
  bin:'Hít chậm bằng mũi',bout:'Mỗi lần thở ra, kéo khuỷu sâu thêm một chút',
  form:['Đưa tay qua đầu, gập khuỷu, bàn tay chạm lưng trên','Tay kia đặt lên khuỷu, kéo nhẹ về phía đầu','Căng vừa phải, không đau nhói'],err:[]}
];
const EXV=[
 {id:'w',t:0,d:5,k:'s',n:'Xoay vai ngoài với cáp',tag:'Khởi động: làm ấm nhóm cơ xoay nhỏ giữ khớp vai ổn định',
  meta:[['Set','2 × 12 mỗi bên'],['Nghỉ','30"']],sets:['T1','P1','T2','P2'],rest:30,ld:()=>Array(4).fill('nhẹ'),
  poses:[['erIn','<b>Bắt đầu</b> · nhìn từ trên, khuỷu kẹp sườn, cẳng tay hướng vào bụng'],['erOut','<b>Xoay ra</b> · cẳng tay mở ra ngoài, khuỷu vẫn sát sườn']],
  bin:'Khi cẳng tay về lại',bout:'Khi xoay cẳng tay ra ngoài',
  form:['Ròng rọc ngang khuỷu, đứng nghiêng, tay xa máy làm việc','Khuỷu gập 90°, kẹp một chiếc khăn giữa khuỷu và sườn','Chỉ cẳng tay xoay như cánh cửa, vai không nhún','Tạ thật nhẹ: đây là khởi động, không phải tập nặng'],err:[]},
 {id:'a',t:5,d:12,k:'k',n:'Đẩy vai tạ đơn ngồi',tag:'Bài đẩy chính: cả khối vai, chủ yếu vai trước và vai giữa',
  meta:[['Làm nóng','1 set nhẹ × 10'],['Set chính','4 × 6–10'],['Nghỉ','2\''],['Nhịp','hạ 2s · đẩy'],['Sức','còn 1–2 rep']],sets:['K','1','2','3','4'],warm:1,rest:120,
  ld:a=>[kg(a.S*.6,'/tay'),...Array(4).fill(kg(a.S,'/tay'))],ln:'Mức cho mỗi quả tạ đơn. Nếu tập cùng ngày sau buổi ngực, vai trước đã mỏi: giảm 2,5 kg nếu không đủ 6 rep.',
  poses:[['spDown','<b>Đáy</b> · tạ ngang tai, cẳng tay thẳng đứng'],['spUp','<b>Đẩy</b> · tạ lên trên đầu, gần nhau, không khoá khuỷu']],
  bin:'Hít vào khi hạ tạ, giữ bụng siết',bout:'Thở ra khi đẩy qua điểm khó',
  form:['Ghế dựng gần thẳng (khoảng 80°), lưng và đầu tựa ghế','Ở đáy, tạ ngang tai, khuỷu hơi chếch ra trước (không bè 90° ngang vai)','Đẩy thẳng lên, hai tạ tiến gần nhau trên đỉnh đầu','Không ưỡn võng lưng dưới để đẩy: siết bụng, mông dán ghế'],
  err:[['Ưỡn lưng thành đẩy ngực dốc','dựng ghế thẳng hơn, giảm tạ'],['Hạ quá nông','hạ tới khi tạ ngang tai'],['Khuỷu bè ngang, đau phía trước vai','chếch khuỷu ra trước khoảng 30°']],
  safe:'Đau nhói phía trước vai khi đẩy: dừng bài, giảm biên độ hoặc đổi sang máy đẩy vai. Mỏi là bình thường, đau nhói thì không.'},
 {id:'b',t:17,d:8,k:'a',n:'Nâng tạ đơn sang ngang',tag:'Vai giữa: phần làm vai rộng ra, nhìn từ phía trước rõ nhất',
  meta:[['Set','4 × 12–15'],['Nghỉ','60"'],['Nhịp','lên 1s · hạ 3s'],['Sức','còn 1–2 rep']],sets:['1','2','3','4'],rest:60,
  ld:a=>Array(4).fill(kg(a.S*.42,'/tay')),ln:'Tạ nhẹ là đúng: vai giữa là cơ nhỏ. Không lên tới ngang vai với form sạch thì giảm tạ.',
  poses:[['lrDown','<b>Bắt đầu</b> · tay buông, người hơi nghiêng trước'],['lrUp','<b>Nâng</b> · khuỷu dẫn đường, lên tới ngang vai']],
  bin:'Khi hạ tạ xuống chậm 3s',bout:'Khi nâng tạ lên',
  form:['Người nghiêng trước khoảng 10–15°, khuỷu hơi cong cố định','Dẫn bằng khuỷu, như đẩy tường sang hai bên; bàn tay không cao hơn khuỷu','Nâng hơi chếch ra trước (khoảng 30°), không thẳng ngang hông','Lên tới ngang vai là đủ, hạ chậm 3 giây'],
  err:[['Nhún vai lên tai (cơ cầu vai làm thay)','hạ vai xuống, nghĩ "vai xa tai"'],['Vung người lấy đà','giảm tạ, đứng yên'],['Ngón cái chúc xuống như rót nước','giữ cổ tay thẳng, bàn tay song song sàn']]},
 {id:'c',t:25,d:8,k:'a',n:'Nâng ngang cáp một tay',tag:'Vai giữa ở biên độ giãn dài: cáp giữ căng cả đoạn dưới mà tạ đơn bỏ trống',
  meta:[['Set','3 × 12–15 mỗi bên'],['Nghỉ','30" giữa hai bên'],['Nhịp','lên 1s · hạ 2s']],sets:['T1','P1','T2','P2','T3','P3'],rest:30,
  ld:a=>Array(6).fill(kg(a.S*.28,'/bên')),ln:'T là tay trái, P là tay phải. Máy cáp mỗi phòng gym nặng nhẹ khác nhau, buổi đầu hãy dò.',
  poses:[['clIn','<b>Bắt đầu</b> · ròng rọc thấp, tay cầm ngang hông bên kia'],['clOut','<b>Nâng</b> · kéo chéo lên tới ngang vai']],
  bin:'Khi hạ tay về chéo trước hông',bout:'Khi kéo lên',
  form:['Ròng rọc thấp nhất, đứng nghiêng, tay xa máy cầm tay cầm','Tay còn lại vịn máy để thân đứng yên','Khuỷu hơi cong cố định, kéo lên theo đường vòng ra ngoài','Hạ chậm, để tay về hẳn trước hông cho vai giãn hết'],
  err:[['Nghiêng thân ra xa để kéo','đứng thẳng, giảm tạ'],['Nhún vai','vai xa tai suốt set']]},
 {id:'d',t:33,d:8,k:'a',n:'Bay ngược máy (reverse pec deck)',tag:'Vai sau: cân bằng với lượng đẩy lớn của ngực và vai trước',
  meta:[['Set','4 × 12–15'],['Nghỉ','60"'],['Nhịp','mở 1s · dừng 1s · về 2s'],['Sức','còn 1–2 rep']],sets:['1','2','3','4'],rest:60,
  ld:a=>Array(4).fill(kg(a.S*1.45)),ln:'Máy mỗi hãng nặng nhẹ khác nhau: con số chỉ là điểm xuất phát.',
  poses:[['rdIn','<b>Bắt đầu</b> · nhìn từ trên, ngực áp đệm, tay trước mặt'],['rdOut','<b>Mở</b> · tay quét ra hai bên tới ngang thân']],
  bin:'Khi tay về phía trước',bout:'Khi mở tay ra hai bên',
  form:['Ngồi quay mặt vào máy, ngực áp đệm, tay cầm ngang vai','Khuỷu hơi cong cố định, lòng bàn tay úp hoặc hướng vào nhau','Quét tay ra theo đường vòng rộng, dừng khi tay ngang thân','Nghĩ "đẩy tay ra xa sang hai bên", không kẹp bả vai mạnh'],
  err:[['Kẹp bả vai, lưng giữa làm thay','giữ bả vai yên, chỉ tay quét ra'],['Mở quá ra sau thân','dừng ở ngang thân'],['Gập khuỷu kéo như chèo thuyền','khoá góc khuỷu']]},
 {id:'e',t:41,d:8,k:'a',n:'Kéo cáp về mặt (face pull)',tag:'Vai sau và nhóm cơ xoay: giữ vai khoẻ khi đẩy nặng',
  meta:[['Set','4 × 12–15'],['Nghỉ','60"'],['Nhịp','kéo 1s · dừng 1s · về 2s']],sets:['1','2','3','4'],rest:60,
  ld:a=>Array(4).fill(kg(a.S*1.2)),
  poses:[['fpOut','<b>Bắt đầu</b> · ròng rọc ngang mặt, tay duỗi thẳng'],['fpIn','<b>Kéo</b> · tay về hai bên tai, khuỷu cao ngang vai']],
  bin:'Khi tay về phía trước',bout:'Khi kéo về mặt, dừng 1s',
  form:['Ròng rọc ngang mặt, dây thừng, nắm hai đầu dây','Kéo về phía trán, tách hai đầu dây ra hai bên tai','Khuỷu cao ngang vai, cuối đường xoay tay ra như "tạo dáng khoe cơ tay"','Thân đứng yên, không ngả người ra sau'],
  err:[['Khuỷu thấp, kéo như chèo thuyền','nâng khuỷu ngang vai'],['Ngả người lấy đà','giảm tạ, đứng thẳng']]},
 {id:'f',t:49,d:7,k:'a',n:'Nâng ngang tạ đơn, giảm tạ liên tục (drop set)',tag:'Vai giữa lần cuối: 3 mức tạ nối tiếp không nghỉ để vắt kiệt cơ',
  meta:[['Lượt','2 lượt'],['Mỗi mức','tới gần hết sức (8–12 rep)'],['Nghỉ','90" giữa hai lượt']],sets:['1','2'],rest:90,
  ld:a=>{const f=x=>String(r(x)).replace('.',',');return Array(2).fill(`${f(a.S*.42)} → ${f(a.S*.28)} → ${kg(a.S*.14)}`)},ln:'Mỗi lượt: hết rep ở mức đầu, đặt tạ xuống, cầm ngay cặp nhẹ hơn và làm tiếp, rồi tới cặp nhẹ nhất. Chuẩn bị sẵn 3 cặp tạ trước khi bắt đầu.',
  poses:[['lrDown','<b>Bắt đầu</b> · tay buông, người hơi nghiêng trước'],['lrUp','<b>Nâng</b> · khuỷu dẫn đường, lên tới ngang vai']],
  bin:'Khi hạ tạ xuống chậm',bout:'Khi nâng tạ lên',
  form:['Form giống bài B: khuỷu dẫn đường, vai xa tai','Đổi tạ thật nhanh, dưới 10 giây','Ở mức nhẹ cuối, vẫn hạ chậm, không vung người'],
  err:[['Vung người khi đã mỏi','dừng mức đó, chuyển ngay sang mức nhẹ hơn']]},
 {id:'z',t:56,d:4,k:'s',n:'Giãn vai sau',tag:'Thả lỏng sau buổi tập',
  meta:[['Giữ','30" mỗi bên']],sets:['Trái','Phải'],rest:30,timer:'Giữ',
  poses:[['xStretch','<b>Giãn</b> · kéo tay ngang qua ngực bằng cẳng tay kia']],
  bin:'Hít chậm bằng mũi',bout:'Mỗi lần thở ra, kéo tay sát ngực thêm chút',
  form:['Đưa tay thẳng ngang qua ngực','Cẳng tay kia ép vào khuỷu, kéo nhẹ về phía ngực','Vai hạ xuống, không nhún'],err:[]}
];
const EXBI=[
 {id:'a',t:0,d:5,k:'k',n:'Cuốn tạ đơn trên ghế dốc',tag:'Đầu dài bắp tay ở tư thế giãn: tay ra sau thân làm bắp tay căng hết',
  meta:[['Set','3 × 8–12'],['Nghỉ','60"'],['Nhịp','lên 1s · hạ 3s'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:60,
  ld:a=>Array(3).fill(kg(a.C*.8,'/tay')),ln:'Mức cho mỗi quả tạ đơn. Tập sau buổi lưng bắp tay đã mỏi: set đầu nhẹ hơn 1 nấc rồi dò lên.',
  poses:[['icDown','<b>Buông</b> · ghế dốc 45–60°, tay thẳng sau thân'],['icUp','<b>Cuốn</b> · khuỷu đứng yên, cuốn lên, xoay ngửa cổ tay']],
  bin:'Khi hạ tạ, hạ chậm 3s tới thẳng tay',bout:'Khi cuốn tạ lên',
  form:['Ghế dốc 45–60°, lưng và vai áp ghế, tay buông thẳng','Khuỷu giữ yên ở vị trí buông: không đưa khuỷu ra trước','Cuốn lên, xoay ngửa cổ tay (ngón út hướng lên) ở đỉnh','Hạ hết về thẳng tay: phần giãn là phần giá trị nhất'],
  err:[['Khuỷu trôi ra trước khi cuốn','giảm tạ, khoá khuỷu'],['Hạ nửa chừng','hạ tới thẳng tay mỗi rep'],['Vai nhô khỏi ghế','vai áp ghế suốt set']]},
 {id:'b',t:5,d:5,k:'a',n:'Cuốn búa (hammer curl)',tag:'Cơ cánh tay dưới bắp tay và cơ cẳng tay: làm tay dày nhìn từ bên hông',
  meta:[['Set','3 × 10–12'],['Nghỉ','60"'],['Nhịp','lên 1s · hạ 2s'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:60,
  ld:a=>Array(3).fill(kg(a.C*1.1,'/tay')),
  why:'Cầm tạ dọc như cầm búa giúp cơ cánh tay (nằm dưới bắp tay, đẩy bắp tay nhô lên) và cơ cẳng tay làm việc nhiều hơn. Đây là bài chính cho mục tiêu tay dày và cẳng tay.',
  poses:[['hmDown','<b>Buông</b> · tạ dọc thân, lòng bàn tay hướng vào đùi'],['hmUp','<b>Cuốn</b> · giữ tạ dọc, cuốn lên tới ngang vai']],
  bin:'Khi hạ tạ',bout:'Khi cuốn tạ lên',
  form:['Đứng thẳng, lòng bàn tay hướng vào nhau suốt bài','Khuỷu sát sườn, chỉ cẳng tay di chuyển','Cuốn lên tới khi cẳng tay gần chạm bắp tay','Có thể cuốn chéo ngang thân về phía ngực để cơ cánh tay làm nhiều hơn'],
  err:[['Lắc lưng lấy đà','giảm tạ, dựa lưng vào tường nếu cần'],['Cổ tay gập','cổ tay thẳng, nắm chặt tạ']]},
 {id:'c',t:10,d:4,k:'a',n:'Cuốn cáp úp tay',tag:'Cơ cẳng tay mặt trên và cơ cánh tay: hoàn thiện độ dày cẳng tay',
  meta:[['Set','2 × 12–15'],['Nghỉ','45"'],['Nhịp','lên 1s · hạ 2s']],sets:['1','2'],rest:45,
  ld:a=>Array(2).fill(kg(a.C*1.6)),ln:'Ròng rọc thấp, thanh thẳng hoặc thanh chữ EZ. Úp tay yếu hơn nhiều so với ngửa tay: tạ nhẹ là đúng.',
  poses:[['rcDown','<b>Buông</b> · úp tay cầm thanh, ròng rọc thấp'],['rcUp','<b>Cuốn</b> · khuỷu yên, cuốn lên, cổ tay thẳng']],
  bin:'Khi hạ thanh xuống',bout:'Khi cuốn lên',
  form:['Cầm thanh úp tay (lòng bàn tay hướng xuống), rộng bằng vai','Khuỷu sát sườn, cổ tay thẳng hàng cẳng tay','Cuốn lên tới ngang ngực, hạ chậm 2 giây'],
  err:[['Cổ tay gập xuống khi mỏi','giảm tạ, giữ cổ tay thẳng'],['Khuỷu đưa ra trước','khoá khuỷu sát sườn']]},
 {id:'z',t:14,d:1,k:'s',n:'Giãn bắp tay',tag:'Thả lỏng sau buổi tập',
  meta:[['Giữ','30" mỗi bên']],sets:['Trái','Phải'],rest:30,timer:'Giữ',
  poses:[['biStretch','<b>Giãn</b> · lòng bàn tay áp tường sau lưng, xoay người ra']],
  bin:'Hít chậm bằng mũi',bout:'Mỗi lần thở ra, xoay người ra xa tường thêm chút',
  form:['Tay duỗi thẳng ra sau ngang vai, lòng bàn tay áp tường','Xoay nhẹ thân ra xa tường tới khi căng mặt trước tay','Căng vừa phải, không đau nhói'],err:[]}
];
const EXL=[
 {id:'w',t:0,d:5,k:'s',n:'Kéo bả vai trên xà (scap pull-up)',tag:'Khởi động: đánh thức cơ quanh bả vai trước khi hít xà',
  meta:[['Set','2 × 8'],['Nghỉ','45"'],['Nhịp','kéo 1s · dừng 1s']],sets:['1','2'],rest:45,ld:()=>['8 rep','8 rep'],
  poses:[['scDown','<b>Treo</b> · tay thẳng, vai thả lên gần tai'],['scUp','<b>Kéo</b> · tay vẫn thẳng, kéo vai xuống, người nhích lên']],
  bin:'Khi thả vai lên lại',bout:'Khi kéo vai xuống',
  form:['Treo tay thẳng, cầm rộng hơn vai','Chỉ kéo bả vai xuống và ra sau: khuỷu không gập','Người nhích lên vài cm là đúng'],err:[]},
 {id:'a',t:5,d:12,k:'k',n:'Hít xà tay rộng (pull-up)',tag:'Lưng rộng: bài chính cho cơ xô',
  meta:[['Set','4 × 6–8'],['Nghỉ','2\''],['Nhịp','lên 1s · hạ 2–3s'],['Sức','còn 1–2 rep']],sets:['1','2','3','4'],rest:120,ld:a=>Array(4).fill(a.pu),
  ln:'Dừng mỗi set khi còn 1–2 rep sạch. Khi làm được 4 × 8 không đung đưa, đeo thêm 2,5 kg bằng đai.',
  poses:[['puDown','<b>Treo</b> · tay rộng hơn vai khoảng 1,5 lần, tay thẳng'],['puUp','<b>Kéo</b> · cằm qua xà, khuỷu về sát sườn']],
  bin:'Khi hạ xuống chậm 2–3s',bout:'Khi kéo người lên',
  form:['Cầm rộng hơn vai khoảng 1,5 lần, úp tay','Bắt đầu bằng kéo vai xuống như bài khởi động, rồi mới gập khuỷu','Nghĩ "kéo khuỷu xuống túi quần", ngực hướng lên xà','Hạ hết về thẳng tay mỗi rep để xô giãn hết'],
  err:[['Đung đưa, đá chân','bắt chéo chân, siết bụng, hạ chậm'],['Nửa rep, không thẳng tay','hạ hết dù phải bớt rep'],['Nhô cằm thay vì kéo người','ngực hướng lên xà']]},
 {id:'b',t:17,d:11,k:'k',n:'Gập người kéo tạ đòn',tag:'Lưng dày: lưng giữa, xô và cơ thang dưới',
  meta:[['Làm nóng','1 set nhẹ × 10'],['Set chính','3 × 6–10'],['Nghỉ','2\''],['Nhịp','kéo 1s · dừng 1s · hạ 2s'],['Sức','còn 1–2 rep']],sets:['K','1','2','3'],warm:1,rest:120,
  ld:a=>{const f=x=>x>0?kg(x,'/bên'):'đòn không';return [f(r(a.rs*.5)),f(a.rs),f(a.rs),f(a.rs)]},
  ln:'Số trên nút là tạ lắp MỖI BÊN, chưa tính thanh đòn 20 kg.',
  poses:[['brDown','<b>Buông</b> · gập hông khoảng 45°, lưng phẳng'],['brUp','<b>Kéo</b> · thanh về bụng dưới, ép bả vai 1s']],
  bin:'Hít sâu, siết bụng trước mỗi rep',bout:'Thở ra khi thanh chạm bụng',
  form:['Chân rộng bằng hông, gối hơi chùng, gập ở hông tới khoảng 45°','Lưng phẳng từ hông tới cổ: không tròn lưng dưới','Kéo thanh về bụng dưới, khuỷu đi ra sau sát thân','Thân giữ yên một góc: không giật người lên để kéo'],
  err:[['Lưng dưới tròn','giảm tạ, gập hông ít lại'],['Giật thân lên mỗi rep','giảm tạ, thân cố định'],['Kéo về ngực, khuỷu bè','kéo về bụng, khuỷu sát thân']],
  safe:'Đau nhói lưng dưới: dừng ngay, thay bằng kéo tạ đơn một tay tì ghế hoặc kéo máy có tựa ngực.'},
 {id:'c',t:28,d:8,k:'a',n:'Kéo xô tay cầm chữ V',tag:'Lưng rộng: xô ở biên độ dài, kéo sát thân',
  meta:[['Set','3 × 10–12'],['Nghỉ','90"'],['Nhịp','kéo 1s · hạ 2s'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:90,
  ld:a=>Array(3).fill(kg(a.bw*.7)),ln:'Máy mỗi hãng nặng nhẹ khác nhau: con số chỉ là điểm xuất phát.',
  poses:[['lpUp','<b>Duỗi</b> · tay thẳng lên, xô giãn hết'],['lpDown','<b>Kéo</b> · tay cầm về ngực trên, khuỷu về hông']],
  bin:'Khi tay đi lên lại',bout:'Khi kéo xuống',
  form:['Gối kẹp dưới đệm, ngả người ra sau khoảng 10–15°','Ở trên, để tay kéo vai lên hết cho xô giãn','Kéo khuỷu về phía hông, tay cầm chạm ngực trên','Không ngả người ra sau thêm khi kéo'],
  err:[['Ngả người ra sau lấy đà','giữ góc ngả cố định'],['Không duỗi hết tay ở trên','duỗi hết mỗi rep']]},
 {id:'d',t:36,d:8,k:'a',n:'Kéo cáp ngồi',tag:'Lưng dày: lưng giữa, ép bả vai',
  meta:[['Set','3 × 10–12'],['Nghỉ','90"'],['Nhịp','kéo 1s · dừng 1s · về 2s'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:90,
  ld:a=>Array(3).fill(kg(a.bw*.75)),ln:'Máy mỗi hãng nặng nhẹ khác nhau: con số chỉ là điểm xuất phát.',
  poses:[['crOut','<b>Duỗi</b> · tay thẳng, bả vai đưa ra trước'],['crIn','<b>Kéo</b> · tay cầm về bụng, ép bả vai 1s']],
  bin:'Khi tay về phía trước',bout:'Khi kéo về bụng',
  form:['Ngồi thẳng, gối hơi chùng, chân đạp tấm chắn','Duỗi tay, để bả vai trượt ra trước','Kéo tay cầm về bụng, khuỷu ra sau sát thân, ép bả vai 1 giây','Thân đứng yên: không ngả người ra sau để kéo'],
  err:[['Ngả người ra sau mỗi rep','giảm tạ, thân thẳng'],['Nhún vai','vai xa tai']]},
 {id:'e',t:44,d:6,k:'a',n:'Kéo cáp thẳng tay',tag:'Cô lập xô: tay sau và bắp tay không giúp được',
  meta:[['Set','3 × 12–15'],['Nghỉ','60"'],['Nhịp','kéo 1s · về 2s']],sets:['1','2','3'],rest:60,
  ld:a=>Array(3).fill(kg(a.bw*.3)),
  poses:[['saUp','<b>Bắt đầu</b> · ròng rọc cao, tay thẳng chếch lên'],['saDown','<b>Kéo</b> · tay thẳng kéo xuống tới đùi']],
  bin:'Khi tay đi lên lại',bout:'Khi kéo xuống',
  form:['Ròng rọc cao, dây thừng hoặc thanh thẳng, đứng lùi 1 bước','Gập nhẹ hông, lưng thẳng, khuỷu hơi cong cố định','Kéo tay xuống theo đường vòng tới đùi, cảm nhận xô co','Về chậm tới khi tay chếch lên, xô giãn'],
  err:[['Gập khuỷu thành bài tay sau','khoá góc khuỷu'],['Gập thân theo mỗi rep','thân giữ yên']]},
 {id:'f',t:50,d:6,k:'a',n:'Ưỡn lưng trên ghế La Mã',tag:'Lưng dưới: bù cho việc không deadlift, tải nhẹ',
  meta:[['Set','2 × 12–15'],['Nghỉ','60"'],['Nhịp','lên 1s · hạ 2s']],sets:['1','2'],rest:60,ld:()=>['thân','thân'],
  ln:'Bắt đầu bằng thân trọng. Khi 2 × 15 dễ, ôm đĩa 5 kg trước ngực.',
  poses:[['beDown','<b>Hạ</b> · gập người xuống, lưng tròn nhẹ'],['beUp','<b>Lên</b> · người thẳng hàng với chân, không ưỡn quá']],
  bin:'Khi hạ người xuống',bout:'Khi đưa người lên',
  form:['Chỉnh đệm ngay dưới xương hông để gập được ở hông','Tay khoanh trước ngực','Lên tới khi thân thẳng hàng với chân, siết mông','Không ưỡn quá thẳng hàng: lưng dưới bị nén'],
  err:[['Ưỡn quá ra sau ở trên','dừng ở thẳng hàng'],['Giật nhanh','lên 1s, hạ 2s']]},
 {id:'z',t:56,d:4,k:'s',n:'Giãn xô',tag:'Thả lỏng sau buổi tập',
  meta:[['Giữ','2 × 30"']],sets:['1','2'],rest:30,timer:'Giữ',
  poses:[['latStretch','<b>Giãn</b> · vịn khung, đẩy hông ra sau, ngực hạ xuống']],
  bin:'Hít chậm bằng mũi',bout:'Mỗi lần thở ra, đẩy hông ra sau thêm',
  form:['Hai tay vịn khung hoặc trụ ngang vai','Lùi hông ra sau, tay thẳng, đầu giữa hai tay','Căng dọc hai bên sườn, không đau nhói'],err:[]}
];

const EXC=[
 {id:'w',t:0,d:6,k:'s',n:'Squat tạ đơn trước ngực (goblet)',tag:'Khởi động: làm ấm gối, hông, cổ chân trước khi gánh tạ',
  meta:[['Set','2 × 10'],['Nghỉ','45"'],['Nhịp','xuống 2s · dừng 1s · lên']],sets:['1','2'],rest:45,ld:a=>Array(2).fill(kg(a.bw*.14)),
  poses:[['gbUp','<b>Đứng</b> · ôm tạ đơn sát ngực'],['gbDown','<b>Xuống</b> · khuỷu lọt giữa hai gối, ngực thẳng']],
  bin:'Khi ngồi xuống',bout:'Khi đứng lên',
  form:['Chân rộng hơn vai một chút, mũi chân hơi xoay ra','Ngồi thẳng xuống giữa hai gót, ngực thẳng','Dừng 1 giây ở đáy, dùng khuỷu đẩy nhẹ gối ra ngoài'],err:[]},
 {id:'a',t:6,d:16,k:'k',n:'Squat tạ đòn',tag:'Bài chính: đùi trước, mông, toàn bộ chân',
  meta:[['Làm nóng','10 rep rồi 5 rep, nhẹ dần lên'],['Set chính','3 × 6–8'],['Nghỉ','2\'30"'],['Nhịp','xuống 2s · lên'],['Sức','còn 1–2 rep']],sets:['K1','K2','1','2','3'],warm:2,rest:150,
  ld:a=>{const f=x=>x>0?kg(x,'/bên'):'đòn không';return [f(r(a.sq*.35)),f(r(a.sq*.7)),f(a.sq),f(a.sq),f(a.sq)]},
  ln:'Số trên nút là tạ lắp MỖI BÊN, chưa tính thanh đòn 20 kg.',
  poses:[['bsUp','<b>Đứng</b> · thanh trên lưng trên, bụng siết'],['bsDown','<b>Đáy</b> · đùi ngang hoặc thấp hơn gối, lưng thẳng']],
  bin:'Hít sâu vào bụng ở trên, nín giữ suốt lúc xuống',bout:'Thở ra khi qua điểm khó lúc đứng lên',
  form:['Đặt thanh trên phần cơ thang, không đè lên xương cổ','Chân rộng bằng hoặc hơn vai, mũi chân xoay ra 15–30°','Gối đi theo hướng mũi chân, không sụp vào trong','Xuống tới đùi ngang gối hoặc thấp hơn mà lưng dưới vẫn phẳng','Đẩy cả bàn chân xuống sàn, hông và vai lên cùng lúc'],
  err:[['Gối sụp vào trong','đẩy gối ra theo mũi chân, giảm tạ'],['Gót nhấc khỏi sàn','mở chân rộng hơn, dồn lực về giữa bàn chân'],['Mông lên trước vai','giảm tạ, ngực lên cùng lúc với hông']],
  safe:'Luôn tập trong khung squat với thanh chặn an toàn ngang đáy. Đau nhói ở gối hoặc lưng dưới: dừng bài, thay bằng thêm 2 set đạp đùi.'},
 {id:'b',t:22,d:10,k:'k',n:'RDL tạ đơn (gập hông chân thẳng)',tag:'Đùi sau ở tư thế giãn dài: bài chính cho đùi sau',
  meta:[['Set','3 × 8–10'],['Nghỉ','2\''],['Nhịp','hạ 3s · lên 1s'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:120,
  ld:a=>Array(3).fill(kg(a.bw*.3,'/tay')),ln:'Mức cho mỗi quả tạ đơn. Tay nắm mỏi trước đùi sau thì dùng dây kéo.',
  poses:[['rdlUp','<b>Đứng</b> · tạ sát đùi, gối hơi chùng'],['rdlDown','<b>Gập</b> · đẩy hông ra sau, lưng phẳng, tạ tới giữa ống chân']],
  bin:'Hít sâu, siết bụng rồi gập xuống',bout:'Thở ra khi đẩy hông về trước đứng lên',
  form:['Gối hơi chùng và giữ nguyên góc đó suốt set','Đẩy hông ra sau như đóng cửa bằng mông, tạ trượt sát chân','Hạ tới khi đùi sau căng rõ, thường tới giữa ống chân','Lưng phẳng từ hông tới cổ: lưng bắt đầu tròn là dừng hạ'],
  err:[['Lưng dưới tròn ở đáy','hạ ngắn lại, giảm tạ'],['Gập gối như squat','giữ gối chùng nhẹ cố định'],['Tạ rời xa chân','tạ trượt sát đùi và ống chân']],
  safe:'Đau nhói lưng dưới: dừng bài, thay bằng 2 set móc đùi cáp mỗi chân.'},
 {id:'c',t:32,d:8,k:'a',n:'Đạp đùi (leg press)',tag:'Đùi trước: thêm khối lượng an toàn sau squat',
  meta:[['Set','3 × 10–12'],['Nghỉ','90"'],['Nhịp','hạ 2s · đẩy'],['Sức','còn 1–2 rep']],sets:['1','2','3'],rest:90,
  ld:a=>Array(3).fill(kg(a.bw*.85,'/bên')),ln:'Số đĩa lắp mỗi bên, chưa tính bàn trượt. Máy mỗi hãng nặng nhẹ khác nhau: buổi đầu hãy dò.',
  poses:[['lpIn','<b>Hạ</b> · gối về phía ngực, lưng dưới vẫn áp ghế'],['lpOut','<b>Đẩy</b> · gần thẳng chân, không khoá gối']],
  bin:'Khi hạ bàn trượt xuống',bout:'Khi đẩy lên',
  form:['Chân giữa bàn đạp, rộng bằng vai','Hạ sâu tới khi gối gần chạm ngực mà mông chưa nhấc khỏi ghế','Đẩy bằng cả bàn chân, gối theo hướng mũi chân','Không khoá gối thẳng ở trên'],
  err:[['Mông nhấc, lưng dưới cuộn ở đáy','hạ ngắn lại tới trước điểm đó'],['Khoá gối mạnh','dừng ở 90% duỗi']]},
 {id:'d',t:40,d:7,k:'a',n:'Móc đùi cáp đứng',tag:'Đùi sau ở động tác gập gối: thay cho máy móc đùi',
  meta:[['Set','2 × 12–15 mỗi chân'],['Nghỉ','30" giữa hai chân'],['Nhịp','móc 1s · dừng 1s · hạ 2s']],sets:['T1','P1','T2','P2'],rest:30,
  ld:a=>Array(4).fill(kg(a.bw*.1)),ln:'Đai cổ chân gắn ròng rọc thấp. T là chân trái, P là chân phải.',
  poses:[['clStart','<b>Bắt đầu</b> · mặt hướng vào máy, tay vịn, đai ở cổ chân'],['clEnd','<b>Móc</b> · gập gối đưa gót về mông, đùi giữ yên']],
  bin:'Khi hạ chân về',bout:'Khi móc gót lên',
  form:['Đai cổ chân, ròng rọc thấp nhất, đứng cách máy một bước','Tay vịn máy, thân hơi nghiêng trước','Đùi chân tập giữ yên thẳng hàng, chỉ cẳng chân gập lên','Dừng 1 giây khi gót gần mông'],
  err:[['Đùi đung đưa ra trước','khoá đùi, giảm tạ'],['Ưỡn lưng để móc','siết bụng, thân yên']]},
 {id:'e',t:47,d:6,k:'a',n:'Đá đùi máy (leg extension)',tag:'Cô lập đùi trước, đặc biệt phần cơ thẳng đùi',
  meta:[['Set','3 × 12–15'],['Nghỉ','60"'],['Nhịp','đá 1s · siết 1s · hạ 2s']],sets:['1','2','3'],rest:60,
  ld:a=>Array(3).fill(kg(a.bw*.55)),
  poses:[['leDown','<b>Bắt đầu</b> · gối ngay trục máy, đệm ở cổ chân'],['leUp','<b>Đá</b> · duỗi thẳng, siết đùi trước 1s']],
  bin:'Khi hạ chân xuống',bout:'Khi đá chân lên',
  form:['Chỉnh tựa lưng để gối thẳng hàng với trục xoay của máy','Đệm đặt ngay trên cổ chân','Ngả người ra sau nhẹ, tay nắm tay cầm ở ghế','Duỗi thẳng, siết 1 giây, hạ chậm 2 giây'],
  err:[['Mông nhấc khỏi ghế','nắm chặt tay cầm, giảm tạ'],['Thả rơi tạ','hạ chậm 2 giây']],
  safe:'Đau phía trước gối: giảm tạ và chỉ duỗi trong nửa trên biên độ, hoặc bỏ bài.'},
 {id:'f',t:53,d:5,k:'a',n:'Kiễng gót trên máy đạp đùi',tag:'Bắp chân: dừng ở đáy để cơ giãn hết',
  meta:[['Set','3 × 12–15'],['Nghỉ','45"'],['Nhịp','lên 1s · dừng 1s · hạ 2s · dừng 2s ở đáy']],sets:['1','2','3'],rest:45,
  ld:a=>Array(3).fill(kg(a.bw*.7,'/bên')),
  poses:[['cpDown','<b>Đáy</b> · mũi chân ở mép bàn đạp, gót hạ sâu'],['cpUp','<b>Kiễng</b> · đẩy bằng mũi chân lên hết cỡ']],
  bin:'Khi hạ gót xuống',bout:'Khi kiễng lên',
  form:['Chỉ mũi chân đặt ở mép dưới bàn đạp, gối gần thẳng','Hạ gót sâu, dừng 2 giây ở đáy cho bắp chân giãn','Đẩy lên bằng ngón cái và ngón trỏ, siết 1 giây','Không nảy ở đáy'],
  err:[['Nảy nhanh ở đáy','dừng hẳn 2 giây'],['Gập gối để đẩy','giữ gối gần thẳng cố định']],
  safe:'Giữ khoá an toàn của máy trong tầm tay: chân trượt khỏi bàn đạp là nguy hiểm.'},
 {id:'z',t:58,d:2,k:'s',n:'Giãn đùi trước và đùi sau',tag:'Thả lỏng sau buổi tập',
  meta:[['Giữ','30" mỗi chân, mỗi bài']],sets:['T trước','P trước','T sau','P sau'],rest:30,timer:'Giữ',
  poses:[['quadSt','<b>Đùi trước</b> · vịn tường, kéo gót về mông'],['hamSt','<b>Đùi sau</b> · gót lên ghế, gập hông, lưng thẳng']],
  bin:'Hít chậm bằng mũi',bout:'Mỗi lần thở ra, giãn sâu thêm một chút',
  form:['Đùi trước: gối chỉ xuống sàn, hông đẩy nhẹ về trước','Đùi sau: chân thẳng trên ghế, gập ở hông, lưng không tròn','Căng vừa phải, không đau nhói'],err:[]}
];

const WEEK=[['T2','Ngực A + Tay sau'],['T3','Lưng + Tay trước'],['T4','Vai'],['T5','Chân + Bụng'],['T6','Ngực B'],['T7','Tay + Bụng'],['CN','Nghỉ']];

/* ===== Khung xương chuẩn: mọi hình dùng chung độ dài đoạn ===== */
const LEN={t:38,ua:26,fa:22,th:34,sn:33,hd:14,hr:8.5};
const rad=a=>a*Math.PI/180,dv=a=>[Math.cos(rad(a)),Math.sin(rad(a))];
const pa=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const nrm=v=>{const d=Math.hypot(v[0],v[1])||1e-6;return [v[0]/d,v[1]/d]};
const angOf=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI;
const fx=n=>Math.round(n*10)/10;
function ik(s,w,l1,l2,b){
 const dx=w[0]-s[0],dy=w[1]-s[1];let d=Math.hypot(dx,dy)||1e-6;const u=[dx/d,dy/d];
 d=Math.min(Math.max(d,Math.abs(l1-l2)+.5),l1+l2-.3);
 const a=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-a*a)),n=[-u[1]*b,u[0]*b];
 return [[s[0]+u[0]*a+n[0]*h,s[1]+u[1]*a+n[1]*h],[s[0]+u[0]*d,s[1]+u[1]*d]];
}
const scl=s=>Array.isArray(s)?s:[s==null?1:s,s==null?1:s];
function limb(root,o,L1,L2,ctx){
 if(o.g){const s=scl(o.s),e=pa(root,dv(o.g[0]),L1*s[0]);return [e,pa(e,dv(o.g[1]),L2*s[1])]}
 let w=o.w;if(o.r)w=pa(pa(root,ctx.down,o.r[0]),ctx.front,o.r[1]);
 if(o.st){const d=Math.hypot(w[0]-root[0],w[1]-root[1]),k=(d+.6)/(L1+L2);return ik(root,w,L1*k,L2*k,o.b||1)}
 const s=scl(o.s);return ik(root,w,L1*s[0],L2*s[1],o.b||1);
}
const qb=(a,c,b,t)=>[(1-t)*(1-t)*a[0]+2*(1-t)*t*c[0]+t*t*b[0],(1-t)*(1-t)*a[1]+2*(1-t)*t*c[1]+t*t*b[1]];
const qd=(a,c,b,t)=>nrm([2*(1-t)*(c[0]-a[0])+2*t*(b[0]-c[0]),2*(1-t)*(c[1]-a[1])+2*t*(b[1]-c[1])]);

function solveS(p){
 const T=LEN.t*(p.ts||1),u=dv(p.t),h=p.h,sh=pa(h,u,T),n=[-u[1],u[0]];
 const ctl=pa(pa(h,u,T/2),n,p.b||0),tan=qd(h,ctl,sh,1),ta=Math.atan2(tan[1],tan[0])*180/Math.PI;
 const f=p.f||1,na=ta+(p.hd||0)+90*f,hc=pa(sh,dv(ta+(p.hd||0)),LEN.hd);
 const ctx={front:dv(ta+90*f),down:[-tan[0],-tan[1]]},o2=p.o2||[3,-2];
 const [el,wr]=limb(sh,p.a,LEN.ua,LEN.fa,ctx),sh2=pa(sh,o2);
 const a2=p.a2||Object.assign({},p.a,p.a.w?{w:pa(p.a.w,o2)}:{});
 const [el2,wr2]=limb(sh2,a2,LEN.ua,LEN.fa,ctx);
 const ls=p.ls||1,[kn,an]=limb(h,Object.assign({},p.l,{s:p.l.s||ls}),LEN.th,LEN.sn,ctx),h2=pa(h,o2);
 const l2=p.l2||Object.assign({},p.l,{w:pa(p.l.w,o2)});
 const [kn2,an2]=limb(h2,Object.assign({},l2,{s:l2.s||ls}),LEN.th,LEN.sn,ctx);
 const ft=p.ft==null?(f>0?0:180):p.ft,ft2=p.ft2==null?ft:p.ft2;
 return {v:'s',p,sh,el,wr,sh2,el2,wr2,h,kn,an,h2,kn2,an2,toe:pa(an,dv(ft),9),toe2:pa(an2,dv(ft2),9),hc,ctl,ta,na,f,ctx,base:sh};
}
function solveF(p){
 const cx=p.c[0],hy=p.c[1],T=LEN.t*(p.ts||1),sw=17*Math.cos(rad(p.yaw||0)),shr=p.shr||0,shY=hy-T;
 const shL=[cx-sw,shY+2-shr],shR=[cx+sw,shY+2-shr],hc=[cx,shY-15+shr*.6],hL=[cx-8,hy],hR=[cx+8,hy];
 const ctx={front:[0,0],down:[0,1]};
 const [elL,wrL]=limb(shL,p.aL,LEN.ua,LEN.fa,ctx),[elR,wrR]=limb(shR,p.aR,LEN.ua,LEN.fa,ctx);
 const ls=p.ls||1,[knL,anL]=limb(hL,Object.assign({s:ls},p.lL),LEN.th,LEN.sn,ctx),[knR,anR]=limb(hR,Object.assign({s:ls},p.lR),LEN.th,LEN.sn,ctx);
 return {v:'f',p,cx,hy,shY,sw,shr,shL,shR,hc,hL,hR,elL,wrL,elR,wrR,knL,anL,knR,anR,base:[cx,shY]};
}
function solveT(p){
 const cx=p.c[0],cy=p.c[1],shL=[cx-27,cy],shR=[cx+27,cy],ctx={front:[0,-1],down:[0,1]};
 const [elL,wrL]=limb(shL,p.aL,LEN.ua,LEN.fa,ctx),[elR,wrR]=limb(shR,p.aR,LEN.ua,LEN.fa,ctx);
 return {v:'t',p,cx,cy,shL,shR,hc:[cx,cy+3],elL,wrL,elR,wrR,base:[cx,cy]};
}
const solve=p=>p.v==='f'?solveF(p):p.v==='t'?solveT(p):solveS(p);

/* vẽ */
const sg=(p,q,w,k='f')=>`<line x1="${fx(p[0])}" y1="${fx(p[1])}" x2="${fx(q[0])}" y2="${fx(q[1])}" class="${k}" stroke-width="${w}"/>`;
const ci=(p,r,k='ff')=>`<circle cx="${fx(p[0])}" cy="${fx(p[1])}" r="${r}" class="${k}"/>`;
const rc=(x,y,w,h,k='ef',rot)=>`<rect x="${fx(x)}" y="${fx(y)}" width="${w}" height="${h}" rx="3" class="${k}"${rot!=null?` transform="rotate(${fx(rot)} ${fx(x+w/2)} ${fx(y+h/2)})"`:''}/>`;
const el=(c,rx,ry,rot,k='hot')=>`<ellipse cx="${fx(c[0])}" cy="${fx(c[1])}" rx="${rx}" ry="${ry}" class="${k}" transform="rotate(${fx(rot)} ${fx(c[0])} ${fx(c[1])})"/>`;
const tri=(c,a,r1,r2)=>{const t=pa(c,dv(a),r1),b1=pa(c,dv(a+55),r2),b2=pa(c,dv(a-55),r2);return `<path d="M${fx(b1[0])} ${fx(b1[1])}L${fx(t[0])} ${fx(t[1])}L${fx(b2[0])} ${fx(b2[1])}Z" class="ff"/>`};
const armO=(a,b,c)=>sg(a,b,12,'ol')+sg(b,c,11,'ol')+sg(a,b,9)+sg(b,c,8);
const flr=(y,x1=4,x2=196)=>sg([x1,y],[x2,y],2,'eq');
/* đặt một đĩa/thanh tạ cầm tay theo hướng cẳng tay */
const dbH=(j,w='wr',e='el')=>{const a=angOf(j[e],j[w])+90,c=j[w];return rc(c[0]-4,c[1]-10,8,20,'ef',a)};

function drawS(j){
 const p=j.p;let s='';
 s+=sg(j.h2,j.kn2,11,'f2')+sg(j.kn2,j.an2,9,'f2')+sg(j.an2,j.toe2,6,'f2');
 s+=sg(j.sh2,j.el2,9,'f2')+sg(j.el2,j.wr2,8,'f2');
 s+=`<path d="M${fx(j.h[0])} ${fx(j.h[1])}Q${fx(j.ctl[0])} ${fx(j.ctl[1])} ${fx(j.sh[0])} ${fx(j.sh[1])}" class="f" stroke-width="15"/>`;
 const head=sg(j.sh,pa(j.sh,nrm([j.hc[0]-j.sh[0],j.hc[1]-j.sh[1]]),6),8)+ci(j.hc,LEN.hr)+tri(j.hc,j.na,12.5,7.5);
 s+=sg(j.h,j.kn,11)+sg(j.kn,j.an,9)+sg(j.an,j.toe,6);
 const arm=armO(j.sh,j.el,j.wr);
 s+=p.headTop?arm+head:head+arm;
 return s;
}
function drawF(j){
 const p=j.p;let s='';
 const ft=(a,d)=>sg(a,[a[0]+d,a[1]+1],6);
 s+=sg(j.hL,j.knL,11)+sg(j.knL,j.anL,9)+ft(j.anL,-8)+sg(j.hR,j.knR,11)+sg(j.knR,j.anR,9)+ft(j.anR,8);
 const sw=j.sw,y=j.shY,cx=j.cx,hy=j.hy;
 s+=`<path d="M${fx(cx-sw)} ${fx(y-j.shr)}H${fx(cx+sw)}L${fx(cx+9)} ${fx(hy)}H${fx(cx-9)}Z" class="ff" stroke="var(--fig)" stroke-width="6" stroke-linejoin="round"/>`;
 s+=sg([cx,y-j.shr],[cx,j.hc[1]+6],8)+ci(j.hc,LEN.hr+.5)+ci([j.hc[0]-3.2,j.hc[1]-1],1.4,'eye')+ci([j.hc[0]+3.2,j.hc[1]-1],1.4,'eye');
 s+=armO(j.shL,j.elL,j.wrL)+armO(j.shR,j.elR,j.wrR);
 return s;
}
function drawT(j){
 let s=`<ellipse cx="${j.cx}" cy="${j.cy}" rx="30" ry="12" class="ff"/>`;
 s+=sg(j.shL,j.elL,9)+sg(j.elL,j.wrL,8)+sg(j.shR,j.elR,9)+sg(j.elR,j.wrR,8);
 s+=tri(j.hc,-90,15,8)+`<circle cx="${j.hc[0]}" cy="${j.hc[1]}" r="10" class="ff" stroke="var(--card)" stroke-width="2"/>`;
 return s;
}
const SEG={ua:['sh','el'],fa:['el','wr'],ua2:['sh2','el2'],fa2:['el2','wr2'],th:['h','kn'],sn:['kn','an'],th2:['h2','kn2'],sn2:['kn2','an2'],
 uaL:['shL','elL'],faL:['elL','wrL'],uaR:['shR','elR'],faR:['elR','wrR'],thL:['hL','knL'],snL:['knL','anL'],thR:['hR','knR'],snR:['knR','anR']};
function hlOne(j,h){
 if(h[0]==='p'){const b=j.base;return el([b[0]+h[1],b[1]+h[2]],h[3],h[4],h[5]||0)}
 let P,D;
 if(h[0]==='t'){P=qb(j.h,j.ctl,j.sh,h[2]);D=qd(j.h,j.ctl,j.sh,h[2])}
 else{const a=j[SEG[h[0]][0]],b=j[SEG[h[0]][1]];P=[a[0]+(b[0]-a[0])*h[2],a[1]+(b[1]-a[1])*h[2]];D=nrm([b[0]-a[0],b[1]-a[1]])}
 const n=[-D[1],D[0]];return el(pa(P,n,h[1]),h[4],h[3],Math.atan2(D[1],D[0])*180/Math.PI-90);
}
/* đường chỉ dẫn form */
const G={
 ln:(p,q)=>sg(p,q,1.6,'gd'),
 tx:(p,s,an='start')=>`<text x="${fx(p[0])}" y="${fx(p[1])}" class="gtx" text-anchor="${an}">${s}</text>`
};
/* nội suy hai tư thế */
const LDEF={s:1,b:0,hd:0,shr:0,yaw:0,ts:1,ls:1};
function lerp(a,b,k){
 if(typeof a==='number'&&typeof b==='number')return a+(b-a)*k;
 if(Array.isArray(a)&&Array.isArray(b))return a.map((x,i)=>lerp(x,b[i],k));
 if(a&&b&&typeof a==='object'&&typeof b==='object'){const o={};for(const key of new Set([...Object.keys(a),...Object.keys(b)]))o[key]=key in a&&key in b?lerp(a[key],b[key],k):(key in LDEF?lerp(key in a?a[key]:LDEF[key],key in b?b[key]:LDEF[key],k):(key in a?a[key]:b[key]));return o}
 return a==null?b:a;
}
const VIEWNAME={s:'Nhìn ngang',f:'Nhìn chính diện',t:'Nhìn từ trên xuống'};
function frame(cf,spec,k,ghost){
 const j=solve(spec);let s='';
 if(ghost){const g=solve(ghost);s+=`<g class="ghs">${(g.v==='f'?drawF:g.v==='t'?drawT:drawS)(g)}</g>`}
 if(cf.pre)s+=cf.pre(j,k);
 s+=(j.v==='f'?drawF:j.v==='t'?drawT:drawS)(j);
 (cf.hl||[]).forEach(h=>{s+=hlOne(j,h)});
 if(cf.post)s+=cf.post(j,k);
 if(cf.ck){const o=cf.ckAll?1:Math.max(0,Math.min(1,(k-.55)/.35));if(o>0)s+=`<g opacity="${fx(o)}">${cf.ck(j,k)}</g>`}
 return s;
}
const svgWrap=(vb,inner)=>`<svg viewBox="${vb||'0 0 200 140'}" role="img">${inner}</svg>`;

/* ===== Tư thế từng bài (A ↔ B), dụng cụ, vùng cơ, chỉ dẫn form ===== */
const ST=(x,f,ex)=>Object.assign({v:'s',f,h:[x,67],t:-90,l:{w:[x,134],b:f<0?1:-1}},ex||{});
const FR=(ex)=>Object.assign({v:'f',c:[100,67],aL:{w:[80,78],b:1},aR:{w:[120,78],b:-1},lL:{w:[90,134],b:1},lR:{w:[110,134],b:-1}},ex||{});
const bench=(y=92,x1=28,x2=152,fl=121)=>rc(x1,y,x2-x1,7)+sg([x1+16,y+7],[x1+16,fl],5,'eq')+sg([x2-16,y+7],[x2-16,fl],5,'eq')+flr(fl);
const stack=(px,py)=>rc(6,4,16,128)+ci([px,py],4,'ef');
const cable=(a,b)=>sg(a,b,1.5,'eq');
const plate=(c,r=15)=>ci(c,r,'ef');
const hub=c=>ci(c,3,'ff');
const disc=(c,r=7)=>ci(c,r,'ef');
const midp=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const vline=(x,y1,y2)=>G.ln([x,y1],[x,y2]);
const hline=(y,x1,x2)=>G.ln([x1,y],[x2,y]);

const LYB={v:'s',f:1,h:[116,85],t:180,l:{w:[146,115],b:-1},ft:0}; /* nằm ghế phẳng */
const INC={v:'s',f:1,h:[112,96],t:210,l:{w:[146,126],b:-1},ft:0}; /* ghế dốc 30° */
const incBench=()=>sg([118,104],[38,58],7,'eq')+sg([108,104],[146,104],7,'eq')+sg([118,106],[118,128],5,'eq')+sg([80,82],[104,128],5,'eq')+flr(128);
const LP={v:'s',f:-1,h:[140,110],t:-45,ft:-45}; /* máy đạp đùi 45° */
const lpBase=()=>sg([60,30],[150,120],3,'eq')+sg([132,120],[178,74],8,'eq')+sg([118,122],[150,122],6,'eq')+sg([150,122],[150,132],5,'eq')+flr(132);
const lpPlate=j=>{const c=pa(j.an,dv(225),3);return sg(pa(c,dv(-45),12),pa(c,dv(135),12),6,'eq')};

const ANIM={
nguc:{
 w:{A:{v:'s',f:-1,h:[87,99],t:200,a:{w:[52,130],b:1},l:{w:[149,125],b:1},ft:100},B:{v:'s',f:-1,h:[87,99],t:208,a:{w:[52,130],b:1},l:{w:[149,125],b:1},ft:100},
  tp:[.5,1,1,1],vb:'0 60 200 76',pre:()=>flr(132)},
 a:{A:{v:'t',c:[100,80],aL:{g:[-178,-160]},aR:{g:[-2,-20]}},B:{v:'t',c:[100,80],aL:{g:[-100,-25]},aR:{g:[-80,-155]}},
  tp:[.3,1,1,2],vb:'0 14 200 100',pre:()=>rc(66,88,68,12),post:j=>disc(j.wrL,6)+disc(j.wrR,6),hl:[['p',0,-10,22,5,0]]},
 b:{A:Object.assign({},LYB,{a:{w:[79,38],b:1}}),B:Object.assign({},LYB,{a:{w:[86,72],b:1,s:.62}}),
  tp:[.5,3,1,1],vb:'0 14 200 112',pre:j=>bench()+plate([j.wr[0],j.wr[1]-2]),post:j=>hub(j.wr),hl:[['t',7,.75,11,4.5]],
  ck:j=>vline(j.wr[0],j.wr[1]+3,j.el[1]+4)+G.tx([j.wr[0]+18,j.wr[1]-16],'Cẳng tay thẳng đứng')},
 c:{A:Object.assign({},INC,{a:{w:[80,29],b:1}}),B:Object.assign({},INC,{a:{w:[92,62],b:1,s:.75}}),
  tp:[.5,3,.3,1],pre:()=>incBench(),post:j=>disc(j.wr,8),hl:[['t',7,.75,11,4.5]],
  ck:j=>vline(j.wr[0],j.wr[1]+6,j.el[1]+4)+G.tx([j.wr[0]+12,j.wr[1]-10],'Cẳng tay thẳng đứng')},
 d:{A:FR({aL:{w:[62,74],st:1},aR:{w:[138,74],st:1}}),B:FR({aL:{w:[97,24],st:1},aR:{w:[103,24],st:1}}),
  tp:[.3,1,1,2],pre:j=>sg([10,8],[10,134],4,'eq')+sg([190,8],[190,134],4,'eq')+ci([16,128],4,'ef')+ci([184,128],4,'ef')+flr(134)+cable([16,128],j.wrL)+cable([184,128],j.wrR),
  hl:[['p',-8,10,8,6,0],['p',8,10,8,6,0]]},
 e:{A:{v:'s',f:-1,h:[118,96],t:-95,a:{w:[98,64],b:-1,s:.85},l:{w:[86,128],b:1}},B:{v:'s',f:-1,h:[118,96],t:-95,a:{w:[68,62],b:-1},l:{w:[86,128],b:1}},
  tp:[.3,1,.3,2.5],pre:j=>rc(122,40,9,62)+rc(92,100,40,8)+sg([112,108],[112,130],5,'eq')+flr(130)+ci([130,18],5,'ef')+sg([130,18],j.wr,5,'eq'),
  post:j=>rc(j.wr[0]-4,j.wr[1]-8,8,16),hl:[['t',-7,.75,11,4.5]]},
 f:{A:ST(102,1,{l:{w:[102,134],b:-1},l2:{w:[100,134],b:-1},a:{w:[83,8],b:-1}}),B:ST(110,1,{t:-82,l:{w:[128,134],b:-1},l2:{w:[94,134],b:-1},a:{w:[83,8],b:-1}}),
  tp:[1,2,3,2],vb:'0 -6 200 146',pre:()=>rc(72,-4,9,138)+flr(134),hl:[['t',7,.8,9,4]]}
},
bung:{
 a:{A:{v:'s',f:1,h:[112,119],t:180,a:{g:[-90,-90]},a2:{w:[77,69],b:1},l:{w:[146,85],b:-1},l2:{w:[149,83],b:-1},ft:0},
  B:{v:'s',f:1,h:[112,119],t:180,a:{g:[-186,-182]},a2:{w:[77,69],b:1},l:{w:[178,112],b:-1},l2:{w:[149,83],b:-1},ft:0},
  tp:[.5,2,.5,1],vb:'0 50 200 88',pre:()=>flr(127),hl:[['t',6,.4,13,3.5]],ckAll:true,
  ck:j=>G.ln([j.h[0]-26,128.5],[j.h[0]+6,128.5])+G.tx([j.h[0]-10,136],'Lưng dưới ép sàn','middle')},
 b:{A:{v:'s',f:-1,h:[112,94],t:-100,hd:-5,a:{w:[96,44],b:-1},l:{w:[150,128],b:1},ft:0},
  B:{v:'s',f:-1,h:[112,94],t:-165,b:10,hd:-20,a:{w:[64,104],b:-1},l:{w:[150,128],b:1},ft:0},
  tp:[.3,1,1,2],pre:j=>stack(26,12)+flr(134)+cable([26,12],j.wr),hl:[['t',-6,.45,12,3.5]],
  ck:j=>vline(j.h[0],j.h[1]-6,j.h[1]+34)+G.tx([j.h[0]+8,j.h[1]+20],'Hông đứng yên'),
  bad:{badL:'ngồi lùi về gót, gập ở hông: đùi trước làm',okL:'hông yên trên gối, lưng cuộn tròn: bụng làm',A:{v:'s',f:-1,h:[130,108],t:-157,hd:-10,a:{w:[72,92],b:-1},l:{w:[150,128],b:1},ft:0},B:{v:'s',f:-1,h:[112,94],t:-165,b:10,hd:-20,a:{w:[64,104],b:-1},l:{w:[150,128],b:1},ft:0}}},
 c:{A:{v:'s',f:1,h:[100,96],t:-90,hd:8,headTop:true,a:{w:[100,10],b:1},l:{w:[100,163],b:-1}},
  B:{v:'s',f:1,h:[110,92],t:-106,b:-6,hd:8,headTop:true,a:{w:[100,10],b:1},l:{w:[138,104],b:-1}},
  tp:[.5,1,1,2],vb:'0 0 200 170',pre:()=>sg([50,8],[150,8],5,'eq'),hl:[['t',6,.35,12,3.5]]},
 d:{A:FR({c:[98,67],yaw:50,aL:{g:[-27,-27]},aR:{g:[-57,-57],s:.62},lL:{w:[76,134],b:1},lR:{w:[120,134],b:-1}}),
  B:FR({c:[98,67],yaw:-50,aL:{g:[100,100],s:.83},aR:{g:[127,127]},lL:{w:[76,134],b:1},lR:{w:[120,134],b:-1}}),
  tp:[.3,1,.3,2],pre:j=>sg([192,6],[192,134],4,'eq')+ci([186,14],5,'ef')+flr(134)+cable([186,14],midp(j.wrL,j.wrR)),
  post:j=>ci(midp(j.wrL,j.wrR),5,'ef'),hl:[['p',-12,22,4,11,8],['p',12,22,4,11,-8]]},
 e:{A:{v:'s',f:-1,h:[97,105],t:192.5,a:{w:[38,123],b:-1},l:{w:[162,120],b:1},ft:100},
  B:{v:'s',f:-1,h:[97,103],t:195,b:-2,a:{w:[38,123],b:-1},l:{w:[162,120],b:1},ft:100},
  tp:[1,1.5,3,1.5],vb:'0 70 200 62',pre:()=>flr(127),hl:[['t',-6,.45,13,3.5]],ckAll:true,
  ck:j=>G.ln(pa(j.sh,[0,-10]),pa(j.toe,[0,-10]))+G.tx([118,84],'Thân thẳng một đường','middle')}
},
taysau:{
 a:{A:ST(100,-1,{t:-95,a:{w:[78,44],b:-1}}),B:ST(100,-1,{t:-95,a:{w:[92,76],b:-1}}),
  tp:[.3,1,1,2],pre:j=>stack(26,12)+flr(134)+cable([26,12],j.wr),hl:[['ua',-4.5,.5,9,3.5]],ckAll:true,
  ck:j=>vline(j.sh[0]+7,j.sh[1]+4,j.el[1]+6)+G.tx([j.sh[0]+11,j.el[1]+2],'Khuỷu sát sườn'),
  bad:{badL:'khuỷu trôi ra trước khi về',okL:'khuỷu kẹp sát sườn, đứng yên',A:ST(100,-1,{t:-95,a:{w:[66,30],b:-1}}),B:ST(100,-1,{t:-95,a:{w:[78,44],b:-1}})}},
 b:{A:{v:'s',f:1,h:[92,72],t:-64,a:{w:[104,22],b:1},l:{w:[122,134],b:-1},l2:{w:[70,134],b:-1}},
  B:{v:'s',f:1,h:[92,72],t:-64,a:{w:[140,2],b:1},l:{w:[122,134],b:-1},l2:{w:[70,134],b:-1}},
  tp:[1,1,.3,2],vb:'0 -12 200 150',pre:j=>rc(6,30,16,102)+ci([24,60],4,'ef')+flr(134)+cable([24,60],j.wr),hl:[['ua',4,.5,9,3.5]]},
 c:{A:Object.assign({},LYB,{a:{w:[54,72],b:1}}),B:Object.assign({},LYB,{a:{w:[70,38],b:1}}),
  tp:[.5,1,.3,2],vb:'0 14 200 112',pre:j=>bench()+disc(j.wr2),post:j=>disc(j.wr),hl:[['ua',-4,.5,9,3.5]]},
 d:{A:ST(100,1,{a:{w:[92,22],b:1},a2:{w:[104,4],b:1}}),B:ST(100,1,{a:{w:[90,26],b:1},a2:{w:[102,2],b:1}}),
  tp:[1,2,3,2],vb:'0 -8 200 144',pre:()=>flr(134),hl:[['ua',4,.5,9,3.5]]}
},
vai:{
 w:{A:{v:'t',c:[100,80],aL:{w:[73,84],b:1,s:.2},aR:{w:[112,58],b:1,s:[.2,1]}},B:{v:'t',c:[100,80],aL:{w:[73,84],b:1,s:.2},aR:{w:[147,63],b:1,s:[.2,1]}},
  tp:[.3,1,.5,1.5],vb:'0 20 200 90',pre:j=>ci([20,40],5,'ef')+cable([20,40],j.wrR),hl:[['p',27,7,5,4,0]]},
 a:{A:{v:'s',f:-1,h:[118,100],t:-92,a:{w:[108,44],b:-1},l:{w:[86,132],b:1}},B:{v:'s',f:-1,h:[118,100],t:-92,a:{w:[112,14],b:-1}, l:{w:[86,132],b:1}},
  tp:[.3,1,.3,2],pre:j=>rc(122,40,9,68)+rc(92,104,40,8)+sg([112,112],[112,134],5,'eq')+flr(134)+disc(j.wr2),post:j=>disc(j.wr),hl:[['ua',0,.15,6,5]]},
 b:{A:FR({aL:{g:[100,102]},aR:{g:[80,78]}}),B:FR({aL:{g:[178,184]},aR:{g:[2,-4]}}),
  tp:[.3,1,.3,3],pre:()=>flr(134),post:j=>disc(j.wrL,6)+disc(j.wrR,6),hl:[['p',-19,2,6,6,0],['p',19,2,6,6,0]],
  ck:j=>hline(j.shL[1],14,186)+G.tx([186,j.shL[1]-5],'Tới ngang vai là đủ','end'),
  bad:{badL:'nhún vai lên tai: cơ cầu vai làm thay',okL:'vai hạ thấp, khuỷu dẫn đường',A:FR({shr:7,aL:{g:[176,182]},aR:{g:[4,-2]}}),B:FR({aL:{g:[178,184]},aR:{g:[2,-4]}})}},
 c:{A:FR({c:[104,67],aL:{g:[96,94]},aR:{g:[118,122]}}),B:FR({c:[104,67],aL:{g:[96,94]},aR:{g:[-2,4]}}),
  tp:[.3,1,.3,2],pre:j=>sg([8,8],[8,134],4,'eq')+ci([14,128],5,'ef')+flr(134)+cable([14,128],j.wrR),hl:[['p',19,2,6,6,0]]},
 d:{A:{v:'t',c:[100,82],aL:{g:[-100,-25]},aR:{g:[-80,-155]}},B:{v:'t',c:[100,82],aL:{g:[-178,-175]},aR:{g:[-2,-5]}},
  tp:[.3,1,1,2],vb:'0 14 200 100',pre:()=>rc(68,58,64,8),post:j=>disc(j.wrL,6)+disc(j.wrR,6),hl:[['p',-26,8,6,4,0],['p',26,8,6,4,0]]},
 e:{A:ST(100,-1,{a:{w:[54,30],b:1}}),B:ST(100,-1,{a:{w:[98,18],b:1}}),
  tp:[.3,1,1,2],pre:j=>rc(6,4,16,128)+ci([26,30],4,'ef')+flr(134)+cable([26,30],j.wr),hl:[['t',5,.92,6,5]],
  ck:j=>hline(j.sh[1],j.sh[0]-6,j.sh[0]+34)+G.tx([j.sh[0]+36,j.sh[1]+3],'Khuỷu ngang vai')},
 f:null,
 z:{A:FR({aR:{w:[70,36],b:-1},aL:{w:[95,40],b:1}}),B:FR({aR:{w:[70,33],b:-1},aL:{w:[92,36],b:1}}),
  tp:[1,2,3,2],pre:()=>flr(134),hl:[['p',19,2,6,6,0]]}
},
lung:{
 w:{A:{v:'s',f:1,h:[100,96],t:-90,hd:8,headTop:true,a:{w:[100,10],b:1},l:{w:[100,163],b:-1}},
  B:{v:'s',f:1,h:[100,91],t:-90,hd:8,headTop:true,a:{w:[100,10],b:1,s:.92},l:{w:[100,158],b:-1}},
  tp:[.3,1,1,1],vb:'0 0 200 170',pre:()=>sg([50,8],[150,8],5,'eq'),hl:[['t',-6,.6,12,4]]},
 a:{A:FR({c:[100,101],aL:{w:[58,24],b:-1},aR:{w:[142,24],b:1},lL:{w:[93,168],b:1},lR:{w:[107,168],b:-1}}),
  B:FR({c:[100,69],aL:{w:[58,24],b:-1},aR:{w:[142,24],b:1},lL:{w:[93,136],b:1},lR:{w:[107,136],b:-1}}),
  tp:[.5,1,.3,2.5],vb:'0 0 200 172',pre:()=>sg([30,24],[170,24],5,'eq'),hl:[['p',-14,17,4,12,10],['p',14,17,4,12,-10]],
  ck:j=>G.tx([170,18],'Cằm qua xà','end')},
 b:{A:{v:'s',f:-1,h:[116,76],t:-148,a:{w:[84,101],b:-1},l:{w:[104,134],b:1}},B:{v:'s',f:-1,h:[116,76],t:-148,a:{w:[101,82],b:-1},l:{w:[104,134],b:1}},
  tp:[.3,1,1,2],pre:j=>flr(134)+plate(j.wr),post:j=>hub(j.wr),hl:[['t',7,.75,12,4.5]],ckAll:true,
  ck:j=>{const n=[-dv(j.ta)[1],dv(j.ta)[0]];return G.ln(pa(j.h,n,11),pa(pa(j.sh,dv(j.ta),10),n,11))+G.tx(pa(pa(j.h,dv(j.ta),14),n,26),'Lưng phẳng','middle')},
  bad:{badL:'lưng tròn, cúi đầu',okL:'lưng phẳng từ hông tới cổ',A:{v:'s',f:-1,h:[116,76],t:-148,b:16,hd:28,a:{w:[101,82],b:-1},l:{w:[104,134],b:1}},B:{v:'s',f:-1,h:[116,76],t:-148,a:{w:[101,82],b:-1},l:{w:[104,134],b:1}}}},
 c:{A:FR({c:[100,104],aL:{w:[96,22],b:1},aR:{w:[104,22],b:-1},lL:{w:[88,134],b:1,s:.55},lR:{w:[112,134],b:-1,s:.55}}),
  B:FR({c:[100,104],aL:{w:[96,64],b:1},aR:{w:[104,64],b:-1},lL:{w:[88,134],b:1,s:.55},lR:{w:[112,134],b:-1,s:.55}}),
  tp:[.3,1,.3,2],pre:j=>rc(82,106,36,6)+flr(134)+cable([100,0],midp(j.wrL,j.wrR)),post:j=>{const m=midp(j.wrL,j.wrR);return rc(m[0]-7,m[1]-4,14,8)+rc(76,98,48,7)},
  hl:[['p',-14,15,4,12,10],['p',14,15,4,12,-10]]},
 d:{A:{v:'s',f:-1,h:[112,100],t:-80,a:{w:[71,66],b:-1},l:{w:[60,104],b:1},ft:-100},B:{v:'s',f:-1,h:[112,100],t:-92,a:{w:[104,78],b:-1},l:{w:[60,104],b:1},ft:-100},
  tp:[.3,1,1,2],pre:j=>rc(6,60,14,72)+ci([20,96],4,'ef')+rc(92,106,40,8)+rc(48,92,6,24)+flr(132)+cable([20,96],j.wr),hl:[['t',6,.7,11,4]]},
 e:{A:ST(104,-1,{t:-105,l:{w:[102,134],b:1},a:{g:[-148,-144]}}),B:ST(104,-1,{t:-105,l:{w:[102,134],b:1},a:{g:[-268,-270]}}),
  tp:[.3,1,.3,2],vb:'0 -6 200 146',pre:j=>stack(26,8)+flr(134)+cable([26,8],j.wr),hl:[['t',6,.7,11,4]]},
 f:{A:{v:'s',f:-1,h:[103,77],t:110,a:{r:[12,8],b:1,s:.8},l:{w:[150,124],b:1},ft:45},B:{v:'s',f:-1,h:[103,77],t:225,a:{r:[12,8],b:1,s:.8},l:{w:[150,124],b:1},ft:45},
  tp:[.3,1,1,2],pre:()=>flr(134)+sg([150,134],[150,116],4,'eq')+ci([154,124],5,'ef')+rc(100,82,26,10,'ef',45)+sg([118,92],[118,134],4,'eq'),hl:[['t',6,.15,9,4]]},
 z:{A:{v:'s',f:-1,h:[118,74],t:190,hd:15,a:{w:[40,58],b:-1},l:{w:[116,132],b:1}},B:{v:'s',f:-1,h:[126,77],t:188,hd:18,a:{w:[40,58],b:-1},l:{w:[118,132],b:1}},
  tp:[1,2,3,2],pre:()=>rc(30,8,8,124)+flr(134),hl:[['t',6,.7,11,4]]}
},
taytruoc:{
 a:{A:{v:'s',f:1,h:[112,96],t:225,a:{w:[85,117],b:1},l:{w:[146,130],b:-1},ft:0},B:{v:'s',f:1,h:[112,96],t:225,a:{w:[98,76],b:1},l:{w:[146,130],b:-1},ft:0},
  tp:[.3,1,.3,3],pre:()=>sg([116,110],[56,50],7,'eq')+sg([112,108],[150,108],7,'eq')+sg([120,110],[120,132],5,'eq')+flr(132),post:j=>disc(j.wr),hl:[['ua',-4,.5,9,3.5]]},
 b:{A:ST(100,-1,{a:{w:[98,77],b:-1}}),B:ST(100,-1,{a:{w:[80,38],b:-1}}),
  tp:[.3,1,.3,2],pre:()=>flr(134),post:j=>dbH(j),hl:[['ua',4,.5,9,3.5],['fa',3.5,.3,7,3]],ckAll:true,
  ck:j=>ci(j.el,7,'gdc')+G.tx([j.el[0]+12,j.el[1]+4],'Khuỷu đứng yên'),
  bad:{badL:'ngả lưng lấy đà',okL:'thân đứng yên, chỉ cẳng tay di chuyển',A:ST(100,-1,{t:-74,a:{w:[86,32],b:-1}}),B:ST(100,-1,{a:{w:[80,38],b:-1}})}},
 c:{A:ST(100,-1,{a:{w:[92,77],b:-1}}),B:ST(100,-1,{a:{w:[78,40],b:-1}}),
  tp:[.3,1,0,2],pre:j=>stack(26,126)+flr(134)+cable([26,126],j.wr),post:j=>ci(j.wr,5,'ef'),hl:[['ua',4,.5,9,3.5],['fa',3.5,.3,7,3]]},
 z:{A:ST(104,1,{a:{w:[60,30],b:1}}),B:ST(104,1,{t:-84,a:{w:[60,30],b:1}}),tp:[1,2,3,2],pre:()=>rc(48,8,8,124)+flr(134),hl:[['ua',-4,.5,9,3.5]]}
},
chan:{
 w:{A:ST(100,-1,{a:{r:[14,12],b:-1}}),B:{v:'s',f:-1,h:[112,104],t:-105,a:{r:[14,12],b:-1},l:{w:[100,134],b:1}},
  tp:[.3,2,1,1],pre:()=>flr(134),post:j=>disc(j.wr),hl:[['th',4.5,.5,11,4]]},
 a:{A:ST(100,-1,{a:{r:[6,-9],b:1}}),B:{v:'s',f:-1,h:[114,106],t:-108,a:{r:[6,-9],b:1},l:{w:[100,134],b:1}},
  tp:[.5,2,.3,1.2],pre:j=>flr(134)+plate(pa(pa(j.sh,j.ctx.front,-6),j.ctx.down,4),15),post:j=>hub(pa(pa(j.sh,j.ctx.front,-6),j.ctx.down,4)),hl:[['th',4.5,.5,11,4]],
  ck:j=>hline(j.kn[1],j.kn[0]-10,j.h[0]+14)+G.tx([j.kn[0]-12,j.kn[1]+3],'Đùi ngang gối','end'),
  bad:{badL:'gối sụp vào trong (nhìn chính diện)',okL:'gối mở theo hướng mũi chân',vb:'0 0 200 140',A:FR({c:[100,98],lL:{w:[80,134],b:-1,s:.9},lR:{w:[120,134],b:1,s:.9},aL:{w:[64,64],b:-1},aR:{w:[136,64],b:1}}),
   B:FR({c:[100,98],lL:{w:[86,134],b:1,s:.82},lR:{w:[114,134],b:-1,s:.82},aL:{w:[64,64],b:-1},aR:{w:[136,64],b:1}}),
   hl:[['thL',-4,.5,10,4],['thR',4,.5,10,4]],pre:j=>flr(134),post:j=>sg([46,j.shY+4],[154,j.shY+4],5,'eq')+rc(40,j.shY-8,8,24)+rc(152,j.shY-8,8,24),
   ck:j=>G.ln([j.knL[0],j.knL[1]],[j.anL[0]-4,134])+G.ln([j.knR[0],j.knR[1]],[j.anR[0]+4,134])}},
 b:{A:ST(102,-1,{a:{g:[90,90]}}),B:{v:'s',f:-1,h:[122,74],t:-150,a:{g:[90,90]},l:{w:[100,134],b:1}},
  tp:[.3,3,.3,1],pre:()=>flr(134),post:j=>disc(j.wr)+disc(j.wr2),hl:[['th',-4.5,.5,11,4]],
  ck:j=>{const n=[-dv(j.ta)[1],dv(j.ta)[0]];return G.ln(pa(j.h,n,11),pa(pa(j.sh,dv(j.ta),10),n,11))+G.tx(pa(pa(j.h,dv(j.ta),14),n,26),'Lưng phẳng','middle')},
  bad:{badL:'lưng tròn ở đáy',okL:'lưng phẳng, hông đẩy ra sau',A:{v:'s',f:-1,h:[122,74],t:-150,b:16,hd:28,a:{w:[90,108],b:-1},l:{w:[100,134],b:1}},B:{v:'s',f:-1,h:[122,74],t:-150,a:{w:[90,102],b:-1},l:{w:[100,134],b:1}}}},
 c:{A:Object.assign({},LP,{l:{w:[108,92],b:1},a:{w:[150,118],b:1}}),B:Object.assign({},LP,{l:{w:[95,65],b:1},a:{w:[150,118],b:1}}),
  tp:[.3,1,.3,2],pre:j=>lpBase()+lpPlate(j),hl:[['th',4.5,.5,11,4]]},
 d:{A:ST(104,-1,{t:-105,a:{w:[56,60],b:-1},l:{w:[110,132],b:1},l2:{w:[104,134],b:1}}),B:ST(104,-1,{t:-105,a:{w:[56,60],b:-1},l:{w:[128,82],b:1},l2:{w:[104,134],b:1}}),
  tp:[.3,1,1,2],pre:j=>rc(38,4,14,128)+ci([52,126],4,'ef')+flr(134)+cable([52,126],j.an),hl:[['th',-4.5,.5,11,4]]},
 e:{A:{v:'s',f:-1,h:[118,94],t:-92,a:{w:[116,100],b:-1},l:{w:[84,127],b:1}},B:{v:'s',f:-1,h:[118,94],t:-92,a:{w:[116,100],b:-1},l:{w:[52,92],b:1}},
  tp:[.3,1,1,2],pre:()=>rc(122,50,9,54)+rc(88,98,42,8)+sg([110,106],[110,132],5,'eq')+flr(132),
  post:j=>{const d=nrm([j.an[0]-j.kn[0],j.an[1]-j.kn[1]]);return ci(pa(pa(j.an,[-d[1],d[0]],7),d,-3),6,'ef')},hl:[['th',4.5,.5,11,4]]},
 f:{A:Object.assign({},LP,{l:{w:[96,66],b:1},a:{w:[150,118],b:1},ft:-90}),B:Object.assign({},LP,{l:{w:[96,66],b:1},a:{w:[150,118],b:1},ft:-20}),
  tp:[2,1,1,2],pre:j=>lpBase()+(c=>sg(pa(c,dv(-45),12),pa(c,dv(135),12),6,'eq'))(pa(j.toe,dv(225),3)),hl:[['sn',-4,.4,8,3.5]]},
 z:{stat:[ST(100,-1,{a:{w:[114,74],b:-1},a2:{w:[50,54],b:1},l:{w:[114,74],b:1},l2:{w:[100,134],b:1}}),
  {v:'s',f:-1,h:[96,84],t:-58,a:{w:[146,88],b:-1},l:{w:[162,92],b:-1},l2:{w:[96,134],b:1},ft:-90}],
  pre:[()=>rc(40,8,8,124)+flr(134),()=>rc(110,96,60,8)+sg([120,104],[120,134],5,'eq')+sg([160,104],[160,134],5,'eq')+flr(134)],
  hl:[[['th',-4.5,.5,10,4]],[['th',-4.5,.5,11,4]]]}
}};
ANIM.vai.f=Object.assign({},ANIM.vai.b,{tp:[.2,1,0,2],ck:null,bad:null});

const $=s=>document.querySelector(s);
const r=x=>Math.max(0,Math.round(x/2.5)*2.5);
function kg(x,u=''){const v=r(x);return String(v).replace('.',',')+' kg'+u}
const TEST=/[?&]test\b/.test(location.search),PFX=TEST?'test:':'',DONE={};
const TODAY=(TEST&&(location.search.match(/[?&]today=(\d{4}-\d{2}-\d{2})\b/)||[])[1])||(d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`)(new Date());
const load=k=>{try{return JSON.parse(localStorage.getItem(PFX+k))||{}}catch(e){return {}}};
const save=(k,v)=>{try{localStorage.setItem(PFX+k,JSON.stringify(v))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=el=>parseFloat(((el&&el.value)||'').replace(',','.'));
const vn=x=>String(x).replace('.',',');

const bwOf=()=>num(document.querySelector('.bw'))||71;
const VIEWS=[
 {key:'nguc',ex:EXN,store:'nguc60',kgIds:['a','b','c','d','e'],extra:['n-bk','n-br'],
  args(){const bw=bwOf(),k=num($('#n-bk')),n=parseInt($('#n-br').value,10);
   if(k>0&&n>=1&&n<=12)return {R:n===1?k:k*(1+n/30),t:`Tính từ set ${vn(k)} kg × ${n} của bạn (công thức Epley).`};
   const extra=(k>0&&n>12)?' Set trên 12 rep ước tính kém chính xác, hãy nhập set 3–10 rep.':' Nhập set đẩy tạ đòn gần nhất (vd. 55 × 8) để tính sát hơn.';
   return {R:bw,t:`Ước tính theo cân nặng ${vn(bw)} kg: khoảng 1 × cân nặng, mức thường gặp sau 2 năm tập.`+extra}},
  show(a){$('#n-orm').textContent=kg(a.R);$('#n-ormn').textContent=a.t},sum:a=>`${vn(bwOf())} kg · 1RM ≈ ${kg(a.R)}`,
  ld:(e,a)=>e.ld(a.R)},
 {key:'vai',ex:EXV,store:'vai40',kgIds:['a','b','c','d','e'],extra:['v-sp'],
  args(){const R=VIEWS[0].args().R,sp=num($('#v-sp'))>0?num($('#v-sp')):0;
   return {S:sp||.24*R,t:sp?`Tính từ mức đẩy vai ${kg(sp)} mỗi tay bạn đang dùng.`:`Tính theo sức đẩy ước tính ở tab Ngực (1RM đẩy tạ đòn ${kg(R)}). Nếu đang tập đẩy vai tạ đơn, nhập mức mỗi tay để sát hơn.`}},
  show(a){$('#v-ormn').textContent=a.t},
  ld:(e,a)=>e.ld(a)},
 {key:'taysau',ex:EXT,store:'taysau15',kgIds:['a','b','c'],extra:['t-pd'],
  args(){const R=VIEWS[0].args().R,pd=num($('#t-pd'))>0?num($('#t-pd')):0;
   return {pd:pd||.3*R,t:pd?`Tính từ mức đẩy cáp ${kg(pd)} bạn đang dùng.`:`Tính theo sức đẩy ước tính ở tab Ngực (1RM đẩy tạ đòn ${kg(R)}). Nếu đang tập đẩy cáp tay sau, nhập mức bạn dùng để sát hơn.`}},
  show(a){$('#t-ormn').textContent=a.t},
  ld:(e,a)=>e.ld(a)},
 {key:'lung',ex:EXL,store:'lung60',kgIds:['b','c','d','e'],extra:['l-row','l-pu'],
  args(){const bw=bwOf(),t=num($('#l-row')),pm=parseInt($('#l-pu').value,10)||8;
   const rs=t>0?Math.max(0,r((t-20)/2)):r((.72*bw-20)/2);
   const pu=pm>=12?'+2,5 kg':pm<=5?`${Math.max(1,pm-2)}–${Math.max(2,pm-1)} rep`:`${Math.max(3,pm-3)}–${pm-1} rep`;
   return {bw,rs,pu,t:(t>0?`Kéo tạ đòn tính từ mức ${kg(t)} bạn đang dùng. `:`Kéo tạ đòn ước tính theo cân nặng ${vn(bw)} kg; nhập mức đang dùng để sát hơn. `)+`Hít xà: mỗi set dừng khi còn 1–2 rep so với tối đa ${pm} rep.`}},
  show(a){$('#l-ormn').textContent=a.t},sum:a=>`${vn(a.bw)} kg · kéo tạ đòn ${kg(a.rs*2+20)}`,
  ld:(e,a)=>e.ld(a)},
 {key:'taytruoc',ex:EXBI,store:'taytruoc15',kgIds:['a','b','c'],extra:['tt-c'],
  args(){const bw=bwOf(),c=num($('#tt-c'))>0?num($('#tt-c')):0;
   return {C:c||.17*bw,t:c?`Tính từ mức cuốn tạ đơn ${kg(c)} mỗi tay bạn đang dùng.`:`Tính theo cân nặng ${vn(bw)} kg. Nếu đang tập cuốn tạ đơn đứng, nhập mức mỗi tay để sát hơn.`}},
  show(a){$('#tt-ormn').textContent=a.t},
  ld:(e,a)=>e.ld(a)},
 {key:'chan',ex:EXC,store:'chan60',kgIds:['a','b','c','d','e','f'],extra:['c-sq'],
  args(){const bw=bwOf(),t=num($('#c-sq'));const tot=t>0?t:.85*bw;
   return {bw,sq:Math.max(0,r((tot-20)/2)),t:t>0?`Squat tính từ mức ${kg(t)} bạn đang dùng. Các bài khác tính theo cân nặng ${vn(bw)} kg.`:`Ước tính theo cân nặng ${vn(bw)} kg: squat set chính khoảng ${kg(tot)} tổng. Nhập mức squat bạn đang dùng để sát hơn.`}},
  show(a){$('#c-ormn').textContent=a.t},sum:a=>`${vn(a.bw)} kg · squat ${kg(a.sq*2+20)}`,
  ld:(e,a)=>e.ld(a)},
 {key:'bung',ex:EXB,store:'bung20',kgIds:['b','d'],extra:['b-ck'],
  args(){const bw=bwOf(),ck=num($('#b-ck'))>0?num($('#b-ck')):0;
   return {bw,ck,t:ck?`Gập bụng cáp giữ mức ${kg(ck)} bạn đang dùng; các bài khác tính theo cân nặng ${vn(bw)} kg.`:`Tính theo cân nặng ${vn(bw)} kg. Nếu đang tập gập bụng cáp, nhập mức bạn dùng để sát hơn.`}},
  show(a){$('#b-ormn').textContent=a.t},
  ld:(e,a)=>e.ld(a.bw,a.ck)}
];

/* cân nặng dùng chung cho cả hai buổi */
const shared=load('gym-bw'),oldBw=load('nguc60-calc').bw||load('bung20-calc').bw;
document.querySelectorAll('.bw').forEach(i=>{i.value=shared.bw||oldBw||'71'});
const nc=load('nguc60-calc'),bc=load('bung20-calc');
if(nc.bk)$('#n-bk').value=nc.bk;if(nc.br)$('#n-br').value=nc.br;if(bc.ck)$('#b-ck').value=bc.ck;const tc=load('taysau15-calc');if(tc.pd)$('#t-pd').value=tc.pd;const vc=load('vai40-calc');if(vc.sp)$('#v-sp').value=vc.sp;const ttc=load('taytruoc15-calc');if(ttc.c)$('#tt-c').value=ttc.c;const lc=load('lung60-calc');if(lc.row)$('#l-row').value=lc.row;if(lc.pu)$('#l-pu').value=lc.pu;const cc=load('chan60-calc');if(cc.sq)$('#c-sq').value=cc.sq;

/* ===== Hình chuyển động trong thẻ bài ===== */
const capTitle=c=>{const m=/<b>(.*?)<\/b>/.exec(c||'');return m?m[1]:''};
function figHtml(vk,e,P){
 const cf=(ANIM[vk]||{})[e.id];if(!cf)return '';
 if(cf.stat)return `<figure class="anim"><div class="stage two">${cf.stat.map((s,i)=>`<div><span class="vw">${VIEWNAME[s.v||'s']}</span>${svgWrap(cf.vb,frame({pre:cf.pre[i],hl:cf.hl[i]},s,1))}<p>${e.poses[i]?e.poses[i][1]:''}</p></div>`).join('')}</div></figure>`;
 return `<figure class="anim" data-a="${vk}|${e.id}"><div class="stage"><span class="vw">${VIEWNAME[cf.A.v||'s']}</span><span class="ph"></span><div class="sv">${svgWrap(cf.vb,frame(cf,cf.A,0))}</div></div>
<div class="actl"><button type="button" class="ab play" aria-pressed="true">Tạm dừng</button><button type="button" class="ab spd" aria-pressed="false">Xem chậm</button></div>
<ol class="caps">${e.poses.map((p,i)=>`<li data-i="${i}">${p[1]}</li>`).join('')}</ol></figure>`;
}
function badHtml(vk,e){
 const cf=(ANIM[vk]||{})[e.id];if(!cf||!cf.bad)return '';
 const b=cf.bad,bc={pre:b.pre||cf.pre,post:b.post||cf.post,hl:b.hl||cf.hl,ck:b.ck,ckAll:true},vb=b.vb||cf.vb;
 return `<div class="fix badok"><div class="bad">${svgWrap(vb,frame(bc,b.A,1))}<p><b>Sai</b> · ${b.badL||''}</p></div><div class="ok">${svgWrap(vb,frame(bc,b.B,1))}<p><b>Đúng</b> · ${b.okL||''}</p></div></div>`;
}
const ANS=[];
const RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const ease=x=>.5-.5*Math.cos(Math.PI*x);
const nf=x=>String(x).replace('.',',');
function drawAnim(a){
 const tp=a.cf.tp,T=tp[0]+tp[1]+tp[2]+tp[3];let t=a.el%T,k,ph,ci;
 if(t<tp[0]){k=0;ph=tp[0]>=.5?`Giữ · ${nf(tp[0])}s`:'';ci=0}
 else if((t-=tp[0])<tp[1]){k=ease(t/tp[1]);ph=`${capTitle((a.e.poses[1]||a.e.poses[0])[1])} · ${nf(tp[1])}s`;ci=1}
 else if((t-=tp[1])<tp[2]){k=1;ph=`Dừng · ${nf(tp[2])}s`;ci=1}
 else{t-=tp[2];k=1-ease(t/tp[3]);ph=`${capTitle(a.e.poses[0][1])} · ${nf(tp[3])}s`;ci=0}
 a.sv.innerHTML=svgWrap(a.cf.vb,frame(a.cf,lerp(a.cf.A,a.cf.B,k),k,a.playing?null:(k<.5?a.cf.B:a.cf.A)));
 if(a.lph!==ph){a.ph.textContent=ph;a.lph=ph}
 if(a.lci!==ci){a.caps.forEach((li,i)=>li.classList.toggle('on',i===ci));a.lci=ci}
}
function startAnims(){
 document.querySelectorAll('figure.anim[data-a]').forEach(fig=>{
  const [vk,id]=fig.dataset.a.split('|'),V=VIEWS.find(x=>x.key===vk),e=V.ex.find(x=>x.id===id);
  const a={fig,cf:ANIM[vk][id],e,el:0,speed:1,playing:!RM,vis:false,sv:fig.querySelector('.sv'),ph:fig.querySelector('.ph'),caps:[...fig.querySelectorAll('.caps li')]};
  const pb=fig.querySelector('.play'),sb=fig.querySelector('.spd');
  const sync=()=>{pb.textContent=a.playing?'Tạm dừng':'Chạy';pb.setAttribute('aria-pressed',a.playing);sb.setAttribute('aria-pressed',a.speed<1);sb.textContent=a.speed<1?'Tốc độ thường':'Xem chậm'};
  pb.addEventListener('click',()=>{a.playing=!a.playing;sync();drawAnim(a)});
  sb.addEventListener('click',()=>{a.speed=a.speed<1?1:.5;sync()});
  sync();drawAnim(a);ANS.push(a);
 });
 if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>es.forEach(en=>{const a=ANS.find(x=>x.fig===en.target);if(a)a.vis=en.isIntersecting}),{rootMargin:'80px'});ANS.forEach(a=>io.observe(a.fig))}
 else ANS.forEach(a=>{a.vis=true});
 if(!window.requestAnimationFrame)return;
 let last=0;
 const loop=now=>{if(now-last>=33){const dt=Math.min(.1,(now-last)/1000);last=now;ANS.forEach(a=>{if(a.playing&&a.vis&&a.fig.offsetParent){a.el+=dt*a.speed;drawAnim(a)}})}requestAnimationFrame(loop)};
 requestAnimationFrame(t=>{last=t;requestAnimationFrame(loop)});
}

let left=0,iv=null,ac=null;
const fmt=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const beep=()=>{try{if(!ac)return;[0,.25].forEach(d=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g).connect(ac.destination);o.start(ac.currentTime+d);o.stop(ac.currentTime+d+.15)})}catch(e){}};
const stop=()=>{clearInterval(iv);iv=null;$('#timer').classList.remove('show','done')};
const tick=()=>{left--;$('#tt').textContent=fmt(Math.max(left,0));if(left<=0){clearInterval(iv);iv=null;$('#timer').classList.add('done');$('#tlbl').textContent='Xong, vào set tiếp!';beep();try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}setTimeout(()=>{if(!iv)stop()},4000)}};
const start=(sec,label)=>{clearInterval(iv);left=sec;$('#tt').textContent=fmt(left);$('#tlbl').textContent=label;const t=$('#timer');t.classList.remove('done');t.classList.add('show');iv=setInterval(tick,1000);};

VIEWS.forEach(V=>{
 const root=$('#v-'+V.key),q=s=>root.querySelector(s),EX=V.ex,P=V.key[0];
 const done=load(V.store+'-done');if(done._d!==TODAY){for(const k in done)delete done[k];done._d=TODAY}
 q('.tl').innerHTML=EX.map(e=>`<button type="button" class="${e.k}" style="--d:${e.d}" data-to="${P}-${e.id}" aria-label="${esc(e.n)}, phút ${e.t}">${e.k==='s'?'':e.id.toUpperCase()}</button>`).join('');
 q('.list').innerHTML=EX.map(e=>`<article class="ex" id="${P}-${e.id}">
<div class="min">${e.t}'<small>${e.d} phút</small></div>
<div><h3>${e.k==='s'?'':e.id.toUpperCase()+' · '}${e.n}</h3><p class="tag">${e.tag}</p>
<div class="meta">${e.ld?`<span class="mw">Tạ <b data-mw="${e.id}"></b></span>`:''}${e.meta.map(m=>`<span>${m[0]} <b>${m[1]}</b></span>`).join('')}</div>
${figHtml(V.key,e,P)}
<div class="breath"><div><b>Hít vào</b>${e.bin}</div><div><b>Thở ra</b>${e.bout}</div></div>
${e.safe?`<p class="safe">${e.safe}</p>`:''}
<div class="track">${e.sets.map((s,i)=>`<button type="button" class="set${i<(e.warm||0)?' w':''}" data-ex="${e.id}" data-i="${i}" aria-pressed="false">${s}<small data-w="${e.id}-${i}"></small></button>`).join('')}
</div>${e.ln?`<details class="lnote"><summary>Cách tính mức tạ</summary><p>${e.ln}</p></details>`:''}
${e.why?`<p class="why">${e.why}</p>`:''}
<ul class="form">${e.form.map(f=>`<li>${f}</li>`).join('')}</ul>${badHtml(V.key,e)}
${e.err.length?`<details><summary>Lỗi hay gặp</summary><ul>${e.err.map(x=>`<li>${x[0]} <i>→ ${x[1]}</i></li>`).join('')}</ul></details>`:''}
</div></article>`).join('');
 V.paintLoad=()=>{const a=V.args();V.show(a);EX.forEach(e=>{if(!e.ld)return;const L=V.ld(e,a);L.forEach((v,i)=>{const el=q(`[data-w="${e.id}-${i}"]`);if(el)el.textContent=v});const m=q(`[data-mw="${e.id}"]`);if(m){const v=L[e.warm||0]||L[0];m.textContent=v;m.parentNode.firstChild.textContent=/kg/.test(v)?'Tạ ':'Mức '}});const cs=q('.csum');if(cs)cs.textContent=V.sum?V.sum(a):`${vn(bwOf())} kg`};
 V.paintLoad();
 const total=EX.reduce((n,e)=>n+e.sets.length,0);
 const paint=()=>{let n=0;root.querySelectorAll('.set').forEach(b=>{const on=!!(done[b.dataset.ex]||[])[b.dataset.i];b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);if(on)n++});
  q('.pbar').style.width=(n/total*100)+'%';q('.ptxt').textContent=`${n}/${total} set`;};
 paint();
 q('.tl').addEventListener('click',ev=>{const b=ev.target.closest('[data-to]');if(b)document.getElementById(b.dataset.to).scrollIntoView({behavior:'smooth'})});
 /* tên bài đang dùng: bài thay (js/swap.js đặt data-swn trên thẻ) hoặc bài gốc */
 const nmOf=x=>{const a=document.getElementById(P+'-'+x.id);return (a&&a.dataset.swn)||x.n};
 q('.list').addEventListener('click',ev=>{const b=ev.target.closest('.set');if(!b)return;
  try{if(!ac){const AC=window.AudioContext||window.webkitAudioContext;if(AC)ac=new AC()}else if(ac.state==='suspended')ac.resume()}catch(e){}
  const e=EX.find(x=>x.id===b.dataset.ex),i=+b.dataset.i;const arr=done[e.id]||(done[e.id]=[]);arr[i]=!arr[i];save(V.store+'-done',done);paint();document.dispatchEvent(new CustomEvent('mft:set',{detail:{view:V.key,ex:e.id,i,done:!!arr[i],btn:b}}));
  if(arr[i]){const last=i===e.sets.length-1;const nx=EX[EX.indexOf(e)+1];
   if(e.timer)start(e.rest,`${e.timer} · ${e.sets[i]}`);
   else if(last&&!nx)stop();
   else start(e.rest,last&&nx?`Nghỉ · tiếp theo: ${nmOf(nx)}`:`Nghỉ · ${nmOf(e)}`);}});
 q('.calc').addEventListener('input',ev=>{
  if(ev.target.classList.contains('bw')){document.querySelectorAll('.bw').forEach(i=>{if(i!==ev.target)i.value=ev.target.value});save('gym-bw',{bw:ev.target.value.slice(0,8)})}
  save('nguc60-calc',{bk:$('#n-bk').value.slice(0,8),br:$('#n-br').value.slice(0,8)});save('bung20-calc',{ck:$('#b-ck').value.slice(0,8)});save('taysau15-calc',{pd:$('#t-pd').value.slice(0,8)});save('vai40-calc',{sp:$('#v-sp').value.slice(0,8)});save('taytruoc15-calc',{c:$('#tt-c').value.slice(0,8)});save('chan60-calc',{sq:$('#c-sq').value.slice(0,8)});save('lung60-calc',{row:$('#l-row').value.slice(0,8),pu:$('#l-pu').value.slice(0,4)});
  VIEWS.forEach(x=>x.paintLoad&&x.paintLoad())});
 const reset=()=>{document.dispatchEvent(new CustomEvent('mft:reset',{detail:{view:V.key}}));for(const k in done){if(k==='_d'||!Array.isArray(done[k]))continue;done[k].forEach((on,i)=>{if(on)document.dispatchEvent(new CustomEvent('mft:set',{detail:{view:V.key,ex:k,i,done:false,btn:null}}))})}for(const k in done)delete done[k];done._d=TODAY;save(V.store+'-done',done);paint();stop()};
 /* B: "Buổi mới" xoá số kg × rep hôm nay → đã ghi gì thì hỏi lại tại chỗ; tính cả set ghi ở bài thay đang không hiện */
 const rc=q('.rcf'),nDone=()=>{const L=load('log');let a=0,b=0;for(const k in done)if(Array.isArray(done[k]))a+=done[k].filter(Boolean).length;for(const k in L)if(k.indexOf(V.key+'.')===0&&L[k][TODAY])b+=L[k][TODAY].filter(Boolean).length;return Math.max(a,b)};
 q('.reset').addEventListener('click',()=>{const n=nDone();if(!n){reset();return}rc.querySelector('p').textContent=`Xoá ${n} set đã ghi hôm nay? Không lấy lại được.`;rc.hidden=false;rc.querySelector('.rcn').focus({preventScroll:true})});
 rc.querySelector('.rcy').addEventListener('click',()=>{rc.hidden=true;reset()});rc.querySelector('.rcn').addEventListener('click',()=>{rc.hidden=true});
 DONE[V.key]={set:(ex,i,on)=>{const a=done[ex]||(done[ex]=[]);a[i]=!!on;save(V.store+'-done',done);paint()}};
});

$('#tplus').addEventListener('click',()=>{left+=15;$('#tt').textContent=fmt(left);if(!iv){$('#timer').classList.remove('done');iv=setInterval(tick,1000)}});
$('#tskip').addEventListener('click',stop);

document.querySelectorAll('.week[data-hl]').forEach(w=>{const h=w.dataset.hl.split(',');w.innerHTML=WEEK.map(d=>`<div${h.includes(d[0])?' class="k"':''}><b>${d[0]}</b>${d[1]}</div>`).join('')});
/* các tab: #nguc #vai #taysau #lung #taytruoc #chan #bung */
/* C: mở app không kèm #tab → cùng ngày thì về tab đang xem, ngày mới thì theo lịch tuần (WEEK), Chủ nhật giữ tab gần nhất.
   Chế độ test luôn mở Ngực, trừ khi có &auto. */
const TABS=['nguc','bung','taysau','vai','taytruoc','lung','chan'],AUTO=!TEST||/[?&]auto\b/.test(location.search);
const homeTab=()=>{if(!AUTO)return 'nguc';const l=load('tab'),ok=TABS.includes(l.v);if(ok&&l.d===TODAY)return l.v;
 const [y,m,d]=TODAY.split('-').map(Number);return ['','nguc','lung','vai','chan','nguc','taytruoc'][new Date(y,m-1,d).getDay()]||(ok?l.v:'nguc')};
const route=()=>{const h=location.hash.slice(1),v=TABS.includes(h)?h:homeTab();if(AUTO&&TABS.includes(h))save('tab',{v:h,d:TODAY});
 document.querySelectorAll('.view').forEach(el=>{el.hidden=el.dataset.view!==v});
 document.querySelectorAll('.tabin button').forEach(b=>{const on=b.dataset.go===v;b.setAttribute('aria-selected',on);if(on){const t=b.parentNode;if(t.scrollTo)t.scrollTo({left:b.offsetLeft-t.clientWidth/2+b.offsetWidth/2,behavior:'smooth'})}});fade()};
document.querySelector('.tabin').addEventListener('click',ev=>{const b=ev.target.closest('[data-go]');if(!b)return;
 if(location.hash!=='#'+b.dataset.go)location.hash=b.dataset.go;else route();window.scrollTo(0,0)});
const tabin=document.querySelector('.tabin');
function fade(){const l=tabin.scrollLeft>4,r=tabin.scrollLeft+tabin.clientWidth<tabin.scrollWidth-4;tabin.classList.toggle('fl',l);tabin.classList.toggle('fr',r)}
tabin.addEventListener('scroll',fade,{passive:true});window.addEventListener('resize',fade);
/* chế độ tập */
const gb=$('#gymbtn');const setGym=on=>{document.body.classList.toggle('gym',on);gb.setAttribute('aria-pressed',on);gb.textContent=on?'Xem đầy đủ':'Chế độ tập';save('gym-mode',{on})};
setGym(!!load('gym-mode').on);gb.addEventListener('click',()=>setGym(!document.body.classList.contains('gym')));
window.addEventListener('hashchange',route);route();
startAnims();
/* V1: app mở qua đêm → mở lại sang ngày mới thì tải lại để reset set/bài thay */
if(!TEST){const now=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};const chk=()=>{if(!document.hidden&&now()!==TODAY)location.reload()};document.addEventListener('visibilitychange',chk);addEventListener('pageshow',chk);addEventListener('focus',chk)}
window.MFT={DONE,VIEWS,ANIM,frame,svgWrap,solve,lerp,load,save,kg,r,TEST,PFX,ANS};
document.dispatchEvent(new CustomEvent('mft:ready'));

}
