export type PlatformId = 'web' | 'xhs' | 'douyin';

export type OrganId = 'heart' | 'lung' | 'liver' | 'stomach' | 'kidney' | 'eye';

export type ErCaseId =
  | 'earstone'
  | 'right_abdomen'
  | 'reflux'
  | 'nervous_pee'
  | 'dry_eye'
  | 'kidney_stone';

export interface OrganQA {
  question: string;
  answer: string;
}

export interface OrganSubPart {
  id: string;
  label: string;
  hint: string;
  /** 相对于器官装配面板的标准化目标位置 (0..1) */
  tx: number;
  ty: number;
  color: string;
}

export interface OrganSpec {
  id: OrganId;
  name: string;
  nickname: string;
  system: string;
  color: string;
  accent: string;
  /** 在主舞台人体躯干图上的归一化位置 (0..1) */
  bodyX: number;
  bodyY: number;
  radius: number;
  /** Step 1 拼装归位线索 */
  locationHint: string;
  neighborTag: string;
  /** Step 2 专属微游戏信息 */
  gameTitle: string;
  gameRule: string;
  /** 第一人称打工吐槽 */
  quote: string;
  /** 反常识核心金句 */
  headlineFact: string;
  /** 3条浓缩科学要点（来自爆米花仓库） */
  keyPoints: [string, string, string];
  /** 护体小贴士 */
  careTip: string;
  /** 预设问答（抖音/Web/XHS降级通用） */
  presetQAs: OrganQA[];
  /** 小红书 AI 对话 System Prompt */
  aiSystemPrompt: string;
}

export interface ErCaseSpec {
  id: ErCaseId;
  title: string;
  symptom: string;
  tag: string;
  organHint: string;
  color: string;
  mechanic: 'earstone_maze' | 'abdomen_scan' | 'reflux_valve' | 'nerve_breathe' | 'eye_rescue' | 'stone_flush';
  instruction: string;
  truthTitle: string;
  truthSummary: string;
  careNote: string;
}

export interface SaveProgress {
  /** 已点亮的器官集合 */
  litOrgans: Record<OrganId, boolean>;
  /** 每个器官开工微游戏最高分 (0..100) */
  organBestScores: Partial<Record<OrganId, number>>;
  /** 每个急诊病例最高分 (0..100) */
  erBestScores: Partial<Record<ErCaseId, number>>;
  /** 累计急诊总分（用于排行） */
  totalErScore: number;
  /** 历史最高单次探索/急诊总分 */
  bestTotalScore: number;
  /** 音效开关 */
  soundEnabled: boolean;
}

export interface RankEntry {
  rank: number;
  nickname: string;
  score: number;
  isMe?: boolean;
}

export interface SafeRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
