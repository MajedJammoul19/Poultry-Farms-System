// seeds/seedMedicines.js
// Hard-coded pharmacy catalog of common poultry medicines.
// Runs on every server start but only INSERTS missing medicines (matched by name),
// so stock changed by imports is never reset.
const Medicine = require('../models/Medicine');

const monthsFromNow = (n) => {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return d;
};

// m(name, nameAr, category, unit, quantity, pricePerUnit, storageNote, shelfLifeMonths)
const m = (name, nameAr, category, unit, quantity, pricePerUnit, storageNote, months = 18) => ({
  name, nameAr, category, unit, quantity, pricePerUnit, storageNote, months,
  minThreshold: Math.round(quantity * 0.1),
});

const DRY = 'Store in a cool, dry place away from sunlight';
const COLD = 'Store refrigerated at 2–8°C. Do not freeze';

const MEDICINES = [
  /* ── Antibiotics ── */
  m('Amoxicillin 50% Powder',            'أموكسيسيلين 50% بودرة',              'antibiotic', 'kg', 100, 45, DRY),
  m('Enrofloxacin 10% Solution',         'إنروفلوكساسين 10% محلول',            'antibiotic', 'l',   80, 30, DRY),
  m('Colistin Sulfate Powder',           'كوليستين سلفات بودرة',                'antibiotic', 'kg',  40, 60, DRY),
  m('Doxycycline 20% Powder',            'دوكسيسيكلين 20% بودرة',              'antibiotic', 'kg',  60, 50, DRY),
  m('Tylosin Tartrate Powder',           'تايلوسين تارترات بودرة',              'antibiotic', 'kg',  40, 70, DRY),
  m('Tiamulin 10% Solution',             'تيامولين 10% محلول',                  'antibiotic', 'l',   40, 55, DRY),
  m('Oxytetracycline 20% Powder',        'أوكسي تتراسيكلين 20% بودرة',          'antibiotic', 'kg',  80, 25, DRY),
  m('Florfenicol 10% Solution',          'فلورفينيكول 10% محلول',               'antibiotic', 'l',   50, 40, DRY),
  m('Neomycin Sulfate Powder',           'نيومايسين سلفات بودرة',               'antibiotic', 'kg',  40, 35, DRY),
  m('Trimethoprim + Sulfadiazine Solution', 'تريميثوبريم + سلفاديازين محلول',   'antibiotic', 'l',   60, 28, DRY),

  /* ── Anticoccidials & antiparasitics ── */
  m('Amprolium 20% Powder',              'أمبروليوم 20% بودرة (مضاد كوكسيديا)', 'antiparasitic', 'kg', 80, 20, DRY),
  m('Toltrazuril 2.5% Solution',         'تولترازوريل 2.5% محلول (مضاد كوكسيديا)', 'antiparasitic', 'l', 60, 45, DRY),
  m('Sulfaquinoxaline Powder',           'سلفاكوينوكسالين بودرة (مضاد كوكسيديا)', 'antiparasitic', 'kg', 40, 22, DRY),
  m('Albendazole 10% Suspension',        'ألبندازول 10% معلق (طارد ديدان)',       'antiparasitic', 'l',  40, 25, DRY),
  m('Levamisole 10% Powder',             'ليفاميزول 10% بودرة (طارد ديدان)',      'antiparasitic', 'kg', 30, 30, DRY),
  m('Ivermectin 1% Solution',            'إيفرمكتين 1% محلول (طفيليات خارجية)',   'antiparasitic', 'l',  30, 35, DRY),

  /* ── Vitamins & supplements ── */
  m('Vitamin AD3E Solution',             'فيتامين AD3E محلول',                  'vitamin', 'l',  100, 18, DRY),
  m('Vitamin C Powder',                  'فيتامين ج بودرة',                     'vitamin', 'kg', 100, 15, DRY),
  m('Vitamin K3 Powder',                 'فيتامين ك3 بودرة',                    'vitamin', 'kg',  30, 20, DRY),
  m('Vitamin B-Complex Solution',        'فيتامين ب المركب محلول',              'vitamin', 'l',   80, 16, DRY),
  m('Electrolytes + Vitamins Powder',    'أملاح معدنية وفيتامينات (إلكتروليت)', 'vitamin', 'kg', 150, 10, DRY),

  /* ── Vaccines (1 vial = 1000 doses) ── */
  m('Newcastle Disease Vaccine (Hitchner B1)', 'لقاح النيوكاسل (هيتشنر B1)',     'vaccine', 'vial', 300, 12, COLD, 12),
  m('Newcastle Disease Vaccine (LaSota)',      'لقاح النيوكاسل (لاسوتا)',         'vaccine', 'vial', 300, 12, COLD, 12),
  m('Gumboro (IBD) Vaccine',                   'لقاح الجمبورو',                    'vaccine', 'vial', 300, 14, COLD, 12),
  m('Infectious Bronchitis Vaccine (H120)',    'لقاح التهاب الشعب الهوائية (H120)', 'vaccine', 'vial', 250, 13, COLD, 12),
  m("Marek's Disease Vaccine",                 'لقاح مارك',                        'vaccine', 'vial', 100, 25, 'Store in liquid nitrogen', 12),
  m('Avian Influenza H5 Vaccine (Inactivated)', 'لقاح إنفلونزا الطيور H5 (معطل)',   'vaccine', 'vial', 200, 30, COLD, 12),

  /* ── Disinfectants ── */
  m('Virkon S',                                'فيركون إس (مطهر)',                 'disinfectant', 'kg', 100, 35, DRY),
  m('Glutaraldehyde + Quaternary Ammonium',    'غلوتارالدهيد + أمونيوم رباعي (مطهر)', 'disinfectant', 'l', 120, 22, DRY),
  m('Povidone Iodine 10%',                     'بوفيدون يود 10%',                  'disinfectant', 'l',   60, 14, DRY),
  m('Sodium Hypochlorite',                     'هيبوكلوريت الصوديوم',              'disinfectant', 'l',  200,  3, DRY),
  m('Formalin 37%',                            'فورمالين 37%',                     'disinfectant', 'l',  100,  6, 'Store in a ventilated place. Hazardous: handle with protection'),

  /* ── Other ── */
  m('Probiotic Powder',                  'بروبيوتيك بودرة',                         'other', 'kg', 80, 28, DRY),
  m('Toxin Binder',                      'ماص سموم (للعلف)',                        'other', 'kg', 100, 12, DRY),
  m('Liver Tonic (Silymarin)',           'مقوي كبد (سيليمارين)',                    'other', 'l',   60, 20, DRY),
  m('Bromhexine 1% Solution',            'برومهكسين 1% محلول (مذيب للمخاط)',        'other', 'l',   40, 18, DRY),
  m('Organic Acid Acidifier',            'محمض مياه (أحماض عضوية)',                 'other', 'l',   80, 12, DRY),
];

async function seedMedicines() {
  const ops = MEDICINES.map(({ months, ...med }) => ({
    updateOne: {
      filter: { name: med.name },
      update: { $setOnInsert: { ...med, expiryDate: monthsFromNow(months) } },
      upsert: true,
    },
  }));
  const result = await Medicine.bulkWrite(ops);
  if (result.upsertedCount) console.log(`✅ Seeded ${result.upsertedCount} pharmacy medicines`);
}

module.exports = { seedMedicines, MEDICINES };