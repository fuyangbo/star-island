interface Point { label: string; groups: string[][]; example: string }
const points: Record<string, Point[]> = {
  garden: [
    { label: 'Sam 来到花园', groups: [['sam', 'he'], ['garden']], example: 'Sam goes into the garden.' },
    { label: '看见瓢虫或蜜蜂', groups: [['ladybird', 'ladybug', 'bee', 'bees'], ['see', 'sees', 'saw', 'watch', 'watches', 'watched', 'find', 'finds', 'found']], example: 'He sees a ladybird and watches a bee.' },
    { label: '画下发现或想再次探索', groups: [['draw', 'draws', 'drew', 'drawing', 'explore', 'explores', 'again']], example: 'He draws the little world and wants to explore again.' },
  ],
  rain: [
    { label: '雨停后 Mia 走到外面', groups: [['mia', 'she'], ['rain'], ['outside', 'out', 'stops', 'stopped']], example: 'After the rain, Mia goes outside.' },
    { label: '发现小蜗牛', groups: [['snail'], ['see', 'sees', 'saw', 'find', 'finds', 'found', 'look', 'looks', 'looked']], example: 'She finds a small snail beside a puddle.' },
    { label: '看见彩虹或回家分享', groups: [['rainbow', 'brother'], ['see', 'sees', 'saw', 'tell', 'tells', 'told', 'count', 'counts', 'counted', 'home']], example: 'She sees a rainbow and goes home to tell her brother.' },
  ],
  library: [
    { label: 'Leo 来到图书馆', groups: [['leo', 'he'], ['library']], example: 'Leo walks into the community library.' },
    { label: '找到科普书或和 Amy 安静共读', groups: [['book', 'books', 'science', 'shelf', 'facts', 'ocean'], ['find', 'finds', 'found', 'look', 'looks', 'looked', 'see', 'sees', 'saw', 'read', 'reads', 'share', 'shares', 'shared', 'amy', 'quietly']], example: 'He finds a science book on the shelf and shares fun facts with Amy.' },
    { label: '用借书卡借书并约定归还', groups: [['card', 'borrow', 'borrows', 'borrowed', 'check', 'checks', 'checked', 'return', 'returns', 'returned']], example: 'He borrows two books with his library card and promises to return them.' },
  ],
  market: [
    { label: 'Nora 和妈妈去早市', groups: [['nora', 'she'], ['market']], example: 'Nora goes to the morning market with her mother.' },
    { label: '礼貌买苹果或挑选新鲜蔬菜', groups: [['apple', 'apples', 'carrot', 'carrots', 'tomato', 'tomatoes', 'corn', 'beans', 'fruit', 'vegetable', 'vegetables'], ['buy', 'buys', 'bought', 'ask', 'asks', 'asked', 'choose', 'chooses', 'chose', 'get', 'gets', 'got', 'pick', 'picks', 'picked', 'fresh', 'six', 'red']], example: 'She politely buys six red apples and chooses fresh carrots.' },
    { label: '道谢并拎着布袋回家做饭', groups: [['thank', 'thanks', 'thanked', 'bag', 'home', 'soup', 'cook', 'cooking', 'cooked', 'carry', 'carries', 'carried']], example: 'She says thank you and carries the bag home for weekend soup.' },
  ],
  stargazing: [
    { label: 'Ben 和爸爸来到屋顶', groups: [['ben', 'he'], ['rooftop', 'roof']], example: 'Ben climbs onto the rooftop with his father.' },
    { label: '用望远镜看月亮和亮星', groups: [['star', 'stars', 'moon', 'sky'], ['see', 'sees', 'saw', 'look', 'looks', 'looked', 'watch', 'watches', 'watched', 'spot', 'spots', 'spotted', 'telescope', 'bright', 'seven', 'spoon']], example: 'He sees bright stars and looks at the moon through a telescope.' },
    { label: '在笔记本记下发现并探索太空', groups: [['write', 'writes', 'wrote', 'writing', 'note', 'notes', 'notebook', 'space', 'discovery', 'discoveries', 'curious']], example: 'Ben writes down his discoveries in his notebook to learn about space.' },
  ],
  baking: [
    { label: 'Maya 去外婆的厨房', groups: [['maya', 'she'], ['grandma', "grandma's", 'kitchen']], example: "Maya visits Grandma's kitchen to bake an apple pie." },
    { label: '洗切苹果、拌糖或盖上面皮', groups: [['apple', 'apples', 'sugar', 'cinnamon', 'dough', 'crust'], ['slice', 'slices', 'sliced', 'wash', 'washes', 'washed', 'stir', 'stirs', 'stirred', 'cover', 'covers', 'covered', 'roll', 'rolls', 'rolled', 'pie']], example: 'They slice sweet apples, stir in sugar, and cover them with dough.' },
    { label: '放进烤箱烘焙并分享美味派', groups: [['oven', 'timer', 'tea', 'delicious', 'share', 'shares', 'shared', 'cool', 'eat', 'ate', 'taste', 'tastes', 'tasted']], example: 'Grandma bakes the pie in the oven and they share a warm delicious slice.' },
  ],
  museum: [
    { label: 'Lucas 参观科技馆', groups: [['lucas', 'he'], ['museum']], example: 'Lucas visits the city science museum on a school trip.' },
    { label: '看火箭模型或做光学与纸桥实验', groups: [['rocket', 'light', 'glass', 'bridge', 'experiment', 'experiments', 'physics', 'space'], ['see', 'sees', 'saw', 'test', 'tests', 'tested', 'build', 'builds', 'built', 'press', 'pressed', 'emma', 'model', 'paper']], example: 'He sees a rocket model, tests light through glass, and Emma builds a paper bridge.' },
    { label: '看深海机器人短片或画下发明', groups: [['robot', 'robots', 'film', 'movie', 'ocean', 'suit', 'suits', 'invention', 'sketch', 'sketches', 'sketched', 'draw', 'drew']], example: 'They watch a film about ocean robots and Lucas sketches his favorite invention.' },
  ],
  bicycle: [
    { label: 'Chloe 戴头盔沿河畔绿道骑行', groups: [['chloe', 'she'], ['bicycle', 'bike', 'ride', 'rides', 'rode', 'cycling', 'cycle', 'cycled'], ['river', 'trail', 'helmet', 'map']], example: 'Chloe wears her helmet and rides her bicycle along the river trail.' },
    { label: '看见白鸭或休息时看到太阳能船', groups: [['duck', 'ducks', 'tree', 'trees', 'willow', 'boat', 'solar', 'bench'], ['see', 'sees', 'saw', 'watch', 'watches', 'watched', 'swim', 'swam', 'past', 'rest', 'rests', 'rested', 'stop', 'stops', 'stopped', 'glide', 'glides', 'glided', 'water']], example: 'She passes white ducks by the willow trees and watches a solar boat glide by.' },
    { label: '到达石桥回家或体会绿色出行', groups: [['bridge', 'clean', 'air', 'healthier', 'healthy', 'home', 'stone']], example: 'She reaches the stone bridge, rides home, and knows biking keeps the air clean.' },
  ],
  greenhouse: [
    {
      label: 'Hannah 和科学社团去校园温室',
      groups: [['hannah', 'she'], ['greenhouse', 'glasshouse']],
      example: 'Hannah visits the school greenhouse with her science club.',
    },
    {
      label: '检查温湿度、浇水并用日志本记录生长',
      groups: [
        ['thermometer', 'moisture', 'soil', 'seedling', 'seedlings', 'plant', 'plants', 'leaf', 'leaves', 'root', 'roots', 'stem', 'stems', 'blossom', 'blossoms', 'height', 'sunlight'],
        ['check', 'checks', 'checked', 'water', 'waters', 'watered', 'watering', 'splash', 'write', 'writes', 'wrote', 'record', 'records', 'recorded', 'update', 'updates', 'updated', 'measure', 'measures', 'measured', 'logbook', 'ruler', 'chart', 'note', 'notes', 'grow', 'grows', 'grew'],
      ],
      example: 'She checks the soil moisture, waters the dry seedlings, and updates her logbook.',
    },
    {
      label: '与低年级同学分享观察记录并品尝小番茄',
      groups: [
        ['tomato', 'tomatoes', 'cherry', 'fruit', 'younger', 'student', 'students', 'friday'],
        ['share', 'shares', 'shared', 'taste', 'tastes', 'tasted', 'eat', 'eats', 'ate', 'talk', 'talks', 'talked', 'note', 'notes', 'proud'],
      ],
      example: 'The team shares their logbook notes and fresh cherry tomatoes with younger students.',
    },
  ],
  bridge: [
    {
      label: 'Ethan 和 Noah 决定用木棒搭建一座桥',
      groups: [
        ['ethan', 'noah', 'he', 'they', 'boys'],
        ['bridge', 'bridges'],
        ['wood', 'wooden', 'stick', 'sticks', 'glue', 'build', 'builds', 'built', 'make', 'makes', 'made', 'plan', 'plans', 'planned', 'decide', 'decides', 'decided', 'design', 'designs', 'designed', 'festival', 'desk', 'desks', 'craft'],
      ],
      example: 'Ethan and Noah build a wooden bridge with craft sticks for the science festival.',
    },
    {
      label: '第一次平铺木板压弯了，改用三角形支撑加固',
      groups: [
        ['flat', 'plank', 'square', 'squares', 'triangle', 'triangles', 'truss', 'brace', 'braces', 'diagonal', 'frame', 'middle'],
        ['bend', 'bends', 'bent', 'bending', 'twist', 'twists', 'twisted', 'snap', 'snapped', 'downward', 'add', 'adds', 'added', 'support', 'supports', 'supported', 'strong', 'stronger', 'stiffer', 'shape', 'spread', 'weight'],
      ],
      example: 'Their first flat design bends, so they add triangle braces to make the frame stronger.',
    },
    {
      label: '第二座桥托住八本厚书，从测试中学会改进',
      groups: [
        ['textbook', 'textbooks', 'eight', 'second', 'final', 'test', 'tests', 'tested', 'testing', 'judge', 'judges', 'engineer', 'engineers', 'mistake', 'mistakes'],
        ['hold', 'holds', 'held', 'carry', 'carries', 'carried', 'support', 'supports', 'supported', 'praise', 'praised', 'teamwork', 'improve', 'improved', 'improvement', 'learn', 'learns', 'learned', 'smart', 'smarter', 'pass', 'passed', 'without'],
      ],
      example: 'Their second bridge holds eight heavy textbooks without bending.',
    },
  ],
  lighthouse: [
    {
      label: 'Claire 登上海岸边的老灯塔',
      groups: [['claire', 'she'], ['lighthouse']],
      example: 'Claire climbs the stone stairs of the old coastal lighthouse.',
    },
    {
      label: '了解守塔人点油灯的过去与玻璃透镜聚光原理',
      groups: [
        ['keeper', 'keepers', 'oil', 'lamp', 'brass', 'bell', 'fog', 'soot', 'lens', 'lenses', 'prism', 'prisms', 'glass', 'curved', 'lantern'],
        ['carry', 'carries', 'carried', 'clean', 'cleaned', 'ring', 'rings', 'rang', 'lit', 'light', 'lights', 'beam', 'beams', 'ray', 'rays', 'bend', 'bends', 'bent', 'shine', 'shines', 'shone', 'bright', 'mile', 'miles', 'hand', 'ago', 'past', 'old', 'used'],
      ],
      example: 'She learns how keepers lit the oil lamp and how the curved glass lens bends light into a beam.',
    },
    {
      label: '现在用太阳能板供电并继续指引水手平安归航',
      groups: [
        ['solar', 'panel', 'panels', 'battery', 'batteries', 'automatic', 'beacon', 'sailor', 'sailors', 'ship', 'ships'],
        ['power', 'powers', 'powered', 'charge', 'charges', 'charged', 'guide', 'guides', 'guided', 'safe', 'safely', 'home', 'today', 'now', 'modern', 'night', 'every', 'grateful', 'signal', 'signals', 'check', 'protect'],
      ],
      example: 'Today solar panels power the beacon and guide sailors safely home.',
    },
  ],
  orchestra: [
    {
      label: 'Sophia 带小提琴来到户外星空音乐会后台',
      groups: [['sophia', 'she'], ['violin', 'orchestra', 'concert', 'stage', 'backstage']],
      example: 'Sophia carries her violin backstage for the outdoor orchestra concert.',
    },
    {
      label: '看人群时感到紧张，深呼吸并想起团队伙伴',
      groups: [
        ['nervous', 'afraid', 'scared', 'worried', 'worry', 'fear', 'shaky', 'crowd', 'rehearsal', 'breath', 'breaths', 'breathe', 'breathing', 'conductor', 'cello'],
        ['feel', 'feels', 'felt', 'take', 'takes', 'took', 'slow', 'deep', 'remember', 'remembers', 'remembered', 'team', 'forty', 'musician', 'musicians', 'listen', 'listening', 'miss', 'note', 'drum', 'cold', 'alone'],
      ],
      example: 'She feels nervous looking at the crowd, takes slow breaths, and remembers her team.',
    },
    {
      label: '随指挥平稳拉琴合奏，收获满满喜悦',
      groups: [
        ['melody', 'music', 'string', 'strings', 'bow', 'baton', 'flute', 'flutes', 'horn', 'horns', 'cellos', 'joy', 'happy', 'happily', 'joyful'],
        ['play', 'plays', 'played', 'playing', 'draw', 'drew', 'blend', 'blends', 'blended', 'calm', 'calms', 'calmed', 'calmly', 'smooth', 'smoothly', 'raise', 'raises', 'raised', 'together', 'fill', 'fills', 'filled', 'pure', 'warm'],
      ],
      example: 'She plays calmly with the orchestra and turns her fear into pure joy.',
    },
  ],
};
const NUMBER_WORDS: Record<string, string> = {
  '0': 'zero',
  '1': 'one',
  '2': 'two',
  '3': 'three',
  '4': 'four',
  '5': 'five',
  '6': 'six',
  '7': 'seven',
  '8': 'eight',
  '9': 'nine',
  '10': 'ten',
  '11': 'eleven',
  '12': 'twelve',
  '40': 'forty',
};

