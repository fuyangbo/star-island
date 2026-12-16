import type { ChineseStory } from './chineseReading';

export interface ChineseDictationWord {
  word: string;
  pinyin: string;
  /** 清晰释义或课内挖空语境，绝不直接剧透字形 */
  hint: string;
}

/**
 * 覆盖全部 24 篇语文精读课文的核心重点词与易错字词听写表（每课 5–6 词）。
 * 每条 hint 仅提供释义或挖空语境，不含目标词本身。
 */
export const CHINESE_DICTATION_WORDS: Record<string, readonly ChineseDictationWord[]> = {
  // ==================== 四年级（12 篇） ====================
  'walking-tree': [
    { word: '嫩叶', pinyin: 'nèn yè', hint: '刚长出来、颜色浅浅的柔软树叶' },
    { word: '绿荫', pinyin: 'lǜ yīn', hint: '树木枝叶遮挡阳光后形成的阴凉地方' },
    { word: '休息', pinyin: 'xiū xi', hint: '停下活动，放松身体恢复精力' },
    { word: '凉快', pinyin: 'liáng kuai', hint: '清凉舒爽、一点也不闷热的感觉' },
    { word: '连忙', pinyin: 'lián máng', hint: '急忙、赶快去做某件事' },
    { word: '树枝', pinyin: 'shù zhī', hint: '从树干上分生出来的枝条，小鹿把它顶在头上' }
  ],
  'g4-rain-alley': [
    { word: '停歇', pinyin: 'tíng xiē', hint: '停下来、不再继续（如：夏天的阵雨刚刚＿＿）' },
    { word: '屋檐', pinyin: 'wū yán', hint: '房顶边缘伸出墙外的部分，水珠顺着它滑落' },
    { word: '湿漉漉', pinyin: 'shī lù lù', hint: 'ABB 式形容词，指物体沾满水分、潮湿的样子' },
    { word: '青苔', pinyin: 'qīng tái', hint: '长在阴湿石壁或墙角的绿色苔藓植物' },
    { word: '清脆', pinyin: 'qīng cuì', hint: '形容声音清亮悦耳、干脆好听' },
    { word: '扑棱棱', pinyin: 'pū lēng lēng', hint: '拟声词，形容麻雀扇动翅膀起飞的声音' }
  ],
  'g4-ants-bridge': [
    { word: '热带雨林', pinyin: 'rè dài yǔ lín', hint: '靠近赤道、终年高温多雨的茂密森林' },
    { word: '沟壑', pinyin: 'gōu hè', hint: '山沟、坑谷或地面凹陷的深沟' },
    { word: '默契', pinyin: 'mò qì', hint: '不用言语就能彼此心意相通、配合融洽' },
    { word: '绳索', pinyin: 'shéng suǒ', hint: '较粗的绳子、缆绳' },
    { word: '脊背', pinyin: 'jǐ bèi', hint: '人或动物背部沿着脊梁的位置' },
    { word: '支撑', pinyin: 'zhī chēng', hint: '顶住物体使它不塌下或不倒下' }
  ],
  'g4-grandpa-clock': [
    { word: '书房', pinyin: 'shū fáng', hint: '家里专门用来读书、写字的房间' },
    { word: '钟摆', pinyin: 'zhōng bǎi', hint: '老式时钟下面左右规律晃动的金属摆锤' },
    { word: '擦拭', pinyin: 'cā shì', hint: '用软布轻轻抹去物体表面的灰尘或水渍' },
    { word: '灰尘', pinyin: 'huī chén', hint: '落在表盘边角或家具上的细小尘土' },
    { word: '皱纹', pinyin: 'zhòu wén', hint: '眼角或额头皮肤上形成的细纹' },
    { word: '褪色', pinyin: 'tuì sè', hint: '原本深浓鲜艳的颜色因日久而变浅变淡' }
  ],
  'g4-poem-lushan': [
    { word: '山岭', pinyin: 'shān lǐng', hint: '连绵起伏的山脉（对应诗中“横看成岭”）' },
    { word: '侧成峰', pinyin: 'cè chéng fēng', hint: '从侧面望去，山势变得高耸尖峭' },
    { word: '远近高低', pinyin: 'yuǎn jìn gāo dī', hint: '四字词，概括从不同距离和高度观察事物的角度' },
    { word: '庐山', pinyin: 'lú shān', hint: '位于江西省九江市的一座著名风景名山' },
    { word: '真面目', pinyin: 'zhēn miàn mù', hint: '事物本来、真实的全貌' },
    { word: '只缘', pinyin: 'zhǐ yuán', hint: '古诗用语，意思是“只因为”' }
  ],
  'g4-classical-shoe': [
    { word: '买履', pinyin: 'mǎi lǚ', hint: '文言词语，意思是“买鞋子”' },
    { word: '自度', pinyin: 'zì duó', hint: '自己先量一量脚的长短（注意多音字此处读二声）' },
    { word: '集市', pinyin: 'jí shì', hint: '定期聚集买卖货物的地方（对应文中“市”）' },
    { word: '持度', pinyin: 'chí dù', hint: '拿着量好的尺码（注意多音字此处读四声）' },
    { word: '返回', pinyin: 'fǎn huí', hint: '回到原来的地方（对应文中“反归”）' },
    { word: '自信', pinyin: 'zì xìn', hint: '文中意思是“相信自己（的双脚）”' }
  ],
  'g4-pep-tide': [
    { word: '笼罩', pinyin: 'lǒng zhào', hint: '像笼子一样从上方罩住、覆盖江面' },
    { word: '薄雾', pinyin: 'bó wù', hint: '轻轻飘散、不太浓厚的雾气（注意首字读 bó）' },
    { word: '人声鼎沸', pinyin: 'rén shēng dǐng fèi', hint: '成语，形容人群声音嘈杂喧闹，像锅里沸腾的水一样' },
    { word: '横贯', pinyin: 'héng guàn', hint: '横向贯穿、横着连通整片江面' },
    { word: '浩浩荡荡', pinyin: 'hào hào dàng dàng', hint: 'AABB 式成语，形容水势或气势非常盛大壮阔' },
    { word: '山崩地裂', pinyin: 'shān bēng dì liè', hint: '成语，形容巨响极其震耳惊人，好像大地都在颤动' }
  ],
  'g4-pep-xuemei': [
    { word: '争春', pinyin: 'zhēng chūn', hint: '争着抢占春天的光彩与风头' },
    { word: '未肯降', pinyin: 'wèi kěn xiáng', hint: '谁也不肯服输（注意末字多音字读 xiáng）' },
    { word: '骚人', pinyin: 'sāo rén', hint: '古代对诗人的雅称' },
    { word: '阁笔', pinyin: 'gé bǐ', hint: '放下手中的笔，表示一时难以下笔评判' },
    { word: '评章', pinyin: 'píng zhāng', hint: '评议、品评事物的高下优劣' },
    { word: '逊雪', pinyin: 'xùn xuě', hint: '比不上白雪（诗句“梅须＿＿三分白”）' }
  ],
  'g4-pep-jingwei': [
    { word: '炎帝', pinyin: 'yán dì', hint: '上古神话传说中的部落首领、女娃的父亲' },
    { word: '少女', pinyin: 'shào nǚ', hint: '本课古文义指“小女儿”' },
    { word: '东海', pinyin: 'dōng hǎi', hint: '女娃前去游玩并化鸟立志填平的大海' },
    { word: '溺而不返', pinyin: 'nì ér bù fǎn', hint: '掉进水里淹没，再也没有回来' },
    { word: '衔木石', pinyin: 'xián mù shí', hint: '用嘴叼着树枝和石子' },
    { word: '填塞', pinyin: 'tián sè', hint: '把缺口或水域填满堵住（对应古文中的“堙”）' }
  ],
  'g4-pep-wangrong': [
    { word: '王戎', pinyin: 'wáng róng', hint: '本课主人公，七岁便善于观察推理的孩子' },
    { word: '折枝', pinyin: 'zhé zhī', hint: '果实结得又多又沉，把树枝都压弯了' },
    { word: '竞走', pinyin: 'jìng zǒu', hint: '古文里指“争着跑过去”' },
    { word: '唯独', pinyin: 'wéi dú', hint: '只有、仅仅（对应古文“唯戎不动”的“唯”）' },
    { word: '苦李', pinyin: 'kǔ lǐ', hint: '味道发苦、路人都不愿摘来吃的李子' },
    { word: '信然', pinyin: 'xìn rán', hint: '果然如此、确实是这样' }
  ],
  'g4-pep-xugongdian': [
    { word: '篱落', pinyin: 'lí luò', hint: '用竹子或树枝编成的乡间院落围栏' },
    { word: '疏疏', pinyin: 'shū shū', hint: '叠词，形容乡间篱笆间隔宽松、不密集的样子' },
    { word: '一径深', pinyin: 'yī jìng shēn', hint: '一条幽深的小路伸向远方' },
    { word: '未成阴', pinyin: 'wèi chéng yīn', hint: '树头新叶还不茂密，还没形成浓密的树荫' },
    { word: '急走', pinyin: 'jí zǒu', hint: '古诗用语，指“快速奔跑”' },
    { word: '黄蝶', pinyin: 'huáng dié', hint: '飞入油菜花丛的金色蝴蝶' }
  ],
  'g4-pep-nangying': [
    { word: '恭勤', pinyin: 'gōng qín', hint: '谦逊有礼、肃敬勤勉' },
    { word: '不倦', pinyin: 'bù juàn', hint: '坚持学习不知疲倦' },
    { word: '博学多通', pinyin: 'bó xué duō tōng', hint: '知识广博，通晓许多学问道理' },
    { word: '练囊', pinyin: 'liàn náng', hint: '用白色薄绢缝制的小口袋' },
    { word: '萤火', pinyin: 'yíng huǒ', hint: '夏夜里会发光的小昆虫所散发出的微光' },
    { word: '以夜继日', pinyin: 'yǐ yè jì rì', hint: '用夜晚接着白天，形容一刻不停地刻苦读书' }
  ],

  // ==================== 五年级（6 篇） ====================
  'g5-osmanthus-jar': [
    { word: '透明', pinyin: 'tòu míng', hint: '光线能清晰穿过、一眼看透的玻璃质感' },
    { word: '窗台', pinyin: 'chuāng tái', hint: '窗户下方朝南摆放物件的台面' },
    { word: '稀奇', pinyin: 'xī qí', hint: '觉得少见特别、不同寻常' },
    { word: '清甜', pinyin: 'qīng tián', hint: '香气或味道清爽甘甜而不腻人' },
    { word: '封存', pinyin: 'fēng cún', hint: '密封起来好好珍藏保留' },
    { word: '惦记', pinyin: 'diàn jì', hint: '心里一直挂念、放心不下亲人' }
  ],
  'g5-library-lamp': [
    { word: '傍晚', pinyin: 'bàng wǎn', hint: '临近天黑、太阳落山前后的时间' },
    { word: '抄写', pinyin: 'chāo xiě', hint: '照着参考资料逐字写到笔记本上' },
    { word: '旋钮', pinyin: 'xuán niǔ', hint: '可以通过转动来调节台灯亮度的圆钮' },
    { word: '孤单', pinyin: 'gū dān', hint: '独自一人待着时感到的冷清寂寞' },
    { word: '歪斜', pinyin: 'wāi xié', hint: '书本放得不整齐、向一侧倾斜的样子' },
    { word: '温柔', pinyin: 'wēn róu', hint: '温和柔顺，令人感到暖心体贴' }
  ],
  'g5-whale-song': [
    { word: '漆黑', pinyin: 'qī hēi', hint: '非常暗、一点光亮也没有的样子' },
    { word: '幽静', pinyin: 'yōu jìng', hint: '幽雅安静、远离喧闹的环境氛围' },
    { word: '测量', pinyin: 'cè liáng', hint: '科学家用仪器测定距离、数值等数据的动作' },
    { word: '振动', pinyin: 'zhèn dòng', hint: '物体快速来回晃动从而发出声音（注意偏旁为提手旁）' },
    { word: '声波', pinyin: 'shēng bō', hint: '声音在海水中向远方传播的波动' },
    { word: '奥秘', pinyin: 'ào mì', hint: '深奥且尚未被完全揭开的科学秘密' }
  ],
  'g5-bamboo-shadow': [
    { word: '石阶', pinyin: 'shí jiē', hint: '山寺旁用石头砌成的台阶' },
    { word: '敞亮', pinyin: 'chǎng liàng', hint: '宽敞明亮、转过弯角后视野豁然开朗' },
    { word: '缝隙', pinyin: 'fèng xì', hint: '竹叶之间留出的细小空隙，阳光由此洒下' },
    { word: '斑驳', pinyin: 'bān bó', hint: '形容光点或色彩错杂相间的样子' },
    { word: '摇曳', pinyin: 'yáo yè', hint: '在山风中轻轻摆动、晃荡的样子' },
    { word: '回望', pinyin: 'huí wàng', hint: '走到尽头后转身向来时的路看去' }
  ],
  'g5-poem-guazhou': [
    { word: '泊船', pinyin: 'bó chuán', hint: '把船停靠在江岸边歇息' },
    { word: '瓜洲', pinyin: 'guā zhōu', hint: '长江北岸的古渡口地名，今江苏扬州南面' },
    { word: '一水间', pinyin: 'yī shuǐ jiàn', hint: '两地只隔着一条长江水（注意末字读四声）' },
    { word: '钟山', pinyin: 'zhōng shān', hint: '诗人居住的家乡名山，位于今南京紫金山' },
    { word: '数重山', pinyin: 'shù chóng shān', hint: '好几座层叠起伏的山岭（注意中间多音字读 chóng）' },
    { word: '江南岸', pinyin: 'jiāng nán àn', hint: '长江南边的河岸，春风又一次把它吹绿' }
  ],
  'g5-classical-yangshi': [
    { word: '聪惠', pinyin: 'cōng huì', hint: '古文词，指非常聪明机智（第二字通“慧”）' },
    { word: '拜访', pinyin: 'bài fǎng', hint: '登门看望他人（对应文中“诣”字的意思）' },
    { word: '设果', pinyin: 'shè guǒ', hint: '摆出水果招待客人' },
    { word: '杨梅', pinyin: 'yáng méi', hint: '端出来招待客人、又巧合带主人公姓氏的水果' },
    { word: '应声', pinyin: 'yìng shēng', hint: '紧接着对方的话音立刻作出反应' },
    { word: '家禽', pinyin: 'jiā qín', hint: '故事结尾所说“先生您家的鸟类”' }
  ],

  // ==================== 六年级+（6 篇） ====================
  'g6-old-ferry': [
    { word: '浓雾', pinyin: 'nóng wù', hint: '厚厚裹住江面、让人十步外看不清的厚雾' },
    { word: '模糊', pinyin: 'mó hu', hint: '轮廓不清晰、难以分辨的样子' },
    { word: '芦苇', pinyin: 'lú wěi', hint: '生长在江岸水边的高大禾本科植物' },
    { word: '剪影', pinyin: 'jiǎn yǐng', hint: '雾气里只露出淡淡轮廓、不见细节的影子' },
    { word: '严丝合缝', pinyin: 'yán sī hé fèng', hint: '成语，形容缝隙密合极严实，毫不差池' },
    { word: '浑厚', pinyin: 'hún hòu', hint: '形容嗓音低沉饱满、沉稳有力' }
  ],
  'g6-repair-shop': [
    { word: '一尘不染', pinyin: 'yī chén bù rǎn', hint: '成语，形容玻璃柜台擦得非常干净，毫无灰尘' },
    { word: '镊子', pinyin: 'niè zi', hint: '用来夹取极微小表芯零件的金属小夹子' },
    { word: '齿轮', pinyin: 'chǐ lún', hint: '机械表内部边缘带齿、互相咬合转动的小圆轮' },
    { word: '屏住呼吸', pinyin: 'bǐng zhù hū xī', hint: '暂时忍住气不敢出声，形容极度专注（首字读 bǐng）' },
    { word: '游丝', pinyin: 'yóu sī', hint: '机械表里极细的弹性发条丝，需对光反复调校' },
    { word: '街坊', pinyin: 'jiē fang', hint: '住在同一条老街巷里的邻居们' }
  ],
  'g6-migratory-birds': [
    { word: '迁徙', pinyin: 'qiān xǐ', hint: '鸟类随季节变化成群飞往远方过冬或繁殖' },
    { word: '猜测', pinyin: 'cāi cè', hint: '根据已有线索凭想象去推测估计' },
    { word: '推翻', pinyin: 'tuī fān', hint: '用新证据证明原先的解释不能成立' },
    { word: '磁场', pinyin: 'cí chǎng', hint: '地球周围具有磁力作用、能帮候鸟辨向的空间区域' },
    { word: '倾角', pinyin: 'qīng jiǎo', hint: '倾斜的角度（鸟类眼睛仿佛能感应地磁的＿＿）' },
    { word: '洲际', pinyin: 'zhōu jì', hint: '跨越不同大洲之间的超长距离' }
  ],
  'g6-debate-screen': [
    { word: '屏幕', pinyin: 'píng mù', hint: '平板、电视等电子设备用来显示画面的面板' },
    { word: '顾虑', pinyin: 'gù lǜ', hint: '因担心产生不好影响而产生的疑虑' },
    { word: '纪录片', pinyin: 'jì lù piàn', hint: '以真实生活或自然现象为题材拍摄的影片' },
    { word: '惩罚', pinyin: 'chéng fá', hint: '对犯错行为给予严厉处分' },
    { word: '共识', pinyin: 'gòng shí', hint: '经过讨论后，各方共同认可的一致看法' },
    { word: '专注', pinyin: 'zhuān zhù', hint: '把心思和精力集中在一件事上，不分心' }
  ],
  'g6-poem-bamboo-rock': [
    { word: '青山', pinyin: 'qīng shān', hint: '竹根紧紧咬住绝不放松的苍翠山峰' },
    { word: '立根', pinyin: 'lì gēn', hint: '把根深深扎稳在岩缝之中' },
    { word: '破岩', pinyin: 'pò yán', hint: '破裂开缝的坚硬岩石' },
    { word: '千磨万击', pinyin: 'qiān mó wàn jī', hint: '成语，形容经历无数次磨炼和打击' },
    { word: '坚劲', pinyin: 'jiān jìng', hint: '坚定强劲、刚强有力（末字读 jìng）' },
    { word: '任尔', pinyin: 'rèn ěr', hint: '古诗用语，意思是“任凭你”' }
  ],
  'g6-classical-two-kids': [
    { word: '辩斗', pinyin: 'biàn dòu', hint: '双方各执己见、激烈争辩' },
    { word: '车盖', pinyin: 'chē gài', hint: '古代马车上方圆形的篷盖，用来比喻初升太阳的大' },
    { word: '盘盂', pinyin: 'pán yú', hint: '古代盛放食物的盘子和碗类器皿' },
    { word: '沧沧凉凉', pinyin: 'cāng cāng liáng liáng', hint: '清清凉凉、带着寒意的触感' },
    { word: '探汤', pinyin: 'tàn tāng', hint: '把手伸进热水里（古文中“汤”指热水）' },
    { word: '多知', pinyin: 'duō zhì', hint: '知识渊博、很有智慧（第二字通“智”，读 zhì）' }
  ],
  'g5-pep-peanuts': [
    { word: '半亩', pinyin: 'bàn mǔ', hint: '面积不算大的一小块田地，一家人在这里种花生' },
    { word: '开辟', pinyin: 'kāi pì', hint: '把荒地翻垦清理出来，建成可以耕种的土地' },
    { word: '播种', pinyin: 'bō zhǒng', hint: '把作物的种子撒进翻好的泥土里' },
    { word: '爱慕', pinyin: 'ài mù', hint: '由于喜爱或敬重而愿意接近，看见枝头鲜果便生此心' },
    { word: '分辨', pinyin: 'fēn biàn', hint: '仔细辨别区分清楚事物的真假或有无' },
    { word: '体面', pinyin: 'tǐ miàn', hint: '外表光彩好看，但人不能只讲外表而对别人没用处' }
  ],
  'g5-pep-general-minister': [
    { word: '完璧归赵', pinyin: 'wán bì guī zhào', hint: '成语，比喻把原物完好无损地归还本人' },
    { word: '上卿', pinyin: 'shàng qīng', hint: '战国时期赵国朝廷中级别非常高的官职' },
    { word: '攻无不克', pinyin: 'gōng wú bù kè', hint: '成语，形容军队勇猛，攻打哪里都能拿下胜利' },
    { word: '避让', pinyin: 'bì ràng', hint: '主动让开道路，避免正面冲突（蔺相如对廉颇之举）' },
    { word: '削弱', pinyin: 'xuē ruò', hint: '力量或势力变弱减少（注意首字读 xuē）' },
    { word: '负荆请罪', pinyin: 'fù jīng qǐng zuì', hint: '成语，形容主动背着荆条上门诚恳认错赔礼' }
  ],
  'g5-pep-fengqiao': [
    { word: '夜泊', pinyin: 'yè bó', hint: '夜晚把客船停靠在江边岸口' },
    { word: '乌啼', pinyin: 'wū tí', hint: '秋夜里乌鸦发出的清冷鸣叫声' },
    { word: '江枫', pinyin: 'jiāng fēng', hint: '生长在江水岸边的枫树' },
    { word: '渔火', pinyin: 'yú huǒ', hint: '夜晚江面渔船上点亮的点点灯火' },
    { word: '姑苏', pinyin: 'gū sū', hint: '江苏苏州这座历史名城的古称' },
    { word: '客船', pinyin: 'kè chuán', hint: '漂泊在外的旅人夜晚住宿停靠的小船' }
  ],
  'g5-pep-reading-talk': [
    { word: '三到', pinyin: 'sān dào', hint: '朱熹总结的读书要领：心、眼、口都要到位' },
    { word: '专一', pinyin: 'zhuān yī', hint: '心思和精力高度集中，不分散走神' },
    { word: '漫浪', pinyin: 'màn làng', hint: '文言词语，指随意、漫不经心（不是现代“浪漫”）' },
    { word: '诵读', pinyin: 'sòng dú', hint: '出声朗读、反复念诵书本内容' },
    { word: '最急', pinyin: 'zuì jí', hint: '文言中意为“最要紧、最重要”' }
  ],
  'g6-pep-grassland': [
    { word: '清澈', pinyin: 'qīng chè', hint: '形容天空或水流干净明亮、透明无杂质' },
    { word: '丘陵', pinyin: 'qiū líng', hint: '连绵起伏、坡度比较平缓的小山包群' },
    { word: '绒毯', pinyin: 'róng tǎn', hint: '柔软细密的毛毯，文中用来比喻一望无际的翠绿草地' },
    { word: '静谧', pinyin: 'jìng mì', hint: '安静宁静、没有喧嚣的优雅书面词' },
    { word: '热忱', pinyin: 'rè chén', hint: '热情诚挚、真心实意地欢迎远道而来的客人' },
    { word: '暮色', pinyin: 'mù sè', hint: '傍晚太阳快落山时渐渐暗下来的天色' }
  ],
  'g6-pep-bamboo-fighter': [
    { word: '威风凛凛', pinyin: 'wēi fēng lǐn lǐn', hint: 'ABCC 式成语，形容气势威严、令人敬畏的样子' },
    { word: '裂缝', pinyin: 'liè fèng', hint: '课桌木板裂开的细长缝隙，成了小武士的比武轨道' },
    { word: '长矛', pinyin: 'cháng máo', hint: '古代用来刺击的长柄兵器，文中用细竹签做成' },
    { word: '水泄不通', pinyin: 'shuǐ xiè bù tōng', hint: '成语，形容围观人群挤得密密实实，连水都流不过去' },
    { word: '跺脚', pinyin: 'duò jiǎo', hint: '急切或兴奋时用力反复用脚踏地面' },
    { word: '宝贝', pinyin: 'bǎo bèi', hint: '极为珍爱、视若珍宝的心爱之物' }
  ],
  'g6-pep-boya': [
    { word: '鼓琴', pinyin: 'gǔ qín', hint: '文言词语，指弹奏古琴（伯牙的拿手绝艺）' },
    { word: '巍巍', pinyin: 'wēi wēi', hint: '叠词，形容高山高大雄伟、巍峨耸立的样子' },
    { word: '少选', pinyin: 'shǎo xuǎn', hint: '文言时间词，意为“一会儿、不久”' },
    { word: '汤汤', pinyin: 'shāng shāng', hint: '叠词，形容水流大而急、浩浩荡荡的样子（读 shāng）' },
    { word: '绝弦', pinyin: 'jué xián', hint: '扯断琴弦，表达伯牙失去知音后的深切悲痛' }
  ],
  'g6-pep-daisong-ox': [
    { word: '处士', pinyin: 'chǔ shì', hint: '古代称有才德而隐居不做官的读书人（首字读 chǔ）' },
    { word: '锦囊', pinyin: 'jǐn náng', hint: '用华丽丝绸织锦缝制的珍贵画套口袋' },
    { word: '曝书画', pinyin: 'pù shū huà', hint: '把珍藏的字画搬到阳光下晾晒防潮（首字读 pù）' },
    { word: '拊掌', pinyin: 'fǔ zhǎng', hint: '文言动词，指开心或惊讶时用力拍手' },
    { word: '尾搐', pinyin: 'wěi chù', hint: '公牛争斗时尾巴抽缩夹紧（第二字读 chù）' },
    { word: '谬矣', pinyin: 'miù yǐ', hint: '文言感叹，意思是“大错特错啦”（首字读 miù）' }
  ]
};

/**
 * 获取某篇课文的重点词语语音听写列表：
 * - 优先命中 24 课精编词表；
 * - 未命中时兜底从 story.rubyGloss 提取注音词条。
 */
export function getDictationWordsForStory(
  story: Pick<ChineseStory, 'id' | 'rubyGloss'>
): ChineseDictationWord[] {
  const curated = CHINESE_DICTATION_WORDS[story.id];
  if (curated && curated.length > 0) {
    return curated.map((item) => ({ ...item }));
  }
  if (!story.rubyGloss) return [];
  return Object.entries(story.rubyGloss)
    .filter(([word, pinyin]) => word.trim().length > 0 && pinyin.trim().length > 0)
    .slice(0, 6)
    .map(([word, pinyin]) => ({
      word: word.trim(),
      pinyin: pinyin.trim(),
      hint: '本课重点注音字词，注意读音与写法'
    }));
}
