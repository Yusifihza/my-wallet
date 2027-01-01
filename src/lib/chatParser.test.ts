import { describe, expect, it } from 'vitest';
import { parseChatInput, type ChatParserContext } from '@/lib/chatParser';
import { createInitialDataset } from '@/lib/seed';

const seed = createInitialDataset();
const ctx: ChatParserContext = {
  wallets: seed.wallets.filter((w) => !w.hidden && !w.archived),
  categories: seed.categories,
  subcategories: seed.subcategories,
  goals: seed.goals,
  today: '2026-12-30',
};

const wid = (name: string) => seed.wallets.find((w) => w.name === name)!.id;
const subName = (id: string | null) => seed.subcategories.find((s) => s.id === id)?.name;
const p = (text: string) => parseChatInput(text, ctx);

describe('chatParser — nominal', () => {
  it.each([
    ['pentol 10rb', 10000],
    ['pentol 10 rb', 10000],
    ['pentol 10k', 10000],
    ['pentol 10.000', 10000],
    ['pentol 10000', 10000],
    ['gaji 1.5jt', 1500000],
    ['gaji 1,5jt', 1500000],
    ['parkir 500', 500],
    ['kopi rp25.000', 25000],
    ['pertamax 92 50rb', 50000],
  ])('%s -> %i', (text, amount) => {
    expect(p(text).amount).toBe(amount);
  });
});

describe('chatParser — expense & income', () => {
  it('pentol 10rb tunai -> Expense • Jajanan • Tunai', () => {
    const r = p('pentol 10rb tunai');
    expect(r.type).toBe('expense');
    expect(subName(r.subcategoryId)).toBe('Jajanan');
    expect(r.walletId).toBe(wid('Tunai'));
    expect(r.note).toBe('Pentol');
    expect(r.valid).toBe(true);
  });

  it('defaults wallet to Tunai and category to Lainnya', () => {
    const r = p('sesuatu 15rb');
    expect(r.walletId).toBe(wid('Tunai'));
    const cat = seed.categories.find(
      (c) => c.id === seed.subcategories.find((s) => s.id === r.subcategoryId)?.categoryId
    );
    expect(cat?.name).toBe('Lainnya');
  });

  it('maps bensin / parkir / ojol to transport subcategories', () => {
    expect(subName(p('pertalite 30rb gopay').subcategoryId)).toBe('Bensin');
    expect(subName(p('parkir 5rb').subcategoryId)).toBe('Biaya parkir');
    expect(subName(p('gojek ke kantor 18rb gopay').subcategoryId)).toBe('Taksi/Ojol');
  });

  it('maps standalone "makan" directly to Makanan Pokok (including legacy Umum aliases)', () => {
    const fresh = p('makan 20rb tunai');
    expect(fresh.type).toBe('expense');
    expect(subName(fresh.subcategoryId)).toBe('Makanan Pokok');

    // Simulate existing user DB where Umum still carries legacy "makan" alias
    const legacySubs = seed.subcategories.map((s) =>
      s.id === 'sub_exp_makan_umum'
        ? { ...s, aliases: ['makan', 'minum', 'fnb'] }
        : s.id === 'sub_exp_makan_pokok'
          ? { ...s, aliases: ['nasi', 'warteg'] }
          : s
    );
    const legacy = parseChatInput('makan 20rb tunai', { ...ctx, subcategories: legacySubs });
    expect(subName(legacy.subcategoryId)).toBe('Makanan Pokok');
  });

  it('gaji 8jt jago -> Income • Gaji • Jago', () => {
    const r = p('gaji 8jt jago');
    expect(r.type).toBe('income');
    expect(subName(r.subcategoryId)).toBe('Gaji');
    expect(r.walletId).toBe(wid('Jago'));
    expect(r.toWalletId).toBeNull();
  });

  it('terima tf ... is Income, not Transfer', () => {
    const r = p('terima tf 1jt dari klien jago');
    expect(r.type).toBe('income');
    expect(r.walletId).toBe(wid('Jago'));
  });

  it('topup pulsa via gopay is an Expense', () => {
    const r = p('topup pulsa 50rb gopay');
    expect(r.type).toBe('expense');
    expect(subName(r.subcategoryId)).toBe('Pulsa & Data');
    expect(r.walletId).toBe(wid('GoPay'));
  });

  it('kemarin -> H-1', () => {
    const r = p('bakso 20rb kemarin');
    expect(r.date).toBe('2026-12-29');
    expect(r.note).toBe('Bakso');
  });

  it('"dana darurat" is not read as the DANA wallet', () => {
    const r = p('nabung 500rb dana darurat');
    expect(r.type).toBe('saving');
    expect(r.walletId).not.toBe(wid('DANA'));
    expect(r.toWalletId).not.toBe(wid('DANA'));
  });
});

