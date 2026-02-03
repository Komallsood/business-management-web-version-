import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Flavour from './models/Flavour';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || '';

async function seedFlavours() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    const flavours = [
      {
        name: 'Lemon',
        pricePerCrate: 500,
        bottlesPerCrate: 12,
        isAvailable: true,
      },
      {
        name: 'Orange',
        pricePerCrate: 550,
        bottlesPerCrate: 12,
        isAvailable: true,
      },
      {
        name: 'Mango',
        pricePerCrate: 600,
        bottlesPerCrate: 12,
        isAvailable: true,
      },
      {
        name: 'Pineapple',
        pricePerCrate: 580,
        bottlesPerCrate: 12,
        isAvailable: true,
      },
    ];

    console.log('Seeding flavours...');
    for (const flavourData of flavours) {
      const existing = await Flavour.findOne({ name: flavourData.name });
      if (!existing) {
        const flavour = new Flavour(flavourData);
        await flavour.save();
        console.log(`✅ Created flavour: ${flavourData.name}`);
      } else {
        console.log(`⏭️  Flavour already exists: ${flavourData.name}`);
      }
    }

    console.log('✅ Seeding completed!');
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding flavours:', error);
    process.exit(1);
  }
}

seedFlavours();
