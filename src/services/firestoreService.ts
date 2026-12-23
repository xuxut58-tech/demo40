import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BusinessType,
  DEFAULT_FIXED_OPTIONS,
  DurianListing,
  DurianOrigin,
  FixedOption,
  FixedOptionCategory,
  formatPriceDisplay,
  ListingContact,
  ListingMessage,
  ListingType,
  maskPhone,
  maskWechat,
  MerchantApplication,
  PriceUnit,
  PRODUCT_IMAGES,
  UserPrivateInfo,
  UserProfile,
} from '../types';

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'string') {
    const t = new Date(ts).getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function makeId(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${randomPart}`;
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

// ---- Public Listings (Approved only) ----
export async function fetchApprovedListings(): Promise<DurianListing[]> {
  const path = 'listings';
  try {
    const q = query(collection(db, path), where('status', '==', 'approved'), limit(60));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DurianListing, 'id'>) }));
    return items.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return toMillis(b.createdAt) - toMillis(a.createdAt);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---- Owner Listings ----
export async function fetchMyListings(uid: string): Promise<DurianListing[]> {
  const path = 'listings';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(60));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DurianListing, 'id'>) }));
    return items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---- Admin All Listings ----
export async function fetchAllListingsForAdmin(): Promise<DurianListing[]> {
  const path = 'listings';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DurianListing, 'id'>) }));
    return items.sort((a, b) => {
      const rank = { pending: 0, approved: 1, rejected: 2, archived: 3 };
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      return toMillis(b.createdAt) - toMillis(a.createdAt);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---- Protected Listing Contact (Only Owner / Admin / Verified Merchant) ----
export async function fetchListingContact(listingId: string): Promise<ListingContact | null> {
  const path = `listing_contacts/${listingId}`;
  try {
    const snap = await getDoc(doc(db, 'listing_contacts', listingId));
    if (!snap.exists()) return null;
    return snap.data() as ListingContact;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---- Publish New Listing (Atomic Batch: Listing + Contact + Quota Increment) ----
export interface CreateListingInput {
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
  storageTemp: string;
  warehouseCity: string;
  shelfLife: string;
  description: string;
  imageUrl: string;
  contactName: string;
  phone: string;
  wechatId: string;
}

export async function createListingWithContact(
  user: UserProfile,
  isAdmin: boolean,
  input: CreateListingInput,
): Promise<string> {
  const listingId = makeId('dl');
  const phone = clampString(input.phone, 30);
  const wechatId = clampString(input.wechatId, 60);

  const batch = writeBatch(db);
  const listingRef = doc(db, 'listings', listingId);
  const contactRef = doc(db, 'listing_contacts', listingId);

  const publisherName = clampString(user.companyName || user.displayName || '榴联企服商户', 80);
  const publisherBadge = isAdmin ? '平台直发' : user.merchantBadge || '认证商户';

  batch.set(listingRef, {
    ownerId: user.uid,
    publisherName,
    publisherBadge: clampString(publisherBadge, 30),
    publisherVerified: isAdmin || user.merchantVerified,
    type: input.type,
    title: clampString(input.title, 80),
    variety: clampString(input.variety, 40),
    grade: clampString(input.grade, 30),
    origin: input.origin,
    spec: clampString(input.spec, 40),
    specBagKg: Math.max(0.01, Number(input.specBagKg) || 0),
    specBagsPerPiece: Math.max(1, Math.round(Number(input.specBagsPerPiece) || 1)),
    quantityTons: Math.max(0.001, Number(input.quantityTons) || 0.001),
    quantityKg: Math.max(0, Math.round((Number(input.quantityKg) || 0) * 100) / 100),
    quantityPieces: Math.max(0, Math.round(Number(input.quantityPieces) || 0)),
    pricePerTon: input.priceUnit === 'negotiable' ? 0 : Math.max(0, Number(input.pricePerTon) || 0),
    priceUnit: input.priceUnit,
    priceDisplay: clampString(formatPriceDisplay(input.priceUnit, Number(input.pricePerTon) || 0), 40),
    storageTemp: clampString(input.storageTemp || '-18℃冷冻', 30),
    warehouseCity: clampString(input.warehouseCity, 40),
    shelfLife: clampString(input.shelfLife || '18个月', 40),
    description: clampString(input.description, 1000),
    imageUrl: clampString(input.imageUrl, 500),
    maskedPhone: clampString(maskPhone(phone), 30),
    maskedWechat: clampString(maskWechat(wechatId), 60),
    status: isAdmin ? 'approved' : 'pending',
    reviewNote: '',
    isPinned: false,
    pinRequestStatus: 'none',
    pinNote: '',
    pinnedUntil: '',
    messageCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(contactRef, {
    listingId,
    ownerId: user.uid,
    contactName: clampString(input.contactName, 40),
    phone,
    wechatId,
    updatedAt: serverTimestamp(),
  });

  // Non-admin verified merchants consume 1 publish quota unit atomically
  if (!isAdmin) {
    const userRef = doc(db, 'users', user.uid);
    batch.update(userRef, {
      publishQuotaUsed: user.publishQuotaUsed + 1,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return listingId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `listings/${listingId}`);
  }
}

export async function archiveListing(listingId: string): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      status: 'archived',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNonApprovedListing(listingId: string): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await deleteDoc(doc(db, 'listings', listingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function requestPinPromotion(listingId: string, note: string): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      pinRequestStatus: 'requested',
      pinNote: clampString(note || '申请首页置顶推广 7 天', 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Admin Moderation Actions ----
export async function reviewListing(
  listingId: string,
  status: 'approved' | 'rejected' | 'archived',
  reviewNote: string,
): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      status,
      reviewNote: clampString(reviewNote, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePinPromotion(
  listingId: string,
  isPinned: boolean,
  pinRequestStatus: 'approved' | 'rejected' | 'none',
  days = 7,
): Promise<void> {
  const path = `listings/${listingId}`;
  const pinnedUntil = isPinned
    ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    : '';
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      isPinned,
      pinRequestStatus,
      pinnedUntil,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Online Inquiry Messages ----
export async function fetchUserMessages(uid: string): Promise<ListingMessage[]> {
  const path = 'messages';
  try {
    const [sentSnap, receivedSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('senderId', '==', uid), limit(50))),
      getDocs(query(collection(db, path), where('listingOwnerId', '==', uid), limit(50))),
    ]);
    const map = new Map<string, ListingMessage>();
    sentSnap.docs.forEach((d) => map.set(d.id, { id: d.id, ...(d.data() as Omit<ListingMessage, 'id'>) }));
    receivedSnap.docs.forEach((d) => map.set(d.id, { id: d.id, ...(d.data() as Omit<ListingMessage, 'id'>) }));
    return Array.from(map.values()).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllMessagesForAdmin(): Promise<ListingMessage[]> {
  const path = 'messages';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ListingMessage, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function sendListingMessage(
  listing: DurianListing,
  sender: UserProfile,
  isAdmin: boolean,
  content: string,
): Promise<void> {
  const messageId = makeId('msg');
  const path = `messages/${messageId}`;
  try {
    await setDoc(doc(db, 'messages', messageId), {
      listingId: listing.id,
      listingTitle: clampString(listing.title, 80),
      listingOwnerId: listing.ownerId,
      senderId: sender.uid,
      senderName: clampString(sender.companyName || sender.displayName || '用户', 60),
      senderRole: isAdmin ? 'admin' : sender.merchantVerified ? 'merchant' : 'member',
      content: clampString(content, 500),
      replyContent: '',
      replyBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function replyToMessage(
  messageId: string,
  replyByUid: string,
  replyContent: string,
): Promise<void> {
  const path = `messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'messages', messageId), {
      replyContent: clampString(replyContent, 500),
      replyBy: replyByUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Merchant Verification Applications & Quota Management ----
export async function fetchMyMerchantApplication(uid: string): Promise<MerchantApplication | null> {
  const path = `merchant_applications/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'merchant_applications', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<MerchantApplication, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitMerchantApplication(
  uid: string,
  input: {
    companyName: string;
    licenseNo: string;
    businessType: BusinessType;
    warehouseCity: string;
    contactName: string;
    phone: string;
    wechatId: string;
  },
  isResubmit: boolean,
): Promise<void> {
  const path = `merchant_applications/${uid}`;
  try {
    if (isResubmit) {
      await updateDoc(doc(db, 'merchant_applications', uid), {
        companyName: clampString(input.companyName, 80),
        licenseNo: clampString(input.licenseNo, 40),
        businessType: input.businessType,
        warehouseCity: clampString(input.warehouseCity, 40),
        contactName: clampString(input.contactName, 40),
        phone: clampString(input.phone, 30),
        wechatId: clampString(input.wechatId, 60),
        status: 'pending',
        reviewNote: '',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'merchant_applications', uid), {
        uid,
        companyName: clampString(input.companyName, 80),
        licenseNo: clampString(input.licenseNo, 40),
        businessType: input.businessType,
        warehouseCity: clampString(input.warehouseCity, 40),
        contactName: clampString(input.contactName, 40),
        phone: clampString(input.phone, 30),
        wechatId: clampString(input.wechatId, 60),
        status: 'pending',
        reviewNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllApplicationsForAdmin(): Promise<MerchantApplication[]> {
  const path = 'merchant_applications';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MerchantApplication, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(60)));
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function approveMerchantApplication(
  app: MerchantApplication,
  publishQuotaTotal: number,
  pinQuotaTotal: number,
  badgeLabel: string,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'merchant_applications', app.uid), {
    status: 'approved',
    reviewNote: `已核验通过，赠送 ${publishQuotaTotal} 条发布额度`,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', app.uid), {
    role: 'merchant',
    merchantVerified: true,
    companyName: clampString(app.companyName, 80),
    merchantBadge: clampString(badgeLabel || '认证商户', 30),
    publishQuotaTotal: Math.max(1, publishQuotaTotal),
    pinQuotaTotal: Math.max(0, pinQuotaTotal),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `merchant_applications/${app.uid}`);
  }
}

export async function rejectMerchantApplication(uid: string, note: string): Promise<void> {
  const path = `merchant_applications/${uid}`;
  try {
    await updateDoc(doc(db, 'merchant_applications', uid), {
      status: 'rejected',
      reviewNote: clampString(note || '请补充清晰的营业执照号与冷库地址后重新提交。', 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserRoleAndQuota(
  uid: string,
  role: 'member' | 'merchant',
  merchantVerified: boolean,
  publishQuotaTotal: number,
  pinQuotaTotal: number,
  merchantBadge: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      merchantVerified,
      publishQuotaTotal: Math.max(0, publishQuotaTotal),
      pinQuotaTotal: Math.max(0, pinQuotaTotal),
      merchantBadge: clampString(merchantVerified ? merchantBadge || '认证商户' : '', 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserPrivateInfo(
  uid: string,
  info: Pick<UserPrivateInfo, 'email' | 'phone' | 'wechatId'>,
): Promise<void> {
  const path = `users/${uid}/private/info`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private', 'info'),
      {
        uid,
        email: clampString(info.email, 160),
        phone: clampString(info.phone, 30),
        wechatId: clampString(info.wechatId, 60),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Admin One-Time Seed Action (Guarded by system_meta/seed_status) ----
export async function checkAlreadySeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system_meta', 'seed_status'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch {
    return false;
  }
}

export async function seedInitialDurianListings(adminUid: string): Promise<number> {
  const already = await checkAlreadySeeded();
  if (already) return 0;

  const samples: Array<{
    id: string;
    publisherName: string;
    publisherBadge: string;
    type: ListingType;
    title: string;
    variety: string;
    grade: string;
    origin: DurianOrigin;
    spec: string;
    specBagKg: number;
    specBagsPerPiece: number;
    quantityTons: number;
    quantityPieces: number;
    pricePerTon: number;
    priceUnit: PriceUnit;
    storageTemp: string;
    warehouseCity: string;
    shelfLife: string;
    description: string;
    imageUrl: string;
    contactName: string;
    phone: string;
    wechatId: string;
    status: 'approved' | 'pending';
    isPinned: boolean;
    pinRequestStatus: 'none' | 'requested' | 'approved';
    pinNote: string;
  }> = [
    {
      id: 'seed_monthong_01',
      publisherName: '广州冷鲜源食品贸易有限公司',
      publisherBadge: '金牌认证',
      type: 'sell',
      title: '泰国金枕头A级冻肉 广州江南冷库现货出清',
      variety: '泰国金枕头',
      grade: 'A级整肉',
      origin: '泰国',
      spec: '5kg×2袋/件',
      specBagKg: 5,
      specBagsPerPiece: 2,
      quantityTons: 18,
      quantityPieces: 1800,
      pricePerTon: 56800,
      priceUnit: 'ton',
      storageTemp: '-18℃冷冻',
      warehouseCity: '广州江南',
      shelfLife: '18个月（2026年10月产）',
      description: '东部尖竹汶当季熟果现剥急冻，单瓣饱满无水伤，报关检疫单齐全，支持江南冷库现场看货验货，起批1吨以上。',
      imageUrl: PRODUCT_IMAGES.monthong,
      contactName: '林经理',
      phone: '13826106688',
      wechatId: 'lxy_durian88',
      status: 'approved',
      isPinned: true,
      pinRequestStatus: 'approved',
      pinNote: '首页推荐置顶',
    },
    {
      id: 'seed_musang_02',
      publisherName: '上海澄味国际冷链',
      publisherBadge: '源头直供',
      type: 'sell',
      title: '马来西亚彭亨猫山王D197 液氮盒装冻肉',
      variety: '马来猫山王 D197',
      grade: '液氮冻肉',
      origin: '马来西亚',
      spec: '0.4kg×20袋/件',
      specBagKg: 0.4,
      specBagsPerPiece: 20,
      quantityTons: 6.496,
      quantityPieces: 812,
      pricePerTon: 128000,
      priceUnit: 'ton',
      storageTemp: '-18℃冷冻',
      warehouseCity: '上海辉展',
      shelfLife: '24个月（2026年11月产）',
      description: '高山老树自然熟掉落果剥肉，苦甜平衡、色泽金黄浓稠。适合高端私房甜品、生鲜商超及礼盒分装渠道。',
      imageUrl: PRODUCT_IMAGES.musangKing,
      contactName: '周总',
      phone: '13917885521',
      wechatId: 'cw_d197vip',
      status: 'approved',
      isPinned: true,
      pinRequestStatus: 'approved',
      pinNote: '高端品种推广',
    },
    {
      id: 'seed_paste_03',
      publisherName: '杭州焙享食品原料采购部',
      publisherBadge: '认证采购商',
      type: 'buy',
      title: '长期急采泰国金枕烘焙级榴莲泥 稳定月供',
      variety: '金枕榴莲泥',
      grade: '烘焙原料泥',
      origin: '泰国',
      spec: '2kg×5袋/件',
      specBagKg: 2,
      specBagsPerPiece: 5,
      quantityTons: 25,
      quantityPieces: 2500,
      pricePerTon: 39,
      priceUnit: 'kg',
      storageTemp: '-18℃冷冻',
      warehouseCity: '杭州果品',
      shelfLife: '剩余保质期≥12个月',
      description: '连锁烘焙工厂中央厨房采购，要求纯果肉无添加香精与白砂糖，糖度≥26 Brix，需提供近期商检报告与小样检测。',
      imageUrl: PRODUCT_IMAGES.paste,
      contactName: '陈采购',
      phone: '13758229014',
      wechatId: 'hzbx_caigou',
      status: 'approved',
      isPinned: false,
      pinRequestStatus: 'requested',
      pinNote: '急采25吨，申请首页置顶加快寻源',
    },
    {
      id: 'seed_ln2_04',
      publisherName: '凭祥跨境冻品供应链',
      publisherBadge: '口岸直采',
      type: 'sell',
      title: '越南干尧整肉液氮急冻 口岸直发可拼柜',
      variety: '越南干尧',
      grade: 'A级整肉',
      origin: '越南',
      spec: '10kg×1袋/件',
      specBagKg: 10,
      specBagsPerPiece: 1,
      quantityTons: 32,
      quantityPieces: 3200,
      pricePerTon: 48500,
      priceUnit: 'ton',
      storageTemp: '-196℃液氮',
      warehouseCity: '凭祥口岸',
      shelfLife: '18个月',
      description: '口岸新到整柜货源，干度理想、无生肉硬芯，适合榴莲千层、烤榴莲及批发二批分销，支持冷链整车发全国。',
      imageUrl: PRODUCT_IMAGES.ln2Lobes,
      contactName: '黄经理',
      phone: '18677103392',
      wechatId: 'px_kanyao66',
      status: 'approved',
      isPinned: false,
      pinRequestStatus: 'none',
      pinNote: '',
    },
    {
      id: 'seed_buy_monthong_05',
      publisherName: '深圳海吉星果业连锁',
      publisherBadge: '认证商户',
      type: 'buy',
      title: '求购泰国金枕AB混装冻榴莲肉 现款自提',
      variety: '泰国金枕头',
      grade: 'AB混装',
      origin: '泰国',
      spec: '5kg×2袋/件',
      specBagKg: 5,
      specBagsPerPiece: 2,
      quantityTons: 12,
      quantityPieces: 1200,
      pricePerTon: 0,
      priceUnit: 'negotiable',
      storageTemp: '-18℃冷冻',
      warehouseCity: '深圳海吉星',
      shelfLife: '12个月以上',
      description: '用于门店现烤榴莲芝士与杯装零售，优先珠三角冷库现货，看货满意当日打款提货。',
      imageUrl: PRODUCT_IMAGES.monthong,
      contactName: '许先生',
      phone: '13510447820',
      wechatId: 'sz_hjx889',
      status: 'approved',
      isPinned: false,
      pinRequestStatus: 'none',
      pinNote: '',
    },
    {
      id: 'seed_paste_sell_06',
      publisherName: '南宁榴联冷链仓储',
      publisherBadge: '认证商户',
      type: 'sell',
      title: 'B级金枕头碎肉及榴莲泥 适合火锅甜品厂',
      variety: '泰国金枕头',
      grade: 'B级碎肉',
      origin: '泰国',
      spec: '2kg×5袋/件',
      specBagKg: 2,
      specBagsPerPiece: 5,
      quantityTons: 15,
      quantityPieces: 1500,
      pricePerTon: 38200,
      priceUnit: 'ton',
      storageTemp: '-18℃冷冻',
      warehouseCity: '凭祥口岸',
      shelfLife: '15个月',
      description: '香气浓郁，无硬芯无焦斑，性价比高，适用于榴莲鸡煲、披萨馅料及茶饮小料工厂。',
      imageUrl: PRODUCT_IMAGES.paste,
      contactName: '韦主管',
      phone: '15878102246',
      wechatId: 'nn_llcc01',
      status: 'approved',
      isPinned: false,
      pinRequestStatus: 'none',
      pinNote: '',
    },
    {
      id: 'seed_pending_07',
      publisherName: '成都雨润冻品商行',
      publisherBadge: '认证商户',
      type: 'sell',
      title: '苏丹王D24纯果肉 成都雨润冷库待审批次',
      variety: '苏丹王 D24',
      grade: 'A级整肉',
      origin: '马来西亚',
      spec: '5kg×1袋/件',
      specBagKg: 5,
      specBagsPerPiece: 1,
      quantityTons: 8,
      quantityPieces: 1600,
      pricePerTon: 79000,
      priceUnit: 'ton',
      storageTemp: '-18℃冷冻',
      warehouseCity: '成都雨润',
      shelfLife: '18个月',
      description: '新入库马来西亚D24整肉，奶香味足，提交后台审核资质与检疫票据后上架西南区域。',
      imageUrl: PRODUCT_IMAGES.musangKing,
      contactName: '张老板',
      phone: '13980551109',
      wechatId: 'cd_d24trade',
      status: 'pending',
      isPinned: false,
      pinRequestStatus: 'none',
      pinNote: '',
    },
    {
      id: 'seed_pending_08',
      publisherName: '北京新发地臻味冷链',
      publisherBadge: '认证商户',
      type: 'buy',
      title: '华北餐饮链急采泰国干尧冻肉 10吨试单',
      variety: '泰国干尧',
      grade: 'A级整肉',
      origin: '泰国',
      spec: '10kg×1袋/件',
      specBagKg: 10,
      specBagsPerPiece: 1,
      quantityTons: 10,
      quantityPieces: 1000,
      pricePerTon: 52000,
      priceUnit: 'ton',
      storageTemp: '-18℃冷冻',
      warehouseCity: '北京新发地',
      shelfLife: '12个月以上',
      description: '要求出库冷链全程打冷记录，北京及天津冷库优先，审核通过后欢迎商户在线留言报价。',
      imageUrl: PRODUCT_IMAGES.ln2Lobes,
      contactName: '王总监',
      phone: '13601189932',
      wechatId: 'bj_zwcold',
      status: 'pending',
      isPinned: false,
      pinRequestStatus: 'none',
      pinNote: '',
    },
  ];

  const batch = writeBatch(db);
  for (const s of samples) {
    const pinnedUntil = s.isPinned
      ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      : '';
    batch.set(doc(db, 'listings', s.id), {
      ownerId: adminUid,
      publisherName: s.publisherName,
      publisherBadge: s.publisherBadge,
      publisherVerified: true,
      type: s.type,
      title: s.title,
      variety: s.variety,
      grade: s.grade,
      origin: s.origin,
      spec: s.spec,
      specBagKg: s.specBagKg,
      specBagsPerPiece: s.specBagsPerPiece,
      quantityTons: s.quantityTons,
      quantityKg: Math.round(s.specBagKg * s.specBagsPerPiece * s.quantityPieces * 100) / 100,
      quantityPieces: s.quantityPieces,
      pricePerTon: s.pricePerTon,
      priceUnit: s.priceUnit,
      priceDisplay: formatPriceDisplay(s.priceUnit, s.pricePerTon),
      storageTemp: s.storageTemp,
      warehouseCity: s.warehouseCity,
      shelfLife: s.shelfLife,
      description: s.description,
      imageUrl: s.imageUrl,
      maskedPhone: maskPhone(s.phone),
      maskedWechat: maskWechat(s.wechatId),
      status: s.status,
      reviewNote: '',
      isPinned: s.isPinned,
      pinRequestStatus: s.pinRequestStatus,
      pinNote: s.pinNote,
      pinnedUntil,
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'listing_contacts', s.id), {
      listingId: s.id,
      ownerId: adminUid,
      contactName: s.contactName,
      phone: s.phone,
      wechatId: s.wechatId,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'system_meta', 'seed_status'), {
    seeded: true,
    seededAt: serverTimestamp(),
    seededBy: adminUid,
  });

  try {
    await batch.commit();
    return samples.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system_meta/seed_status');
  }
}

// ---- User Favorites ----
export async function fetchUserFavorites(uid: string): Promise<string[]> {
  const path = `users/${uid}/favorites`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addUserFavorite(uid: string, listingId: string): Promise<void> {
  const path = `users/${uid}/favorites/${listingId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'favorites', listingId), {
      uid,
      listingId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeUserFavorite(uid: string, listingId: string): Promise<void> {
  const path = `users/${uid}/favorites/${listingId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'favorites', listingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Admin Listing + Contact Cleanup ----
export async function deleteListingAndContact(listingId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'listings', listingId));
  batch.delete(doc(db, 'listing_contacts', listingId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `listings/${listingId}`);
  }
}

// ---- Admin-Managed Fixed Dictionary Options ----
export async function fetchFixedOptions(): Promise<FixedOption[]> {
  const path = 'fixed_options';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FixedOption, 'id'>) }))
      .sort((a, b) => {
        if (a.category !== b.category) return a.category.localeCompare(b.category);
        return a.sortOrder - b.sortOrder;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addFixedOption(
  category: FixedOptionCategory,
  label: string,
  sortOrder = 100,
): Promise<string> {
  const optionId = makeId('opt');
  const cleanLabel = clampString(label, 40);
  const path = `fixed_options/${optionId}`;
  try {
    await setDoc(doc(db, 'fixed_options', optionId), {
      category,
      label: cleanLabel,
      sortOrder: Math.max(0, Math.min(10000, Math.round(sortOrder))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return optionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFixedOption(optionId: string): Promise<void> {
  const path = `fixed_options/${optionId}`;
  try {
    await deleteDoc(doc(db, 'fixed_options', optionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultFixedOptions(existing: FixedOption[]): Promise<number> {
  const existingKeys = new Set(existing.map((item) => `${item.category}::${item.label}`));
  const categories = Object.keys(DEFAULT_FIXED_OPTIONS) as FixedOptionCategory[];
  const batch = writeBatch(db);
  let count = 0;

  for (const cat of categories) {
    const defaults = DEFAULT_FIXED_OPTIONS[cat];
    defaults.forEach((label, idx) => {
      const key = `${cat}::${label}`;
      if (existingKeys.has(key)) return;
      const safeId = `def_${cat}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'fixed_options', safeId), {
        category: cat,
        label,
        sortOrder: (idx + 1) * 10,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    });
  }

  if (count === 0) return 0;
  try {
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'fixed_options');
  }
}

