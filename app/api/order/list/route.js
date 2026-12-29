import connectDB from "@/config/db";
import Address from "@/models/Address";
import Order from "@/models/Order";
import Product from "@/models/Product";
import { getAuth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function GET(request) {
  try {
    const { userId } = getAuth(request);

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Not authenticated",
        },
        { status: 401 }
      );
    }

    await connectDB();

    // ✅ Fixed: Remove these unnecessary lines
    // await Address.length
    // await Product.length

    // ✅ Fixed: Find orders by userId and populate with proper syntax
    const orders = await Order.find({ userId })
      .populate("address")
      .populate("items.product")
      .sort({ date: -1 }); // Sort by most recent first

    return NextResponse.json({
      success: true,
      orders,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error.message,
      },
      { status: 500 }
    );
  }
}
