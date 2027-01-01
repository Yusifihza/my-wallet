/**
 * Smart Chat Parser (Bahasa Indonesia, 100% lokal, tanpa API berbayar).
 *
 * Mengubah ketikan natural seperti:
 *   "pentol 10rb tunai"
 *   "tf 500rb krom ke bibit adm 2500"
 *   "topup gopay 100k dari jago"
 *   "gaji 8jt jago"
 *   "nabung 1jt bibit wedding"
 * menjadi payload transaksi yang SAMA PERSIS dengan form manual (QuickInputSheet),
 * sehingga bisa disimpan langsung via `addTransaction()` di WalletContext.
 *
 * Model data (lihat src/types/finance.ts):
 * - Transfer = 1 record { walletId (asal), toWalletId (tujuan), fee (biaya admin) }.
 * - Saving / Saving Withdrawal = 1 record { walletId -> toWalletId, subcategoryId, goalId }.
 * - Expense / Income = 1 record { walletId, subcategoryId }.
 */

import { parseAmountExpression } from '@/lib/finance';
import type {
  Category,
  Goal,
  Subcategory,
  Transaction,
  TransactionType,
  Wallet,
} from '@/types/finance';

export type ChatTxType = Extract<
  TransactionType,
  'expense' | 'income' | 'saving' | 'saving_withdrawal' | 'transfer'
>;

export interface ChatParserContext {
  wallets: Wallet[]; // visible (non-hidden, non-archived) wallets
  categories: Category[];
  subcategories: Subcategory[];
  goals: Goal[];
  today: string; // YYYY-MM-DD
}

export interface ChatParseResult {
  type: ChatTxType;
  amount: number;
  fee: number;
  walletId: string | null;
  toWalletId: string | null;
  subcategoryId: string | null;
  goalId: string | null;
  date: string;
  note: string;
  /** True when the type was auto-switched from Transfer to Saving because destination is an investment wallet */
  autoSaving: boolean;
  warnings: string[];
  valid: boolean;
}

// ==================== KEYWORDS ====================

const TRANSFER_WORDS = ['tarik tunai', 'top up', 'topup', 'transfer', 'tf', 'trf', 'pindah', 'pindahin', 'tarik'];
const INCOME_WORDS = [
  'gaji',
  'gajian',
  'masuk',
  'bonus',
  'thr',
  'terima',
  'diterima',
  'refund',
  'dividen',
  'profit',
  'cashback',
  'angpao',
  'tunjangan',
  'uang saku',
  'reimburse',
  'freelance',
  'side job',
  'kupon',
  'imbal hasil',
  'piutang',
  'teman bayar',
  'pencairan pinjaman',
  'cair pinjaman',
  'bunga bank',
  'bunga tabungan',
];
const SAVING_WORDS = [
  'nabung',
  'menabung',
  'tabung',
  'saving',
  'invest',
  'investasi',
  'setor tabungan',
  'reksadana',
  'rdpu',
  'rdpt',
  'sbn',
  'obligasi',
];
const DEST_MARKERS = ['ke', 'to', '->', '=>', '➔', '→', 'kirim ke'];
const SOURCE_MARKERS = ['dari', 'from', 'pakai', 'pake', 'via'];

/** Words that, when present with "topup/top up", mean a purchase (Expense), not a wallet transfer. */
const TOPUP_EXPENSE_OVERRIDES = ['pulsa', 'kuota', 'paket data', 'game', 'diamond', 'dm', 'ml', 'steam', 'token', 'listrik', 'pln', 'voucher'];

/** Filler words removed from the note. */
const FILLER_WORDS = [
  'beli',
  'bayar',
  'pakai',
  'pake',
  'via',
  'dengan',
  'dgn',
  'dari',
  'ke',
  'to',
  'from',
  'rp',
  'idr',
  'hari ini',
  'tadi',
  'buat',
  'untuk',
  'utk',
];

/** Built-in wallet aliases (key = alias typed by user, value = substring of the wallet name). */
const WALLET_ALIASES: { alias: string; nameIncludes: string }[] = [
  { alias: 'cash', nameIncludes: 'tunai' },
  { alias: 'kas', nameIncludes: 'tunai' },
  { alias: 'dompet', nameIncludes: 'tunai' },
  { alias: 'gpy', nameIncludes: 'gopay' },
  { alias: 'go pay', nameIncludes: 'gopay' },
  { alias: 'spay', nameIncludes: 'shopeepay' },
  { alias: 'shopee pay', nameIncludes: 'shopeepay' },
  { alias: 'link aja', nameIncludes: 'linkaja' },
  { alias: 'emoney', nameIncludes: 'e-money' },
  { alias: 'e money', nameIncludes: 'e-money' },
  { alias: 'bank jago', nameIncludes: 'jago' },
  { alias: 'cc', nameIncludes: 'kartu kredit' },
];

