import mongoose, { Document, Schema } from 'mongoose';

export interface IFlavour extends Document {
  name: string;
  pricePerCrate: number;
  bottlesPerCrate: number;
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FlavourSchema = new Schema<IFlavour>(
  {
    name: { type: String, required: true, unique: true },
    pricePerCrate: { type: Number, required: true },
    bottlesPerCrate: { type: Number, required: true, default: 12 },
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Flavour || mongoose.model<IFlavour>('Flavour', FlavourSchema);
