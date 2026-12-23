import mongoose from "mongoose";

const clubSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Club name is required"],
      trim: true,
      unique: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
      maxlength: 80,
    },
    tags: {
      type: [String],
      default: [],
    },
    logo: {
      type: String,
      default: "",
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "A club manager is required"],
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  { timestamps: true }
);

clubSchema.index({ name: "text", description: "text", category: "text", tags: "text" });

const Club = mongoose.model("Club", clubSchema);

export default Club;
