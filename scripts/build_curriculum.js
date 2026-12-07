const fs = require('fs');
const path = require('path');

const ANIMALS = [
  { id: 'char_01_panda', name: '大熊猫', en: 'Panda', phonics: '/p/', color: '#4A5550', pkg: 'assets' },
  { id: 'char_02_cat', name: '小花猫', en: 'Cat', phonics: '/k/', color: '#D69A58', pkg: 'assets' },
  { id: 'char_03_duck', name: '小黄鸭', en: 'Duck', phonics: '/d/', color: '#E5B84B', pkg: 'assets' },
  { id: 'char_04_koi', name: '锦鲤', en: 'Koi', phonics: '/k/', color: '#D9644A', pkg: 'assets' },
  { id: 'char_05_squirrel', name: '小松鼠', en: 'Squirrel', phonics: '/s/', color: '#A96B46', pkg: 'assets' },
  { id: 'char_06_crane', name: '白鹤', en: 'Crane', phonics: '/k/', color: '#8FA3A6', pkg: 'assets' },
  { id: 'char_07_frog', name: '小青蛙', en: 'Frog', phonics: '/f/', color: '#6FA36E', pkg: 'subpackages/sub_summer' },
  { id: 'char_08_bee', name: '小蜜蜂', en: 'Bee', phonics: '/b/', color: '#E2AC39', pkg: 'subpackages/sub_summer' },
  { id: 'char_09_deer', name: '梅花鹿', en: 'Deer', phonics: '/d/', color: '#C28A5B', pkg: 'subpackages/sub_summer' },
  { id: 'char_10_monkey', name: '金丝猴', en: 'Monkey', phonics: '/m/', color: '#C98A42', pkg: 'subpackages/sub_autumn' },
  { id: 'char_11_rabbit', name: '小白兔', en: 'Rabbit', phonics: '/r/', color: '#C9BBAE', pkg: 'subpackages/sub_autumn' },
  { id: 'char_12_turtle', name: '小乌龟', en: 'Turtle', phonics: '/t/', color: '#6E8F73', pkg: 'subpackages/sub_autumn' },
  { id: 'char_13_hedgehog', name: '小刺猬', en: 'Hedgehog', phonics: '/h/', color: '#8A7362', pkg: 'subpackages/sub_winter' },
  { id: 'char_14_magpie', name: '喜鹊', en: 'Magpie', phonics: '/m/', color: '#58697A', pkg: 'subpackages/sub_winter' },
  { id: 'char_15_fox', name: '小狐狸', en: 'Fox', phonics: '/f/', color: '#D47344', pkg: 'subpackages/sub_winter' }
];

