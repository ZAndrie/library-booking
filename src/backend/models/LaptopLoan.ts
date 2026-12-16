import mongoose, { Schema, Model } from 'mongoose';

export interface ILaptopLoan {
  laptopId: mongoose.Types.ObjectId;
  laptopBarcode?: string;
  borrowerName: string;
  borrowerLastName?: string;
  borrowerFirstName?: string;
  borrowerMiddleInitial?: string;
  borrowerId: string;
  borrowerAddress?: string;
  department?: string;
  course?: string;
  yearLevel?: string;
  courseAndYear?: string;
  borrowerEmail?: string;
  borrowerContact?: string;
  borrowedAt: Date;
  dueAt: Date;
  returnedAt?: Date;
  status: 'active' | 'returned' | 'overdue' | 'lost';
  staffIssuerId?: mongoose.Types.ObjectId;
  staffReceiverId?: mongoose.Types.ObjectId;
  checkoutAccessories: string[];
  checkoutNotes?: string;
  returnCondition?: 'excellent' | 'good' | 'fair' | 'damaged';
  returnNotes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const LaptopLoanSchema = new Schema<ILaptopLoan>(
  {
    laptopId: { type: Schema.Types.ObjectId, ref: 'Laptop', required: true, index: true },
    laptopBarcode: { type: String, trim: true, uppercase: true, default: '' },
    borrowerName: { type: String, required: true, trim: true },
    borrowerLastName: { type: String, trim: true, default: '' },
    borrowerFirstName: { type: String, trim: true, default: '' },
    borrowerMiddleInitial: { type: String, trim: true, default: '' },
    borrowerId: { type: String, required: true, trim: true, uppercase: true, index: true },
    borrowerAddress: { type: String, trim: true, default: '' },
    department: { type: String, trim: true, uppercase: true, default: '' },
    course: { type: String, trim: true, uppercase: true, default: '' },
    yearLevel: { type: String, trim: true, default: '' },
    courseAndYear: { type: String, trim: true, default: '' },
    borrowerEmail: { type: String, trim: true, lowercase: true },
    borrowerContact: { type: String, trim: true },
    borrowedAt: { type: Date, default: Date.now, required: true },
    dueAt: { type: Date, required: true, index: true },
    returnedAt: { type: Date },
    status: {
      type: String,
      enum: ['active', 'returned', 'overdue', 'lost'],
      default: 'active',
      index: true,
    },
    staffIssuerId: { type: Schema.Types.ObjectId, ref: 'User' },
    staffReceiverId: { type: Schema.Types.ObjectId, ref: 'User' },
    checkoutAccessories: [{ type: String, trim: true }],
    checkoutNotes: { type: String, default: '' },
    returnCondition: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'damaged'],
    },
    returnNotes: { type: String, default: '' },
  },
  {
    timestamps: true,
  }
);

const LaptopLoan: Model<ILaptopLoan> =
  mongoose.models.LaptopLoan || mongoose.model<ILaptopLoan>('LaptopLoan', LaptopLoanSchema);

export default LaptopLoan;