/** Negative lookaheads so common words do not get mistaken for wallets. */
const WALLET_NEGATIVE_LOOKAHEAD: Record<string, string> = {
  dana: '(?!\\s+darurat)',
  tunai: '',
};

interface DictEntry {
  kw: string[];
  sub: string; // subcategory name (case-insensitive)
  cat?: string; // category name to disambiguate subs named "Umum" etc.
}

/** Built-in Indonesian keyword dictionary, resolved against the user's own subcategories. */
const EXPENSE_DICT: DictEntry[] = [
  { sub: 'Jajanan', kw: ['pentol', 'cilok', 'cimol', 'cireng', 'batagor', 'siomay', 'seblak', 'martabak', 'donat', 'roti', 'gorengan', 'jajan', 'kue', 'telur gulung', 'sempol', 'cemilan', 'camilan', 'snack', 'permen', 'coklat', 'boba', 'thai tea', 'es teh', 'es jeruk', 'pisang goreng', 'risol', 'dimsum', 'takoyaki', 'es krim', 'cendol', 'es campur'] },
  { sub: 'Makanan Pokok', kw: ['makan', 'nasi', 'bakso', 'mie ayam', 'mi ayam', 'mie', 'soto', 'sate', 'nasgor', 'nasi goreng', 'geprek', 'ayam geprek', 'pecel', 'pecel lele', 'nasi padang', 'padang', 'rames', 'lalapan', 'warteg', 'gudeg', 'rawon', 'ketoprak', 'bubur', 'lontong', 'indomie', 'sarapan', 'makan siang', 'makan malam', 'gofood', 'grabfood', 'shopeefood'] },
  { sub: 'Kafe', kw: ['kopi', 'ngopi', 'cafe', 'kafe', 'latte', 'americano', 'matcha', 'starbucks', 'sbux', 'fore', 'janji jiwa', 'kopken', 'kenangan'] },
  { sub: 'Restoran', kw: ['resto', 'restoran', 'mcd', 'mekdi', 'kfc', 'pizza', 'hokben', 'solaria', 'sushi', 'ramen', 'burger', 'richeese', 'dinner'] },
  { sub: 'Umum', cat: 'Makanan & Minuman', kw: ['minum', 'fnb'] },
  { sub: 'Bensin', kw: ['bensin', 'pertalite', 'pertamax', 'solar', 'bbm', 'spbu', 'isi bensin'] },
  { sub: 'Biaya parkir', kw: ['parkir'] },
  { sub: 'Taksi/Ojol', kw: ['ojek', 'ojol', 'gojek', 'goride', 'gocar', 'grab', 'grabbike', 'grabcar', 'maxim', 'taksi', 'taxi', 'bluebird'] },
  { sub: 'Transportasi publik', kw: ['krl', 'mrt', 'lrt', 'busway', 'transjakarta', 'tj', 'angkot', 'commuter'] },
  { sub: 'Servis kendaraan', kw: ['bengkel', 'servis', 'service', 'oli', 'tambal ban', 'ban', 'cuci motor', 'cuci mobil'] },
  { sub: 'Tiket perjalanan', kw: ['tiket', 'kereta', 'pesawat', 'bus', 'travel'] },
  { sub: 'Umum', cat: 'Transportasi', kw: ['tol', 'etoll', 'e-toll', 'transport', 'transportasi'] },
  { sub: 'Belanja bulanan', kw: ['indomaret', 'alfamart', 'alfamidi', 'superindo', 'hypermart', 'sabun', 'sampo', 'shampo', 'odol', 'deterjen', 'beras', 'minyak goreng', 'telur', 'gula', 'sayur', 'pasar', 'belanja bulanan', 'groceries'] },
  { sub: 'Fashion', kw: ['baju', 'kaos', 'celana', 'sepatu', 'sandal', 'jaket', 'kemeja', 'hijab', 'jilbab', 'tas'] },
  { sub: 'Gadget & elektronik', kw: ['hp', 'charger', 'kabel', 'earphone', 'headset', 'casing', 'laptop'] },
  { sub: 'Umum', cat: 'Belanja', kw: ['belanja', 'shopee', 'tokped', 'tokopedia', 'lazada', 'checkout', 'shopping'] },
  { sub: 'Listrik', kw: ['listrik', 'pln', 'token listrik', 'token'] },
  { sub: 'Air', kw: ['pdam', 'galon', 'air galon'] },
  { sub: 'Internet', kw: ['wifi', 'internet', 'indihome', 'biznet'] },
  { sub: 'Pulsa & Data', kw: ['pulsa', 'kuota', 'paket data'] },
  { sub: 'Sewa', kw: ['kos', 'kost', 'kontrakan', 'sewa'] },
  { sub: 'Langganan', kw: ['langganan', 'subscription', 'icloud'] },
  { sub: 'Asuransi', kw: ['asuransi', 'bpjs', 'prudential'] },
  { sub: 'Gas', kw: ['gas', 'lpg', 'elpiji'] },
  { sub: 'Biaya pemeliharaan', kw: ['ipl', 'servis ac', 'pemeliharaan'] },
  { sub: 'TV Kabel', kw: ['tv kabel'] },
  { sub: 'Umum', cat: 'Tagihan', kw: ['tagihan', 'bill'] },
  { sub: 'Layanan streaming', kw: ['netflix', 'youtube premium', 'disney', 'vidio', 'prime video'] },
  { sub: 'Film/musik', kw: ['bioskop', 'nonton', 'film', 'spotify', 'xxi', 'cgv'] },
  { sub: 'Games', kw: ['game', 'games', 'diamond', 'steam', 'ml'] },
  { sub: 'Hobi', kw: ['hobi', 'koleksi'] },
  { sub: 'Konser', kw: ['konser', 'festival', 'tiket konser'] },
  { sub: 'Nongkrong', kw: ['nongkrong', 'hangout'] },
  { sub: 'Liburan', kw: ['hotel', 'wisata', 'liburan', 'villa'] },
  { sub: 'Obat', kw: ['obat', 'apotek', 'vitamin'] },
  { sub: 'Biaya dokter', kw: ['dokter', 'klinik', 'rumah sakit', 'rs', 'puskesmas', 'dokter gigi'] },
  { sub: 'Gym/Fitness', kw: ['gym', 'fitness'] },
  { sub: 'Olahraga', kw: ['futsal', 'badminton', 'padel', 'renang', 'lari'] },
  { sub: 'Perawatan diri', kw: ['potong rambut', 'cukur', 'barbershop', 'salon', 'skincare'] },
  { sub: 'Asisten rumah tangga', kw: ['art', 'asisten rumah tangga', 'mbak'] },
  { sub: 'Laundry', kw: ['laundry', 'cuci baju'] },
  { sub: 'Kebutuhan orang tua', kw: ['ortu', 'orang tua', 'ibu', 'bapak', 'mama', 'papa'] },
  { sub: 'Peliharaan', kw: ['kucing', 'whiskas', 'petshop', 'pakan'] },
  { sub: 'Renovasi', kw: ['renovasi', 'perbaikan', 'tukang'] },
  { sub: 'Amal & donasi', kw: ['sedekah', 'infaq', 'infak', 'zakat', 'donasi', 'amal'] },
  { sub: 'Hadiah', cat: 'Acara sosial', kw: ['kado', 'hadiah'] },
  { sub: 'Pemakaman', kw: ['melayat', 'duka', 'pemakaman'] },
  { sub: 'Pernikahan', kw: ['kondangan', 'amplop nikahan'] },
  { sub: 'Umum', cat: 'Pendidikan', kw: ['kursus', 'bootcamp', 'les', 'seminar'] },
  { sub: 'Buku', kw: ['buku', 'gramedia'] },
  { sub: 'Uang sekolah/kuliah', kw: ['spp', 'ukt', 'kuliah', 'sekolah'] },
  { sub: 'Umum', cat: 'Cicilan', kw: ['cicilan', 'angsuran', 'paylater', 'kredivo', 'akulaku'] },
  { sub: 'Kendaraan', cat: 'Cicilan', kw: ['cicilan motor', 'cicilan mobil'] },
  { sub: 'Pinjaman', cat: 'Cicilan', kw: ['cicilan pinjaman', 'cicilan hutang'] },
  { sub: 'Rumah', cat: 'Cicilan', kw: ['kpr', 'cicilan rumah'] },
  { sub: 'Umum', cat: 'Pinjaman', kw: ['pinjam', 'talangin', 'pinjamin', 'kasbon'] },
  { sub: 'Biaya', kw: ['biaya admin', 'admin'] },
  { sub: 'Pajak', kw: ['pajak', 'stnk', 'pbb'] },
  { sub: 'Pelunasan', cat: 'Lainnya', kw: ['bayar hutang', 'bayar utang', 'pelunasan'] },
];

