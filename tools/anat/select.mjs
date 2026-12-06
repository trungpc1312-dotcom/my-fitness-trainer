/* Bảng chọn phần cơ thể từ BodyParts3D: chỉ lớp nhìn thấy từ bề mặt.
   Mỗi dòng: [regex tên (không phân biệt trái/phải), khoá nhóm, loại skin, tỉ lệ giữ tam giác].
   Loại skin: torso (chỉ thân), arm/leg (chuỗi chi), cross (cơ bắc qua khớp vai/hông), head, neck. */
export const GROUPS = {
  /* khoá: [tên tiếng Việt, khoá vai trò (cfg.roles) hoặc '' , loại vật liệu] */
  chest: ['Ngực lớn', 'chest', 'm'],
  fdelt: ['Vai trước', 'fdelt', 'm'],
  sdelt: ['Vai giữa', 'sdelt', 'm'],
  rdelt: ['Vai sau', 'rdelt', 'm'],
  traps: ['Cơ thang', 'traps', 'm'],
  lats: ['Cơ xô', 'lats', 'm'],
  tri: ['Tay sau', 'tri', 'm'],
  bi: ['Tay trước', 'bi', 'm'],
  quad: ['Đùi trước', 'quad', 'm'],
  glute: ['Mông lớn', 'glute', 'm'],
  gmed: ['Mông nhỡ', 'glute', 'm'],
  ham: ['Đùi sau', 'ham', 'm'],
  lowb: ['Cơ dựng sống', 'lowb', 'm'],
  calf: ['Bắp chân', 'calf', 'm'],
  infra: ['Cơ dưới gai', '', 'm'],
  teres: ['Cơ tròn lớn', '', 'm'],
  serr: ['Cơ răng cưa trước', '', 'm'],
  abs: ['Cơ bụng', '', 'm'],
  add: ['Cơ khép đùi', '', 'm'],
  sart: ['Cơ may', '', 'm'],
  tfl: ['Cơ căng mạc đùi', '', 'm'],
  shin: ['Cơ cẳng chân trước', '', 'm'],
  brach: ['Cơ cánh tay', '', 'm'],
  fore: ['Cơ cẳng tay', '', 'm'],
  neck: ['Cơ cổ', '', 'm'],
  tissue: ['Gân, mạc', '', 't'],
  skin: ['Da', '', 's'],
  hair: ['Tóc', '', 'h'],
  ear: ['Tai', '', 's'],
  shorts: ['Quần', '', 'q'],
  lip: ['Môi', '', 'l'],
  sclera: ['Mắt', '', 'w'],
  iris: ['Mắt', '', 'i'],
  bone: ['Xương', '', 'b'],
};

