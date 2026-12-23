export type UserRole = 'member' | 'merchant';
export type ListingType = 'sell' | 'buy';
export type ListingStatus = 'pending' | 'approved' | 'rejected' | 'archived';
export type PinRequestStatus = 'none' | 'requested' | 'approved' | 'rejected';
export type PriceUnit = 'ton' | 'kg' | 'negotiable';
export type DurianOrigin = string;
export type BusinessType = string;
export type ApplicationStatus = 'pending' | 'approved' | 'rejected';
export type FixedOptionCategory = 'variety' | 'grade' | 'origin' | 'city' | 'business_type';

export interface FixedOption {
  id: string;
  category: FixedOptionCategory;
  label: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResolvedFixedOptions {
  variety: string[];
  grade: string[];
  origin: string[];
  city: string[];
  business_type: string[];
}

export interface UserProfile {
  uid: string;
  displayName: string;
  avatarUrl: string;
  role: UserRole;
  merchantVerified: boolean;
  companyName: string;
  merchantBadge: string;
  publishQuotaTotal: number;
  publishQuotaUsed: number;
  pinQuotaTotal: number;
  pinQuotaUsed: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  wechatId: string;
  updatedAt?: unknown;
}

export interface MerchantApplication {
  id: string;
  uid: string;
  companyName: string;
  licenseNo: string;
  businessType: BusinessType;
  warehouseCity: string;
  contactName: string;
  phone: string;
  wechatId: string;
  status: ApplicationStatus;
  reviewNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DurianListing {
  id: string;
  ownerId: string;
  publisherName: string;
  publisherBadge: string;
  publisherVerified: boolean;
  type: ListingType;
  title: string;
  variety: string;
  grade: string;
  origin: DurianOrigin;
  spec: string;
  specBagKg?: number;
  specBagsPerPiece?: number;
  quantityTons: number;
  quantityKg?: number;
  quantityPieces?: number;
  pricePerTon: number;
  priceUnit: PriceUnit;
  priceDisplay: string;
  storageTemp: string;
  warehouseCity: string;
  shelfLife: string;
  description: string;
  imageUrl: string;
  maskedPhone: string;
  maskedWechat: string;
  status: ListingStatus;
  reviewNote: string;
  isPinned: boolean;
  pinRequestStatus: PinRequestStatus;
  pinNote: string;
  pinnedUntil: string;
  messageCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ListingContact {
  listingId: string;
  ownerId: string;
  contactName: string;
  phone: string;
  wechatId: string;
  updatedAt?: unknown;
}

export interface ListingMessage {
  id: string;
  listingId: string;
  listingTitle: string;
  listingOwnerId: string;
  senderId: string;
  senderName: string;
  senderRole: 'member' | 'merchant' | 'admin';
  content: string;
  replyContent: string;
  replyBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppTab = 'market' | 'favorites' | 'profile' | 'publish' | 'messages' | 'admin';
export type ViewLayoutMode = 'grid' | 'list';

export const PRODUCT_IMAGES = {
  hero: '/src/assets/images/hero_durian_coldchain_1797927118154.jpg',
  monthong: '/src/assets/images/durian_monthong_a_1797927116781.jpg',
  musangKing: '/src/assets/images/durian_musang_king_1797927119091.jpg',
  paste: '/src/assets/images/durian_paste_bulk_1797927119056.jpg',
  ln2Lobes: '/src/assets/images/durian_ln2_lobes_1797927119870.jpg',
} as const;

export const VARIETY_OPTIONS = [
  '泰国金枕头',
  '马来猫山王 D197',
  '泰国干尧',
  '越南干尧',
  '苏丹王 D24',
  '金枕榴莲泥',
] as const;

export const GRADE_OPTIONS = ['A级整肉', 'B级碎肉', 'AB混装', '液氮冻肉', '烘焙原料泥'] as const;
export const ORIGIN_OPTIONS: DurianOrigin[] = ['泰国', '马来西亚', '越南', '其他产地'];
export const CITY_OPTIONS = ['广州江南', '上海辉展', '深圳海吉星', '凭祥口岸', '成都雨润', '北京新发地', '杭州果品'] as const;
export const BUSINESS_TYPE_OPTIONS: BusinessType[] = ['冷链贸易商', '源头工厂', '口岸进口商', '烘焙/餐饮采购'];

export const FIXED_OPTION_CATEGORY_LABELS: Record<FixedOptionCategory, string> = {
  variety: '榴莲品种',
  grade: '等级规格',
  origin: '产地',
  city: '冷库城市',
  business_type: '商户主营身份',
};

export const DEFAULT_FIXED_OPTIONS: ResolvedFixedOptions = {
  variety: [...VARIETY_OPTIONS],
  grade: [...GRADE_OPTIONS],
  origin: [...ORIGIN_OPTIONS],
  city: [...CITY_OPTIONS],
  business_type: [...BUSINESS_TYPE_OPTIONS],
};

export function resolveFixedOptions(items: FixedOption[]): ResolvedFixedOptions {
  const grouped: ResolvedFixedOptions = {
    variety: [],
    grade: [],
    origin: [],
    city: [],
    business_type: [],
  };
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  for (const item of sorted) {
    if (grouped[item.category] && !grouped[item.category].includes(item.label)) {
      grouped[item.category].push(item.label);
    }
  }
  return {
    variety: grouped.variety.length > 0 ? grouped.variety : DEFAULT_FIXED_OPTIONS.variety,
    grade: grouped.grade.length > 0 ? grouped.grade : DEFAULT_FIXED_OPTIONS.grade,
    origin: grouped.origin.length > 0 ? grouped.origin : DEFAULT_FIXED_OPTIONS.origin,
    city: grouped.city.length > 0 ? grouped.city : DEFAULT_FIXED_OPTIONS.city,
    business_type: grouped.business_type.length > 0 ? grouped.business_type : DEFAULT_FIXED_OPTIONS.business_type,
  };
}

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 4) return '****';
  if (clean.length >= 11) {
    return `${clean.slice(0, 3)}****${clean.slice(-4)}`;
  }
  return `${clean.slice(0, 2)}****${clean.slice(-2)}`;
}

export function maskWechat(wechat: string): string {
  const clean = wechat.trim();
  if (clean.length <= 2) return '**';
  if (clean.length <= 5) return `${clean.slice(0, 1)}***${clean.slice(-1)}`;
  return `${clean.slice(0, 2)}****${clean.slice(-2)}`;
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '刚刚';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) {
      return formatDateShort(d);
    }
    return ts;
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return formatDateShort((ts as { toDate: () => Date }).toDate());
  }
  return '刚刚';
}

