import mongoose, { Document, Schema } from 'mongoose';

export interface IOrderItem {
  flavourId: mongoose.Types.ObjectId;
  flavourName: string;
  quantity: number;
  pricePerCrate: number;
  totalBottles: number;
}

export interface IOrder extends Document {
  shopkeeperId: mongoose.Types.ObjectId;
  shopkeeperName: string;
  items: IOrderItem[];
  totalCrates: number;
  totalBottles: number;
  totalAmount: number;
  preferredDeliveryDate: Date;
  assignedDeliveryDate?: Date;
  assignedDeliveryTime?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'assigned' | 'in-transit' | 'delivered';
  paymentStatus: 'pending' | 'partial' | 'paid';
  paidAmount: number;
  pendingAmount: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSchema = new Schema<IOrderItem>({
  flavourId: { type: Schema.Types.ObjectId, ref: 'Flavour', required: true },
  flavourName: { type: String, required: true },
  quantity: { type: Number, required: true },
  pricePerCrate: { type: Number, required: true },
  totalBottles: { type: Number, required: true },
});

const OrderSchema = new Schema<IOrder>(
  {
    shopkeeperId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    shopkeeperName: { type: String, required: true },
    items: [OrderItemSchema],
    totalCrates: { type: Number, required: true },
    totalBottles: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    preferredDeliveryDate: { type: Date, required: true },
    assignedDeliveryDate: { type: Date },
    assignedDeliveryTime: { type: String },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'assigned', 'in-transit', 'delivered'],
      default: 'pending',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'partial', 'paid'],
      default: 'pending',
    },
    paidAmount: { type: Number, default: 0 },
    pendingAmount: { type: Number, required: true },
    notes: { type: String },
  },
  { timestamps: true }
);

export default mongoose.models.Order || mongoose.model<IOrder>('Order', OrderSchema);