const R = (s) => new RegExp('^(?:' + s + ')$', 'i');
/* tên đã bỏ "left/right" và khoảng trắng thừa */
export const PICK = [
  /* thân trước */
  ['(sternocostal|clavicular|abdominal) part of pectoralis major', 'chest', 'cross', .5],
  ['clavicular part of deltoid', 'fdelt', 'cross', .6],
  ['acromial part of deltoid', 'sdelt', 'cross', .9],
  ['spinal part of deltoid', 'rdelt', 'cross', .7],
  ['serratus anterior', 'serr', 'torso', .12],
  ['external oblique', 'abs', 'torso', .06],
  ['linea alba', 'tissue', 'torso', .5],
  /* lưng */
  ['(descending|transverse|ascending) part of trapezius', 'traps', 'torso', .4],
  ['infraspinatus muscle', 'infra', 'cross', .7],
  ['teres minor', 'infra', 'cross', .7],
  ['teres major', 'teres', 'cross', .7],
  ['iliocostalis lumborum|longissimus thoracis|spinalis thoracis', 'lowb', 'torso', .15],
  /* hông, đùi */
  ['gluteus maximus', 'glute', 'cross', .9],
  ['gluteus medius', 'gmed', 'cross', .6],
  ['tensor fasciae latae', 'tfl', 'leg', .7],
  ['iliotibial tract', 'tissue', 'leg', .25],
  ['rectus femoris|vastus lateralis|vastus medialis', 'quad', 'leg', .6],
  ['(long|short) head of biceps femoris|semitendinosus|semimembranosus', 'ham', 'leg', .6],
  ['adductor longus|adductor magnus|gracilis|pectineus', 'add', 'leg', .4],
  ['sartorius', 'sart', 'leg', .5],
  /* cẳng chân */
  ['(lateral|medial) head of gastrocnemius|soleus', 'calf', 'leg', .6],
  ['tibialis anterior|extensor digitorum longus|fibularis longus|fibularis brevis|extensor hallucis longus', 'shin', 'leg', .45],
  ['calcaneal tendon', 'tissue', 'leg', .4],
  /* cánh tay */
  ['(long|short) head of biceps brachii', 'bi', 'arm', .9],
  ['(long|lateral|medial) head of triceps brachii', 'tri', 'arm', .9],
  ['brachialis|coracobrachialis', 'brach', 'arm', .5],
  ['brachioradialis|extensor carpi radialis longus|extensor carpi radialis brevis|extensor digitorum|extensor carpi ulnaris|extensor digiti minimi|flexor carpi radialis|palmaris longus|(humeral|ulnar) head of flexor carpi ulnaris|flexor digitorum superficialis|(humeral|ulnar) head of pronator teres|abductor pollicis longus|extensor pollicis brevis|extensor pollicis longus|anconeus', 'fore', 'arm', .22],
  /* bàn tay: cơ ô mô cái/út cho bàn tay có khối */
  ['abductor pollicis brevis|opponens pollicis|abductor digiti minimi of hand|set of dorsal interossei of hand', 'fore', 'arm', .15],
  /* cổ */
  ['sternocleidomastoid|splenius capitis|levator scapulae|scalenus medius|scalenus anterior|sternohyoid', 'neck', 'neck', .2],
  /* xương lộ */
  ['clavicle|scapula|manubrium|body of sternum|xiphoid process|hip bone|sacrum', 'bone', 'torso', .15],
  ['(eighth|ninth|tenth|eleventh|twelfth) thoracic vertebra|(first|second|third|fourth|fifth) lumbar vertebra|seventh cervical vertebra|first thoracic vertebra', 'bone', 'torso', .07],
  /* đầu có da (thay sọ lộ xương): da cắt phần đầu + cổ trên, tai, tóc, lông mày, môi, mống mắt */
  ['external ear', 'ear', 'head', .45],
  ['hair of head', 'hair', 'head', .25],
  ['eyebrow', 'hair', 'head', .1],
  ['lip', 'lip', 'head', 1.25],
  ['iris', 'iris', 'head', .12],
  ['frontal bone|parietal bone|occipital bone|temporal bone|zygomatic bone|maxilla|mandible|nasal bone|sphenoid bone', 'bone', 'head', .3],
  ['humerus|ulna|radius', 'bone', 'arm', .3],
  ['scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate|(first|second|third|fourth|fifth) metacarpal bone|(proximal|middle|distal) phalanx of (thumb|index finger|middle finger|ring finger|little finger)', 'bone', 'arm', .18],
  ['femur|patella|tibia|fibula', 'bone', 'leg', .3],
  ['talus|calcaneus|navicular bone of foot|cuboid bone|(medial|intermediate|lateral) cuneiform bone|(first|second|third|fourth|fifth) metatarsal bone|(proximal|middle|distal) phalanx of (big toe|second toe|third toe|fourth toe|little toe)', 'bone', 'leg', .13],
].map(([re, key, kind, keep]) => ({ re: R(re), key, kind, keep }));

export function norm(name) {
  return name.replace(/\b(left|right)\b/ig, '').replace(/\s+/g, ' ').trim();
}

/* lớp chỉ dùng để vẽ (còn lại là lớp nguồn: cơ, xương — không vẽ, chỉ để bọc da và chuyển trọng số) */
export const RENDER = new Set(['hair', 'iris', 'ear', 'lip']);
/* xương nằm sát dưới da (da bám theo): xương đòn, xương bánh chè, mặt trước xương chày, mỏm khuỷu, mào chậu, xương ức */
export const BONE_TGT = /^(clavicle|patella|tibia|ulna|hip bone|manubrium|body of sternum|seventh cervical vertebra)$/i;