function expandRetellingTokens(words: string[]): Set<string> {
  const tokens = new Set<string>();
  for (const word of words) {
    tokens.add(word);
    const numWord = NUMBER_WORDS[word];
    if (numWord) tokens.add(numWord);
    // 轻量词尾归一，兼容儿童复述中的常见复数/过去式变化
    if (word.length >= 5 && word.endsWith('ies')) {
      tokens.add(word.slice(0, -3) + 'y');
    } else if (word.length >= 5 && word.endsWith('es')) {
      tokens.add(word.slice(0, -2));
      tokens.add(word.slice(0, -1));
    } else if (word.length >= 4 && word.endsWith('s') && !word.endsWith('ss')) {
      tokens.add(word.slice(0, -1));
    }
    if (word.length >= 5 && word.endsWith('ed')) {
      tokens.add(word.slice(0, -2));
      tokens.add(word.slice(0, -1));
    }
  }
  return tokens;
}

export function reviewRetelling(bookId: string, transcript: string, grade = 4) {
  const words = transcript.toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
  const tokens = expandRetellingTokens(words);
  const checklist = (points[bookId] ?? []).map(point => ({ label: point.label, example: point.example, covered: point.groups.every(group => group.some(word => tokens.has(word))) }));
  const count = checklist.filter(point => point.covered).length;
  return {
    score: checklist.length ? Math.round(count / checklist.length * 100) : null,
    wordCount: words.length, checklist,
    suggestion: !checklist.length ? '本课暂用自查练习：说清谁、在哪里、发生了什么，再试着用 First / Then / Finally 串起来。' : words.length < 5 ? '先试着用一个完整的英文句子说出人物和地点。' : count === checklist.length ? '已找到所有要点线索。试着加一句自己的感受：I like… because…' : '可以再补充：' + checklist.find(point => !point.covered)?.label + '。',
    target: grade <= 2 ? '先说 1–2 句，讲清人物和一个发现。' : grade <= 4 ? '试着说 3–4 句，用 First / Then / Finally 串起来。' : '试着说 4–6 句，再解释自己的感受或原因。',
  };
}