const INCOME_DICT: DictEntry[] = [
  { sub: 'Gaji', kw: ['gaji', 'gajian', 'salary'] },
  { sub: 'Bonus', kw: ['bonus', 'thr', 'insentif'] },
  { sub: 'Pendapatan tambahan', kw: ['freelance', 'proyek', 'project', 'sampingan', 'side job'] },
  { sub: 'Tunjangan/Uang saku', kw: ['tunjangan', 'uang saku', 'reimburse', 'uang makan'] },
  { sub: 'Laba atas investasi', kw: ['dividen', 'kupon', 'imbal hasil'] },
  { sub: 'Laba usaha', kw: ['profit', 'jualan', 'untung'] },
  { sub: 'Refund', kw: ['refund', 'pengembalian'] },
  { sub: 'Cashback', kw: ['cashback'] },
  { sub: 'Bunga', kw: ['bunga', 'bunga bank', 'bunga tabungan'] },
  { sub: 'Hadiah', cat: 'Acara sosial', kw: ['angpao', 'hadiah', 'kado'] },
  { sub: 'Amal & donasi', cat: 'Acara sosial', kw: ['donasi'] },
  { sub: 'Umum', cat: 'Pembayaran Pinjaman', kw: ['piutang', 'teman bayar'] },
  { sub: 'Umum', cat: 'Pencairan Pinjaman', kw: ['pencairan pinjaman', 'cair pinjaman'] },
  { sub: 'Pelunasan', cat: 'Lainnya', kw: ['pelunasan', 'utang'] },
  { sub: 'Uang masuk', kw: ['masuk', 'terima', 'diterima'] },
];

