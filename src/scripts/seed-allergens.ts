import { initializeApp } from 'firebase/app';
import { getFirestore, doc, writeBatch, collection, getDocs, deleteDoc } from 'firebase/firestore';
import { ANNEX_II_ALLERGENS, INITIAL_ALLERGEN_KEYWORDS } from '../constants/allergens';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function seedAllergens() {
  console.log('Starting optimized allergen seeding...');
  const batch = writeBatch(db);

  // 1. Seed Allergens Master
  for (const allergen of ANNEX_II_ALLERGENS) {
    const { id, ...data } = allergen;
    const ref = doc(db, 'allergens_master', id);
    batch.set(ref, data);
  }
  console.log('Prepared allergen master batch.');

  // 2. Clear existing keywords (limited to avoid timeout)
  const keywordsSnap = await getDocs(collection(db, 'allergen_keywords'));
  console.log(`Found ${keywordsSnap.size} existing keywords to clear.`);
  
  // We'll delete them in the same batch if not too many, otherwise we'll skip for now
  // Firestore batch limit is 500 operations.
  let opCount = ANNEX_II_ALLERGENS.length;
  
  for (const d of keywordsSnap.docs) {
    if (opCount < 450) {
      batch.delete(d.ref);
      opCount++;
    }
  }

  // 3. Seed Allergen Keywords
  for (const [allergenId, keywords] of Object.entries(INITIAL_ALLERGEN_KEYWORDS)) {
    for (const kw of keywords) {
      if (opCount < 500) {
        const newKeywordRef = doc(collection(db, 'allergen_keywords'));
        batch.set(newKeywordRef, {
          ...kw,
          allergen_id: allergenId
        });
        opCount++;
      } else {
        console.warn('Batch limit reached, some keywords might be skipped. Run again if needed.');
        break;
      }
    }
    if (opCount >= 500) break;
  }

  await batch.commit();
  console.log(`Committed batch with ${opCount} operations.`);
  console.log('Allergen seeding completed!');
  process.exit(0);
}

seedAllergens().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