const SEASONS = [
  {
    key: 'spring',
    title: '第一幕：春雨竹林篇',
    audioRoot: 'assets/audio/spring',
    hanzi: [
      ['日', ['红日', '日光']], ['舟', ['小舟', '木舟']], ['月', ['弯月', '月光']],
      ['水', ['泉水', '河水']], ['山', ['青山', '远山']], ['木', ['竹木', '木桥']],
      ['雨', ['春雨', '雨滴']], ['竹', ['青竹', '竹林']], ['火', ['萤火', '暖火']],
      ['禾', ['青禾', '禾苗']], ['田', ['春田', '稻田']], ['土', ['泥土', '沃土']],
      ['石', ['青石', '石阶']], ['鸟', ['春鸟', '飞鸟']], ['风', ['微风', '春风']]
    ],
    enPhrases: ANIMALS.map(a => `${a.en}! ${a.phonics}, ${a.en}!`)
  },
  {
    key: 'summer',
    title: '第二幕：夏夜荷塘篇',
    audioRoot: 'subpackages/sub_summer/audio',
    hanzi: [
      ['鱼', ['小鱼', '游鱼']], ['虫', ['萤虫', '小虫']], ['云', ['白云', '夏云']],
      ['口', ['河口', '小口']], ['目', ['双目', '眉目']], ['耳', ['长耳', '小耳']],
      ['手', ['小手', '拍手']], ['足', ['小足', '赤足']], ['草', ['青草', '草芽']],
      ['花', ['荷花', '莲花']], ['叶', ['荷叶', '绿叶']], ['河', ['小河', '河塘']],
      ['桥', ['石桥', '木桥']], ['亭', ['荷亭', '水亭']], ['灯', ['荷灯', '纸灯']]
    ],
    enPhrases: [
      'Big panda!', 'Small cat!', 'Yellow duck!', 'Red koi!', 'Brown squirrel!',
      'Tall crane!', 'Green frog!', 'Little bee!', 'Spotted deer!', 'Golden monkey!',
      'White rabbit!', 'Slow turtle!', 'Round hedgehog!', 'Black magpie!', 'Orange fox!'
    ]
  },
  {
    key: 'autumn',
    title: '第三幕：秋山丰收篇',
    audioRoot: 'subpackages/sub_autumn/audio',
    hanzi: [
      ['林', ['枫林', '竹林']], ['森', ['森林', '林海']], ['休', ['午休', '歇休']],
      ['明', ['明亮', '明月']], ['果', ['秋果', '红果']], ['秋', ['金秋', '秋风']],
      ['丰', ['丰收', '丰年']], ['收', ['秋收', '收获']], ['谷', ['稻谷', '山谷']],
      ['米', ['白米', '新米']], ['麦', ['金麦', '麦穗']], ['金', ['金叶', '金秋']],
      ['红', ['红枫', '红果']], ['黄', ['金黄', '黄叶']], ['夜', ['秋夜', '星夜']]
    ],
    enPhrases: [
      'Panda, eat!', 'Cat, jump!', 'Duck, swim!', 'Koi, splash!', 'Squirrel, climb!',
      'Crane, fly!', 'Frog, hop!', 'Bee, dance!', 'Deer, run!', 'Monkey, swing!',
      'Rabbit, dig!', 'Turtle, walk!', 'Hedgehog, roll!', 'Magpie, sing!', 'Fox, wave!'
    ]
  },
  {
    key: 'winter',
    title: '第四幕：冬雪梅林篇',
    audioRoot: 'subpackages/sub_winter/audio',
    hanzi: [
      ['雪', ['白雪', '雪花']], ['冬', ['暖冬', '冬夜']], ['梅', ['红梅', '梅林']],
      ['冰', ['冰晶', '清冰']], ['泉', ['温泉', '暖泉']], ['上', ['山上', '枝上']],
      ['下', ['雪下', '树下']], ['大', ['大雪', '大树']], ['小', ['小径', '小屋']],
      ['灯', ['暖灯', '梅灯']], ['星', ['繁星', '星光']], ['家', ['营家', '暖家']],
      ['友', ['好友', '伙伴']], ['心', ['暖心', '欢心']], ['春', ['迎春', '新春']]
    ],
    enPhrases: [
      'Cold panda!', 'Warm cat!', 'Cozy duck!', 'Happy koi!', 'Busy squirrel!',
      'Snowy crane!', 'Sleepy frog!', 'Sweet honey!', 'Gentle deer!', 'Playful monkey!',
      'Soft rabbit!', 'Calm turtle!', 'Snug hedgehog!', 'Lucky magpie!', 'Spring is coming!'
    ]
  }
];

const SLOTS_OF_DAY = [
  { key: 'morning', label: '清晨' },
  { key: 'noon', label: '正午' },
  { key: 'dusk', label: '黄昏' }
];