describe('chatParser — transfer', () => {
  it('Pola 1: tf 500rb krom ke jago -> Krom ➔ Jago', () => {
    const r = p('tf 500rb krom ke jago');
    expect(r.type).toBe('transfer');
    expect(r.walletId).toBe(wid('Krom'));
    expect(r.toWalletId).toBe(wid('Jago'));
    expect(r.subcategoryId).toBeNull();
    expect(r.valid).toBe(true);
  });

  it('Pola 2: topup gopay 100k dari jago -> Jago ➔ GoPay', () => {
    const r = p('topup gopay 100k dari jago');
    expect(r.type).toBe('transfer');
    expect(r.walletId).toBe(wid('Jago'));
    expect(r.toWalletId).toBe(wid('GoPay'));
    expect(r.amount).toBe(100000);
  });

  it('Pola 3: tarik tunai 200rb jago -> Jago ➔ Tunai', () => {
    const r = p('tarik tunai 200rb jago');
    expect(r.type).toBe('transfer');
    expect(r.walletId).toBe(wid('Jago'));
    expect(r.toWalletId).toBe(wid('Tunai'));
  });

  it('Pola 4: tf 50rb ke ovo -> Krom (default) ➔ OVO', () => {
    const r = p('tf 50rb ke ovo');
    expect(r.type).toBe('transfer');
    expect(r.walletId).toBe(wid('Krom'));
    expect(r.toWalletId).toBe(wid('OVO'));
  });

  it('arrow connector: jago -> gopay 75rb', () => {
    const r = p('jago -> gopay 75rb');
    expect(r.type).toBe('transfer');
    expect(r.walletId).toBe(wid('Jago'));
    expect(r.toWalletId).toBe(wid('GoPay'));
  });

  it('admin fee is stored in the transfer fee field', () => {
    const r = p('tf 500rb jago ke gopay adm 2500');
    expect(r.amount).toBe(500000);
    expect(r.fee).toBe(2500);
    expect(r.note).toBe('');
  });

  it('same source & destination is invalid', () => {
    const r = p('tf 100rb jago ke jago');
    expect(r.valid).toBe(false);
  });

  it('missing destination wallet is invalid', () => {
    const r = p('tf 100rb');
    expect(r.type).toBe('transfer');
    expect(r.valid).toBe(false);
    expect(r.warnings).toContain('Wallet tujuan belum terbaca');
  });
});

describe('chatParser — saving (auto from investment wallet)', () => {
  it('tf 500rb krom ke bibit -> Saving Krom ➔ Bibit, sub Investasi', () => {
    const r = p('tf 500rb krom ke bibit');
    expect(r.type).toBe('saving');
    expect(r.autoSaving).toBe(true);
    expect(r.walletId).toBe(wid('Krom'));
    expect(r.toWalletId).toBe(wid('Bibit'));
    expect(subName(r.subcategoryId)).toBe('Investasi');
  });

  it('nabung 1jt bibit wedding -> Saving to Bibit with Wedding goal', () => {
    const wedding = seed.goals.find((g) => g.name.toLowerCase().includes('wedding'));
    const r = p('nabung 1jt bibit wedding');
    expect(r.type).toBe('saving');
    expect(r.walletId).toBe(wid('Krom'));
    expect(r.toWalletId).toBe(wid('Bibit'));
    if (wedding) {
      expect(r.goalId).toBe(wedding.id);
      expect(r.subcategoryId).toBe(wedding.subcategoryId);
    }
  });

  it('tarik 300rb dari bibit ke jago -> Saving Withdrawal', () => {
    const r = p('tarik 300rb dari bibit ke jago');
    expect(r.type).toBe('saving_withdrawal');
    expect(r.walletId).toBe(wid('Bibit'));
    expect(r.toWalletId).toBe(wid('Jago'));
  });

  it('tarik 300rb dari bibit -> Saving Withdrawal Bibit ➔ Krom', () => {
    const r = p('tarik 300rb dari bibit');
    expect(r.type).toBe('saving_withdrawal');
    expect(r.walletId).toBe(wid('Bibit'));
    expect(r.toWalletId).toBe(wid('Krom'));
    expect(r.valid).toBe(true);
  });

  it('tf 500rb jago ke bibit adm 2500 -> Saving with fee 2500', () => {
    const r = p('tf 500rb jago ke bibit adm 2500');
    expect(r.type).toBe('saving');
    expect(r.autoSaving).toBe(true);
    expect(r.walletId).toBe(wid('Jago'));
    expect(r.toWalletId).toBe(wid('Bibit'));
    expect(r.amount).toBe(500000);
    expect(r.fee).toBe(2500);
    expect(r.valid).toBe(true);
  });

  it('nabung 500rb krom ke jago dana darurat -> Saving with Dana Darurat goal', () => {
    const darurat = seed.goals.find((g) => g.name === 'Dana Darurat');
    const r = p('nabung 500rb krom ke jago dana darurat');
    expect(r.type).toBe('saving');
    expect(r.autoSaving).toBe(false);
    expect(r.walletId).toBe(wid('Krom'));
    expect(r.toWalletId).toBe(wid('Jago'));
    if (darurat) {
      expect(r.goalId).toBe(darurat.id);
      expect(r.subcategoryId).toBe(darurat.subcategoryId);
    }
    expect(r.valid).toBe(true);
  });
});