function formatDateShort(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin}分钟前`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}小时前`;
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}-${day}`;
}

export function formatPriceDisplay(unit: PriceUnit, amount: number): string {
  if (unit === 'negotiable' || !amount || amount <= 0) return '面议报价';
  if (unit === 'kg') return `¥${amount.toLocaleString('zh-CN')}/kg`;
  return `¥${amount.toLocaleString('zh-CN')}/吨`;
}

export function formatSpecDisplay(bagKg?: number, bagsPerPiece?: number, fallback?: string): string {
  if (typeof bagKg === 'number' && bagKg > 0 && typeof bagsPerPiece === 'number' && bagsPerPiece > 0) {
    return `${bagKg}kg×${bagsPerPiece}袋/件`;
  }
  return fallback || '—';
}

export function resolveQuantityKg(item: Pick<DurianListing, 'quantityKg' | 'quantityTons'>): number {
  if (typeof item.quantityKg === 'number' && item.quantityKg > 0) {
    return Math.round(item.quantityKg * 100) / 100;
  }
  return Math.round((Number(item.quantityTons) || 0) * 1000 * 100) / 100;
}

export function formatQuantityDisplay(kg: number, pieces?: number): string {
  const safeKg = Math.round((Number(kg) || 0) * 100) / 100;
  const kgText = `${safeKg.toLocaleString('zh-CN')} kg`;
  if (typeof pieces === 'number' && pieces > 0) {
    return `${kgText} · ${pieces.toLocaleString('zh-CN')} 件`;
  }
  return kgText;
}