function buildMathConfig(seasonKey, idxInSeason) {
  const baseX = 1430;
  const baseY = 300;

  if (seasonKey === 'spring') {
    const count = (idxInSeason % 5) + 1;
    const isLengthCompare = idxInSeason % 3 === 2;
    if (isLengthCompare) {
      const types = ['short', 'medium', 'long'];
      const widths = { short: 66, medium: 94, long: 122 };
      const colors = { short: '#7BA08A', medium: '#C8A882', long: '#C84B31' };
      const labels = { short: '短木', medium: '中木', long: '长木' };
      return {
        mode: 'geometry_bridge',
        prompt: '按长短把木料搭上小桥吧',
        slots: types.map((t, i) => ({
          id: `slot_${i}`,
          x: baseX + i * 160,
          y: baseY + 20,
          w: widths[t],
          h: 56,
          acceptType: t,
          shape: 'rect',
          color: colors[t],
          label: labels[t]
        })),
        items: [types[2], types[0], types[1]].map((t, i) => ({
          id: `item_${i}`,
          x: baseX + i * 165,
          y: baseY + 220,
          w: widths[t],
          h: 56,
          type: t,
          shape: 'rect',
          color: colors[t],
          label: labels[t]
        }))
      };
    }

    return {
      mode: 'slot_count',
      prompt: `按音阶唱数装满 ${count} 份竹林补给`,
      slots: Array.from({ length: count }, (_, i) => ({
        id: `slot_${i}`,
        x: baseX + (i % 5) * 98,
        y: baseY + 10,
        w: 76,
        h: 76,
        acceptType: 'supply',
        shape: 'circle',
        color: '#7BA08A',
        label: String(i + 1)
      })),
      items: Array.from({ length: count + 1 }, (_, i) => ({
        id: `item_${i}`,
        x: baseX + (i % 6) * 86,
        y: baseY + 220,
        w: 68,
        h: 68,
        type: 'supply',
        shape: 'circle',
        color: '#E5A93C',
        label: '果'
      }))
    };
  }

  if (seasonKey === 'summer') {
    const mod = idxInSeason % 3;
    if (mod === 0) {
      const count = 6 + (idxInSeason % 5);
      return {
        mode: 'slot_count',
        prompt: `点数 ${count} 颗莲子放进荷叶船`,
        slots: Array.from({ length: count }, (_, i) => ({
          id: `slot_${i}`,
          x: baseX + (i % 5) * 96,
          y: baseY - 25 + Math.floor(i / 5) * 92,
          w: 72,
          h: 72,
          acceptType: 'lotus',
          shape: 'circle',
          color: '#E4989E',
          label: String(i + 1)
        })),
        items: Array.from({ length: count }, (_, i) => ({
          id: `item_${i}`,
          x: baseX + (i % 5) * 96,
          y: baseY + 195 + Math.floor(i / 5) * 84,
          w: 64,
          h: 64,
          type: 'lotus',
          shape: 'circle',
          color: '#E4989E',
          label: '莲'
        }))
      };
    }
    if (mod === 1) {
      const shapes = ['circle', 'rect', 'triangle'];
      const colors = { circle: '#7BA08A', rect: '#C8A882', triangle: '#E4989E' };
      const labels = { circle: '圆石', rect: '方石', triangle: '角石' };
      return {
        mode: 'geometry_bridge',
        prompt: '用对应形状的青石板修好荷塘小桥',
        slots: shapes.map((s, i) => ({
          id: `slot_${i}`,
          x: baseX + 40 + i * 145,
          y: baseY + 15,
          w: 84,
          h: 84,
          acceptType: s,
          shape: s,
          color: colors[s],
          label: labels[s]
        })),
        items: ['triangle', 'circle', 'rect'].map((s, i) => ({
          id: `item_${i}`,
          x: baseX + 40 + i * 145,
          y: baseY + 215,
          w: 76,
          h: 76,
          type: s,
          shape: s,
          color: colors[s],
          label: labels[s]
        }))
      };
    }

    const leftPreset = 2 + (idxInSeason % 2);
    return {
      mode: 'balance_scale',
      prompt: `在右盘放 ${leftPreset} 颗荷塘石让双盘天平保持水平`,
      slots: [
        ...Array.from({ length: leftPreset }, (_, i) => ({
          id: `left_${i}`,
          x: baseX + 30 + i * 74,
          y: baseY + 20,
          w: 64,
          h: 64,
          side: 'left',
          prefilled: true,
          shape: 'circle',
          color: '#7BA08A'
        })),
        ...Array.from({ length: leftPreset }, (_, i) => ({
          id: `right_${i}`,
          x: baseX + 275 + i * 74,
          y: baseY + 20,
          w: 64,
          h: 64,
          side: 'right',
          acceptType: 'stone',
          shape: 'circle',
          color: '#E5A93C',
          label: '+'
        }))
      ],
      items: Array.from({ length: leftPreset + 1 }, (_, i) => ({
        id: `item_${i}`,
        x: baseX + 60 + i * 96,
        y: baseY + 230,
        w: 64,
        h: 64,
        type: 'stone',
        shape: 'circle',
        color: '#E5A93C',
        label: '石'
      }))
    };
  }

  if (seasonKey === 'autumn') {
    const isPattern = idxInSeason % 2 === 1;
    if (isPattern) {
      const pattern = idxInSeason % 4 === 1 ? ['A', 'B', 'A', 'B'] : ['A', 'A', 'B', 'A', 'A', 'B'];
      const colorMap = { A: '#C84B31', B: '#E5A93C' };
      const labelMap = { A: '红果', B: '金果' };
      const prefillCount = pattern.length - 2;
      return {
        mode: 'music_box',
        prompt: '按秋日八音盒规律挂上后面的彩果',
        slots: pattern.map((sym, i) => ({
          id: `slot_${i}`,
          x: baseX + i * 82,
          y: baseY + 20,
          w: 70,
          h: 70,
          prefilled: i < prefillCount,
          acceptType: sym,
          shape: 'circle',
          color: colorMap[sym],
          label: i < prefillCount ? labelMap[sym] : '?'
        })),
        items: ['A', 'B', 'A', 'B'].map((sym, i) => ({
          id: `item_${i}`,
          x: baseX + 60 + i * 102,
          y: baseY + 220,
          w: 68,
          h: 68,
          type: sym,
          shape: 'circle',
          color: colorMap[sym],
          label: labelMap[sym]
        }))
      };
    }

    const total = 5 + (idxInSeason % 5);
    const already = Math.max(2, total - 3);
    return {
      mode: 'slot_count',
      prompt: `果篮已有 ${already} 颗，再补齐到 ${total} 颗秋果吧`,
      slots: Array.from({ length: total }, (_, i) => ({
        id: `slot_${i}`,
        x: baseX + (i % 5) * 96,
        y: baseY - 20 + Math.floor(i / 5) * 90,
        w: 72,
        h: 72,
        prefilled: i < already,
        acceptType: 'fruit',
        shape: 'circle',
        color: '#E5A93C',
        label: String(i + 1)
      })),
      items: Array.from({ length: total - already + 1 }, (_, i) => ({
        id: `item_${i}`,
        x: baseX + 40 + i * 96,
        y: baseY + 215,
        w: 66,
        h: 66,
        type: 'fruit',
        shape: 'circle',
        color: '#C84B31',
        label: '果'
      }))
    };
  }

  // Winter: unequal balance complement + ABC 3-color music box
  const isAbc = idxInSeason % 2 === 1;
  if (isAbc) {
    const pattern = ['A', 'B', 'C', 'A', 'B', 'C'];
    const colorMap = { A: '#C84B31', B: '#E5A93C', C: '#7BA08A' };
    const labelMap = { A: '红梅', B: '暖灯', C: '松果' };
    return {
      mode: 'music_box',
      prompt: '按冬夜三色八音盒规律点亮最后两盏暖灯',
      slots: pattern.map((sym, i) => ({
        id: `slot_${i}`,
        x: baseX + i * 82,
        y: baseY + 20,
        w: 70,
        h: 70,
        prefilled: i < 4,
        acceptType: sym,
        shape: 'circle',
        color: colorMap[sym],
        label: i < 4 ? labelMap[sym] : '?'
      })),
      items: ['A', 'B', 'C', 'B', 'C'].map((sym, i) => ({
        id: `item_${i}`,
        x: baseX + 20 + i * 96,
        y: baseY + 220,
        w: 66,
        h: 66,
        type: sym,
        shape: 'circle',
        color: colorMap[sym],
        label: labelMap[sym]
      }))
    };
  }

  const leftN = 3 + (idxInSeason % 2);
  const rightPreset = 1;
  const needRight = leftN - rightPreset;
  return {
    mode: 'balance_scale',
    prompt: `左盘有 ${leftN} 颗松果、右盘已有 ${rightPreset} 颗，补齐差值让天平回平`,
    slots: [
      ...Array.from({ length: leftN }, (_, i) => ({
        id: `left_${i}`,
        x: baseX + 10 + i * 64,
        y: baseY + 20,
        w: 58,
        h: 58,
        side: 'left',
        prefilled: true,
        shape: 'circle',
        color: '#7BA08A'
      })),
      {
        id: 'right_0',
        x: baseX + 275,
        y: baseY + 20,
        w: 58,
        h: 58,
        side: 'right',
        prefilled: true,
        shape: 'circle',
        color: '#C84B31'
      },
      ...Array.from({ length: needRight }, (_, i) => ({
        id: `right_${i + 1}`,
        x: baseX + 339 + i * 64,
        y: baseY + 20,
        w: 58,
        h: 58,
        side: 'right',
        acceptType: 'pinecone',
        shape: 'circle',
        color: '#C84B31',
        label: '+'
      }))
    ],
    items: Array.from({ length: needRight + 1 }, (_, i) => ({
      id: `item_${i}`,
      x: baseX + 55 + i * 96,
      y: baseY + 230,
      w: 62,
      h: 62,
      type: 'pinecone',
      shape: 'circle',
      color: '#C84B31',
      label: '果'
    }))
  };
}