// ==================== HELPERS ====================

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Lowercase + normalize separators while keeping digits, dots and commas (for amounts). */
function normalize(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[➔→]/g, ' -> ')
    .replace(/=>/g, ' -> ')
    .replace(/[!?;:"'()[\]{}]/g, ' ')
    .replace(/[.,](?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

function phraseRegex(phrase: string, lookahead = ''): RegExp {
  // Word-boundary-ish match on a space-padded string (leading \s consumed instead of lookbehind
  // for compatibility with older iOS Safari; blanking that space is harmless).
  return new RegExp(`\\s${escapeRegex(phrase)}${lookahead}(?=\\s)`, 'g');
}

function containsPhrase(text: string, phrase: string): boolean {
  return phraseRegex(phrase).test(text);
}

/** Replace matched range with spaces (keeps string positions stable). */
function blank(text: string, start: number, end: number): string {
  return text.slice(0, start) + ' '.repeat(end - start) + text.slice(end);
}

function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const AMOUNT_RE = /\s(?:rp\.?\s?)?(\d+(?:[.,]\d+)*)\s?(jt|juta|rb|ribu|rbu|k)?(?=\s)/g;

function amountFromMatch(num: string, unit: string | undefined): number {
  const normalizedUnit = unit === 'rbu' ? 'rb' : (unit ?? '');
  return parseAmountExpression(`${num}${normalizedUnit}`).value;
}

interface WalletHit {
  walletId: string;
  start: number;
  end: number;
}

// ==================== MAIN PARSER ====================

export function parseChatInput(raw: string, ctx: ChatParserContext): ChatParseResult {
  const warnings: string[] = [];
  let text = normalize(raw);

  // ---------- 1. DATE ----------
  let date = ctx.today;
  const dateRules: { re: RegExp; days: (m: RegExpExecArray) => number }[] = [
    { re: /\skemarin lusa(?=\s)/, days: () => 2 },
    { re: /\s(\d{1,2}) hari (?:yang |yg )?lalu(?=\s)/, days: (m) => Number(m[1]) },
    { re: /\s(?:kemarin|kmrn|kmarin)(?=\s)/, days: () => 1 },
  ];
  for (const rule of dateRules) {
    const m = rule.re.exec(text);
    if (m) {
      date = shiftDate(ctx.today, Math.min(rule.days(m), 365));
      text = blank(text, m.index, m.index + m[0].length);
      break;
    }
  }

  // ---------- 2. ADMIN FEE ----------
  let fee = 0;
  const feeRe = /\s(?:biaya admin|adm|admin|fee)\s?(?:rp\.?\s?)?(\d+(?:[.,]\d+)*)\s?(jt|juta|rb|ribu|rbu|k)?(?=\s)/;
  const feeMatch = feeRe.exec(text);
  if (feeMatch) {
    const withoutFee = blank(text, feeMatch.index, feeMatch.index + feeMatch[0].length);
    AMOUNT_RE.lastIndex = 0;
    if (AMOUNT_RE.test(withoutFee)) {
      fee = amountFromMatch(feeMatch[1], feeMatch[2]);
      text = withoutFee;
    }
  }

  // ---------- 3. AMOUNT ----------
  let amount = 0;
  {
    const candidates: { value: number; start: number; end: number; strong: boolean }[] = [];
    let m: RegExpExecArray | null;
    AMOUNT_RE.lastIndex = 0;
    while ((m = AMOUNT_RE.exec(text))) {
      const value = amountFromMatch(m[1], m[2]);
      const strong = Boolean(m[2]) || /[.,]\d{3}/.test(m[1]) || value >= 100;
      candidates.push({ value, start: m.index, end: m.index + m[0].length, strong });
    }
    const pick = candidates.find((c) => c.strong) ?? candidates[0];
    if (pick) {
      amount = pick.value;
      text = blank(text, pick.start, pick.end);
    }
  }

  // ---------- 4. TRANSFER KEYWORDS (consume first so "tarik tunai" is not read as wallet "Tunai") ----------
  const lower = text;
  let hasTarikTunai = false;
  let transferKeyword: string | null = null;
  for (const w of TRANSFER_WORDS) {
    const re = phraseRegex(w);
    const m = re.exec(text);
    if (m) {
      transferKeyword = transferKeyword ?? w;
      if (w === 'tarik tunai') hasTarikTunai = true;
      text = blank(text, m.index, m.index + m[0].length);
    }
  }
  const isTopup = transferKeyword === 'topup' || transferKeyword === 'top up';
  const isTarik = transferKeyword === 'tarik' || hasTarikTunai;

  // ---------- 5. WALLETS ----------
  const walletPatterns: { walletId: string; phrase: string; lookahead: string }[] = [];
  for (const w of ctx.wallets) {
    const name = w.name.toLowerCase().trim();
    walletPatterns.push({ walletId: w.id, phrase: name, lookahead: WALLET_NEGATIVE_LOOKAHEAD[name] ?? '' });
    const compact = name.replace(/[\s-]+/g, '');
    if (compact !== name) walletPatterns.push({ walletId: w.id, phrase: compact, lookahead: '' });
  }
  for (const a of WALLET_ALIASES) {
    const target = ctx.wallets.find((w) => w.name.toLowerCase().includes(a.nameIncludes));
    if (target) walletPatterns.push({ walletId: target.id, phrase: a.alias, lookahead: '' });
  }
  walletPatterns.sort((a, b) => b.phrase.length - a.phrase.length);

  const hits: WalletHit[] = [];
  for (const p of walletPatterns) {
    if (!p.phrase) continue;
    const re = phraseRegex(p.phrase, p.lookahead);
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      hits.push({ walletId: p.walletId, start: m.index, end: m.index + m[0].length });
      text = blank(text, m.index, m.index + m[0].length);
      re.lastIndex = 0;
    }
  }
  hits.sort((a, b) => a.start - b.start);
  // Keep duplicates on purpose: "tf jago ke jago" must surface the "asal & tujuan sama" warning
  const uniqueHits = hits;

  /** Look at the text right before a wallet mention for a direction marker. */
  const markerBefore = (hit: WalletHit): 'dest' | 'source' | null => {
    const words = lower.slice(0, hit.start).trim().split(/\s+/);
    const lastWord = words[words.length - 1] ?? '';
    const lastTwo = words.slice(-2).join(' ');
    if (DEST_MARKERS.includes(lastWord) || DEST_MARKERS.includes(lastTwo)) return 'dest';
    if (SOURCE_MARKERS.includes(lastWord)) return 'source';
    return null;
  };

  /** Look at the first word right after a wallet mention to detect an unrecognized target/source. */
  const markerAfter = (hit: WalletHit): 'dest' | 'source' | null => {
    const firstAfter = lower.slice(hit.end).trim().split(/\s+/)[0] ?? '';
    if (DEST_MARKERS.includes(firstAfter)) return 'dest';
    if (SOURCE_MARKERS.includes(firstAfter)) return 'source';
    return null;
  };

  const findWalletByName = (needle: string) =>
    ctx.wallets.find((w) => w.name.toLowerCase() === needle) ??
    ctx.wallets.find((w) => w.name.toLowerCase().includes(needle));

  const tunaiWallet = findWalletByName('tunai') ?? findWalletByName('cash');
  const liquidWallets = ctx.wallets.filter((w) => w.group !== 'investment');
  const defaultSpendWalletId = tunaiWallet?.id ?? liquidWallets[0]?.id ?? ctx.wallets[0]?.id ?? null;
  const defaultTransferSourceId =
    findWalletByName('krom')?.id ??
    ctx.wallets.find((w) => w.group === 'bank')?.id ??
    liquidWallets[0]?.id ??
    ctx.wallets[0]?.id ??
    null;
  const walletById = (id: string | null) => ctx.wallets.find((w) => w.id === id) ?? null;

  // ---------- 6. TYPE DETECTION ----------
  const hasIncomeWord = INCOME_WORDS.some((w) => containsPhrase(lower, w));
  const hasSavingWord = SAVING_WORDS.some((w) => containsPhrase(lower, w));
  const hasTopupExpense = isTopup && TOPUP_EXPENSE_OVERRIDES.some((w) => containsPhrase(lower, w));
  const hasDirectionMarker = uniqueHits.some((h) => markerBefore(h) !== null);
  const twoWalletPattern = uniqueHits.length >= 2 && hasDirectionMarker;

  let type: ChatTxType = 'expense';
  if (twoWalletPattern || hasTarikTunai) {
    type = 'transfer';
  } else if (uniqueHits.length >= 2 && (transferKeyword || hasSavingWord) && !hasTopupExpense) {
    type = 'transfer'; // "nabung 1jt jago bibit" -> auto-resolved to Saving below
  } else if (hasIncomeWord) {
    type = 'income'; // "terima tf 1jt jago" -> Income
  } else if (transferKeyword && !hasTopupExpense) {
    type = 'transfer';
  } else if (hasSavingWord) {
    type = 'saving';
  }

  let walletId: string | null = null;
  let toWalletId: string | null = null;

  if (type === 'transfer') {
    if (uniqueHits.length >= 2) {
      const [a, b] = uniqueHits;
      const ma = markerBefore(a);
      const mb = markerBefore(b);
      if (ma === 'dest' || mb === 'source') {
        toWalletId = a.walletId;
        walletId = b.walletId;
      } else if (ma === 'source' || mb === 'dest') {
        walletId = a.walletId;
        toWalletId = b.walletId;
      } else if (isTopup) {
        toWalletId = a.walletId;
        walletId = b.walletId;
      } else {
        walletId = a.walletId;
        toWalletId = b.walletId;
      }
    } else if (uniqueHits.length === 1) {
      const h = uniqueHits[0];
      const marker = markerBefore(h);
      const after = markerAfter(h);
      if (isTarik && marker !== 'dest') {
        walletId = h.walletId;
        toWalletId =
          hasTarikTunai || walletById(h.walletId)?.group !== 'investment'
            ? (tunaiWallet?.id ?? null)
            : defaultTransferSourceId;
      } else if (marker === 'source' || after === 'dest') {
        walletId = h.walletId;
        toWalletId = null;
      } else if (after === 'source') {
        walletId = null;
        toWalletId = h.walletId;
      } else {
        // "tf 50rb ke ovo" / "topup gopay 50rb" -> Default (Krom) ➔ wallet
        walletId = defaultTransferSourceId;
        toWalletId = h.walletId;
      }
    } else if (hasTarikTunai) {
      walletId = defaultTransferSourceId;
      toWalletId = tunaiWallet?.id ?? null;
    }

    // Auto-convert to Saving / Saving Withdrawal based on investment wallets or saving keywords
    const from = walletById(walletId);
    const to = walletById(toWalletId);
    if (from && to && from.id !== to.id) {
      if (to.group === 'investment' && from.group !== 'investment') type = 'saving';
      else if (from.group === 'investment' && to.group !== 'investment') type = 'saving_withdrawal';
      else if (hasSavingWord && !isTarik) type = 'saving';
    }
  } else if (type === 'saving') {
    // Single-wallet saving: "nabung 500rb bibit" -> Default (Krom) ➔ Bibit
    const h = uniqueHits[0];
    if (h && markerBefore(h) === 'source') {
      walletId = h.walletId;
    } else if (h) {
      toWalletId = h.walletId;
    }
  } else {
    walletId = uniqueHits[0]?.walletId ?? defaultSpendWalletId;
  }

  // ---------- 7. GOAL (saving) ----------
  let goalId: string | null = null;
  if (type === 'saving' || type === 'saving_withdrawal') {
    const activeGoals = ctx.goals
      .filter((g) => g.status === 'active')
      .sort((a, b) => b.name.length - a.name.length);
    const goal = activeGoals.find((g) => {
      const n = g.name.toLowerCase().trim();
      if (n && containsPhrase(text, n)) return true;
      const firstWord = n.split(' ')[0];
      return firstWord.length >= 4 && containsPhrase(text, firstWord);
    });
    if (goal) {
      goalId = goal.id;
      const n = goal.name.toLowerCase().trim();
      const fw = n.split(' ')[0];
      for (const phrase of [n, fw]) {
        const m = phraseRegex(phrase).exec(text);
        if (m) {
          text = blank(text, m.index, m.index + m[0].length);
          break;
        }
      }
    }

    if (type === 'saving') {
      if (!toWalletId) {
        toWalletId =
          (goal?.walletId && walletById(goal.walletId)?.id) ||
          ctx.wallets.find((w) => w.group === 'investment' && w.id !== walletId)?.id ||
          null;
      }
      if (!walletId) {
        walletId =
          defaultTransferSourceId !== toWalletId
            ? defaultTransferSourceId
            : liquidWallets.find((w) => w.id !== toWalletId)?.id ?? null;
      }
    }
  }

  // ---------- 8. CATEGORY ----------
  let subcategoryId: string | null = null;
  if (type !== 'transfer') {
    const catType = type === 'saving_withdrawal' ? 'saving' : type;
    const cats = ctx.categories.filter((c) => c.type === catType && !c.archived);
    const catIds = new Set(cats.map((c) => c.id));
    const subs = ctx.subcategories.filter((s) => catIds.has(s.categoryId) && !s.archived);

    const resolveSub = (subName: string, catName?: string): Subcategory | undefined => {
      const sn = subName.toLowerCase();
      return subs.find((s) => {
        if (s.name.toLowerCase() !== sn) return false;
        if (!catName) return true;
        return cats.find((c) => c.id === s.categoryId)?.name.toLowerCase() === catName.toLowerCase();
      });
    };

    // Build keyword -> subcategory candidates (user data first, then built-in dictionary).
    // If a specific subcategory in the same category claims a keyword (e.g. "makan" -> Makanan Pokok),
    // let it win over a legacy generic "Umum" alias in that category.
    const dict = catType === 'expense' ? EXPENSE_DICT : catType === 'income' ? INCOME_DICT : [];
    const specificClaimByCat = new Map<string, Set<string>>();
    const markSpecificClaim = (catId: string, kw: string) => {
      let set = specificClaimByCat.get(catId);
      if (!set) {
        set = new Set();
        specificClaimByCat.set(catId, set);
      }
      set.add(kw);
    };

    for (const s of subs) {
      if (s.name.toLowerCase() === 'umum') continue;
      markSpecificClaim(s.categoryId, s.name.toLowerCase());
      for (const a of s.aliases ?? []) {
        const al = a.toLowerCase().trim();
        if (al) markSpecificClaim(s.categoryId, al);
      }
    }
    for (const entry of dict) {
      if (entry.sub.toLowerCase() === 'umum') continue;
      const s = resolveSub(entry.sub, entry.cat);
      if (s) for (const kw of entry.kw) markSpecificClaim(s.categoryId, kw);
    }

    const kwMap: { kw: string; subId: string }[] = [];
    for (const s of subs) {
      const isUmum = s.name.toLowerCase() === 'umum';
      if (!isUmum) kwMap.push({ kw: s.name.toLowerCase(), subId: s.id });
      for (const a of s.aliases ?? []) {
        const al = a.toLowerCase().trim();
        // Skip aliases that are wallet names (e.g. "jago", "krom", "bibit") to avoid false hits
        if (!al || ctx.wallets.some((w) => w.name.toLowerCase() === al)) continue;
        if (isUmum && specificClaimByCat.get(s.categoryId)?.has(al)) continue;
        kwMap.push({ kw: al, subId: s.id });
      }
    }
    for (const c of cats) {
      const umum = subs.find((s) => s.categoryId === c.id && s.name.toLowerCase() === 'umum') ??
        subs.find((s) => s.categoryId === c.id);
      if (umum && c.name.toLowerCase() !== 'lainnya') kwMap.push({ kw: c.name.toLowerCase(), subId: umum.id });
    }
    for (const entry of dict) {
      const s = resolveSub(entry.sub, entry.cat);
      if (s) for (const kw of entry.kw) kwMap.push({ kw, subId: s.id });
    }
    kwMap.sort((a, b) => b.kw.length - a.kw.length);

    const match =
      kwMap.find((k) => containsPhrase(text, k.kw)) ?? kwMap.find((k) => containsPhrase(lower, k.kw));
    if (match) subcategoryId = match.subId;

    if (catType === 'saving') {
      const goal = ctx.goals.find((g) => g.id === goalId);
      if (goal?.subcategoryId && subs.some((s) => s.id === goal.subcategoryId)) {
        subcategoryId = goal.subcategoryId;
      } else if (!subcategoryId) {
        const toW = walletById(toWalletId);
        const fromW = walletById(walletId);
        const involvesInvestment = toW?.group === 'investment' || fromW?.group === 'investment';
        subcategoryId =
          (involvesInvestment ? resolveSub('Investasi')?.id : undefined) ??
          resolveSub('Umum')?.id ??
          subs[0]?.id ??
          null;
      }
    }

    if (!subcategoryId) {
      const lainnya = cats.find((c) => c.name.toLowerCase() === 'lainnya');
      subcategoryId =
        (lainnya &&
          (subs.find((s) => s.categoryId === lainnya.id && s.name.toLowerCase() === 'umum') ??
            subs.find((s) => s.categoryId === lainnya.id))?.id) ||
        subs[0]?.id ||
        null;
    }
  }

  // ---------- 9. NOTE ----------
  let noteText = text;
  for (const w of [...SAVING_WORDS, ...FILLER_WORDS, '->', 'kemarin', 'adm', 'admin', 'fee']) {
    noteText = noteText.replace(phraseRegex(w), ' ');
  }
  if (type === 'income') {
    for (const w of ['terima', 'diterima', 'masuk']) noteText = noteText.replace(phraseRegex(w), ' ');
  }
  noteText = noteText.replace(/\s+/g, ' ').trim();
  if (!noteText && type === 'income') {
    // Keep income keyword as note if it was the only descriptive word (e.g. "gaji 8jt jago" -> "Gaji")
    const kw = INCOME_WORDS.find((w) => containsPhrase(lower, w) && !['masuk', 'terima', 'diterima'].includes(w));
    noteText = kw ?? '';
  }
  const note = noteText ? noteText.charAt(0).toUpperCase() + noteText.slice(1) : '';

  // ---------- 10. VALIDATION ----------
  if (amount <= 0) warnings.push('Nominal belum terbaca');
  if (type === 'transfer' || type === 'saving' || type === 'saving_withdrawal') {
    if (!walletId) warnings.push('Wallet asal belum terbaca');
    if (!toWalletId) warnings.push('Wallet tujuan belum terbaca');
    if (walletId && toWalletId && walletId === toWalletId) warnings.push('Wallet asal & tujuan sama');
  } else if (!walletId) {
    warnings.push('Wallet belum terbaca');
  }
  if (type !== 'transfer' && !subcategoryId) warnings.push('Kategori belum tersedia');

  const autoSaving =
    (type === 'saving' || type === 'saving_withdrawal') &&
    !hasSavingWord &&
    (Boolean(transferKeyword) || twoWalletPattern);

  return {
    type,
    amount,
    fee: type === 'transfer' || type === 'saving' || type === 'saving_withdrawal' ? fee : 0,
    walletId,
    toWalletId: type === 'expense' || type === 'income' ? null : toWalletId,
    subcategoryId: type === 'transfer' ? null : subcategoryId,
    goalId,
    date,
    note,
    autoSaving,
    warnings,
    valid: warnings.length === 0,
  };
}

/** Converts a valid parse result into the exact payload used by `addTransaction()`. */
export function chatResultToTransactionInput(
  r: ChatParseResult
): Omit<Transaction, 'id' | 'createdAt'> {
  return {
    date: r.date,
    type: r.type,
    subcategoryId: r.subcategoryId,
    walletId: r.walletId ?? '',
    toWalletId: r.toWalletId,
    amount: r.amount,
    fee: r.fee,
    goalId: r.goalId,
    investmentProductId: null,
    note: r.note,
  };
}

export const CHAT_TYPE_LABEL: Record<ChatTxType, string> = {
  expense: 'Expense',
  income: 'Income',
  saving: 'Saving',
  saving_withdrawal: 'Tarik Tabungan',
  transfer: 'Transfer',
};
