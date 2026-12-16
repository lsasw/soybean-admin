export type FilterOption<T extends string> = {
  label: string;
  value: T;
};

export type LimitOption = {
  label: string;
  value: number;
};

export interface SuggestionFilterForm {
  kind: Api.Analysis.SuggestionKind | null;
  stage: Api.Analysis.Stage | null;
  city: string;
  housing_name: string;
  house_name: string;
  room_number: string;
  role: Api.Analysis.PropertyRole | null;
}

export interface ReviewFilterForm extends SuggestionFilterForm {
  status: Api.Analysis.ReviewStatus | null;
}

type TagType = 'default' | 'error' | 'primary' | 'info' | 'success' | 'warning';

const REVIEW_KEY_STORAGE = 'scrm:analysis-review-key';

export const KIND_OPTIONS: FilterOption<Api.Analysis.SuggestionKind>[] = [
  { label: '错失的销售机会', value: '错失的销售机会' },
  { label: '房源推荐切入点', value: '房源推荐切入点' },
  { label: '促成决策策略', value: '促成决策策略' }
];

export const STAGE_OPTIONS: FilterOption<Api.Analysis.Stage>[] = [
  { label: '需求了解', value: '需求了解' },
  { label: '房源推荐', value: '房源推荐' },
  { label: '对比决策', value: '对比决策' },
  { label: '异议处理', value: '异议处理' },
  { label: '选房', value: '选房' },
  { label: '预订申请', value: '预订申请' },
  { label: '合同支付', value: '合同支付' },
  { label: '入住', value: '入住' },
  { label: '售后服务', value: '售后服务' }
];

export const ROLE_OPTIONS: FilterOption<Api.Analysis.PropertyRole>[] = [
  { label: '初始咨询', value: '初始咨询' },
  { label: '顾问推荐', value: '顾问推荐' },
  { label: '竞争房源', value: '竞争房源' },
  { label: '被拒绝', value: '被拒绝' },
  { label: '备选', value: '备选' },
  { label: '最终成单', value: '最终成单' }
];

export const STATUS_OPTIONS: FilterOption<Api.Analysis.ReviewStatus>[] = [
  { label: '待审核', value: 'pending' },
  { label: '已通过', value: 'approved' }
];

export const LIMIT_OPTIONS: LimitOption[] = [20, 30, 50].map(value => ({
  label: `${value} 条`,
  value
}));

const KIND_TAG_TYPES: Record<Api.Analysis.SuggestionKind, TagType> = {
  错失的销售机会: 'warning',
  房源推荐切入点: 'info',
  促成决策策略: 'success'
};

const STATUS_TAG_TYPES: Record<Api.Analysis.ReviewStatus, TagType> = {
  pending: 'warning',
  approved: 'success'
};

export function createEmptySuggestionFilters(): SuggestionFilterForm {
  return {
    kind: null,
    stage: null,
    city: '',
    housing_name: '',
    house_name: '',
    room_number: '',
    role: null
  };
}

export function createEmptyReviewFilters(): ReviewFilterForm {
  return {
    ...createEmptySuggestionFilters(),
    status: null
  };
}

function normalizeText(value: string): string | undefined {
  const trimmed = value.trim();

  return trimmed || undefined;
}

export function toSuggestionFilters(form: SuggestionFilterForm): Api.Analysis.SuggestionSearchFilters {
  return {
    kind: form.kind ?? undefined,
    stage: form.stage ?? undefined,
    city: normalizeText(form.city),
    housing_name: normalizeText(form.housing_name),
    house_name: normalizeText(form.house_name),
    room_number: normalizeText(form.room_number),
    role: form.role ?? undefined
  };
}

export function toReviewFilters(form: ReviewFilterForm, limit: number): Api.Analysis.SuggestionReviewSearchFilters {
  return {
    ...toSuggestionFilters(form),
    status: form.status ?? undefined,
    limit
  };
}

export function getKindTagType(kind: Api.Analysis.SuggestionKind): TagType {
  return KIND_TAG_TYPES[kind] ?? 'default';
}

export function getStatusTagType(status: Api.Analysis.ReviewStatus): TagType {
  return STATUS_TAG_TYPES[status] ?? 'default';
}

export function getStatusLabel(status: Api.Analysis.ReviewStatus): string {
  return status === 'approved' ? '已通过' : '待审核';
}

export function formatPropertyScope(property: Api.Analysis.PropertyScope): string {
  const parts = [property.city, property.housing_name, property.house_name, property.room_number, property.role];

  return parts.filter((part): part is string => Boolean(part)).join(' · ');
}

export function formatTimestamp(value: string): string {
  return value.split('.')[0];
}

export function getEvidenceTypeLabel(evidence: Api.Analysis.Evidence): string {
  return evidence.conversation_type === 'group' ? '群聊' : '私聊';
}

export function buildCitationLink(evidence: Api.Analysis.Evidence, orderNumber: string): string {
  const params = new URLSearchParams({
    order: orderNumber,
    type: evidence.conversation_type,
    chat: evidence.chat_id,
    at: evidence.message_at,
    seq: String(evidence.sequence),
    source: 'synced'
  });

  return `/order/list?${params.toString()}`;
}

function getSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readReviewKey(): string {
  try {
    return getSessionStorage()?.getItem(REVIEW_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function saveReviewKey(reviewKey: string): boolean {
  try {
    const storage = getSessionStorage();

    if (!storage) return false;

    storage.setItem(REVIEW_KEY_STORAGE, reviewKey);
    return true;
  } catch {
    return false;
  }
}