function generateCurriculum() {
  const chapters = [];
  let chapterCounter = 0;

  SEASONS.forEach((season, seasonIdx) => {
    for (let i = 0; i < 15; i++) {
      chapterCounter++;
      const day = seasonIdx * 5 + Math.floor(i / 3) + 1;
      const slotMeta = SLOTS_OF_DAY[i % 3];
      const animal = ANIMALS[i];
      const [char, words] = season.hanzi[i];
      const phrase = season.enPhrases[i];
      const chapterId = `d${String(day).padStart(2, '0')}_c${String(chapterCounter).padStart(2, '0')}`;

      chapters.push({
        chapter_id: chapterId,
        index: chapterCounter,
        day,
        slot: slotMeta.key,
        slot_label: slotMeta.label,
        season: season.key,
        season_title: season.title,
        is_finale: chapterCounter === 60,
        animal: {
          id: animal.id,
          name: animal.name,
          en: animal.en,
          color: animal.color,
          sprite: `${animal.pkg}/characters/${animal.id}_sheet.webp`,
          worldPos: { x: 350, y: 545 }
        },
        english: {
          phrase,
          phonics: animal.phonics,
          sfx: `${season.audioRoot}/sfx_${animal.id}.mp3`,
          voice: `${season.audioRoot}/${chapterId}_en.mp3`,
          targetPos: { x: 350, y: 455 }
        },
        hanzi: {
          char,
          words,
          voice: `${season.audioRoot}/${chapterId}_zh.mp3`,
          propWorldPos: {
            x: 160 + (i % 5) * 118,
            y: 230 + Math.floor(i / 5) * 76
          }
        },
        math: buildMathConfig(season.key, i),
        parent_tip: `今晚睡前和宝贝一起聊聊今天遇见的${animal.name}，指一指身边的「${words[0]}」或「${words[1]}」，再轻声念一句 "${phrase}" 吧！`
      });
    }
  });

  const payload = {
    version: '2.0.0',
    total_days: 20,
    total_chapters: chapters.length,
    animals_count: ANIMALS.length,
    seasons: SEASONS.map(s => ({ key: s.key, title: s.title })),
    chapters
  };

  const outPath = path.resolve(__dirname, '..', 'src', 'configs', 'curriculum_60.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf-8');
  console.log(`[OK] Generated ${chapters.length} chapters to ${outPath}`);
}

generateCurriculum();
