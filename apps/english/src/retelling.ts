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
};
export function reviewRetelling(bookId: string, transcript: string, grade = 4) {
  const words = transcript.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
  const tokens = new Set(words);
  const checklist = (points[bookId] ?? []).map(point => ({ label: point.label, example: point.example, covered: point.groups.every(group => group.some(word => tokens.has(word))) }));
  const count = checklist.filter(point => point.covered).length;
  return {
    score: checklist.length ? Math.round(count / checklist.length * 100) : null,
    wordCount: words.length, checklist,
    suggestion: !checklist.length ? '本课暂用自查练习：说清谁、在哪里、发生了什么，再试着用 First / Then / Finally 串起来。' : words.length < 5 ? '先试着用一个完整的英文句子说出人物和地点。' : count === checklist.length ? '已找到所有要点线索。试着加一句自己的感受：I like… because…' : '可以再补充：' + checklist.find(point => !point.covered)?.label + '。',
    target: grade <= 2 ? '先说 1–2 句，讲清人物和一个发现。' : grade <= 4 ? '试着说 3–4 句，用 First / Then / Finally 串起来。' : '试着说 4–6 句，再解释自己的感受或原因。',
  };
}