describe('chatParser — edge cases', () => {
  it('standalone "biaya admin 6500 jago" is Expense Biaya, not fee=6500', () => {
    const r = p('biaya admin 6500 jago');
    expect(r.type).toBe('expense');
    expect(r.amount).toBe(6500);
    expect(r.fee).toBe(0);
    expect(subName(r.subcategoryId)).toBe('Biaya');
    expect(r.walletId).toBe(wid('Jago'));
    expect(r.valid).toBe(true);
  });

  it('unrecognized destination "tf 50rb jago ke bca" warns missing destination', () => {
    const r = p('tf 50rb jago ke bca');
    expect(r.type).toBe('transfer');
    expect(r.walletId).toBe(wid('Jago'));
    expect(r.toWalletId).toBeNull();
    expect(r.valid).toBe(false);
    expect(r.warnings).toContain('Wallet tujuan belum terbaca');
  });

  it('unrecognized source "topup gopay 100k dari bca" warns missing source', () => {
    const r = p('topup gopay 100k dari bca');
    expect(r.type).toBe('transfer');
    expect(r.walletId).toBeNull();
    expect(r.toWalletId).toBe(wid('GoPay'));
    expect(r.valid).toBe(false);
    expect(r.warnings).toContain('Wallet asal belum terbaca');
  });

  it('supports rbu unit shorthand', () => {
    expect(p('es teh 5rbu').amount).toBe(5000);
  });
});

describe('chatParser — full category coverage', () => {
  const catName = (subId: string | null) =>
    seed.categories.find((c) => c.id === seed.subcategories.find((s) => s.id === subId)?.categoryId)?.name;

  it.each([
    ['kopi 25rb gopay', 'Makanan & Minuman'],
    ['bensin 30rb tunai', 'Transportasi'],
    ['indomaret 50rb gopay', 'Belanja'],
    ['bpjs 100rb jago', 'Tagihan'],
    ['konser 250rb jago', 'Hiburan'],
    ['obat 40rb tunai', 'Kesehatan'],
    ['renovasi 300rb jago', 'Keluarga'],
    ['kondangan 100rb tunai', 'Acara sosial'],
    ['ukt 2jt krom', 'Pendidikan'],
    ['kpr 3jt krom', 'Cicilan'],
    ['talangin makan 50rb gopay', 'Pinjaman'],
    ['pajak stnk 200rb jago', 'Lainnya'],
  ])('expense: "%s" -> %s', (text, expectedCat) => {
    const r = p(text);
    expect(r.type).toBe('expense');
    expect(catName(r.subcategoryId)).toBe(expectedCat);
    expect(r.valid).toBe(true);
  });

  it.each([
    ['reimburse 200rb jago', 'Pemasukan'],
    ['angpao 500rb tunai', 'Acara sosial'],
    ['teman bayar piutang 100rb gopay', 'Pembayaran Pinjaman'],
    ['pencairan pinjaman 1jt jago', 'Pencairan Pinjaman'],
    ['bunga bank 15rb krom', 'Lainnya'],
  ])('income: "%s" -> %s', (text, expectedCat) => {
    const r = p(text);
    expect(r.type).toBe('income');
    expect(catName(r.subcategoryId)).toBe(expectedCat);
    expect(r.valid).toBe(true);
  });

  it('matches custom user wallet and category/subcategory', () => {
    const customCtx: ChatParserContext = {
      ...ctx,
      wallets: [
        ...ctx.wallets,
        {
          id: 'w_seabank',
          name: 'SeaBank',
          group: 'bank',
          kind: 'asset',
          openingBalance: 0,
          openingDate: '2026-01-01',
          icon: 'landmark',
          color: '#f97316',
          includeInTotal: true,
          hidden: false,
          archived: false,
          sortOrder: 99,
        },
      ],
      categories: [
        ...ctx.categories,
        {
          id: 'cat_custom_otomotif',
          type: 'expense',
          name: 'Otomotif',
          budgetCap: null,
          icon: 'car',
          color: '#06b6d4',
          archived: false,
          sortOrder: 99,
        },
      ],
      subcategories: [
        ...ctx.subcategories,
        {
          id: 'sub_custom_aksesoris',
          categoryId: 'cat_custom_otomotif',
          name: 'Aksesoris Motor',
          monthlyBudget: null,
          aliases: ['helm'],
          defaultNotes: [],
          archived: false,
          sortOrder: 1,
        },
      ],
    };
    const r = parseChatInput('helm 350rb seabank', customCtx);
    expect(r.type).toBe('expense');
    expect(r.walletId).toBe('w_seabank');
    expect(r.subcategoryId).toBe('sub_custom_aksesoris');
    expect(r.amount).toBe(350000);
    expect(r.valid).toBe(true);
  });
});
